# Chessboard for two

A web app: a 3D chessboard with a clock for two people on one device. Plain JavaScript modules, three.js and chess.js in `vendor/`, no build step, no server. The present version is 18. It was made in a Claude chat in the cloud on 27 and 28 December 2026, and moved to this machine after that. That chat is not available here. Its decisions and measurements are in `DOCUMENTATION.md`, so read that file before you change the design, the sounds or the menus.

## Rules of this project

- **Work in rounds.** The user tries the app on his iPhone and iPad and gives feedback. Each round makes one new version. He decides by looking and listening, so show him something to try instead of a long description.
- **Never lose an earlier version.** Each version is one commit with a tag (`v14`, `v15`, ...). The tags are on GitHub. Never move or delete one.
- **A new version changes three places:** the version text in `sw.js` and in `src/main.js` (the same UTC time in both, or players keep old files), and the number in "Version 18, ..." in `src/main.js`. Then add an entry to `DOCUMENTATION.md`.
- **A new file** must also go into the list `FILES` in `sw.js`, or the app fails offline.
- **Do not bring back what the user rejected.** See "Set aside" in `DOCUMENTATION.md`. Final for him: the three boards, the four wood sounds, the three signals, volume 100%, camera angle 60 degrees, "Side by side" first.
- **Wood is the sound of the pieces only.** No hidden sounds: a "silent" murmur in version 9 was clearly audible on his device.
- **iPhone and iPad allow sound only after a real tap.** A drag is not enough. The Start and Continue buttons give that tap, so each way into a game must go through them.
- **The repository is public:** `https://github.com/levnir/chessboard`. No real names, addresses or keys in it, also not in the tests.
- **A push to `main` publishes the app** at `https://levnir.github.io/chessboard/` (GitHub Pages).
- **Words on the screen** are plain English with British spelling ("colours").

## Traps

- Start the app with `python serve.py`, not from the file. It leaves `sw.js` out, because the browser would otherwise show an old copy after each change. `--offline` puts it back.
- A phone can open the address of this machine in the same Wi-Fi, but offline use, "keep the screen on" and "Copy the moves" need https, so test those at the public address.
- The code for `window.claude` serves the preview inside Claude. It does nothing on an ordinary web address.

## Open work

Items 1 to 3 (Git history, GitHub, GitHub Pages) are done: see `DOCUMENTATION.md`.

4. **Checks on real devices at the public address,** one at a time. Done: offline use on the iPhone and the iPad (Chrome), export and import of the games on the iPad, "Sounds in silent mode too" on the iPhone. Open: offline use on Android (open once, switch on flight mode, open again from the bookmark). The button for the import failed once on the iPad and worked later. The cause is not known: see `DOCUMENTATION.md` before version 16.
5. **A license for the code** of the repository: the user has not decided yet.
6. `versions/` stays on this machine only (`.gitignore`). The tags are on GitHub, so the user can delete the folders `v1` to `v13`. The listening page `versions/sound-choice-1` is in no tag: he must decide about it first.
