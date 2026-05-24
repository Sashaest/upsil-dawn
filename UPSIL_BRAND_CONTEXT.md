# UpSil — Brand & Design Context

## Brand Identity

**UpSil** è un e-commerce luxury di athletic wear e leggings. Il brand occupa uno spazio preciso: la performance non esclude la raffinatezza. Ogni scelta visiva deve comunicare qualità senza gridarlo, esclusività senza freddezza.

---

## Principi di Design

### 1. Premium senza genericità
Nessun componente deve sembrare un template. Ogni sezione, ogni dettaglio UI deve essere pensato per UpSil e soltanto per UpSil. Se un elemento sembra estratto da uno starter kit, va ridisegnato.

### 2. Asimmetria come linguaggio
L'asimmetria non è decorazione: è struttura. Layout che tagliano lo spazio in modo inaspettato, testi che non si allineano dove ci si aspetterebbe, immagini che escono dal loro contenitore. L'asse centrale è un punto di partenza, non una gabbia.

### 3. Contrasti netti, mai banali
- Colori: toni profondi (midnight, grafite, ecru, champagne) contro accenti cromatici ad alto impatto — mai pastelli, mai sfumature indefinite.
- Peso tipografico: titoli molto pesanti accanto a body text leggero e spaziato. Lo scontro tra i pesi è intenzionale.
- Spazio: il vuoto è contenuto, non assenza. Dense zone di informazione alternate a respiri ariosi.

### 4. Fluid Typography
La tipografia scala proporzionalmente con la viewport usando `clamp()`. Non esistono breakpoint fissi per le dimensioni del testo: il type cresce e si restringe in modo fluido.

```css
/* Pattern base */
font-size: clamp(min, preferred-vw, max);

/* Esempio heading hero */
font-size: clamp(3.2rem, 8vw + 1rem, 9rem);

/* Esempio body */
font-size: clamp(0.9rem, 1.2vw + 0.5rem, 1.1rem);
```

---

## Token di Stile

### Palette
```
--upsil-black:       #0A0A0A
--upsil-graphite:    #1C1C1E
--upsil-warm-white:  #F5F0EB
--upsil-ecru:        #E8E0D5
--upsil-champagne:   #C9A96E
--upsil-accent:      #D4FF4A   /* accent primario — elettrico, usare con parsimonia */
--upsil-accent-alt:  #FF3D5A   /* per urgency / sale — mai decorativo */
```

### Tipografia
- **Display / Hero**: font ultra-condensed o wide, peso 800–900. Carattere con personalità — non Helvetica, non Inter. Letter-spacing titoli: `-0.02em`.
- **Body**: weight 300–400, letter-spacing `+0.02em`, line-height 1.8. **Scala minima body: `clamp(1.25rem, 1.4vw + 0.5rem, 1.45rem)`.** Nessun testo scende sotto i 14px reali su mobile.
- **Labels / Tags**: all-caps, tracking `0.15em`, peso 500.
- **Prezzi / CTA**: peso 700, nessun abbellimento — chiarezza assoluta.

### Spaziatura
Il sistema di spacing segue una scala non-lineare che enfatizza i salti estremi:
- micro: 0.25rem
- xs: 0.5rem
- sm: 1rem
- md: 2rem
- lg: 4rem
- xl: 8rem
- 2xl: 14rem (per sezioni hero e whitespace strutturale)

### Border & Radii
- Angoli netti di default (0px o max 2px) per dare rigore luxury.
- Usare `border-radius` generoso SOLO su elementi pill/badge e mai su card prodotto o contenitori principali.

---

## Linee Guida UI

### Priorità alla specificità naturale e approccio Mobile-First

Il CSS di UpSil segue un approccio **Mobile-First**: gli stili base si applicano a mobile, le media query usano `min-width` per estendere al desktop. Mai usare `max-width` come punto di partenza.

Per battere gli stili di Dawn senza `!important`, si aumenta la specificità tramite:
- Classi del body come namespace: `.template-index`, `.template-product`, `.template-collection`
- Custom element come namespace: `header-drawer`, `product-form`
- Concatenazione di classi: `.menu-drawer.gradient`, `.swatch-input__label.swatch-input__label`
- Selettori ID dove disponibili: `#product-grid`, `#FacetSortDrawerForm`

`!important` è ammesso **solo** per sovrascrivere stili inline iniettati da JavaScript Shopify (es. `position: fixed !important` su header).

