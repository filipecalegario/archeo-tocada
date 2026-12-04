# archeo-tocada

A browser revival of **Tocada** (ControladorDinamico, BATEBIT, 2014), an iPad app built with Swift, SpriteKit and AVAudioEngine where you assemble a workbench of sound objects (buttons, sliders, a spring, a wheel, a thermal pad) and play it with many fingers at once. This version runs in the browser with plain HTML, CSS and JavaScript: no build step and no dependencies. Everything is drawn in code; the interface uses no images.

It is part of the **archeo** series, revivals of old projects with current web technology. This one is not a line by line port. The original Tocada left many ideas on paper (sketches from the BATEBIT team), and this version brings them to the workbench: the sequencer belt, the string, the elastic goo, the collision area and the gesture loop.

Live: https://filipecalegario.github.io/archeo-tocada/

The interface speaks English and Portuguese (Brazil). It follows your browser's language on the first visit; the switch at the end of the top bar changes it at any time, without stopping the music.

## Run locally

```sh
python3 -m http.server 8765
```

Then open http://localhost:8765. ES modules do not load from `file://`. Add `?debug` to the URL to expose the internal state as `window.tocada` in the console.

## How to play

Touch anywhere to wake the workbench (browsers only allow audio after a gesture). Every object has a small cube at its top left corner: drag it to move the object, double tap it (or long press it, or right click the object) to open its options. To put an object away, drag it back to the drawer.

Objects come in two families. **Sources** make sound; **modulators** produce a value that changes the sources they touch. As in the original, the side where a modulator touches decides the effect: top changes volume, bottom changes pitch, left changes space (reverb) and right changes brightness (filter). Each link shows up as a small label across the gap between the two objects.

| object | family | origin | how it works |
|---|---|---|---|
| note | source | ButtonSoundObject.swift | one scale degree; the center is loudest; slide your finger to the neighbors |
| sequencer | source | sketches 1 to 3 | 16 step belt; its play button starts it on the next beat; tap to add or remove pieces; the belt has mass, can be scratched and flung, and eases back into time |
| string | source | sketch 4 | pull and release to pluck (Karplus-Strong); the bridge slides, bends the ringing note and settles on a scale fret |
| collision area | source | sketch 6, "collision triangles" | triangles drift in a viscous medium; each vertex is a note of a triad; rubbing agitates them |
| slider | modulator | SliderSoundObject.swift | drag it; the middle is magnetic |
| spring | modulator | SpringSoundObject.swift | pull and release; it keeps vibrating (vibrato under a note by default) |
| wheel | modulator | RouletteSoundObject.swift | spin and release; the center toggles friction |
| thermal | modulator | ThermalSoundObject.swift | touch to heat it; moving the finger heats faster; it cools down by itself |
| goo | modulator | "elastic goo" sketch | stretch it in any direction and let go; it wobbles in two dimensions |

The top bar holds the key and scale, the tempo, the **loop** (records your gestures on the workbench and replays them with ghost fingers; it starts on the beat nearest your first touch and lasts a whole number of 4 beat bars, like the sequencer's cycle), **record** (downloads the workbench's sound as an audio file), **copy link** (the whole workbench travels in the URL) and help, which annotates the objects. The four cubes next to the logo are four **scenes**, the state slots of the original: click an empty one to store, click a filled one to recall, long press to overwrite.

Shortcuts: space starts and stops the sequencers (they enter on the next beat), `L` loops, `1` to `4` recall scenes and `Shift` with `1` to `4` stores them, `?` shows help, `Esc` closes.

## 2014 to 2026

| original | here |
|---|---|
| PlayScene.swift and EditScene.swift | `js/main.js` (one workbench, no separate edit and play modes) and `js/workbench.js` |
| neighbor linking in PlayScene.didMoveToView | `Workbench.link()` and `Workbench.params()` |
| SoundManager.swift, ModulatedSampler.swift, *Modulator.swift | `js/audio.js` (one channel per source: filter, volume, reverb send, pitch per voice) |
| Sampler with 24 AIFF files (C3 to B4) | the `tocada` timbre, the same 24 samples as mono MP3 in `assets/sounds/` |
| SavedStateManager.swift and the 4 SavedStateMenuButton | the scenes in the logo cubes |
| ProjectManager.swift (NSCoding) | `js/storage.js` (localStorage and shareable link) |
| Project.swift, Note and Mode enums | `js/music.js` |
| PNG sprites | `js/draw.js` and each object's `draw()` method |

