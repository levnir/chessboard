# Chessboard for two: the record

A chessboard for two people who play on one device. The entries are in time order. A later change adds a new entry.

## How it works

- `index.html`, `style.css`: the page. `src/main.js` connects the parts. It has no build step.
- `src/scene.js`: 3D view, camera, light, touch input. It does not know the rules.
- `src/pieces.js`: the six shapes, computed from profile curves (five pieces) and an implicit surface (knight, bishop's head).
- `src/materials.js`: wood and marble, computed from the position inside the body.
- `src/sheets.js`: the menus move with a finger. `src/bar.js`: the bar that shows hidden parts of a menu. `src/pull.js`: a pull down on the upper card loads the app again. `src/clock.js`, `src/sound.js`: clock and sounds. `src/store.js`: localStorage (`chessboard.v1`) and the backup file.
- `sw.js`: the copy of all files on the device, for offline use. `serve.py`: a small server for the work on the app. `tests/`: the checks.
- `vendor/`: three.js 0.186.0 (MIT), chess.js 1.4.0 (BSD-2-Clause). `assets/`: the font Barlow Semi Condensed (OFL), and recordings by Kenney and from OpenGameArt (all CC0, see `assets/sounds/LICENSE.txt`).

## 2026-12-27: decisions before version 1

- A web app, not an iPad widget. A widget has no drag, no sound, and a board of about 7 cm on an 11-inch iPad.
- A public GitHub repository with GitHub Pages, no server, usable offline. It must work on iPhone, iPad, Android and all screen sizes.
- Work mode: a mock page that changes step by step.

## 2026-12-27: version 1

- The camera angle is a setting (40-90 degrees, default 68; since version 9: 60).
- "Face to face" is the default seat mode (since version 8: "Side by side"): the camera goes over the top to the side of the player to move, and the squares keep their place on the screen.
- White's first move is free and starts Black's clock. After a reload, a game with a clock is paused.

## 2026-12-28: version 2, after the user's feedback

- **Pieces:** the pawn and the bishop had heads of nearly the same width (0.176 and 0.178 square), and so did the king and the queen (0.222 and 0.232). Now: pawn 0.142, bishop 0.19 with a cut and a tip in the opposite colour (the tip is gone in version 3), king 0.205 with a cross twice as large, queen 0.27 with eight points, rook 0.29 with a dark hollow. The knight's head is longer and turned 10 degrees from the exact profile (before: 24).
- **Set aside:** pieces that lean toward the player at each camera angle. The user finds it unrealistic.
- **Glare at 90 degrees:** a lamp straight above the board was reflected by the lacquer. Measured brightness of a dark square from 68 to 90 degrees (scale 0-255): version 1 82 -> 122, version 2 84 -> 93.
- **Wood:** year rings 0.09 instead of 0.62. **Marble:** green and red sets replace the black and white set (version 4 replaces the red one).
- **Dark theme:** the light on the board also gets dimmer.
- **Sounds:** a move takes 40 ms instead of 110 ms, with a volume control (default 40%). This was too quiet: see version 4.
- **New:** a page of results for each player, replay of past games, a backup file.
- **Set aside:** an "Add name" button. The New menu and a tap on a name are enough.
- **Set aside:** a Home Screen icon as a requirement. The user opens the app from a bookmark in Chrome. The app must thus work offline in a browser tab.

## Checks

- 2026-12-28, version 2, desktop Chrome in the cloud (software graphics), at phone and tablet sizes: moves, drag, checkmate, undo, promotion, time out, reload, replay, player pages, backup (save, delete, load, load twice, wrong file). All passed.
- 2026-12-28, version 3, the same checks. Also: taps on the foot, middle and head of each movable piece at 55, 68 and 90 degrees (216 of 216 right), each legal move of two positions by two taps (65 of 65), and the layout at eight screen sizes. All passed.
- 2026-12-28, version 4: the same checks. Also: the first move of a visit starts a sound, by tap and by drag. All passed.
- 2026-12-28, version 5: the same checks, and the choice of a sound. All passed.
- 2026-12-28, version 6: the same checks, and 22 checks of the drag with simulated touches. All passed.
- 2026-12-28, version 7: the same checks, and each sound. All passed.
- 2026-12-28, version 8: the same checks, and the new menu on a phone and a tablet in both orientations. All passed.
- On the user's iPhone: the drag that closes a menu works very well.
- On the user's iPhone: the pieces of version 3 are clear, and the sound of version 4 is audible.
- Not checked: speed, offline use, the download inside Claude.

## 2026-12-28: version 3, after the user's feedback

- **Rule from the user:** each version gets a new folder and a new page, so that no earlier version is lost.
- **Larger pieces:** 12-20% on every screen. They slightly hide each other. The model was the user's picture of the 3D board on Lichess, where a square is 47 points wide and a pawn about 29.
- **The wooden frame stays on the phone,** by the user's wish. Set aside: a board without a frame (squares of 46 points). On a phone the frame is slimmer (0.30 of a square instead of 0.42), the board reaches both edges of the screen, and the camera is more distant, so the far rows are not smaller. Square width on a screen of 375 points: version 2 38.8, version 3 42.8.
- **Bishop:** no tip in the opposite colour. A wider cut identifies it.
- **Dark pieces:** lighter, with more reflection. Their carved gaps are lighter than the body, as if the tool cut through the stain; on the light pieces the gaps are dark. The knight's mane, eye and mouth are drawn the same way. Measured on the head of the black bishop (scale 0-255): brightness 23 -> 52, spread of the tones 14 -> 29.
- **Board:** the light squares are darker. White pawn against light square: version 2 171 / 183, version 3 181 / 165.
- **Touch:** with the larger pieces, a tap on the e2 pawn selected the king in front of it. The page now takes the piece whose line from foot to top is nearest to the finger. If the finger is clearly on an own piece, the page selects it and does not move.
- **Phone in landscape:** the buttons show no words below a height of 420 px. Before, the board and White's clock were cut off.

## 2026-12-28: version 4, after the user's feedback

- **Rook:** the top is narrower: radius 0.248 instead of 0.29 (before the enlargement of 1.14). The cuts are a little wider, because they identify the rook.
- **Sound:** the user heard nothing. The cause was in the app. Loudness as the ear hears it, one move at the default volume: version 1 42.4 dB, version 3 13.4 dB, version 4 36.7 dB (relative numbers). Also, only 5% of the energy of version 3 lay above 350 Hz, and a phone speaker gives little below that. Version 4: 98%, 60 ms, default volume 60%.
- **First sound:** iOS takes the end of a touch as permission for sound, not its start. The page listened only to the start. It now listens to both, and the first move waits until the sound is ready.
- **Silent mode:** iOS mutes the sounds of a page in silent mode. The View menu has a switch "Sounds in silent mode too", off by default, because a phone in silent mode should be silent. It appears only where the browser has this function (`navigator.audioSession`).
- **Red marble is gone.** Two sets with a calmer colour replace it, for the user to compare: blue marble and black marble with gold veins. The veins on all marble pieces are weaker (0.4), so the pieces look more solid.

## 2026-12-28: version 5, after the user's feedback

- **Sound:** the user can hear version 4, and the length is right, but the sound is a rough click. Version 5 has three soft sounds to choose from in the View menu: wood (default), marimba, felt. They have a soft start, almost no noise, and pitches in whole-number ratios. Share of the heard energy above 1500 Hz in a capture: version 4 5.3%, version 5 at most 0.6%. A capture is two touches, the second a fourth lower. The user found all three computer-like: see version 6.
- **Sets:** wood and (black) marble stay. The user will not use the green and blue marble, so they are gone.
- **Game menu:** one line explains PGN.

## 2026-12-28: version 6, after the user's feedback

- **Sound:** the user wants one natural wood sound. Pure tones cannot give it, so the page now computes a model of a real touch: a press of 0.34-0.52 ms, 52 pitches of the board that do not fit together and fade at different speeds, a second soft touch 17-33 ms later, and weak echoes of a room. There are six variants of each sound, and the page never plays the same one twice in a row. Centre of the heard energy: about 1000 Hz (version 5: about 500 Hz). The choice of three sounds is gone.
- **Set aside for now: recordings.** If the model is not natural enough, recorded wood sounds are the next step. A candidate with a CC0 license: "Impact Sounds" by Kenney, on GitHub in `Loppansson/kenney-impact-sounds-for-godot`. Nothing was downloaded. The user must agree first (he did: see version 7).
- **Menus:** a drag down closes them, also a quick flick, and a tap beside them. The X stays. A drag in a scrolled list scrolls the list first. On a phone, the menus rise from the lower edge and show a short bar. The question after a promotion and the running board are not affected.

## 2026-12-28: version 7, after the user's feedback

- **Sound:** the user likes the computed wood sound of version 6 and wants to compare it with the recordings by Kenney. The View menu offers four: computed, light wood (default), plank, tap. All are about equally loud to the ear (measured). If a recording does not load, the computed sound takes its place. The user will choose one.
- **Source of the recordings:** the GitHub copy was closed, because the user's GitHub account is not linked to Claude. The files come from the npm package `game-sound-effects` 0.2.6, which states CC0 1.0 for its sounds and names Kenney. 15 files, 53 kB.
- **Marble:** the user found it pale and distracting next to the wood. Measured on the squares (brightness light / dark, strength of the pattern light / dark, colour strength light / dark): wood 168/95, 1.2/1.2, 127/153. Marble of version 6 183/153, 3.9/6.8, 59/92. So its two squares were almost equally bright, and its pattern was 3 to 6 times stronger. Two new schemes with solid colours and weak veins, for the user to compare: graphite 196/105, 0.7/3.0, 90/18; honey 186/97, 0.6/1.8, 138/140. Set aside: cognac (orange-red squares).
- **View menu on a phone:** at most half of the screen again. In version 6 it covered most of the board.

## 2026-12-28: version 8, after the user's feedback

- **Menus, the rule:** the grip and the title move the menu, the content scrolls. If the content is at its top, a pull down moves the menu too. The title and the grip stay visible while the content scrolls. The grip is now visible on every screen size (before: only on phones).
- **View menu:** in portrait, the player sets its height and it stays there, also the next time (least height 142 px: the title and the camera angle). A flick up opens it fully, a flick down or a pull to the lower edge closes it. In landscape it stands at the right side with its full height.
- **The board stays visible:** while the View menu is open, the clocks hide and the whole board moves to the free part of the screen. So each change of the look is visible at once. The camera angle and the boards come first in the menu.
- **Set aside:** fixed steps for the height (low, half, full). The user wants to lower the menu "a little bit", and steps do not allow that.
- **Boards:** three are enough for the user: wood, graphite, and one more. Honey marble is gone, because it is too similar to the wood. The new suggestion is "Tournament": green and buff without a pattern, with matt pieces, as in most chess tournaments. Also tried: slate blue and plum.
- **Seats:** "Side by side" is the default and comes first, then "Face to face" and "Pass the device".
- **Sounds:** the four stay.

## 2026-12-28: version 9, after the user's feedback

- **The first sound after the menu seemed weaker.** Measured in version 8, as a phone speaker gives it to the ear: the app does not send a weaker first sound (first move after the menu 51.7 dB on average, later moves 49.8 dB, five visits). Two other causes:
  - Measured: single sounds of one set differed by 3 to 7 dB, plus 1.4 dB of chance. Now each sound gets its own gain when it loads (`evenGain` in `src/sound.js`). The difference is at most 0.8 dB, and moves in the app lie between 49.7 and 50.3 dB.
  - Not measured, an assumption: the speaker of an iPhone rests when it gets no signal, and fades in the first sound after a pause. While the user looks at the menu, there is such a pause. Now each touch starts a very faint murmur for 3 seconds (`MURMUR`), so that the speaker is awake when the piece lands. Only the user can check this on the iPhone. (Removed in version 11: it was audible.)
- **Defaults:** volume 100% (before: 75%), camera angle 60 degrees (before: 68). At 100%, the highest value of a single sound is 0.95, so nothing distorts.
- **Boards:** wood, graphite and tournament are final. The user wants no more.
- **Offline use:** `sw.js` keeps all 31 files on the device after the first visit. Checked in a desktop Chrome with the server stopped: a new tab opens the app, with the game, the font and the sounds. A new version shows at the second opening after its release. The View menu says "Saved on this device" when the copy is complete. This works only at a real https address, so not inside Claude and not for a local file.
- **Set aside: a downloaded HTML file.** iOS does not run scripts in the Files app. An iOS shortcut can open the text of a page as a `data:` address in Safari, but such a page has no memory for games and names. On Android, Chrome opens a downloaded file, but the address belongs to the file and not to a site, so the memory is not sure either.
- **A limit of iOS to remember:** Safari deletes what a site stored after seven days of browser use without a visit to that site. This includes the offline copy and the games. A web app on the Home Screen is exempt. Whether Chrome on iOS does the same must be tested or assumed. The backup protects the games.

## 2026-12-28: version 10, after the user's feedback

- **No sound for dragged moves, and a sound when the View menu opened.** The user confirmed the cause on his device: with version 9 freshly loaded, a first move by two taps has a sound, a first move by drag has none. WebKit (all browsers on iPhone and iPad) accepts a tap as permission for sound, but not a touch that slides (WebKit bug 248265, open). Each dragged move waited for the permission, and the tap on View then released all waiting sounds at once. Version 8 behaves the same.
- **A natural start.** The user does not want a "Tap for sound" label. His idea: the app opened with a game already running, and the players should begin it themselves, with at least one tap. Now the board is set up, no clock runs and no piece moves until a player presses **Start** in the middle of the board. No piece stands there before the first move. Below it, **Players and clock** opens the settings.
- **Every way into a game goes through that button:** the opening of the app, a new game, a rematch. A game that was interrupted (page closed, Pause) shows **Continue** at the same place, also a game without a clock. (Since version 22, Continue is in the row of buttons and not on the board.)
- **White's clock runs from Start on,** as at a real board. Before: White's first move was free and started Black's clock. With a Start button, two different starts would confuse.
- **Another app or a phone call stops the clock** (before: it ran on), because the sound of an iPhone may be gone after that, and Continue is the tap that brings it back.
- **Late sounds are dropped:** a sound that cannot start within 300 ms stays silent (`LATE_MS` in `src/sound.js`).
- **The settings menu:** its button says "Done" before the start, because the board already shows each choice.
- **Set aside:** a "Tap for sound" label (the user does not like it), and a separate start screen (it would hide the board).
- **Checks** in a desktop Chrome with real touch events and an imitation of the WebKit rule: 34 checks of all ways into a game, 47 of the menus, layout, touch picking, replay, backup, offline use. All passed. Not checked: a real iPhone or iPad.

## 2026-12-28: version 11, after the user's check of version 10

- **Result of the check:** each move has a sound, also the first one by drag. The natural start solves the problem of the missing sound.
- **White noise after each touch: a fault of versions 9 and 10.** It was the murmur of version 9 (3 seconds of noise at each touch, to keep the speaker of an iPhone awake). It was called inaudible without a check on a device. Recorded in the audio thread: level -66 dB, highest value -53 dB, after each touch, also while a piece is in the hand. The user heard it clearly.
- **The murmur is gone, without a replacement.** Its reason was only an assumption. The measured cause of the weak first sound, the unequal recordings, stays repaired. Version 11 gives the speaker exactly 0 between the moves.
- **If a first sound after a pause is weak again:** measure on the device first. Do not add a hidden signal again.

## 2026-12-28: version 12, other sounds for other events

- **Check of version 11:** the user finds the sounds of the moves fine now.
- **Wood means only one thing: a piece touches the board.** Before, the app used the same wood sound also for little time (two knocks), for the end of the time (three) and for the end of the game (two). The user wants other sounds there.
- **His choice,** from a listening page with three candidates for each event (`sound-choice-1`):
  - Less than 10 seconds: a real clock, one tick for each second (set aside: a small bell, two taps on a glass).
  - Time is over: a deep bell (set aside: a ringing bell, electronic beeps).
  - Checkmate, draw, resignation: two low notes (set aside: a calm bell, chimes).
- **The ticks** come when 10, 9, ... 1 seconds are left, and stop when the player moves or the clock pauses. Before, the warning came again at each turn. The page orders each tick up to 250 ms early, and the audio hardware plays it on time. Measured: 0.998 to 1.001 s between two ticks. An ordered tick is taken back if the clock stops before it sounds.
- **One signal at the end of the time:** the bell only. Before, the sound for the end of the game followed 0.9 s later.
- **A check has no sound,** as on a real board.
- **Loudness beside a move** (computed for a phone speaker): ticks -5 dB, notes +2 dB, bell +4 dB.
- **License:** all three recordings are CC0. Their pages on OpenGameArt were read, see `assets/sounds/LICENSE.txt`.
- **Checks** in a desktop Chrome: 9 of the signals, 34 of the ways into a game, replay, backup, offline use (35 files), and silence between the moves. All passed.

## 2026-12-28: version 13, clearer words

- **"Review this game" instead of "Replay this game"** (the user's suggestion): "Replay" sounds like a rematch with the same colours. The button in the history says "Review" too. The code keeps the name `replay`.
- **"First" and "Last" instead of "Start" and "End"** in the bar of a review, because "Start" begins a real game since version 10.

## 2026-12-28: the move from the cloud chat to a local machine

- **Why:** the user's machine has Git and his GitHub account, so no link between GitHub and Claude is necessary. It also has a graphics card, and the checks run much faster there.
- **How:** one folder with version 13 at the top. `versions/` holds versions 1 to 13 and the listening page `sound-choice-1`. Open work is in `CLAUDE.md`.
- **Versions as Git tags, not as folders.** The user wants to keep each version. A tag does that without 2.5 MB for each copy.
- **`serve.py`** exists because Python's own server can send `.js` files as plain text on Windows, and because the offline copy shows old files during the work.
- **The private pages in Claude** ("Chessboard for two" v1 to v13) stay there. They do not follow changes that are made here.
- **Not confirmed by the user on a real device:** offline use (confirmed on the iPhone, see version 15), the backup download outside Claude, "Sounds in silent mode too", "Keep the screen on". Confirmed: pieces, boards, menus, the Start button, the sounds of the moves without noise. About version 12 with the three signals he said "It looks good".

## 2026-12-28: the Git history

- **Result:** 13 commits with the dates and messages of `versions/commits.txt`, and the tags `v1` to `v13`. The project files of the local machine follow in a 14th commit. Nothing is on GitHub yet (it is since the next entry).
- **Identity:** the name and the mail address of the commits are set for this repository only. The address is the no-reply address of GitHub, because the repository becomes public.
- **A fault in the first try:** the loop from the cloud used one Git index for all versions. Git compares the size and the time of a file with the index, and does not read the file if both are equal. Some files had the same size and the same time in two versions, so the tag got the old file: `src/scene.js` in `v9`, `src/main.js` and `sw.js` in `v11`, `sw.js` in `v13`. `git status` showed only the last one.
- **The repair:** the commits were made again with an empty index for each version (`GIT_INDEX_FILE`), so Git read every file.
- **Check:** all 366 files of the 13 tags have the same bytes as the files in `versions/`. A checksum shows that `versions/` did not change.

## 2026-12-28: GitHub and the public address

- **Repository:** `https://github.com/levnir/chessboard`, public, with `main` and the tags `v1` to `v13`. It has no license (decided later on this day, see "no license for the code").
- **The app:** `https://levnir.github.io/chessboard/`, from GitHub Pages, branch `main`, folder `/`. The empty file `.nojekyll` tells GitHub to publish the files as they are. Each push to `main` publishes the app again. The first build took less than half a minute.
- **Check of the address:** the 35 entries of `FILES` and `sw.js` have the same bytes as the local files. The `.js` files arrive as JavaScript, and http leads to https. Not checked yet: a real device.
- **Check for private data before the push:** all commits carry only the account name and the no-reply address. The one mail address in the files belongs to the author of chess.js and is part of its license text.
- **Player names in the tests:** Tom and a Hebrew name. The user confirmed that both are made up, so they stay. The Hebrew name covers text from right to left.

## 2026-12-28: version 14, a clean start

- **Check on the user's iPhone,** version 13 at the public address, in Chrome: the app starts after a short time, and the View menu says "Saved on this device". Not checked yet: the start without internet (it works, see version 15).
- **A fault that the user saw there:** during the load, "White" and "Black" lay on top of each other on one card. The cause: `style.css` puts both cards at the bottom, and only `main.js` moves one to the top. Versions 1 to 13 have the same start values in `index.html`.
- **Now only the loading text shows during the start.** The cards, the buttons and the board then appear together. It is one rule with `main:has(#loading)`. It also hides the empty picture frames, the words "White" and "Black" before the saved names, and buttons that do not react yet.
- **Set aside:** both cards at their right places during the load. They would show an empty picture, no time and no saved names.
- **Check** in a desktop Chrome: pictures of the loading state of version 13 (shows the fault) and version 14 (does not), and of version 14 after the start.

## 2026-12-28: version 15, one font for the loading text

- **Offline use works on the user's iPhone** (version 14, Chrome, flight mode on, Wi-Fi and mobile data off): the app opens. He also confirmed the clean start of version 14. Not checked yet: Android (it works, see the last entry of this day).
- **What the user saw on the iPad:** the letters of the loading text changed their size. The cause in the code: `font-display: swap` shows a text in a font of the device until the app's font arrives, and that font is wider. This was not measured on an iPad.
- **Now `font-display: block`:** a text stays invisible until its font is there, for 3 seconds at most. `index.html` loads the font of the loading text (weight 500, 22 kB) at the very beginning.
- **Set aside:** the loading text always in a font of the device. It would look different from the rest of the app.
- **Check** in a desktop Chrome, with a server that sends the fonts late, and without "Arial Narrow", which Windows has. Width of the loading text:
  - Font 1.5 s late: version 14 shows 261 px and then 227 px. Version 15 shows nothing and then 227 px.
  - Font 5 s late: version 15 shows nothing, 261 px after 3 seconds, and then 227 px. So on a very slow connection the change can still occur.
- **Check on the user's iPad** (version 15, Chrome, after he deleted the browsing data): the letters of the loading text keep their size, and the View menu says "Saved on this device". With flight mode on, Wi-Fi off and Chrome closed before, the app opens from the bookmark and a game starts.

## 2026-12-28: "Load backup" does nothing on the iPad (open)

- **What the user saw** (version 15, Chrome on the iPad): a press on "Load backup" opens no window for files. The history was empty at that time.
- **Not found by the earlier checks:** `tests/check-games.py` puts the file directly into the hidden field and never presses the button.
- **Measured:** in a desktop Chrome, a simulated tap on the button opens the window. So the fault is not in the logic of the page alone.
- **The cause is not known.** Four WebKit reports were read (58208, 277884, 234566, 220182). None describes this case.
- **Next:** the user presses the six buttons of `tests/file-window.html` on the iPad. Each one opens the window in a different way: as now, without the filter for `.json`, with a transparent field, with the finger on the field itself, with the sound of the app, and outside a menu. In a desktop Chrome, all six work.
- **Results on the iPad:** all six buttons of the test page respond. After that, "Load backup" in the app opened the window too, both before the start of a game and with a running clock. In a desktop Chrome, it also works with a running clock. So the first failure was temporary, and its cause is still not known. Nothing in the app was changed for it.
- **Not tested yet:** the same press in flight mode. The failure came soon after the offline check, so flight mode was perhaps still on (an assumption).
- **Also seen:** "Save backup" is hidden while the history is empty, and the menu does not say why. An idea: show it grey, with one line that explains it. The user has not decided (he did: see version 16).

## 2026-12-28: version 16, "Export games" and "Import games"

- **The backup works on the user's iPad** (version 15, Chrome): he saved the file and loaded it again. The message was "0 games added, 2 already here". That was right, but he read it as a fault.
- **New names, the user's idea:** "Export games" and "Import games" instead of "Save backup" and "Load backup". "Load" sounds as if the file replaces the games, and an import only adds. The word "backup" stays in the explanation below the buttons. The ids in the code keep their old names (`save-file`, `load-file`).
- **New messages after an import,** for example "Nothing to import: the 2 games in this file are already in the history". They stay for 5 seconds. Other messages stay for 2.2 seconds, as before.
- **"Export games" is always visible,** but grey while the history is empty. Before, it was hidden, and the user looked for it in vain. "Delete the past games" stays hidden in that case.
- **The file is the same as before:** its name, its format and its content. Older files still work.
- **Check** in a desktop Chrome with real presses on the buttons, at phone size: export, and an import of seven files (nothing new with one and with two games, some new, all new, one game not readable, no games, not a backup). All messages and the number of games were right. Not checked yet: version 16 on a real device (it works on the iPad, see version 17).

## 2026-12-28: version 17, green messages

- **Check on the user's iPad** (version 16): the import shows the new message. But the message was hard to see, because it had the same colour as the menu below it, in both themes.
- **Messages are now green** (`--accent` with `--accent-ink`), chosen by the user from a picture. Contrast to the menu: 6.2 in the light theme and 7.4 in the dark theme. Contrast of the text: 6.2 and 8.9.
- **Set aside:** a dark message in the light theme and a light one in the dark theme (contrast 15 and 12).
- **Known side effect:** the Start button has the same green. If a player closes the menu while the message still shows, the message lies partly on that button, and only its shadow separates them.
- **Check** in a desktop Chrome: the message is the same as in the chosen picture, pixel by pixel, in both themes.
- **Silent mode, checked by the user on the iPhone:** in silent mode the app is silent, and outside it the sounds come back. With "Sounds in silent mode too" on, the sounds play in silent mode as well, and with it off they stop.

## 2026-12-28: version 18, a pull down loads the app again

- **The user's request:** on the iPhone, he could not refresh the page by a swipe down. The app blocks that swipe, because Black's pieces move down on the screen, and a move must not reload the page.
- **Now a pull down on the upper card reloads the app** (`src/pull.js`). It must be 120 px long. A label says "Pull down to reload" and then "Let go to reload". A finger that goes back up cancels it. The board, the lower card and the rest of the page do not react. A running game waits at "Continue" after it.
- **It gets a new version at once:** before the reload, the app asks for a new version and waits until it is stored, for 15 seconds at most. Before, a new version showed only at the second opening. Without internet, the copy on the device starts again.
- **Not the browser's own pull:** it acts on the whole page, so the board would not be safe. It is also not known whether it would work in Chrome on the iPhone.
- **Set aside by the user:** a button "Look for a new version" in the View menu.
- **Check** in a desktop Chrome with simulated touches, 12 results, all passed: a tap on the name, a pawn of Black dragged down, a short pull, a pull and back up, sideways, the lower card, a second finger, a long pull, the game after it, a new version after one pull (2.1 s on this machine), and the app without a server.
- **Check on the user's iPhone:** the pull works nicely. He noticed that it is not the browser's own pull, and he is content with it.

## 2026-12-28: version 19, nothing hidden in the menus

- **What the user saw on his iPhone:** in "Players and clock", the button that starts a new game was hidden, and nothing showed that the menu can scroll. Measured at 375 x 618: with names and a past game, 31 of the 52 px of the button were visible, and with "Custom" none.
- **The main button of that menu always stays at the lower edge** (`.foot` in `style.css`), and the content scrolls behind it. A tap on "Custom" scrolls to its two fields.
- **Fewer times, the user's idea:** 30+0 and 90+30 are gone, and 30+20 stays. The ten times fill four rows of three together with "Custom" and "No clock". A device with one of the old times shows it as "Custom".
- **A thin bar at the right edge, the user's idea** (`src/bar.js`): it shows that a part is hidden, how much, and where the player is. All menus have it, and the two lists in the Game menu. An iPhone shows its own bar only during a scroll, and a page cannot change that. Where the browser's bar is always there, the app shows no second one.
- **Set aside:** an arrow at the lower edge (it covers the content), and a shorter text on the button. The text "End this game and set up a new one" is the only warning before the running game ends.
- **A trap:** the class name `bar` belongs to the bar of results on the Players page. The new bar first had the same name, and was invisible. Its class is now `scroll-bar`.
- **Check** in a desktop Chrome: 20 results at five screen sizes, all passed, also the colours of the bar in both themes.
- **Check on the user's iPhone, passed:** one pull on the upper card brought version 19, the bar shows in the View menu, the button of "Players and clock" is fully visible, and "Custom" shows its two fields.

## 2026-12-28: the checks on real devices are complete

- **Android:** the user opened version 19 on a Pixel phone in Chrome, with internet and then in flight mode from a bookmark. It works. It was the first time on a real Android device.
- **All in all, in Chrome at the public address:** offline use on the iPhone, the iPad and the Pixel. Export and import of the games on the iPad. "Sounds in silent mode too" and the pull for a new version on the iPhone.
- **Still not known:** why the import button did nothing once on the iPad (see the entry before version 16). It did not happen again. If it does, note first whether flight mode is on and whether another file window was open before.

## 2026-12-28: no license for the code

- **Decision of the user:** the repository stays public without a license. Others can read the code, and fork it on GitHub, but they have no permission to use it in their own work.
- **Set aside:** MIT (it permits copies, also sold ones and closed ones) and GPL-3.0 (changed versions that are distributed must stay open). A license can be added at any time, but copies that people already have keep their permission.
- **The parts from others** keep their own licenses, see `vendor/` and `assets/`.

## 2026-12-28: the folder `versions/`

- **Decision of the user:** `versions/sound-choice-1` stays where it is, on this machine only. It is the listening page with the signal sounds that he compared, also those that he did not choose. It is in no tag.
- **Set aside:** a copy in the public repository (the choice is final, so no backup is necessary), and to delete it.
- **`v1` to `v13`** (31 MB) are the same as the tags on GitHub: 366 files compared, no difference. The user can delete these folders at any time.

## 2026-12-28: the 13 checks on this machine

- **They had not run here before,** because the package `playwright` was missing. Versions 14 to 19 were tested with separate scripts that are not in the project, and the user was not told that these checks could not run. The user then installed `playwright` 1.66.1. New rule in `CLAUDE.md`: the checks run before each new version.
- **Result for version 19 (Chrome 159):** no fault in the app. `check-games.py` and `check-end.py` have no written good result, so they were compared with version 13: only the import messages differ, and that was on purpose (version 16).
- **`check-silence.py`:** the highest value of a move was between -4 and 0 dB in several runs (later also -5), also with version 13 (-4 to -2). The sound code did not change since version 13. The likely reason is the choice of one of five recordings by chance. The highest value of all recordings is 0.94 of 1, so nothing is cut off.
- **A fault in the test server, repaired:** it sometimes refused a request at the start of the app. Python lets 5 connections wait, and Windows refuses the next one. Measured: 4 refused requests in one run of the 13 checks, and in a longer test one start that stopped completely. With 128 waiting connections: 0 in the 13 checks, and 0 in 102 starts. `serve.py` has the new number, and the checks use the same server. The public app is not concerned, because GitHub serves it.
- **Time:** 7 minutes one after another. In parallel 139 s, with the checks of sound and time at most two at once.

## 2026-12-28: version 20, a pawn in the title of the tab

(Replaced by an icon in version 21.)

- **What the user wanted:** a sign of the app in the browser tab. Before, the tab showed only the grey globe and "Chessboard for two".
- **His choice:** the letter U+2659 (outline pawn) at the start of the title. It is the simplest way: no files, no script, and it takes the colour of the title in a dark and a light tab bar. The globe stays beside it, and new bookmarks get the letter in their name.
- **Set aside, letters:** the solid pawn U+265F, because it is the only chess letter with an emoji form, and an iPad can show it as a dark emoji. The solid knight U+265E was the recommendation of Claude, because it is clearer at this size.
- **Set aside, a real icon in place of the globe:** the wooden pawn of the app, alone or on green, and a white or black flat pawn that follows the theme. All of them are possible later.
- **Measured on the user's iPad in Chrome, for a later icon:** a page with a PNG icon (svelte.dev) shows it in the tab. A page with only an SVG icon (vite.dev) shows the globe. So an icon must be a PNG.
- **Read in the source of Chrome for iOS, not measured:** it ignores `media` at an icon, so a script must choose between two themes. It reads the icons once, when the page loads. It stores the Home Screen icon (`apple-touch-icon`) in the same place as the tab icon, so the tab can show either one.
- **Check:** all 13 checks passed, with the same results as version 19.

## 2026-12-28: version 21, the wooden pawn as the icon of the tab

- **Why:** the user saw version 20 on his iPad: "It doesn't look very nice." The font of the iPad draws the letter only 16 px high, beside a globe of 27 px, and the letter takes space from the title.
- **His choice:** the light wooden pawn of the app as a real icon, for the dark and the bright mode. The letter is gone from the title. He chose from a picture that showed the options in his own screenshot.
- **Set aside:** a flat pawn, white in the dark mode and black in the bright mode. It has more contrast, but it needs a script, and on an iPad it changes only at the next load.
- **The files:** `assets/icon-32.png` for the tabs of a desktop, `assets/icon-192.png` for phones and tablets, where Chrome takes the largest one. Both have a transparent background. They come from the app's own picture of a piece (`thumbnails()` in `src/scene.js`, with `THUMB_PX` at 768 for this purpose), cut to the pawn and made smaller.
- **Not included:** an icon for the Home Screen. Chrome for iOS could show it in the tab instead of this one (see version 20).
- **Check:** all 13 checks passed, with the same results as version 20. The offline copy has 39 files.
- **Check on the user's iPad, passed:** Chrome shows the pawn in the tab in place of the globe, in the bright and in the dark mode.

## 2026-12-29: version 22, the whole board is visible in a pause

- **Why:** the user wants to talk about the position with his opponent in a pause, and Continue and "New game" covered the middle of the board. In a test position they hid the pawn on e5 and most of the pawns on d4 and e4.
- **The cause:** Continue used the place of Start (version 10). No piece stands there before the first move, but in a pause pieces do.
- **His choice:** nothing lies on the board in a pause. Continue is the button in the row of buttons, at the place of Pause, in the light colour of the card of the player to move (`#do-pause.go` in `style.css`). "New" in the same row does what "New game" did. If somebody touches a piece in a pause, Continue moves briefly.
- **This holds for each interrupted game:** Pause, another app or a phone call, and a new opening of the app. A game without a clock has no Pause, but Continue is active there too, because an iPhone needs the tap for the sound.
- **Start stays in the middle of the board** before the first move.
- **Set aside:** a small Continue button in the card of the player to move. The card is too low for it (on an iPad it extends past the edge), and the screen would show Continue twice.
- **A disadvantage that the user knows:** with the seats "face to face", the big Continue turned toward Black when Black was to move. The row of buttons always faces White.
- **Check:** all 13 checks passed. `check-start.py` now also tests that all 64 squares are free in a pause. Six pictures at five screen sizes, in both themes: no square covered, and one tap continues the game.
- **Check on the user's device, passed:** "It works". He then asked for a wider button, see version 23.

## 2026-12-29: version 23, the Pause button has room for "Continue"

- **Why:** the user saw that the word "Continue" nearly reaches the edges of the highlighted button. His idea: give the button the width for the longer word from the start.
- **The cause:** the five buttons shared the row equally. The word is 53 px wide, and a button had 67 px on an iPhone (375 px) and 56 px on a small phone (320 px).
- **Now the button is at least 84 px wide** (`--least` in `style.css`), with "Pause" and with "Continue", so nothing moves when the word changes. The other four share the rest. Free space at each side of the word on phones: 15 px, before 1 to 12 px. On an iPad nothing changes, because its buttons are wider anyway.
- **On a wide desktop window** (1440 px) all five buttons get wider, so three stand in a row and not four.
- **A limit:** in a narrow window on its side (1024 to 1080 px wide in the test) two columns stand beside the board. There is no room for a wider button, so 5 to 6 px remain.
- **Check:** all 13 checks passed. `check-start.py` now also tests that the row stays in place in a pause, and that the word has room. Measured at eleven screen sizes against version 22. The row of buttons in a review did not change.
- **Check on the user's iPhone, passed:** "it is good now".

## 2027-01-01: version 24, colours in an old Safari, and no zoom

- **What happened:** somebody opened the app in Safari on an iPad of the 5th generation with iPadOS 16.7. The background was white, the cards and buttons were transparent, and the page was enlarged by accident, so that parts of it were off the screen. The user sent photos.
- **Colours, the cause:** each colour used `light-dark()`, which Safari has only from 17.5. Without it, no colour token has a value. Now each token has its two values behind the switches `--light` and `--dark` (`style.css`), which also works in old browsers.
- **Messages** (the small box after an import, for example): they used popovers, which Safari has only from 17.0. There the empty box was always visible, and each message stopped with an error. Now an old browser shows the message inside the open menu.
- **No zoom by touch:** the board blocked it already, but the cards did not. The user could enlarge the page on his own device too, with two fingers on White's clock. Now `touch-action` blocks it on each element, and `gesturestart` in `src/main.js` blocks it in Safari. The price: nobody can enlarge the small text in the menus. The user agreed.
- **Why it was not found before:** all tests ran in a new Chrome, and the user's devices are newer.
- **New check, `check-old-browser.py`:** Chrome without the two missing features, compared with the normal one. Version 23: 12 faults. Version 24: none, and no pixel differs. It is an imitation and not the old engine, so other gaps of Safari 16 can stay hidden.
- **Set aside:** an old WebKit from an old Playwright (an extra installation for a device that the user does not have).
- **Check:** all 14 checks passed. Versions 23 and 24 have the same pixels in a new Chrome: 24 pairs of pictures, both themes.
- **Not checked:** the zoom block on a real iPhone or iPad (the test Chrome does not zoom at all), and a real Safari 16. The user has no access to that iPad.
- **Check on the user's device, passed:** the menu scrolls, the volume slider moves, and two fingers or a double tap do not enlarge the page.

## 2027-01-02: version 25, faster dragging, and no selection

- **Slow dragging, the report:** on the old iPad (see version 24), the pieces did not follow the finger, but came behind it.
- **The cause:** each small movement drew the whole screen again, and the grain of the wood is calculated for each pixel. Measured on a PC with an Intel UHD 770, at 1536 x 1856 pixels: 33 ms for a picture. Without the wood and the lacquer it is 4 ms, and for 9% of the screen 4.5 ms. That this is also the cause on the old iPad is an inference, not a measurement.
- **Now a frame draws only the part that changed** (`touch()` and `render()` in `src/scene.js`): the moved piece before and after, its shadow, and the marked square, about 7% of the screen. The browser keeps the rest (`preserveDrawingBuffer`). The same holds for a piece that glides after a move. Everything is drawn again when the camera, the size, the theme or the marks change, when the page comes back, and when the browser restarts the graphics.
- **Measured in a drag:** 59 pictures per second, before 29. With "Side by side", the board also "turned" by 0 degrees after each move and drew the whole screen 30 times. Now it is once.
- **The look is the same:** no pixel differs from version 24 in 24 pairs of pictures, and none differs from a complete picture during drags in six views. In the trial, 2 to 4 colour values of several million differed by 1 of 255 in a few steps.
- **Set aside:** fewer pixels during a drag (the board gets blurred), and a picture of the wood in place of the calculation (a larger change, and it can change the look). If an old device is still too slow, the next step is a simpler shape for the shadows: a frame has 1.1 million triangles, half of them for the shadows.
- **Selection, the report:** after an accidental double tap on the board, the browser selected a part of the page or all of it, also on new devices.
- **The cause:** the app never forbade it. In Chrome on a PC, only a double click on a text selected something, such as a digit of the clock. That iPhone and iPad take the nearest text is an inference.
- **Now nothing can be selected except in the input fields** (`user-select` in `style.css`). The rule is for each element, because a dialog has its own rule in Chrome. The price: nobody can mark a text to copy it. "Copy the moves (PGN)" works as before.
- **New check, `check-drag.py`:** the picture in and after drags, that only a part is drawn, and the selection. Version 24 fails it.
- **Check:** all 15 checks passed. Also tested once, with a comparison to a complete picture: en passant, castling, promotion, undo, menus, themes, a new window size, a review, and a restart of the graphics.
- **Not checked:** both changes on the old iPad.
- **Check on the user's device:** dragging works, the whole app works well, and a double tap selects nothing. But a double tap now showed a small transparent bubble that moves with the finger, see version 26.

## 2027-01-02: version 26, no magnifying glass after a double tap

- **What the user saw:** a double tap anywhere on the board showed a small transparent bubble that moved with his finger.
- **The cause:** the magnifying glass of iOS for the selection of text. It appears also where a page forbids the selection: WebKit bugs 231161 (since iOS 15), 251572 (iOS 16) and 296492 (July 2025). A style rule cannot stop it. That his bubble is this glass is an inference from his description.
- **Now the app handles each touch on the board, beside it and on the two cards itself** (`preventDefault` at `touchstart`, in `src/main.js`). The browser then starts no gesture of its own. Other developers report this as the solution. The pointer events still come, so taps and drags work as before.
- **Not on buttons, names and menus:** there it would stop presses and scrolling. So a held double tap on a text in a menu can still show the glass.
- **Check:** all 15 checks passed. `check-drag.py` now also tests by touch: which touches the app handles, a move by taps and by a drag, a button, the name, and the pull on the upper card. Chrome has no such glass, so only a real device can show that it is gone.
- **Two traps of the check, not faults of the app:** Chrome sometimes loses the end of an artificial touch (also with version 25: 8 of 24 pulls), so the check then pulls again. (Wrong: it was a fault of the app, see version 27.) And one pixel on the edge of a square flickers between two colours, also between two complete pictures.
- **Check on the user's device, passed:** "So far it looks good". Still open, because nobody has the old iPad at hand: its colours and the speed of dragging there.

## 2027-01-02: version 27, no grey button after a tap, and the running clock keeps a touch

- **What the user saw:** a long press on the time of a player changed the background of the Pause button.
- **The grey, the cause:** the buttons had a `:hover` colour for a mouse. After a tap, a browser keeps `:hover` on the button until the next touch somewhere else. Since version 26 the app handles the touches on the clocks itself, so there the grey stayed even longer. Reproduced in Chrome. That the long press itself switches the colour was not reproduced.
- **Now `:hover` counts only with a mouse** (`@media (hover: hover)`), and a finger makes a button grey only while it presses (`:active`). The same for the pieces in the promotion menu.
- **A second fault, found by the check:** a pull on the upper card failed if it began on a digit of a running clock (4 of 4 slow pulls, also in version 25). The digits are replaced each second. A touch belongs to the element where it began, and when that element leaves the page, the page hears nothing of the touch any more. A possible reason for what the user saw, but not proven.
- **Now a touch goes to the clock and not to a digit** (`pointer-events: none` on `.time *` and `.taken *`): 4 of 4 pulls work.
- **A lesson:** the unstable check of version 26 was explained as a limit of the test, and that was wrong. The separate tests had passed 104 times, because there the clock of the upper player stood still.
- **Check:** all 15 checks passed. `check-drag.py` now pulls slowly from a digit of the running clock, and tests the grey. Version 26 fails both. Chrome cannot imitate the grey under a pressing finger, so a mouse press stands in for it.
- **Check on the user's device, passed:** "It seems to work well".

## 2027-01-02: what was missing in the files

- **Why:** the user asked whether everything is recorded. Four things were only in the conversation or in a temporary folder.
- **Added:** the steps to publish a version and the open check on the old iPad (`CLAUDE.md`), the fast order of the checks (`tests/README.md`), and `check-picture.py`, which was a separate script before. It compares the picture with a complete one after everything that is not a drag.
- **No change of the app,** so no new version.

## Ideas for later

- A message if the start stops, for example because a file did not arrive or the 3D view failed. Now the loading text stays for ever in that case.

- A different time for each player, names of openings, a small tournament for three or more players.
- An icon and a manifest for the Home Screen (as a PNG, see version 20). On an iPhone, this also protects the stored games from the seven-day limit (see version 9).
