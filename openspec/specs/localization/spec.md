# localization Specification

## Purpose

Localization lets people play Tocada in their own language: it decides which languages the interface offers, how one is chosen and switched, and how contributors add more.

## Requirements

### Requirement: Available languages
The interface SHALL be available in English and in Portuguese (Brazil). Every visible text, including text drawn on the workbench, button titles and accessible labels, SHALL come from the active language.

#### Scenario: Everything translated
- **WHEN** the interface is in English
- **THEN** object names, options, hints, help annotations, link labels, the wake overlay and messages are all in English, with no Portuguese left on screen

### Requirement: Initial language from the browser
On a first visit, with no remembered choice, the interface SHALL use Portuguese when the browser's preferred languages put Portuguese first among the available languages, and English otherwise.

#### Scenario: Portuguese browser
- **WHEN** someone opens Tocada for the first time in a browser set to Brazilian Portuguese
- **THEN** the interface appears in Portuguese

#### Scenario: Other browser language
- **WHEN** someone opens Tocada for the first time in a browser set to German
- **THEN** the interface appears in English

### Requirement: Switching language
A language switch in the top bar SHALL change the interface language immediately, without reloading the page and without interrupting sound, loops or sequencers. The choice SHALL be remembered on the device and used on later visits instead of the browser language. The page's language attribute SHALL match the active language.

#### Scenario: Switch while playing
- **WHEN** a sequencer and a loop are playing and the person switches from Portuguese to English
- **THEN** all text changes to English at once and the music continues without a gap

#### Scenario: Choice remembered
- **WHEN** a person chooses English in a Portuguese browser and reloads the page
- **THEN** the interface is still in English

### Requirement: Fallback for missing text
When the active language lacks a text, the interface SHALL show the English text instead of a blank or an internal key.

#### Scenario: Incomplete translation
- **WHEN** a language is missing the hint for one object
- **THEN** that hint appears in English and everything else stays in the active language

### Requirement: Language neutral saves and links
Saved workbenches and share links SHALL NOT store or impose a language. Opening a link SHALL show the workbench in the viewer's own language.

#### Scenario: Link across languages
- **WHEN** a person using Portuguese copies a link and someone with an English browser opens it
- **THEN** the recipient gets the same workbench, labeled in English

### Requirement: Adding a language
Adding a language SHALL require only a new translation file and its registration, with no change to object or interface code, and the new language SHALL then appear in the switch.

#### Scenario: Community translation
- **WHEN** a contributor adds a Spanish translation file and registers it
- **THEN** Spanish appears as an option in the language switch and missing texts fall back to English
