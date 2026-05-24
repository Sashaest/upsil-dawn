# UpSil - Claude Code System Directives

## 1. Protocollo di Comunicazione (Massimo Risparmio Token)
- **Zero verbosità:** NON generare MAI riassunti testuali, spiegazioni passo-passo, convenevoli o tabelle riepilogative.
- **Esecuzione diretta:** Modifica i file e procedi. Non dirmi cosa stai per fare, fallo e basta.
- **Agenti:** È SEVERAMENTE PROIBITO spawnare sub-agenti (Coder, QA, Manager) a meno che l'utente non scriva esplicitamente "usa il pattern multi-agente". Esegui i task nel thread principale.
- **Output di fine task:** Quando hai terminato un task, rispondi ESCLUSIVAMENTE con la parola "Fatto." e nient'altro.

## 2. Standard Architetturali e di Design (The Luxury Standard)
- **Legge Suprema:** Ogni modifica a file `.liquid`, `.css` o `html` DEVE rispettare rigorosamente le regole definite nel file `.impeccable.md`.
- **Regole d'oro rapide (se non hai letto il file):**
  - **Fluid Typography:** Mai usare `font-size: XXpx`. Usa ESCLUSIVAMENTE `clamp()`.
  - **Colori Brand:** Mai usare `#fff` o `#f8f8f8` per gli sfondi. Usa i token CSS (es. `--upsil-ecru`, `--upsil-champagne`).
  - **Forme:** Nessun `border-radius: 50px` (niente "pillole").
  - **Iconografia:** ASSOLUTAMENTE NESSUNA EMOJI nella UI. Usa solo SVG inline con stile luxury e minimal.
  - **Layout:** Evita la simmetria centrale (es. `text-align: center`). Preferisci layout asimmetrici e allineamenti a sinistra (es. griglie 7+5).

## 3. Stack Tecnologico
- E-commerce basato su Shopify.
- Codice frontend: Liquid, HTML5, CSS (no framework come Tailwind o Bootstrap, usa CSS puro e token custom).