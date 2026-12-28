# Chessboard for two: the record

A chessboard for two people who play on one device. The entries are in time order. A later change adds a new entry.

## How it works

- `index.html`, `style.css`: the page. `src/main.js` connects the parts. It has no build step.
- `src/scene.js`: 3D view, camera, light, touch input. It does not know the rules.
- `src/pieces.js`: the six shapes, computed from profile curves (five pieces) and an implicit surface (knight, bishop's head).
- `src/materials.js`: wood and marble, computed from the position inside the body.
- `src/clock.js`, `src/sound.js`: clock and sounds. `src/store.js`: localStorage (`chessboard.v1`) and the backup file.
- `vendor/`: three.js 0.186.0 (MIT), chess.js 1.4.0 (BSD-2-Clause). `assets/`: the font Barlow Semi Condensed (OFL).

## 2026-12-27: decisions before version 1

- A web app, not an iPad widget. A widget has no drag, no sound, and a board of about 7 cm on an 11-inch iPad.
- A public GitHub repository with GitHub Pages, no server, usable offline. It must work on iPhone, iPad, Android and all screen sizes.
- Work mode: a mock page that changes step by step.

## 2026-12-27: version 1

- The camera angle is a setting (40-90 degrees, default 68).
- "Face to face" is the default seat mode: the camera goes over the top to the side of the player to move, and the squares keep their place on the screen.
- White's first move is free and starts Black's clock. After a reload, a game with a clock is paused.

## 2026-12-28: version 2, after the user's feedback

- **Pieces:** the pawn and the bishop had heads of nearly the same width (0.176 and 0.178 square), and so did the king and the queen (0.222 and 0.232). Now: pawn 0.142, bishop 0.19 with a cut and a tip in the opposite colour, king 0.205 with a cross twice as large, queen 0.27 with eight points, rook 0.29 with a dark hollow. The knight's head is longer and turned 10 degrees from the exact profile (before: 24).
- **Set aside:** pieces that lean toward the player at each camera angle. The user finds it unrealistic.
- **Glare at 90 degrees:** a lamp straight above the board was reflected by the lacquer. Measured brightness of a dark square from 68 to 90 degrees (scale 0-255): version 1 82 -> 122, version 2 84 -> 93.
- **Wood:** year rings 0.09 instead of 0.62. **Marble:** green and red sets replace the black and white set.
- **Dark theme:** the light on the board also gets dimmer.
- **Sounds:** a move takes 40 ms instead of 110 ms, with a volume control (default 40%).
- **New:** a page of results for each player, replay of past games, a backup file.
- **Set aside:** an "Add name" button. The New menu and a tap on a name are enough.
- **Set aside:** a Home Screen icon as a requirement. The user opens the app from a bookmark in Chrome. The app must thus work offline in a browser tab.

## Checks

- 2026-12-28, version 2, desktop Chrome in the cloud (software graphics), at phone and tablet sizes: moves, drag, checkmate, undo, promotion, time out, reload, replay, player pages, backup (save, delete, load, load twice, wrong file). All passed.
- Not checked: a real phone or tablet, speed, sounds, offline use, the download inside Claude.

## Ideas for later

- A different time for each player, names of openings, a small tournament for three or more players.
- Offline use through a service worker (with the GitHub version). Chrome on iOS must be tested.
