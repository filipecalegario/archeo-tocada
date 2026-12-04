# Fixtures for the save format migration

`v1-save.json` is a workbench in the original Portuguese save format (`v: 1`), as written to local storage under `archeo-tocada:v1`. It covers every object type, non default options for each (timbres, octaves, media, material, spring constants, wheel friction, sequencer direction and speed), key, scale and tempo, and scenes holding the state of every stateful object.

`v1-link-hash.txt` is the same workbench as a share link fragment, produced with the same deflate-raw and base64url encoding as the app. Open `http://localhost:8765/#` followed by its content.

Both must load after the migration with the same layout, options and scenes as before.
