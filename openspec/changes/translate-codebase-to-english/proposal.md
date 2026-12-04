# Proposal

## Why

The repository is now public and aimed at international contributors, but the code is written in Portuguese: file names (`bancada.js`, `laco.js`, `fontes.js`), classes (`Bancada`, `Esteira`, `Gosma`), methods (`baixo`, `mover`, `cima`, `desenhar`), data keys and comments. A contributor who does not read Portuguese cannot follow the code, and the interface translation planned next (`add-interface-i18n`) would otherwise be built on top of names that only Portuguese speakers understand. Doing the rename first, as a pure refactor, keeps the i18n change small and reviewable.

## What Changes

- Rename modules, classes, functions, methods, variables and object fields to English (for example `bancada.js` to `workbench.js`, `Esteira` to `Sequencer`, `laco.js` to `loop.js`, `baixo/mover/cima` to `down/move/up`, `desenhar` to `draw`).
- Translate every code comment and internal message to English.
- Rename the object type ids, option values and keys of the saved format to English (for example `esteira` to `sequencer`, `grau` to `degree`, timbre `sino` to `bell`, scale `menor pentatônica` to `minor pentatonic`).
- Add a loader that migrates the old Portuguese saved format, so workbenches already in local storage and share links created before this change still open unchanged.
- Rename the local storage key to a new version, reading the old key once as a fallback.
- Rename the debug flag from `?depurar` to `?debug`.
- Update README, CONTRIBUTING and the project context to the new names, and add a short glossary of Tocada's vocabulary (workbench, source, modulator, link, grip, drawer, scene, loop).
- Visible interface text is NOT translated here: it stays in Portuguese until `add-interface-i18n` introduces translations.

Playing behavior does not change: every object, gesture, sound, timing and visual stays the same.

Out of scope: translating the interface text, new features, restructuring modules beyond renaming, and the `legacy/` reference material (not part of the repository).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a refactor with no change in observable behavior, so the change sets `skip_specs: true`. Compatibility of existing saved workbenches and links is preserved by migration and is checked in the tasks.

## Impact

- Every file under `js/`, plus `index.html` (element ids and module path) and `css/style.css` (class names and ids).
- The saved data format (local storage and share links) gets English keys and a migration path from the Portuguese format.
- README, CONTRIBUTING, `openspec/config.yaml` and the baseline specs where they cite code names (the README mapping table from 2014 files to modules).
- No new dependencies. No change to deployment.
