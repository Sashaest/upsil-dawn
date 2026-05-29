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
  //
  // AI-MOD: 2026-05-27 — fix auto-update drawer. Aggiunge `sections` al payload così
  // Shopify ritorna l'HTML re-renderizzato del cart-drawer e lo passiamo al renderContents()
  // di Dawn — il drawer mostra subito i nuovi item senza richiedere reload.
  function upsilAddToCart(variantId, onSuccess, onError) {
    var drawer = document.querySelector('cart-drawer');
    var sectionIds = ['cart-drawer', 'cart-icon-bubble', 'cart-live-region-text'];
    if (drawer && typeof drawer.getSectionsToRender === 'function') {
      sectionIds = drawer.getSectionsToRender().map(function (s) { return s.id; });
    }

    fetch('/cart/add.js', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/javascript',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({
        id: parseInt(variantId, 10),
        quantity: 1,
        sections: sectionIds,
        sections_url: window.location.pathname
      })
    })
      .then(function (r) {
        if (!r.ok) throw new Error('add_failed');
        return r.json();
      })
      .then(function (data) {
        // Re-render del drawer con la pipeline nativa di Dawn (replace innerHTML
        // delle sezioni dichiarate in getSectionsToRender). Senza questo il drawer
        // resta allo stato server-side della prima fetch e l'utente non vede l'item.
        if (drawer && data.sections && typeof drawer.renderContents === 'function') {
          try { drawer.renderContents(data); } catch (e) { /* fallback silenzioso */ }
        }
        // Dispatch cart:update — stesso custom event di Dawn — per compatibilità
        // con listener nativi e pixel custom futuri configurati via Admin.
        document.dispatchEvent(new CustomEvent('cart:update', { bubbles: true }));
        onSuccess(data);
      })
      .catch(onError);
  }

  // Esposto globalmente così le sezioni custom (es. upsil-home-legacy QuickShop)
  // possono riusarlo senza duplicare la logica sections-aware.
  window.upsilAddToCart = upsilAddToCart;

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
      // upsilSyncCart() qui sarebbe ridondante: renderContents() ricarica la cart-icon-bubble
      // e i listener nativi (cart:update + live-region observer) si occupano del resto.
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
        // AI-MOD: 2026-05-27 16:36:20 - Fix aggiornamento dinamico drawer e raccomandazioni
        window.upsilCrossCartIds = (cart.items || []).map(function (i) { return i.product_id; });
        upsilRenderCrossSell();
      })
      .catch(function () { /* fail silenzioso — la UI rimane nello stato precedente */ })
      .then(function () { upsilCartIsUpdating = false; }); // "finally" ES5-compatibile
  }

// Lookup per indice (0-3): [percentuale, label, step]
  var PROGRESS_STATES = [
    [0,   'Aggiungi 3 prodotti, il meno caro è <b>GRATIS</b>', '0'],
    [33,  'Aggiungi 2 prodotti per il tuo regalo!',            '1'],
    [66,  '⚠️ Manca 1 solo capo per averlo <b>GRATIS!</b>',       '2'],
    [100, 'Promo attivata!',                                   '3']
  ];

function upsilUpdateProgressBar(count) {
    var bar  = document.getElementById('upsil-cart-progress-bar');
    var txt  = document.getElementById('upsil-cart-progress-text');
    var step = document.getElementById('upsil-cart-progress-step');
    var wrap = document.getElementById('upsil-cart-engine');
    
    if (!bar || !txt || !wrap) return;
    
    // Leggiamo i testi dinamici scelti nel Theme Editor tramite i data-attributes!
    var PROGRESS_STATES = [
      [0,   wrap.getAttribute('data-msg-0'), '0'],
      [33,  wrap.getAttribute('data-msg-1'), '1'],
      [66,  wrap.getAttribute('data-msg-2'), '2'],
      [100, wrap.getAttribute('data-msg-3'), '3']
    ];

    var idx = Math.min(count, 3);
    var state = PROGRESS_STATES[idx];
    
    // Aggiorna larghezza
    bar.style.setProperty('width', state[0] + '%', 'important');
    
    // Aggiorna testi a schermo (Senza toccare l'HTML, decodificando eventuali bold creati dal merchant)
    var divTemp = document.createElement('div');
    divTemp.innerHTML = state[1];
    txt.innerHTML = divTemp.textContent || divTemp.innerText || state[1];
    
    // Ripristiniamo l'eventuale HTML se il testo contiene i tag <b> o <strong>
    if (state[1].includes('&lt;')) {
        txt.innerHTML = state[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    } else {
        txt.innerHTML = state[1];
    }

    if (step) step.innerHTML = '<b>' + state[2] + '</b> / 3';
    
    // Gestione stati nel wrapper
    if (wrap) {
      wrap.setAttribute('data-activated', count >= 3 ? 'true' : 'false');
    }
    
    if (idx === 2) {
      bar.classList.add('is-urgent');
      bar.classList.add('upsil-gift-fill--urgent');
    } else {
      bar.classList.remove('is-urgent');
      bar.classList.remove('upsil-gift-fill--urgent');
    }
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

    // AI-MOD: 2026-05-27 15:52:04 - Mostra 3 prodotti; link reindirizza a /collections
    grid.innerHTML = upsilPickRandom(candidates, 7).map(function (p) {
      var imgHtml = p.image
        ? '<img src="' + upsilEsc(p.image) + '" alt="" loading="lazy">'
        : '';
      return (
        '<div class="upsil-cs-card">' +
          '<a href="/collections" class="upsil-cs-img-wrap" tabindex="-1">' + imgHtml + '</a>' +
          '<div class="upsil-cs-info">' +
            '<a href="/collections" class="upsil-cs-title">' + upsilEsc(p.title) + '</a>' +
            '<p class="upsil-cs-price">' + upsilEsc(p.price) + '</p>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

// ── INIT & OBSERVERS ───────────────────────────────────────────────────────

  document.addEventListener('DOMContentLoaded', function () {
    upsilRenderCrossSell();

    var drawer = document.querySelector('cart-drawer');
    if (!drawer) return;

    // Observer 1: Sincronizza all'apertura
    new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        if (mutations[i].attributeName === 'class' && drawer.classList.contains('active')) {
          if (!upsilCartIsUpdating) upsilSyncCart();
          upsilRenderCrossSell();
          break;
        }
      }
    }).observe(drawer, { attributes: true, attributeFilter: ['class'] });

    // Observer 2: Sincronizza quando cambiano le quantità (Fix barra regalo)
    var liveRegion = document.getElementById('CartDrawer-LineItemStatus');
    if (liveRegion) {
      new MutationObserver(function () {
        if (!upsilCartIsUpdating) setTimeout(upsilSyncCart, 100);
      }).observe(liveRegion, { attributes: true, attributeFilter: ['aria-hidden'] });
    }

    // Observer 3: Ricostruisce il "Potrebbe Interessarti" dopo i ricaricamenti di Dawn
    new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        if (mutations[i].addedNodes.length > 0) {
          var grid = document.getElementById('upsil-cross-sell-grid');
          if (grid && grid.innerHTML.trim() === '') {
             upsilRenderCrossSell();
          }
        }
      }
    }).observe(drawer, { childList: true, subtree: true });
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