## Deliberate changes

One workbench, no project, edit and play screens: in the original you had to leave play mode to change the layout, which broke exploration. Here everything is always live and objects move by a grip.

Everything is drawn. The visual language comes from the 2014 logo: amber letters with a graphite extrusion. Every object is an extruded block that sinks into its shadow when pressed and casts a longer shadow when lifted.

More timbres. Besides the original samples (`tocada`), there is `bell` (FM bell), `pluck` (Karplus-Strong string), `wind` (filtered sawtooths that sustain while held) and `drum` (pitched drum), all synthesized with plain Web Audio.

More scales: besides major and minor, dorian, mixolydian, major pentatonic, minor pentatonic and whole tone.

Pitch goes from one octave down to one octave up (the original used ±2 semitones). Modulators that rest in the middle (slider and spring) bend the note up and down; those that rest at zero (wheel, thermal and goo) only raise it. The spring starts with a vibrato range (0.6 semitone each way) and can go to a whole tone, a fifth or an octave in its options.

The brightness filter sweeps from 140 Hz to 19 kHz (the original went from 20 to 820 Hz).

The thermal pad now actually modulates: in the original its quadrants heated up, but the object was never wired to an effect.

The spring, the wheel and the goo use their own integrators instead of SpriteKit physics, with the original constants (spring at 2 Hz with restitution 0.6; wheel with angular friction around 0.2).

A beat clock shared by the whole workbench (`js/music.js`). The sequencer starts stopped and plays only when asked; it waits for the next beat and enters at the matching bar position, so step one always lands on the downbeat. The loop is anchored to the same clock, so sequencer and loop stay together.

The sequencer, the string, the goo, the collision area and the gesture loop did not exist in the app: they come from the 2014 sketches. The original "Treadmill" class was an empty skeleton.

## Structure

```
index.html
css/style.css
js/main.js          workbench, multitouch input, scenes, loop, drawing
js/workbench.js     grid, adjacency, links
js/audio.js         Web Audio engine and timbres
js/music.js         scales and beat clock
js/draw.js          palette and block drawing
js/loop.js          gesture loop
js/storage.js       localStorage and link
js/ui.js            drawer, options, messages
js/i18n/            interface languages and t()
js/objects/         base class, sources.js and modulators.js
assets/sounds/      the 24 original samples
openspec/           specs of current behavior and planned changes
```

The code is in English, and every visible text lives in `js/i18n/` (one file per language). Saves and links made before the rename (format version 1, Portuguese ids) are migrated on load by `migrateSave` in `js/storage.js`.

### Glossary

Tocada has its own vocabulary, kept in the code and the specs:

| term | in the interface (pt-BR) | meaning |
|---|---|---|
| workbench | bancada | the grid where objects live and are played |
| drawer | gaveta | the strip at the bottom that holds objects not in use |
| source | fonte (family "soam") | an object that makes notes and owns an audio channel |
| modulator | modulador (family "mexem") | an object that produces a 0 to 1 value |
| link | solda | a source and a modulator touching; the side decides the parameter |
| grip | alça | the small cube at an object's top left corner, used to move it |
| sequencer, belt | esteira | the 16 step belt with pieces that play under the trigger |
| gesture loop | laço | recorded touches replayed by ghost fingers |
| scene | cena | one of four stored states, shown as the logo cubes |
| waking | acordar | the first touch, which starts audio |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Changes are planned with [OpenSpec](https://github.com/Fission-AI/OpenSpec): `openspec/specs/` describes how Tocada behaves today and `openspec/changes/` holds proposals.

## Credits and license

ControladorDinamico / Tocada: BATEBIT, 2014. Original code by Natália Cabral and Sergio Sette; ideas and sketches by the BATEBIT team. This reconstruction is by Filipe Calegario.

The code is released under the [MIT License](LICENSE). The 24 samples in `assets/sounds/` come from the original Tocada (BATEBIT, 2014).