### Cosa fare
- Usare CSS Grid con colonne asimmetriche: **obbligatorio `7+5` o `8+4` per ogni sezione nuova o modificata.** Layout `6+6` (50/50) è vietato.
- Clip-path e skew per creare sezioni con bordi obliqui al posto dei rettangoli standard.
- Mix-blend-mode per sovrapporre testo su immagini senza overlay opachi banali.
- Animazioni basate su `transform` e `opacity` — mai `top/left`, mai layout-triggering.
- Parallax leggero sugli hero (max ±10% di movimento).
- Hover states con transizioni lente (0.4s–0.6s ease) che comunicano qualità, non reattività.

### Cosa evitare assolutamente
- Card prodotto con bordo + shadow + border-radius arrotondato (pattern Bootstrap/Tailwind generico).
- Caroselli con frecce laterali stile "slider comune".
- Button con `border-radius: 9999px` (pill) come CTA principale.
- `#FFF`, `#FFFFFF`, `white` come sfondo — usare **sempre** `--upsil-warm-white` o `--upsil-ecru`. Nessuna eccezione.
- Layout `50/50` o centratura standard (es. `margin: 0 auto; text-align: center`) come default di sezione. Usare sempre griglie asimmetriche.
- Sezioni con padding uniforme su tutti e quattro i lati — sempre asimmetrico (top ≠ bottom, left ≠ right).
- Font stack system (Arial, sans-serif) su qualunque testo visibile.
- Icone di libreria generiche (Material Icons, FontAwesome) — preferire SVG custom minimali.
- `!important` come soluzione di default — usare specificità naturale. Mai `!important` per scopi decorativi o di layout.

---

## Griglia Layout

```
Desktop (≥1200px):  12 colonne, gutter 24px, margin 64px
Tablet  (768-1199): 8 colonne,  gutter 16px, margin 32px
Mobile  (<768px):   4 colonne,  gutter 12px, margin 16px
```

Il layout NON deve essere simmetrico a 6+6 colonne su desktop. Le sezioni standard usano combinazioni come:
- `7 + 5` (immagine dominante + contenuto)
- `4 + 8` (testo + immagine wide)
- `full-bleed` con testo sovrapposto e posizionamento assoluto

---

## Componenti Shopify — Override Principali

Questo progetto è basato sul tema **Dawn** di Shopify. Tutti gli stili generici di Dawn vengono sovrascritti o rimossi. La filosofia è: Dawn come scheletro funzionale, UpSil come identità visiva completa.

### File di override
- `assets/upsil-base.css` — reset e token
- `assets/upsil-components.css` — override componenti Dawn
- `assets/upsil-typography.css` — fluid type scale
- `assets/upsil-layout.css` — griglia e spaziatura asimmetrica

### Naming Convention
Classi custom con prefisso `upsil-`:
```html
<div class="upsil-hero upsil-hero--split">
  <div class="upsil-hero__visual">...</div>
  <div class="upsil-hero__content">...</div>
</div>
```

---

## Tono di Comunicazione (Copy)

- Frasi brevi, quasi telegrafiche nei headline.
- Nessuna promessa generica ("qualità superiore", "il meglio per te").
- Linguaggio sensibile: texture, sensazioni, movimento.
- Inglese per headline ed etichette; italiano per copy descrittivo (sito multilingua).
- CTA: azione diretta e non ansiogena — "Scopri", "Indossa", "Esplora" — mai "Acquista Ora!" con punto esclamativo.

---

## Performance & Accessibilità

- LCP target: < 2.0s su mobile 4G (immagini hero in `webp`, `loading="eager"`, `fetchpriority="high"`).
- Contrasto colore: WCAG AA minimo su tutto il testo — verificare sempre champagne su graphite.
- `prefers-reduced-motion`: tutte le animazioni devono avere un fallback statico.
- Font loading: `font-display: swap` con subset unicode ridotto.

---

## Agente AI — Istruzioni Operative

Quando lavori su questo progetto:

1. **Non usare componenti generici** — ogni elemento deve essere costruito o pesantemente customizzato per UpSil.
2. **Controlla sempre la fluid typography** — usa `clamp()`, mai valori fissi su heading e display.
3. **Rispetta la palette** — nessun colore fuori dai token definiti sopra senza approvazione esplicita.
4. **Asimmetria by default** — se una sezione appare centrata e simmetrica, chiediti se è una scelta deliberata o una pigrizia di layout.
5. **Nessun commento ridondante nel CSS** — il codice deve essere leggibile senza spiegazioni banali.
6. **Override Dawn, non aggirarlo** — capire cosa fa un componente Dawn prima di sovrascriverlo; non duplicare JS inutilmente.
7. **Mobile-first sul comportamento, desktop-first sul design** — il design di riferimento è desktop, ma il codice parte da mobile.
