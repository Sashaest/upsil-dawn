# Upsil — Architettura Tecnica Front-End
**Rebuild: PageFly → Dawn 15.4.1 | Liquid Nativo | Rev. 18 maggio 2026**

---

## Indice

1. [Panoramica Strategica](#1-panoramica-strategica)
2. [Design System & Variabili CSS](#2-design-system--variabili-css)
3. [Architettura Globale: `layout/theme.liquid`](#3-architettura-globale-layoutthemeliquid)
4. [Global & Header](#4-global--header)
5. [Product Cards — Override Globale Lookbook](#5-product-cards--override-globale-lookbook)
6. [PDP — Product Detail Page](#6-pdp--product-detail-page)
7. [Cart Flow — Strategia Drawer-Only](#7-cart-flow--strategia-drawer-only)
8. [PLP — Collections Lookbook Ibrido](#8-plp--collections-lookbook-ibrido)
9. [Homepage — Sezioni Custom](#9-homepage--sezioni-custom)
10. [JavaScript Architecture: `upsil-custom.js`](#10-javascript-architecture-upsil-customjs)
11. [Indice dei File Modificati](#11-indice-dei-file-modificati)

---

## 1. Panoramica Strategica

### Da PageFly a Dawn Nativo

Il progetto nasce dalla necessità di abbandonare **PageFly** (page builder a blocchi, JS pesante, difficile da versionare) in favore di **Liquid nativo su Dawn 15.4.1** — il tema base di Shopify — per ottenere:

- **Performance**: eliminazione di 400–800 KB di JS PageFly non necessario
- **Versionabilità**: ogni modifica è un file Git, non un blob JSON nel database Shopify
- **Controllo totale**: nessuna dipendenza da terze parti per il rendering critico
- **Posizionamento Luxury**: estetica Alo Yoga — minimalismo, font-weight 300, whitespace generoso, zero bordi

### Stack Tecnico

| Layer | Tecnologia |
|---|---|
| Tema base | Dawn 15.4.1 (Shopify OS 2.0) |
| CSS custom | `assets/upsil-custom.css` — 23 sezioni, ~2300 righe |
| JS custom | `assets/upsil-custom.js` — IIFE ES5, ~340 righe |
| Logo | `snippets/upsil-logo.liquid` — SVG inline animato |
| Lingua | Italiano (labels, copy, errori) |
| Valuta | EUR (€) |

### Principi di Override Dawn

Il CSS custom **NON** sostituisce i file di Dawn — li sovrascrive in cascata. Tutti gli override sono in `upsil-custom.css`, caricato come ultimo foglio di stile via `layout/theme.liquid`.

**Strategia di specificità:** La specificità deve essere ottenuta tramite namespace (`.template-*`) e concatenazione di classi. L'uso di `!important` è considerato un'eccezione tecnica da evitare — ammesso solo per sovrascrivere stili inline iniettati da JavaScript Shopify (es. `position: fixed`).

---

## 2. Design System & Variabili CSS

**File:** `layout/theme.liquid` (tag `<style>` inline in `<head>`)

```css
:root {
  --upsil-bg:         #ffffff;
  --upsil-bg-warm:    #f9f6f2;   /* panna caldo, usato per sezioni secondarie */
  --upsil-bg-neutral: #f4f4f4;   /* grigio neutro */
  --upsil-text:       #111111;   /* quasi-nero, più morbido del #000 */
  --upsil-text-light: #888888;   /* prezzi, label, descrizioni secondarie */
  --upsil-accent:     #c8a96e;   /* oro Luxury — CTA, ring swatch, badge promo */
  --upsil-btn:        #111111;
  --upsil-font:       'Montserrat', sans-serif;
}
```

Le variabili Dawn native (`--color-base-text`, `--color-accent-1`, ecc.) sono mappate sulle variabili Upsil nella Section 1 di `upsil-custom.css`, garantendo che i componenti Dawn nativi (price, badges, buttons) ereditino automaticamente il brand.

### Tipografia Globale

- Font: **Montserrat** `font-weight: 300` (light) come default
- H1/H2/H3: `font-weight: 300`, `letter-spacing: 0.02em`
- Body / paragrafi: `clamp(1.25rem, 1.4vw + 0.5rem, 1.45rem)`, `line-height: 1.8`
- Prezzi, label: `font-size: min 12px reali`, `letter-spacing: 0.15em`
- CTA, eyebrow: `font-weight: 600`, `text-transform: uppercase`, `letter-spacing: 0.15em`

---

## 3. Architettura Globale: `layout/theme.liquid`

**File:** `layout/theme.liquid`

### Modifiche chiave

#### 3.1 CSS Variables Inline

Prima di `</head>`, è inserito un tag `<style>` con le variabili CSS Upsil:

```liquid
<style>:root { --upsil-bg: #ffffff; --upsil-accent: #c8a96e; ... }</style>
```

Questo garantisce che le variabili siano disponibili **prima** del caricamento di qualsiasi stylesheet, evitando FOUC.

#### 3.2 Body Class con Page Type

```liquid
<body class="gradient template-{{ request.page_type }} ...">
```

Dawn 15.4.1 **non aggiunge automaticamente** classi `template-*` al body. L'aggiunta manuale di `template-{{ request.page_type }}` produce classi come `template-index`, `template-collection`, `template-product` — indispensabili per scopare CSS solo su pagine specifiche (es. header trasparente solo sulla homepage).

#### 3.3 Cart Drawer Injection

```liquid
{%- if settings.cart_type == 'drawer' -%}
  {%- render 'cart-drawer' -%}
{%- endif -%}
```

Il drawer viene renderizzato **una sola volta** nel layout globale. Il suo contenuto personalizzato (progress bar, promo banner, cross-sell) è iniettato direttamente in `snippets/cart-drawer.liquid`.

---

## 4. Global & Header

**File principali:** `sections/header.liquid`, `assets/upsil-custom.css` (Section 22), `snippets/upsil-logo.liquid`

### 4.1 Header Trasparente su Homepage

**Problema:** Su Dawn, l'header ha `position: sticky` e sfondo solido — impossibile far vedere la hero attraverso di esso.

**Soluzione:** CSS scoped con body class `template-index`.

```css
/* Header: out-of-flow sulla homepage, fixed sopra la hero */
.template-index .section-header {
  position: fixed !important;
  top: 0 !important;
  z-index: 200;
}

/* Prima dello scroll: sfondo trasparente */
.template-index .section-header:not(.scrolled-past-header) .header-wrapper {
  background: transparent !important;
  border-bottom: none !important;
  box-shadow: none !important;
}
```

Dawn's `StickyHeader` custom element aggiunge automaticamente la classe `.scrolled-past-header` al `.section-header` quando l'utente scrolla — non serve nessun JS aggiuntivo. L'override CSS intercetta questo stato per applicare lo sfondo bianco.

```css
/* Dopo lo scroll: sfondo solido con transizione */
.section-header.scrolled-past-header .header-wrapper {
  background: var(--upsil-bg) !important;
  border-bottom: 1px solid rgba(0,0,0,0.06) !important;
  box-shadow: 0 1px 8px rgba(0,0,0,0.04) !important;
}

.header-wrapper {
  transition: background 0.35s ease, border-color 0.35s ease, box-shadow 0.35s ease;
}
```

### 4.2 Logo Bianco/Scuro Dinamico

**Problema:** Il SVG del logo (`snippets/upsil-logo.liquid`) usa `fill="#9FB0BA"` hardcoded — CSS `color: #fff` non funziona.

**Soluzione:** CSS filter per convertire l'SVG in bianco/ripristinarlo al colore brand.

```css
/* Trasparente → logo bianco */
.template-index .section-header:not(.scrolled-past-header) .upsil-svg {
  filter: brightness(0) invert(1);
}

/* Scrollato → colore originale */
.template-index .section-header.scrolled-past-header .upsil-svg {
  filter: none;
}
```

`brightness(0)` porta tutti i canali RGB a 0 (nero), `invert(1)` li inverte a bianco. Funziona su qualsiasi colore fill hardcoded.

### 4.3 Icone Header: Stroke-Width 1px

Dawn usa `stroke-width: 2` di default. Override globale per estetica luxury ultra-thin:

```css
.header__icon svg,
.header__icon--menu svg,
.header__icons .svg-wrapper svg { stroke-width: 1 !important; }
```

### 4.4 Menu Mobile Full-Screen (100dvh)

**Strategia:** Zero JS — animazione via CSS native `<details>` state + `transform: translateY`.

Dawn's mobile menu usa `<details>/<summary>` con il custom element `<menu-drawer>`. Quando `details[open]` è vero, `menu-drawer` appare.

```css
/* Drawer: occupa tutto lo schermo, posizionato fuori vista verso l'alto */
.menu-drawer {
  position: fixed !important;
  top: 0 !important;
  left: 0 !important;
  width: 100vw !important;
  height: 100dvh !important;           /* dvh = dynamic viewport height (iOS safe) */
  max-width: none !important;
  transform: translateY(-100%) !important;
  transition: transform 0.48s cubic-bezier(0.4, 0, 0.2, 1) !important;
  display: flex !important;
  flex-direction: column !important;
  justify-content: center !important;
  align-items: flex-start !important;
  padding: 100px 60px 60px !important;
  background: var(--upsil-bg) !important;
  z-index: 199;
}

/* Aperto: slide da top verso il basso */
details[open] > .menu-drawer {
  transform: translateY(0) !important;
}
```

**Perché `z-index: 199`?** L'header è a `z-index: 200`. Il drawer si apre sotto l'header (il pulsante hamburger rimane visibile sopra).

**Voci di menu:** `clamp(24px, 3.5vw, 36px)`, `font-weight: 300`, `border-bottom: 1px solid #eee`. La dimensione si adatta fluidamente tra mobile e desktop.

---

## 5. Product Cards — Override Globale Lookbook

**File principali:** `assets/upsil-custom.css` (Section 21), `snippets/card-product.liquid`

### 5.1 Reset Strutturale

Dawn applica ombre, bordi e background ai `.card` tramite color-scheme CSS e la classe `.gradient`. Override completo:

```css
.card, .card__inner, .card__media, .card-wrapper {
  box-shadow: none !important;
  border: none !important;
  border-radius: 0 !important;
}

.card.gradient, .card__inner.gradient, .card--card {
  background: transparent !important;
  background-image: none !important;
  --gradient-base-background-1: transparent;
}
```

### 5.2 Ratio Portrait 4:5 Forzato

Dawn imposta il ratio immagine tramite la proprietà CSS custom `--ratio-percent` come attributo **inline** (`style="--ratio-percent: ...%"`). CSS `!important` su custom properties batte gli stili inline nei browser moderni:

```css
.card__inner.ratio {
  --ratio-percent: 125% !important; /* 100 / 80 = 125% → ratio 4:5 portrait */
}
```

### 5.3 Hover Immagine Secondaria

```css
.media--hover-effect > img + img {
  opacity: 0;
  transition: opacity 0.45s cubic-bezier(0.4, 0, 0.2, 1) !important;
}
.card-wrapper:hover .media--hover-effect > img + img { opacity: 1; }
.card-wrapper:hover .media--hover-effect > img:first-child { opacity: 0; }
```

### 5.4 Tipografia Card Minimalista

```css
.card__heading, .card__heading.h5 {
  font-size: 13px !important;
  font-weight: 300 !important;
  letter-spacing: 0.03em !important;
  text-transform: none !important;
}
.card-information .price-item--regular { color: var(--upsil-text-light) !important; }
.card-information .price-item--sale { color: var(--upsil-text) !important; }
```

### 5.5 Badge Dawn Nativi Ridisegnati

In `snippets/card-product.liquid` sono state aggiunte classi semantiche Upsil:

```liquid
class="badge ... upsil-badge--soldout"  {# Sold Out #}
class="badge ... upsil-badge--sale"     {# In saldo #}
```

CSS corrispondente:

```css
.card__badge .badge {
  background: transparent !important;
  border: 1px solid currentColor !important;
  border-radius: 0 !important;
  font-size: 8px !important;
  font-weight: 600 !important;
  letter-spacing: 0.18em !important;
  text-transform: uppercase !important;
}
.upsil-badge--soldout { color: var(--upsil-text-light) !important; }
.upsil-badge--sale    { color: var(--upsil-accent) !important; }
```

### 5.6 Quick Add Nativo Nascosto

Dawn's Quick Add viene disabilitato completamente (`quick_add: none` in `collection.json`) e sostituito dal QuickShop Upsil:

```css
.quick-add, .quick-add__submit { display: none !important; }
```

---

## 6. PDP — Product Detail Page

**File principali:** `sections/main-product.liquid`, `assets/upsil-custom.js`, `assets/upsil-custom.css`

### 6.1 Urgency Nudge — Server-Side + Client-Side

**Prima del rendering** (Liquid server-side), si valuta la disponibilità della variante selezionata:

```liquid
{%- assign upsil_urgency_qty = product.selected_or_first_available_variant.inventory_quantity -%}
{%- assign upsil_urgency_show = false -%}
{%- if product.selected_or_first_available_variant.inventory_management == 'shopify'
    and upsil_urgency_qty > 0 and upsil_urgency_qty <= 5 -%}
  {%- assign upsil_urgency_show = true -%}
{%- endif -%}

<p class="upsil-urgency-nudge{% unless upsil_urgency_show %} upsil-urgency-nudge--hidden{% endunless %}"
   id="upsil-urgency-nudge-{{ section.id }}"
   {% unless upsil_urgency_show %}aria-hidden="true"{% endunless %}>
  Disponibilità limitata — filato modellante Upsil in esaurimento.
</p>
```

**Aggiornamento dinamico** (JS client-side) alla variazione di variante:

Dawn serializza tutte le varianti in Liquid:

```liquid
<script>
  window.upsilProductVariants = {{ product.variants | json }};
</script>
```

Il JS ascolta il `change` su `variant-selects` (il custom element Dawn) e, con un `setTimeout(0)` per attendere il tick di Dawn che aggiorna `input.product-variant-id`, aggiorna il nudge:

```javascript
document.addEventListener('change', function (e) {
  if (!e.target.closest('variant-selects')) return;
  setTimeout(function () {
    var input = document.querySelector('input.product-variant-id');
    var vid = parseInt(input.value, 10);
    var variant = variants.find(v => v.id === vid);
    var showNudge = variant.inventory_management === 'shopify'
                   && variant.inventory_quantity > 0
                   && variant.inventory_quantity <= 5;
    nudge.classList.toggle('upsil-urgency-nudge--hidden', !showNudge);
  }, 0);
});
```

**Nessuna fetch aggiuntiva.** I dati di inventario sono già nel JSON Liquid iniettato al caricamento pagina.

### 6.2 Sticky ATC Bar — IntersectionObserver + MutationObserver

La barra ATC sticky appare in basso (fixed bottom) **solo quando il pulsante ATC nativo scorre fuori dalla viewport verso l'alto**.

**Markup Liquid** (alla fine di `main-product.liquid`, prima di `</product-info>`):

```liquid
<div id="upsil-sticky-atc" class="upsil-sticky-atc" hidden aria-hidden="true">
  <div class="upsil-sticky-atc__inner page-width">
    <div class="upsil-sticky-atc__info">
      <p class="upsil-sticky-atc__title">{{ product.title | escape | truncate: 40 }}</p>
      <p class="upsil-sticky-atc__price" id="upsil-sticky-price">
        {{- product.selected_or_first_available_variant.price | money -}}
      </p>
    </div>
    <button class="upsil-sticky-atc__btn" id="upsil-sticky-atc-btn" type="button"
      {% if product.selected_or_first_available_variant.available == false %}disabled{% endif %}>
      AGGIUNGI
    </button>
  </div>
</div>
```

**JavaScript — tre observer distinti:**

```javascript
// Observer 1: mostra/nasconde la barra in base alla visibilità del pulsante nativo
new IntersectionObserver(function (entries) {
  var entry = entries[0];
  if (entry.isIntersecting) {
    bar.setAttribute('hidden', ''); // bottone visibile → barra nascosta
  } else if (entry.boundingClientRect.top < 0) {
    bar.removeAttribute('hidden'); // bottone sopra il viewport → barra visibile
  }
}, { threshold: 0 }).observe(nativeBtn);

// Observer 2: sincronizza stato disabled/enabled sulla barra sticky
// (Dawn aggiorna l'attributo disabled del pulsante nativo al cambio variante)
new MutationObserver(function () {
  stickyBtn.disabled = nativeBtn.disabled;
  stickyBtn.textContent = nativeBtn.disabled ? 'ESAURITO' : 'AGGIUNGI';
}).observe(nativeBtn, { attributes: true, attributeFilter: ['disabled'] });

// Observer 3: sincronizza il prezzo al cambio variante
// (Dawn aggiorna il DOM interno di .price al cambio variante)
new MutationObserver(function () {
  var el = priceContainer.querySelector('.price-item--sale, .price-item--regular');
  if (el) stickyPrice.textContent = el.textContent.trim();
}).observe(priceContainer, { childList: true, subtree: true });
```

**Click sulla sticky bar → delega al pulsante nativo di Dawn:**

```javascript
stickyBtn.addEventListener('click', function () {
  if (!nativeBtn.disabled) nativeBtn.click();
});
```

Questo garantisce che tutta la logica Dawn (form submit, AJAX add-to-cart, cart drawer open) funzioni senza duplicazioni.

### 6.3 Variant Pills CSS

Le pill della variante in Dawn usano `component-product-variant-picker.css`. Le sostituzioni Upsil in `upsil-custom.css`:

```css
/* Pill standard */
.variant-input-wrapper .btn { border-radius: 0; border: 1px solid #d8d8d8; font-weight: 400; }
/* Pill selezionata */
.variant-input__input:checked + label { border-color: var(--upsil-text); font-weight: 600; }
/* Pill esaurita */
.variant-input__input:disabled + label { opacity: 0.35; }
```

---

## 7. Cart Flow — Strategia Drawer-Only

**File principali:** `snippets/cart-drawer.liquid`, `sections/main-cart-footer.liquid`, `assets/upsil-custom.js`, `assets/upsil-custom.css` (Sections 9–12)

### 7.1 Scelta Strategica: Drawer-Only

La pagina `/cart` (cartella cart) esiste ma viene trattata come **fallback minimale** (caso: JS disabilitato, accesso diretto via URL). Il flow principale è il **cart drawer** che si apre su ogni ATC — sia dal pulsante Dawn nativo, sia dal QuickShop Upsil, sia dal Cross-Sell.

In `layout/theme.liquid`:

```liquid
{%- if settings.cart_type == 'drawer' -%}
  {%- render 'cart-drawer' -%}
{%- endif -%}
```

Il drawer viene renderizzato nell'HTML globale della pagina, pronto ad aprirsi tramite il custom element `<cart-drawer>`.

### 7.2 Iniezioni Custom nel Drawer

In `snippets/cart-drawer.liquid`, dopo l'header del drawer e prima di `<cart-drawer-items>`, sono state iniettate tre aree:

```html
<div id="upsil-cart-engine">
  <!-- [1] Progress Bar 3x2 -->
  <div class="upsil-progress-wrap">
    <div class="upsil-progress-track">
      <div id="upsil-cart-progress-bar" class="upsil-progress-fill"></div>
    </div>
    <p id="upsil-cart-progress-text" class="upsil-progress-text"></p>
  </div>
  <!-- [2] Banner Promo Attivata -->
  <div id="upsil-cart-promo-banner" class="upsil-promo-banner" hidden>
    <span>✦</span>
    <span>Promo 3×2 attivata — il prodotto meno caro è <strong>GRATIS</strong></span>
  </div>
</div>
<!-- [3] Cross-Sell Grid (dopo cart-drawer-items) -->
<div id="upsil-cross-sell-section" hidden>
  <div id="upsil-cross-sell-grid"></div>
</div>
```

### 7.3 Logica Progress Bar 3×2

Il JS usa una lookup table (array di stati) invece di if/else concatenati:

```javascript
var PROGRESS_STATES = [
  [0,   'Aggiungi 3 prodotti per attivare la promo 3×2'],
  [33,  'Ancora 2 prodotti per il regalo gratis'],
  [66,  'Ancora 1 prodotto — ci sei quasi!'],
  [100, '✦ Promo 3×2 attivata — il meno caro è gratis']
];

function upsilUpdateProgressBar(count) {
  var state = PROGRESS_STATES[Math.min(count, 3)];
  bar.style.width = state[0] + '%';
  txt.textContent = state[1];
}
```

La barra è `height: 1px`, `background: var(--upsil-accent)` — esteticamente invisibile finché non si anima.

### 7.4 Cross-Sell Engine

I prodotti cross-sell sono iniettati come variabile Liquid nel `<head>` (in `cart-drawer.liquid` o nella sezione corrispondente):

```liquid
<script>
  window.upsilCrossSellData = [
    {% for product in collections['nuovi-arrivi'].products limit: 12 %}
      {
        "pid": {{ product.id }},
        "id": {{ product.selected_or_first_available_variant.id }},
        "title": {{ product.title | json }},
        "price": {{ product.price | money | json }},
        "url": {{ product.url | json }},
        "image": {{ product.featured_image | image_url: width: 400 | json }}
      }{% unless forloop.last %},{% endunless %}
    {% endfor %}
  ];
  window.upsilCrossCartIds = [
    {% for item in cart.items %}{{ item.product_id }}{% unless forloop.last %},{% endunless %}{% endfor %}
  ];
</script>
```

Il JS filtra i prodotti già nel carrello, ne pesca 3 casuali con **Fisher-Yates parziale** O(n) senza bias, e li renderizza come HTML sicuro (escape tramite `upsilEsc()`).

### 7.5 Sincronizzazione via MutationObserver

Due observer garantiscono che progress bar, promo banner e cross-sell si aggiornino **ad ogni modifica del carrello**, senza polling:

```javascript
// Observer 1: Dawn aggiunge classe 'active' al custom element <cart-drawer> all'apertura
new MutationObserver(function (mutations) {
  if (drawer.classList.contains('active')) {
    upsilSyncCart();
    upsilRenderCrossSell();
  }
}).observe(drawer, { attributes: true, attributeFilter: ['class'] });

// Observer 2: Dawn aggiorna aria-hidden del live region al termine di ogni AJAX cart
new MutationObserver(function () {
  upsilSyncCart();
}).observe(liveRegion, { attributes: true, attributeFilter: ['aria-hidden'] });
```

Flag `upsilCartIsUpdating` previene cascade-loop (entrambi gli observer possono attivarsi in rapida successione a ogni ATC).

### 7.6 Footer `/cart` — Fallback Minimale

`sections/main-cart-footer.liquid` è stato riscritto con classi Upsil e logica promo 3×2 server-side:

```liquid
{%- assign missing_items = 3 | minus: cart.item_count -%}
{%- if cart.item_count >= 3 -%}
  <p class="upsil-cart-promo-active">✦ Promo 3×2 attivata</p>
{%- else -%}
  <p class="upsil-cart-promo-hint">
    Aggiungi {{ missing_items }} prodotto{%- if missing_items > 1 -%}i{%- endif -%}
    per la spedizione express gratuita.
  </p>
{%- endif -%}
```

> **Hotfix:** Il Liquid originale aveva un errore sintattico `3 | minus: cart.item_count > 1` (comparazione dentro un filter). Corretto estraendo il calcolo in `assign missing_items = 3 | minus: cart.item_count`.

---

## 8. PLP — Collections Lookbook Ibrido

**File principali:** `sections/main-collection-product-grid.liquid`, `snippets/facets.liquid`, `snippets/card-product.liquid`, `templates/collection.json`, `assets/upsil-custom.css` (Sections 21, 23)

### 8.1 Configurazione Griglia

`templates/collection.json`:

```json
{
  "type": "main-collection-product-grid",
  "settings": {
    "products_per_page": 16,
    "columns_desktop": 4,
    "columns_mobile": "2",
    "image_ratio": "portrait",
    "show_secondary_image": true,
    "filter_type": "drawer",
    "enable_filtering": true,
    "enable_sorting": true,
    "quick_add": "none"
  }
}
```

La griglia usa `grid--4-col-desktop grid--2-col-tablet-down` (classi Dawn native). Il row-gap è aumentato per whitespace luxury:

```css
#product-grid.grid { row-gap: 48px !important; }
@media (max-width: 749px) { #product-grid.grid { row-gap: 36px !important; } }
```

### 8.2 Filter Drawer Off-Canvas — Architettura

La scelta `filter_type: "drawer"` fa sì che Dawn usi `<menu-drawer>` come pannello filtri su **tutti** i breakpoint (non solo mobile). La struttura HTML generata da `snippets/facets.liquid`:

```html
<div class="facets-container facets-container-drawer">
  <menu-drawer class="mobile-facets__wrapper">
    <details class="mobile-facets__disclosure">
      <summary class="mobile-facets__open-wrapper"> <!-- trigger: "Filtra e Ordina" -->
        <span class="mobile-facets__open">...</span>
        <span class="mobile-facets__close"><!-- X --></span>
      </summary>
      <facet-filters-form>
        <form class="mobile-facets">
          <div class="mobile-facets__inner">
            <!-- accordion gruppi filtro (Taglia, Colore...) -->
            <!-- ul.mobile-facets__list per ogni gruppo -->
          </div>
        </form>
      </facet-filters-form>
    </details>
  </menu-drawer>
  <div class="active-facets active-facets-mobile">...</div> <!-- filtri attivi mobile -->
  <facet-filters-form class="facets small-hide">           <!-- sort select desktop -->
    <form id="FacetSortDrawerForm">...</form>
  </facet-filters-form>
  <div class="product-count">...</div>
</div>
```

### 8.3 "Filtra e Ordina" Bar Full-Width

Il container `facets-container-drawer` è trasformato in una **barra separatore orizzontale** tramite CSS responsive:

**Desktop (≥750px):** il container diventa flex-row con il trigger a sinistra, sort form e product count a destra.

```css
@media screen and (min-width: 750px) {
  .facets-container-drawer {
    display: flex !important;
    align-items: center !important;
    border-top: 1px solid rgba(0,0,0,0.08) !important;
    border-bottom: 1px solid rgba(0,0,0,0.08) !important;
    padding: 12px 0 !important;
    margin-bottom: 36px !important;
  }
  .facets-container-drawer .mobile-facets__wrapper { flex: 1 1 auto !important; }
  .facets-container-drawer > .facets { flex: none !important; }
  .facets-container-drawer > .product-count { flex: none !important; }
}
```

**Mobile (<750px):** la `<summary>` (`.mobile-facets__open-wrapper`) porta i bordi direttamente.

Il trigger `.mobile-facets__open` perde il box button e diventa testo puro:

```css
.mobile-facets__open {
  border: none !important;
  background: none !important;
  padding: 0 !important;
  font-size: 10px !important;
  font-weight: 600 !important;
  letter-spacing: 0.18em !important;
  text-transform: uppercase !important;
}
```

### 8.4 Text-Pills per Filtri Taglia

**Struttura HTML del drawer** per filtri di tipo `list` (taglie, fit, ecc.):

```html
<ul class="facets-layout facets-layout-list mobile-facets__list">
  <li class="mobile-facets__item">
    <label class="facets__label mobile-facets__label [active] [disabled]">
      <input class="mobile-facets__checkbox" type="checkbox" checked/disabled>
      <span class="mobile-facets__highlight"></span>   <!-- square icon -->
      <!-- square.svg + icon-checkmark.svg (inline) -->
      <span class="facet-checkbox__text">M (3)</span>
    </label>
  </li>
</ul>
```

**La label ha classe `.active` quando il valore è selezionato** (Liquid: `{% if value.active %} active{% endif %}`).

CSS per la trasformazione in pill:

```css
/* Nascondi tutto il chrome Dawn */
.mobile-facets__checkbox { appearance: none; position: absolute; width: 0; height: 0; opacity: 0; }
.mobile-facets__highlight { display: none !important; }
.mobile-facets__label > svg { display: none !important; }

/* Label → pill quadrata */
.mobile-facets__label {
  display: inline-flex !important;
  padding: 7px 14px !important;
  border: 1px solid #d8d8d8 !important;
  border-radius: 0 !important;
  font-size: 11px !important;
  cursor: pointer !important;
  transition: border-color 0.15s !important;
}
.mobile-facets__label:hover { border-color: var(--upsil-text) !important; }
.mobile-facets__label.active { border-color: var(--upsil-accent) !important; font-weight: 600 !important; }
.mobile-facets__label.disabled { opacity: 0.38 !important; pointer-events: none !important; }
```

### 8.5 Swatch Circolari per Filtri Colore

Dawn renderizza i filtri colore tramite `snippets/swatch-input.liquid` → `snippets/swatch.liquid`:

```html
<!-- Struttura generata -->
<span class="swatch-input-wrapper">
  <input class="swatch-input__input" type="checkbox" id="..." checked>
  <label class="swatch-input__label" for="...">
    <span class="swatch" style="--swatch--background: rgb(200, 50, 50)"></span>
  </label>
</span>
```

CSS per l'anello-ring gold su selezione (`input` e `label` sono adiacenti → `+` selector funziona):

```css
/* Input: accessibile ma invisibile */
.swatch-input__input {
  position: absolute !important; clip: rect(0 0 0 0) !important;
  width: 1px !important; height: 1px !important;
}

/* Label = anello esterno con padding-ring */
.swatch-input__label {
  width: 36px !important; height: 36px !important;
  border-radius: 50% !important;
  border: 2px solid transparent !important;
  padding: 3px !important;
  transition: border-color 0.18s !important;
}

/* Cerchio colorato interno */
.swatch-input__label .swatch {
  display: block !important; width: 100% !important; height: 100% !important;
  border-radius: 50% !important;
  background: var(--swatch--background) !important;
  border: 1px solid rgba(0,0,0,0.07) !important;
}

/* Selezionato → ring gold */
.swatch-input__input:checked + .swatch-input__label { border-color: var(--upsil-accent) !important; }

/* Non disponibile → diagonale */
.swatch--unavailable { background: #eeeeee !important; position: relative !important; overflow: hidden !important; }
.swatch--unavailable::after {
  content: '' !important; position: absolute !important;
  top: 50%; left: -10% !important; width: 120% !important; height: 1px !important;
  background: rgba(0,0,0,0.22) !important;
  transform: translateY(-50%) rotate(-45deg) !important;
}
```

### 8.6 AJAX Overlay Frosted Glass

Dawn mostra un `.loading-overlay` durante il re-render AJAX dopo l'applicazione dei filtri. Override per estetica luxury:

```css
.loading-overlay {
  background: rgba(255,255,255,0.6) !important;
  backdrop-filter: blur(2px) !important;
}
.loading-overlay.gradient { background-image: none !important; }
.spinner { stroke: var(--upsil-accent) !important; }
```

### 8.7 QuickShop Engine sul PLP

Il QuickShop Upsil è iniettato tramite Liquid nel markup di ogni card (`snippets/card-product.liquid`) e gestito in `assets/upsil-custom.js`.

**Single-variant:** click sul `.upsil-qs-btn--single` → ATC immediato via `upsilAddToCart()` → apertura drawer.

**Multi-variant:** card con `.qs-active` mostra il tray di selezione variante (`.upsil-qs-tray`). I pulsanti variante chiamano `upsilAddToCart()` con il rispettivo variant ID.

**AJAX maintenance:** il listener è delegato su `document.addEventListener('click', ...)` — sopravvive al re-render AJAX di `#ProductGridContainer` da parte di `facets.js` senza necessità di reinizializzazione.

**Apertura automatica del drawer dopo ATC:**

```javascript
customElements.whenDefined('cart-drawer').then(function () {
  var drawer = document.querySelector('cart-drawer');
  if (drawer && typeof drawer.open === 'function') drawer.open();
});
```

---

## 9. Homepage — Sezioni Custom

**File:** `templates/index.json` (ordine sezioni), sezioni `upsil-*.liquid`

### Funnel Homepage

```
1. upsil-hero           — Hero fullscreen con overlay 18%, badge FOMO, CTA
2. upsil-promo-table    — Tabella confronto 1×2 (singolo vs 3×2)
3. upsil-services-strip — 5 benefit icon (SVG stroke, 20×20px)
4. featured-collection  — Griglia Dawn nativa 4 col (portrait, no quick-add)
5. upsil-brand-story    — Editorial text + immagine lifestyle
6. upsil-benefits       — 3 benefit card (SVG 32×32px + testo)
7. upsil-testimonials   — Quote magazine (CSS scroll-snap, nessuna stella)
8. upsil-editorial-grid — 2×2 image grid con overlay testo (rgba 15%)
9. upsil-newsletter     — Form iscrizione minimal
```

### Hero Overlay

L'immagine hero ha un double overlay via `::before` e `::after`:

```css
.upsil-hero::before {
  content: ''; position: absolute; inset: 0;
  background: rgba(0,0,0,0.18);  /* strato base uniforme */
  z-index: 1;
}
.upsil-hero::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(to top, rgba(0,0,0,0.35) 0%, transparent 60%);
  z-index: 2;
}
.upsil-hero-content { z-index: 3; }
```

### SVG Icons — Fix Dimensioni

Dawn inline-SVG senza attributi `width`/`height` espliciti: il browser applica il default 300×150px. Soluzione in `upsil-benefits.liquid` e `upsil-services-strip.liquid`:

```html
<!-- Attributi width/height espliciti sull'elemento SVG -->
<svg width="32" height="32" viewBox="0 0 24 24" fill="none" ...>
```

Con doppio fix CSS:

```css
.upsil-benefit-icon { width: 32px; height: 32px; overflow: hidden; display: flex; }
.upsil-benefit-icon svg { width: 32px !important; max-width: 32px !important;
                          height: 32px !important; max-height: 32px !important; }
```

---

## 10. JavaScript Architecture: `upsil-custom.js`

**Paradigma:** IIFE (`(function() { 'use strict'; ... })()`), ES5 compatibile, zero dipendenze esterne.

### 10.1 Funzioni Utility

| Funzione | Scopo |
|---|---|
| `upsilEsc(str)` | Escape HTML per prevenire XSS in `innerHTML` dinamico |
| `upsilPickRandom(source, n)` | Fisher-Yates parziale: estrae n elementi senza bias in O(n) |
| `upsilAddToCart(variantId, onSuccess, onError)` | Unica porta `/cart/add.js` — evita fetch duplicati |
| `upsilSyncCart()` | Fetch `/cart.js`, aggiorna bubble count + progress bar + promo banner |
| `upsilUpdateProgressBar(count)` | Aggiorna barra 3×2 via lookup PROGRESS_STATES |
| `upsilUpdatePromoBanner(count)` | Show/hide banner promo attivata |
| `upsilRenderCrossSell()` | Render HTML cross-sell grid (filtrato + randomizzato) |

### 10.2 Event Delegation

Tutti i click handler sono attaccati su `document` (non sui singoli elementi), garantendo che sopravvivano al re-render AJAX di Dawn:

```javascript
document.addEventListener('click', function (e) {
  var btn = e.target.closest('.upsil-qs-btn');
  if (!btn || btn.disabled) return;
  // ...
});
```

### 10.3 Flag Anti-Loop

```javascript
var upsilCartIsUpdating = false;

function upsilSyncCart() {
  if (upsilCartIsUpdating) return;
  upsilCartIsUpdating = true;
  fetch('/cart.js', ...)
    .then(function () { /* aggiornamenti */ })
    .then(function () { upsilCartIsUpdating = false; }); // "finally" ES5
}
```

Previene cascade: `MutationObserver` su `cart-drawer.class` e su `#CartDrawer-LiveRegionText[aria-hidden]` possono attivarsi in rapida successione a ogni ATC.

### 10.4 Fallback Evento Dawn

```javascript
document.addEventListener('cart:update', function () {
  if (!upsilCartIsUpdating) upsilSyncCart();
});
```

Dawn emette `cart:update` come custom event su alcuni path — il listener è un fallback robusto.

---

## 11. Indice dei File Modificati

### File Creati da Zero (Upsil Custom)

| File | Descrizione |
|---|---|
| `assets/upsil-custom.css` | Brand CSS, 23 sezioni, ~2300 righe |
| `assets/upsil-custom.js` | Cart engine, QuickShop, Sticky ATC, Cross-Sell, Urgency Nudge |
| `snippets/upsil-logo.liquid` | SVG logo animato, classe `.upsil-svg` per CSS filter |
| `sections/upsil-hero.liquid` | Hero fullscreen con overlay doppio, badge FOMO |
| `sections/upsil-promo-table.liquid` | Tabella comparativa promo 3×2 |
| `sections/upsil-services-strip.liquid` | Strip 5 benefit (SVG 20px stroke) |
| `sections/upsil-brand-story.liquid` | Sezione editoriale brand |
| `sections/upsil-benefits.liquid` | 3 benefit card (SVG 32px stroke) |
| `sections/upsil-testimonials.liquid` | Quote magazine con scroll-snap |
| `sections/upsil-editorial-grid.liquid` | Grid 2×2 overlay lifestyle |
| `sections/upsil-newsletter.liquid` | Form iscrizione newsletter |

### File Dawn Modificati

| File | Modifica |
|---|---|
| `layout/theme.liquid` | Variabili CSS inline, `template-{{ request.page_type }}` su body, render cart-drawer |
| `sections/main-product.liquid` | Urgency nudge (Liquid + JS data), Sticky ATC bar HTML, `window.upsilProductVariants` |
| `sections/main-cart-footer.liquid` | Rewrite completo layout + logica promo 3×2 (hotfix Liquid syntax `assign missing_items`) |
| `snippets/cart-drawer.liquid` | Injection: progress bar 1px, promo banner, cross-sell grid |
| `snippets/card-product.liquid` | Classi `upsil-badge--soldout` e `upsil-badge--sale` |
| `sections/upsil-benefits.liquid` | `width="32" height="32"` su tutti i 6 SVG (fix browser default 300×150px) |
| `sections/upsil-services-strip.liquid` | `width="20" height="20"` su tutti i 6 SVG |
| `templates/index.json` | Ordine sezioni funnel homepage + settings |
| `templates/collection.json` | `filter_type: drawer`, `columns_desktop: 4`, `image_ratio: portrait`, `quick_add: none` |

### Struttura CSS: `upsil-custom.css`

| Section | Area |
|---|---|
| 1 | Dawn Variable Overrides |
| 2 | Tipografia Globale |
| 3 | Hero (Dawn banner native override) |
| 4 | Hero Custom (upsil-hero.liquid) |
| 5–7 | (Varie sezioni homepage) |
| 8 | Benefits Section |
| 9 | Cart Engine — Barra Progresso |
| 10 | Cart Engine — Banner Promo 3×2 |
| 11 | Cart Engine — Cross-Sell |
| 12–19 | (Varie sezioni: footer, newsletter, etc.) |
| 20 | Cart Page Fallback |
| 21 | PLP Lookbook — Grid + QuickShop + Filter Drawer |
| 22 | Header Trasparente + Sticky + Menu Mobile Full-Screen |
| 23 | PLP Filter Bar + Mobile-Facets Pills + Swatch Circolari |

---

## Note per i Futuri Sviluppatori

### Non modificare i file Dawn base

Tutti gli override sono in `upsil-custom.css` e `upsil-custom.js`. I file Dawn nativi (es. `component-card.css`, `section-main-product.css`) **non sono stati toccati** — aggiornare Dawn alla versione successiva non romperà il brand.

### Aggiungere nuove sezioni

1. Creare `sections/upsil-NOME.liquid` con schema Shopify OS 2.0
2. Aggiungere i CSS in una nuova sezione numerata di `upsil-custom.css`
3. Aggiungere al `templates/index.json` nell'ordine desiderato

### Promo 3×2 — Logica Distribuita

La promo 3×2 ha logica in **tre posti distinti**:

| Dove | Tipo | Dettaglio |
|---|---|---|
| `upsil-custom.js` → `PROGRESS_STATES` | Client-side | Progress bar nel drawer |
| `snippets/cart-drawer.liquid` | HTML statico | Banner promo attivata nel drawer |
| `sections/main-cart-footer.liquid` | Server-side Liquid | Footer pagina /cart |

Se la soglia cambia (da 3 a X prodotti), aggiornare tutti e tre.

### Sticky Header — Requisiti Theme Editor

Per il corretto funzionamento dell'header trasparente, in **Theme Editor → Header → Sticky header** deve essere selezionato `"Always"`. Dawn gestisce `scrolled-past-header` solo con questa impostazione attiva.

---

*Documento generato il 18 maggio 2026 — Upsil Dawn 15.4.1 Rebuild*
