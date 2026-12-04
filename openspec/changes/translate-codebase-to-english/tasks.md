# Tasks

## 1. Safety net

- [ ] 1.1 Capture the current save format as a fixture: export one workbench from local storage with every object type, non-default options and filled scenes, plus one share link, into `openspec/changes/translate-codebase-to-english/fixtures/` (verify: the fixture loads in the current app and reproduces the workbench).

## 2. Core modules

- [ ] 2.1 Rename and translate `music.js` (scales, clock, helpers) and update its importers (verify: app loads with no console errors, key and scale selectors work).
- [ ] 2.2 Rename and translate `draw.js` and `audio.js` (`Engine`, `Channel`, timbre ids) (verify: every timbre still sounds from a note's options).
- [ ] 2.3 Rename `bancada.js` to `workbench.js` with English names for sides and parameters (verify: link labels still appear and modulators still change their source).
- [ ] 2.4 Rename `laco.js` to `loop.js` (`GestureLoop`) (verify: record a two bar loop and hear it replay on the beat).

## 3. Objects

- [ ] 3.1 Rename the object base class protocol (`down/move/up`, `update`, `draw`, `value`, `data`, `state/restore`, `options`, `serialize`, `role`) in `objects/base.js` and the workbench (verify: objects can still be moved by the grip and put back in the drawer).
- [ ] 3.2 Rename `fontes.js` to `sources.js` with `Note`, `Sequencer`, `PluckedString` (avoids shadowing the global `String`), `Collision`, translating fields and comments (verify: play each source, including sequencer start on the beat, string pluck and bridge, collision rubbing).
- [ ] 3.3 Rename `moduladores.js` to `modulators.js` with `Slider`, `Spring`, `Wheel`, `Thermal`, `Goo` (verify: each modulator moves its linked parameter).

## 4. App shell, storage and migration

- [ ] 4.1 Translate `main.js`, `ui.js`, element ids in `index.html` and class names in `css/style.css`, keeping visible text in Portuguese (verify: drawer, popover, help, scenes, loop and record buttons all work).
- [ ] 4.2 Implement `migrateSave` and the `v2` storage key with `v1` fallback in `storage.js` (verify: the fixture from 1.1, loaded through local storage and through its link, reproduces the same workbench field by field).
- [ ] 4.3 Rename the debug flag to `?debug` (verify: `window.tocada` exists only with the flag).
- [ ] 4.4 Grep the code for leftover Portuguese identifiers and comments (verify: only visible interface strings remain in Portuguese).

## 5. Documentation and full check

- [ ] 5.1 Update README (structure, mapping table, debug flag), CONTRIBUTING and `openspec/config.yaml` to the new names, and add a glossary of Tocada's vocabulary (verify: every path and name cited exists).
- [ ] 5.2 Play through the whole workbench in Chrome and on a touch device if available: every object, drawer, popover, loop, scenes, link, record, keyboard shortcuts (verify: no console errors and no difference in feel or sound from before).

## Workflow follow-up

- Archive with `openspec archive translate-codebase-to-english` after merge (no spec changes to apply).
