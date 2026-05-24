(function () {
  'use strict';

  // ── UTILITY ────────────────────────────────────────────────────────────────

  // Sanifica stringhe prima di inserirle in innerHTML (XSS prevention)
  function upsilEsc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Partial Fisher-Yates: estrae `n` elementi casuali in O(n), senza bias
  function upsilPickRandom(source, n) {
    var pool = source.slice();
    var picks = [];
    n = Math.min(n, pool.length);
    for (var i = 0; i < n; i++) {
      var j = i + Math.floor(Math.random() * (pool.length - i));
      var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
      picks.push(pool[i]);
    }
    return picks;
  }

  // Unica porta /cart/add.js: endpoint standard intercettato dalla Web Pixels service worker
  // di Shopify. Non usare percorsi alternativi — il pixel sandbox legge body e response
  // per popolare product_added_to_cart con product_id, variant_id e price automaticamente.
  function upsilAddToCart(variantId, onSuccess, onError) {
    fetch('/cart/add.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ id: parseInt(variantId, 10), quantity: 1 })
    })
      .then(function (r) {
        if (!r.ok) throw new Error('add_failed');
        return r.json();
      })
      .then(function (data) {
        // Dispatch cart:update — stesso custom event di Dawn — per compatibilità
        // con listener nativi e pixel custom futuri configurati via Admin.
        document.dispatchEvent(new CustomEvent('cart:update', { bubbles: true }));
        onSuccess(data);
      })
      .catch(onError);
  }

  // ── QUICKSHOP TRAY ─────────────────────────────────────────────────────────

  // Un unico listener gestisce sia l'apertura (tap su card) che la chiusura (tap fuori)
  document.addEventListener('touchstart', function (e) {
    var wrapper = e.target.closest('.card-wrapper');
    if (!wrapper) {
      document.querySelectorAll('.card-wrapper.qs-active').forEach(function (el) {
        el.classList.remove('qs-active');
      });
      return;
    }
    if (!wrapper.querySelector('.upsil-qs-tray') || e.target.closest('.upsil-qs-btn')) return;
    if (!wrapper.classList.contains('qs-active')) {
      document.querySelectorAll('.card-wrapper.qs-active').forEach(function (el) {
        el.classList.remove('qs-active');
      });
      wrapper.classList.add('qs-active');
    }
  }, { passive: true });

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.upsil-qs-btn');
    if (!btn || btn.disabled) return;
    var variantId = btn.dataset.vid;
    if (!variantId) return;
    var orig = btn.textContent.trim();
    btn.disabled = true;

    upsilAddToCart(variantId, function () {
      btn.classList.add('qs-added');
      btn.textContent = '✓';
      upsilSyncCart();
      customElements.whenDefined('cart-drawer').then(function () {
        var drawer = document.querySelector('cart-drawer');
        if (drawer && typeof drawer.open === 'function') drawer.open();
      });
      setTimeout(function () {
        btn.classList.remove('qs-added');
        btn.textContent = orig;
        btn.disabled = false;
        var w = btn.closest('.card-wrapper');
        if (w) setTimeout(function () { w.classList.remove('qs-active'); }, 300);
      }, 1200);
    }, function () {
      btn.textContent = '✗';
      setTimeout(function () { btn.textContent = orig; btn.disabled = false; }, 1500);
    });
  });

  // ── CROSS-SELL ATC ─────────────────────────────────────────────────────────

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.upsil-cs-btn');
    if (!btn || btn.disabled) return;
    var variantId = btn.dataset.vid;
    if (!variantId) return;
    var orig = btn.textContent.trim();
    btn.disabled = true;
    btn.textContent = '...';

    upsilAddToCart(variantId, function () {
      btn.textContent = '✓';
      upsilSyncCart();
      var card = btn.closest('.upsil-cs-card');
      setTimeout(function () {
        if (card) card.remove(); else { btn.textContent = orig; btn.disabled = false; }
      }, 1600);
    }, function () {
      btn.textContent = '✗';
      setTimeout(function () { btn.textContent = orig; btn.disabled = false; }, 1500);
    });
  });

  // ── CART ENGINE ─────────────────────────────────────────────────────────────

  // upsilSyncCart: fetch unica su /cart.js, protetta dal flag upsilCartIsUpdating.
  // Previene cascade-loop: sia il drawer-open observer sia il LiveRegion observer
  // possono attivarsi in rapida successione — il flag garantisce un solo sync per volta.
  var upsilCartIsUpdating = false;

  function upsilSyncCart() {
    if (upsilCartIsUpdating) return;
    upsilCartIsUpdating = true;

    fetch('/cart.js', { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
      .then(function (r) {
        if (!r.ok) throw new Error('cart_fetch_failed');
        return r.json(); // unica lettura del body
      })
      .then(function (cart) {
        var count = cart.item_count;
        document.querySelectorAll('.cart-count-bubble').forEach(function (el) {
          el.removeAttribute('hidden');
          var n = el.querySelector('[aria-hidden="true"]');
          if (n) n.textContent = count;
          var s = el.querySelector('.visually-hidden');
          if (s) s.textContent = count;
        });
        document.querySelectorAll('[data-cart-count]').forEach(function (el) { el.textContent = count; });
        upsilUpdateProgressBar(count);
        upsilUpdatePromoBanner(count);
      })
      .catch(function () { /* fail silenzioso — la UI rimane nello stato precedente */ })
      .then(function () { upsilCartIsUpdating = false; }); // "finally" ES5-compatibile
  }

  // Lookup per indice (0-3) elimina la catena if/else
  var PROGRESS_STATES = [
    [0,   'Aggiungi 3 prodotti per attivare la promo 3×2'],
    [33,  'Ancora 2 prodotti per il regalo gratis'],
    [66,  'Ancora 1 prodotto — ci sei quasi!'],
    [100, '✦ Promo 3×2 attivata — il meno caro è gratis']
  ];

  function upsilUpdateProgressBar(count) {
    var bar = document.getElementById('upsil-cart-progress-bar');
    var txt = document.getElementById('upsil-cart-progress-text');
    if (!bar || !txt) return;
    var state = PROGRESS_STATES[Math.min(count, 3)];
    bar.style.width = state[0] + '%';
    txt.textContent = state[1];
  }

  function upsilUpdatePromoBanner(count) {
    var el = document.getElementById('upsil-cart-promo-banner');
    if (!el) return;
    if (count >= 3) el.removeAttribute('hidden'); else el.setAttribute('hidden', '');
  }

  // ── CROSS-SELL RENDER ──────────────────────────────────────────────────────

  function upsilRenderCrossSell() {
    var grid = document.getElementById('upsil-cross-sell-grid');
    var section = document.getElementById('upsil-cross-sell-section');
    if (!grid) return;

    var cartIds = window.upsilCrossCartIds || [];
    var candidates = (window.upsilCrossSellData || []).filter(function (p) {
      return cartIds.indexOf(p.pid) === -1;
    });

    if (!candidates.length) {
      if (section) section.setAttribute('hidden', '');
      return;
    }
    if (section) section.removeAttribute('hidden');

    grid.innerHTML = upsilPickRandom(candidates, 3).map(function (p) {
      var imgHtml = p.image
        ? '<img src="' + upsilEsc(p.image) + '" alt="" loading="lazy">'
        : '';
      return (
        '<div class="upsil-cs-card">' +
          '<a href="' + upsilEsc(p.url) + '" class="upsil-cs-img-wrap" tabindex="-1">' + imgHtml + '</a>' +
          '<div class="upsil-cs-info">' +
            '<a href="' + upsilEsc(p.url) + '" class="upsil-cs-title">' + upsilEsc(p.title) + '</a>' +
            '<p class="upsil-cs-price">' + upsilEsc(p.price) + '</p>' +
          '</div>' +
          '<button class="upsil-cs-btn" data-vid="' + upsilEsc(p.id) + '">+ Aggiungi</button>' +
        '</div>'
      );
    }).join('');
  }

  // ── INIT & OBSERVERS ───────────────────────────────────────────────────────

  document.addEventListener('DOMContentLoaded', function () {
    upsilRenderCrossSell();

    var drawer = document.querySelector('cart-drawer');
    if (!drawer) return;

    // Dawn aggiunge classe 'active' all'apertura del drawer
    new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        if (mutations[i].attributeName === 'class' && drawer.classList.contains('active')) {
          if (!upsilCartIsUpdating) upsilSyncCart();
          upsilRenderCrossSell();
          break;
        }
      }
    }).observe(drawer, { attributes: true, attributeFilter: ['class'] });

    // Dawn aggiorna il live region al termine di ogni ricalcolo AJAX del carrello
    var liveRegion = document.getElementById('CartDrawer-LiveRegionText');
    if (liveRegion) {
      new MutationObserver(function () {
        if (!upsilCartIsUpdating) upsilSyncCart();
      }).observe(liveRegion, { attributes: true, attributeFilter: ['aria-hidden'] });
    }
  });

  // Fallback per evento custom di Dawn
  document.addEventListener('cart:update', function () {
    if (!upsilCartIsUpdating) upsilSyncCart();
  });

  // ── TESTIMONIALS NAV ──────────────────────────────────────────────────────

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-testimonials-nav]');
    if (!btn) return;
    var track = document.querySelector('.upsil-testimonials-track');
    if (!track) return;
    var dir = btn.dataset.testimonialsNav === 'next' ? 1 : -1;
    track.scrollBy({ left: track.clientWidth * dir, behavior: 'smooth' });
  });

  // ── STICKY ATC ─────────────────────────────────────────────────────────────

  // IntersectionObserver sul pulsante ATC nativo: mostra la barra sticky solo
  // quando il bottone principale è uscito dalla viewport verso l'alto (scroll passato).
  document.addEventListener('DOMContentLoaded', function () {
    var bar = document.getElementById('upsil-sticky-atc');
    if (!bar) return;

    var nativeBtn = document.querySelector('.product-form__submit');
    if (!nativeBtn) return;

    var stickyBtn = document.getElementById('upsil-sticky-atc-btn');
    var stickyPrice = document.getElementById('upsil-sticky-price');

    new IntersectionObserver(function (entries) {
      var entry = entries[0];
      if (entry.isIntersecting) {
        bar.setAttribute('hidden', '');
        bar.setAttribute('aria-hidden', 'true');
      } else if (entry.boundingClientRect.top < 0) {
        // Bottone nativo scrollato sopra la viewport
        bar.removeAttribute('hidden');
        bar.setAttribute('aria-hidden', 'false');
      }
    }, { threshold: 0 }).observe(nativeBtn);

    // Click sulla barra sticky → delega al pulsante nativo di Dawn
    if (stickyBtn) {
      stickyBtn.addEventListener('click', function () {
        if (!nativeBtn.disabled) nativeBtn.click();
      });

      // Sincronizza lo stato disabled quando Dawn cambia variante
      new MutationObserver(function () {
        stickyBtn.disabled = nativeBtn.disabled;
        stickyBtn.textContent = nativeBtn.disabled ? 'ESAURITO' : 'AGGIUNGI';
      }).observe(nativeBtn, { attributes: true, attributeFilter: ['disabled'] });
    }

    // Sincronizza il prezzo: osserva il container .price per aggiornamenti Dawn
    var priceContainer = document.querySelector('[id^="price-"] .price');
    if (priceContainer && stickyPrice) {
      new MutationObserver(function () {
        var el = priceContainer.querySelector('.price-item--sale, .price-item--regular');
        if (el) stickyPrice.textContent = el.textContent.trim();
      }).observe(priceContainer, { childList: true, subtree: true });
    }
  });

  // ── URGENCY NUDGE ─────────────────────────────────────────────────────────

  // Aggiorna il nudge dinamicamente quando l'utente cambia variante.
  // Usa window.upsilProductVariants (iniettato via Liquid) per evitare fetch extra.
  document.addEventListener('DOMContentLoaded', function () {
    var nudge = document.querySelector('[id^="upsil-urgency-nudge"]');
    if (!nudge) return;

    var variants = window.upsilProductVariants;
    if (!variants || !variants.length) return;

    document.addEventListener('change', function (e) {
      if (!e.target.closest('variant-selects')) return;

      // Dawn aggiorna .product-variant-id in modo asincrono: attendiamo un tick
      setTimeout(function () {
        var input = document.querySelector('input.product-variant-id');
        if (!input) return;
        var vid = parseInt(input.value, 10);
        var variant = null;
        for (var i = 0; i < variants.length; i++) {
          if (variants[i].id === vid) { variant = variants[i]; break; }
        }
        if (!variant) return;

        var qty = variant.inventory_quantity;
        var managed = variant.inventory_management === 'shopify';
        var showNudge = managed && qty > 0 && qty <= 5;

        if (showNudge) {
          nudge.textContent = 'Disponibilità limitata — filato modellante Upsil in esaurimento.';
          nudge.removeAttribute('aria-hidden');
          nudge.classList.remove('upsil-urgency-nudge--hidden');
        } else {
          nudge.textContent = '';
          nudge.setAttribute('aria-hidden', 'true');
          nudge.classList.add('upsil-urgency-nudge--hidden');
        }
      }, 0);
    });
  });

})();
