# Tasks

## 1. Translation infrastructure

- [x] 1.1 Add `js/i18n/index.js` with language registry, active language, `t(key, ...args)` with English fallback, initial choice from local storage or `navigator.languages`, and `setLanguage` that updates `document.documentElement.lang` and notifies listeners (verify: in the console, switching changes `t()` results and the `lang` attribute; a missing key returns English).
- [x] 1.2 Create `js/i18n/en.js` and `js/i18n/pt-BR.js` with every visible text, Portuguese taken from the current literals and English written fresh (verify: both files export the same set of keys, checked by a small console script).

## 2. Move text to keys

- [x] 2.1 Replace literals in `index.html` with `data-i18n` attributes and fill them on start and on switch (verify: top bar labels, titles and accessible labels change with the language).
- [x] 2.2 Replace object display names, hints and option labels with keys, and render them through `t()` in the drawer and popover (verify: drawer and every object's popover read correctly in both languages).
- [x] 2.3 Replace canvas text (link labels, help annotations and diagram, wake overlay, empty workbench hint, sequencer and loop labels) with `t()` (verify: with help on, the whole workbench reads in English and in Portuguese, without overlaps).
- [x] 2.4 Replace messages and dynamic button text (loop state, record, link copied, scenes) with `t()` including plural forms (verify: trigger each message in both languages; a 1 bar and a 2 bar loop are labeled correctly).

## 3. Language switch

- [x] 3.1 Add the language select to the top bar, styled like the key and scale selects, persisted under `archeo-tocada:lang` (verify: switching updates everything instantly, the choice survives a reload, and a German browser profile opens in English).
- [x] 3.2 Check that switching never touches sound (verify: switch language repeatedly while a sequencer and a loop play; no gap, no restart).
- [x] 3.3 Check share links stay language neutral (verify: a link copied in Portuguese opens in English for a browser set to English).

## 4. Documentation and full check

- [x] 4.1 Add an "Add a language" section to CONTRIBUTING with the file pattern, plurals example and registration step, and remove the README note that the interface is Portuguese only (verify: following the section adds a dummy language that appears in the switch, then remove it).
- [x] 4.2 Grep `js/` and `index.html` for leftover Portuguese visible text, and review both languages at the narrowest supported width (verify: no Portuguese in English mode, no clipped labels).

## Workflow follow-up

- Archive with `openspec archive add-interface-i18n` after merge, which adds the `localization` spec to `openspec/specs/`.
