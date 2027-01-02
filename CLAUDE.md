# Chessboard for two

A web app: a 3D chessboard with a clock for two people on one device. Plain JavaScript modules, three.js and chess.js in `vendor/`, no build step, no server. The present version is 27. It was made in a Claude chat in the cloud on 27 and 28 December 2026, and moved to this machine after that. That chat is not available here. Its decisions and measurements are in `DOCUMENTATION.md`, so read that file before you change the design, the sounds or the menus.

## Rules of this project

- **Work in rounds.** The user tries the app on his iPhone and iPad and gives feedback. Each round makes one new version. He decides by looking and listening, so show him something to try instead of a long description.
- **Never lose an earlier version.** Each version is one commit with a tag (`v14`, `v15`, ...). The tags are on GitHub. Never move or delete one.
- **A new version changes three places:** the version text in `sw.js` and in `src/main.js` (the same UTC time in both, or players keep old files), and the number in "Version 27, ..." in `src/main.js`. Then add an entry to `DOCUMENTATION.md`.
- **Run the 16 checks before each new version** (`tests/README.md`). If they cannot run, say so and ask, and do not replace them silently. If a change of the app makes a check outdated, change the check in the same version.
- **A new file** must also go into the list `FILES` in `sw.js`, or the app fails offline.
- **Do not bring back what the user rejected.** See "Set aside" in `DOCUMENTATION.md`. Final for him: the three boards, the four wood sounds, the three signals, volume 100%, camera angle 60 degrees, "Side by side" first.
- **Wood is the sound of the pieces only.** No hidden sounds: a "silent" murmur in version 9 was clearly audible on his device.
- **iPhone and iPad allow sound only after a real tap.** A drag is not enough. The Start and Continue buttons give that tap, so each way into a game must go through them.
- **The repository is public:** `https://github.com/levnir/chessboard`. No real names, addresses or keys in it, also not in the tests. It has no license, and that is the user's decision.
- **A push to `main` publishes the app** at `https://levnir.github.io/chessboard/` (GitHub Pages).
- **Words on the screen** are plain English with British spelling ("colours").

## How to publish a version

1. Ask the user for an OK. Then `git fetch`: if GitHub has other commits, show them first.
2. Make the change, the version text and number, the checks, and the entry in `DOCUMENTATION.md`.
3. One commit, and a tag `vN` on it. Push `main` and the tag. On this machine Git has no login of its own for GitHub, so use the one of `gh` without a change of the global settings: `git -c credential.helper= -c credential.helper='!gh auth git-credential' push origin main vN`.
4. Wait until `sw.js` at the public address has the new version text (20 to 60 s). Then compare the changed files there with the commit.
5. Give the user one numbered check for his device. After a passed check, ask whether the result may go into `DOCUMENTATION.md` (a commit without a tag).

The commit identity is set for this repository only. On a new machine, set it again to the no-reply address of GitHub, as in the commits before. Never use a private mail address.

## Traps

- A frame of the 3D view draws only what changed (`render()` in `src/scene.js`). New code that changes something there must call `draw()` (everything) or `touch()` and `ask()` (a part), or the old picture stays on the screen.
- An old iPad stays at Safari 16. Before you use a newer feature of CSS or JavaScript, look up the first Safari version that has it, and give older ones a replacement. `tests/check-old-browser.py` imitates only the gaps that it lists.
- Start the app with `python serve.py`, not from the file. It leaves `sw.js` out, because the browser would otherwise show an old copy after each change. `--offline` puts it back.
- A phone can open the address of this machine in the same Wi-Fi, but offline use, "keep the screen on" and "Copy the moves" need https, so test those at the public address.
- The code for `window.claude` serves the preview inside Claude. It does nothing on an ordinary web address.

## Open work

**The old iPad** (5th generation, iPadOS 16.7, Safari): nobody has checked the colours of version 24 and the speed of dragging of version 25 there. The user has no access to it now. If dragging is still too slow, see "Set aside" under version 25 in `DOCUMENTATION.md`.

Nothing else is open. The first six items (Git history, GitHub, GitHub Pages, checks on real devices, license, `versions/`) are done: see `DOCUMENTATION.md`.

`versions/` is on this machine only (`.gitignore`). `versions/sound-choice-1` stays there by the user's decision. `v1` to `v13` are also tags on GitHub, so he can delete these folders.
