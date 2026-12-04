# Design

## Context

The code is about 3,300 lines of plain ES modules in 12 files, with no build step and no tests. Names, comments and the saved data format are in Portuguese. Saved workbenches exist in two places outside the code: each visitor's local storage (key `archeo-tocada:v1`) and share links already sent to people (a compressed JSON in the URL fragment). Both carry Portuguese type ids, option values and keys. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- A contributor who reads only English can navigate every module, class, method and comment.
- Existing local storage and share links keep opening exactly as before.
- The rename lands as one reviewable step that changes no behavior.

**Non-Goals:**
- Translating visible interface text (that is `add-interface-i18n`).
- Refactoring structure, splitting files or changing algorithms while renaming.

## Decisions

### Naming map

Files and modules:

| now | after |
|---|---|
| `js/bancada.js` (`Bancada`, `LADOS`) | `js/workbench.js` (`Workbench`, `SIDES`) |
| `js/laco.js` (`Laco`) | `js/loop.js` (`GestureLoop`) |
| `js/audio.js` (`Motor`, `Canal`, `motor`) | `js/audio.js` (`Engine`, `Channel`, `engine`) |
| `js/music.js` (`musica`, `ESCALAS`, `midiDoGrau`, `batidaEm`) | `js/music.js` (`music`, `SCALES`, `midiFromDegree`, `beatAt`) |
| `js/draw.js` (`bloco`, `anotacao`, `setaMao`, `COR`) | `js/draw.js` (`block`, `annotation`, `handArrow`, `COLOR`) |
| `js/storage.js` (`salvarLocal`, `linkDe`, `lerDoLink`) | `js/storage.js` (`saveLocal`, `linkFor`, `readFromLink`) |
| `js/objects/fontes.js` | `js/objects/sources.js` |
| `js/objects/moduladores.js` | `js/objects/modulators.js` |

Object types (class, saved type id): `Nota` note, `Esteira` sequencer, `Corda` string (class `PluckedString`), `Colisao` collision, `Slider` slider, `Mola` spring, `Roleta` wheel, `Termico` thermal, `Gosma` goo.

Object protocol: `baixo/mover/cima` become `down/move/up`, `atualizar` becomes `update`, `desenhar` becomes `draw`, `valor` becomes `value`, `dados` becomes `data`, `estado/restaurar` become `state/restore`, `opcoes` becomes `options`, `serializar` becomes `serialize`, `papel` (`fonte`/`mod`) becomes `role` (`source`/`modulator`).

Saved values: timbres `tocada, sino, corda, sopro, pele` become `tocada, bell, pluck, wind, drum` (`tocada` stays: it is the name of the original sample set; `pluck` avoids confusion with the string object). Media `vácuo, água, mel` become `vacuum, water, honey`; material `aço` becomes `steel`. Scales become `major, minor, dorian, mixolydian, major pentatonic, minor pentatonic, whole tone`. Parameters `volume, altura, espaco, brilho` become `volume, pitch, space, brightness`, and sides `cima, baixo, esq, dir` become `top, bottom, left, right`. Field keys follow the same map (for example `grau` degree, `oitava` octave, `pecas` pieces, `tocando` playing, `ponte` bridge, `visc` medium, `amort` damping, `alcance` range, `atrito` friction, `calor` heat).

Vocabulary that has no good English word for a beginner is explained in a glossary in the README instead of being invented in code.

Alternative considered: keep Portuguese identifiers and translate only comments. Rejected because the user chose English code, and identifiers are what contributors read most.

### Migration of saved data

A single `migrateSave(data)` in `storage.js` runs on everything loaded from local storage or a link. It detects the old format (save version `v: 1`, or a Portuguese type id) and maps type ids, keys and option values through the tables above, then stamps `v: 2`. Unknown keys pass through untouched, so a partial or hand-edited save still loads as much as it can. Scenes are migrated with the same per-object mapping.

The storage key becomes `archeo-tocada:v2`. On first load the app reads `v2`, falls back to `v1`, migrates and saves as `v2`. The old key is left in place, so rolling back the deploy still finds the old data.

Alternative considered: no migration, accept losing saved workbenches. Rejected: share links are already in people's hands and are part of the "leave with ideas" promise.

### Interface strings stay literal for now

Visible Portuguese text stays as string literals in the renamed code (for example an object's display name `esteira` on the `Sequencer` class). This keeps the refactor behavior-neutral and gives `add-interface-i18n` an obvious list of literals to move into translation tables.

### Doing it in one pass, module by module

Rename one module at a time, keep the app loading after each, and use the browser console with `?debug` as the check, since there is no test suite. Element ids and CSS classes are renamed together with the JS that queries them.

## Risks / Trade-offs

- [A missed rename breaks a code path that only runs on a rare gesture] → after the rename, exercise every object, the drawer, the popover, the loop, scenes, link and recording in the browser, and grep for leftover Portuguese identifiers.
- [Migration maps a value wrongly and an old save loads altered] → keep a fixture of the current save format (taken from the running app before the change) and compare the migrated result field by field.
- [Large diff hides an accidental behavior change] → keep renames mechanical and separate from any fix; if a bug is found during the rename, note it and fix it in a separate commit.

## Migration Plan

Deploy is the GitHub Pages push of main. Visitors' saves migrate on their next visit. Rollback is reverting the commit: the old key `archeo-tocada:v1` is still present, and links created before the change were never altered. Links created after the change use the new format and would not open on a rolled back version, which is acceptable.
