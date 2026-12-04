# Contributing to archeo-tocada

Thanks for your interest. Tocada is an artistic instrument as much as software: the feel of an interaction, its timing and the sound it makes matter as much as the feature itself. Contributions of new objects, timbres, interaction ideas, translations and fixes are all welcome.

## Ground rules

- Plain JavaScript ES modules, HTML and CSS. No build step, no bundler, no npm dependencies, no `package.json`.
- Everything in the interface is drawn in code (Canvas 2D on the workbench, CSS and inline SVG around it). Do not add image or icon files.
- Sound is made with the Web Audio API in the browser.
- Every interaction must work with several fingers at once and with a mouse.
- Keep the design language: amber and graphite extruded blocks, as described in `openspec/config.yaml`.
- Code, comments, commit messages and docs are in English. The glossary in the README maps Tocada's vocabulary to the Portuguese interface.
- Changing the save format? Old saves and share links must keep loading: extend `migrateSave` in `js/storage.js`.
- Writing style: no em or en dashes as punctuation, and no spaced hyphen used as a dash.

## Run it

```sh
python3 -m http.server 8765
```

Open http://localhost:8765 (add `?debug` to inspect state as `window.tocada`). There are no automated tests yet: check your change by playing it in the browser, including on a touch device when you can.

## Plan changes with OpenSpec

We use [OpenSpec](https://github.com/Fission-AI/OpenSpec) so people and coding agents agree on behavior before code is written.

- `openspec/specs/` describes how Tocada behaves today, one folder per capability.
- `openspec/changes/<name>/` holds a proposed change: `proposal.md` (why and what), spec deltas, `design.md` (how) and `tasks.md`.

Install the CLI with `npm install -g @fission-ai/openspec`. It collects anonymous usage statistics by default; to opt out, run `openspec config set telemetry.enabled false` or set `OPENSPEC_TELEMETRY=0` in your shell. Then:

```sh
openspec list            # changes in progress
openspec list --specs    # current capabilities
openspec show <name>     # read a change or spec
openspec validate --all  # check the format
```

For anything beyond a small fix, open a change proposal first (by hand or with the `/openspec-propose` skill in Claude Code and other agents), get feedback in a pull request, then implement its tasks. When the change is merged, archive it with `openspec archive <name>` so the specs stay true.

## Pull requests

- Keep each pull request focused on one change.
- Describe how the change feels to play, not only what it does.
- Commit messages in English, short and in the imperative.
