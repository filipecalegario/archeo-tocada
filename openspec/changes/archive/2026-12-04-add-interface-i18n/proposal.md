# Proposal

## Why

Tocada is now public and meant to reach people and contributors outside Brazil, but every word on screen is in Portuguese: object names, hints, options, the wake overlay, the help notes, messages and button labels. Someone who does not read Portuguese can still poke at the objects, but loses the hints that make the deeper gestures discoverable (pulling the string, the side rule of the links, the loop). Translating the interface, and making it easy to add more languages, opens the instrument to everyone while keeping its Brazilian origin visible in the Portuguese version.

## What Changes

- Every visible text in the interface (top bar, drawer, object names, option groups and values, hints, help annotations and diagram, link labels, wake overlay, empty workbench hint, messages, button titles and accessible labels) comes from a translation table instead of being written in the code.
- Two languages at launch: English and Portuguese (Brazil). English is the fallback for any missing text.
- On first visit the language follows the browser: Portuguese when the browser prefers Portuguese, English otherwise.
- A compact language switch in the top bar changes the language instantly, without reloading or interrupting sound, and the choice is remembered on the device.
- The page's language attribute follows the active language, so screen readers and the browser use the right voice and hyphenation.
- Each language has its own voice for object names: English uses plain descriptive names (sequencer, goo), Portuguese keeps the original poetic names (esteira, gosma).
- A contributor can add a language by adding one translation file and registering it, documented in CONTRIBUTING.
- Shared links and saved workbenches stay language neutral: opening a link shows the workbench in the viewer's own language.

How it affects playing: nothing about sound, timing or gestures changes. Discoverability improves for non Portuguese speakers, and switching language mid session does not stop the music, so a workshop leader can flip languages for a mixed group.

Out of scope: right to left languages, translating the README and specs (already English), translating note names (letter names stay in both languages), and languages other than English and Portuguese.

## Capabilities

### New Capabilities

- `localization`: which languages the interface offers, how the language is chosen, switched and remembered, fallback for missing text, and how new languages are added.

### Modified Capabilities

None. Existing capabilities keep their requirements; their visible text simply becomes localized under the new capability.

## Impact

- `index.html` and `css/style.css`: top bar gains the language switch; static labels get filled from translations.
- `js/main.js`, `js/ui.js` and every object module: literals move to translation keys; canvas text is drawn from the active table.
- New translation modules under `js/i18n/`.
- CONTRIBUTING gains a "Add a language" section.
- Depends on `translate-codebase-to-english` being applied first, so translation keys are added to English named code.
