# Design

## Context

After `translate-codebase-to-english`, the code has English identifiers but visible text is still Portuguese literals spread over `index.html`, `main.js`, `ui.js` and each object class (display names, hints, option labels, canvas annotations). The workbench is redrawn every animation frame, while DOM parts (top bar, drawer, popover) are built once and updated on events. No build step and no dependencies are allowed. Requirements are in `specs/localization/spec.md`.

## Goals / Non-Goals

**Goals:**
- One place per language holding every visible text.
- Instant switching that never touches the audio graph.
- Adding a language is a single file plus one registration line.

**Non-Goals:**
- Number, date or plural libraries beyond what two to three languages need.
- Loading translations over the network on demand (files are small; all ship with the page).

## Decisions

### Translation tables as ES modules

`js/i18n/en.js` and `js/i18n/pt-BR.js` each export a flat object of dotted keys (`object.sequencer.name`, `object.sequencer.hint`, `option.timbre`, `link.pitch`, `bar.loop.playing`, `message.linkCopied`). Values are strings or small functions for interpolation and plurals, for example `loopBars: (n) => n === 1 ? '1 bar loop' : `${n} bar loop``. `js/i18n/index.js` registers the languages with their native names, keeps the active one, and exports `t(key, ...args)` that falls back to English and finally to the key itself in development.

Alternative considered: JSON files fetched at startup. Rejected: functions are needed for plurals and interpolation, and an extra fetch delays first paint for no gain at this size.

### Objects ask for text by key

Object classes stop holding display strings. They expose keys (`static key = 'sequencer'`) and options return label keys instead of labels; the popover, drawer, help overlay and link labels call `t()` when they render. Canvas text is drawn through `t()` every frame, so it changes on the next frame after switching.

### Switching

Changing language sets the active table, updates `document.documentElement.lang`, rebuilds the drawer (labels and titles), refreshes the top bar labels and the open popover if any, and stores the choice in local storage under its own key (`archeo-tocada:lang`), separate from the workbench save so saves and links stay language neutral. Nothing in the audio engine, the clock or the objects' state is touched.

Initial choice: the remembered value if present; otherwise the first entry of `navigator.languages` whose primary subtag matches an available language (`pt` maps to `pt-BR`); otherwise English.

### The switch control

A compact select in the top bar, styled like the existing key and scale selects, listing languages by native name (English, Português). A select scales to future languages better than a two state toggle and is keyboard and screen reader friendly with no extra work.

### Static HTML text

`index.html` keeps English text as a no-JavaScript default and marks translatable elements with `data-i18n` (text) and `data-i18n-title` / `data-i18n-label` (attributes); a small function fills them on start and on every switch.

## Risks / Trade-offs

- [A literal is missed and stays Portuguese in English mode] → grep for Portuguese characters and common words in `js/` after the change, and review the English interface with help on, a popover open for every object type, and every message triggered.
- [English text is longer and overflows drawn labels or the top bar] → check the narrowest supported width in both languages; let link labels and hint boxes size to their text (the help layout already measures text).
- [Function values in tables are less friendly for translators] → keep functions to plurals and interpolation only, and document the pattern in CONTRIBUTING with an example.
