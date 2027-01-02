# Checks

Each check opens the app in Chrome, touches it, and prints one line for each result. None of them changes the app.

    python tests/check-start.py

They need Google Chrome, and Python 3 with the packages `playwright`, `pillow` and `numpy` (`python -m pip install playwright pillow numpy`). The command `playwright install` is not necessary. All 16 take about 10 minutes one after another, and less than 4 minutes in the order below. They come from a cloud machine without a graphics card, so some of them wait longer than necessary. They were written fast, one for each question of the user, and are not polished. The player names in them are made up.

The checks write their pictures and files to `tests/out/`. Git ignores this folder, because each run makes them again.

| File | What it checks | Good result |
|---|---|---|
| `check-start.py` | Start, Continue, the free board in a pause, new game, rematch, reload, another app, and the sound rule of iPhone and iPad | `BAD: 0` |
| `check-signals.py` | Ticks, bell, two notes | `BAD: 0` |
| `check-silence.py` | The app sends nothing to the speaker between the sounds | "exactly 0" three times. The highest value of the move differs from run to run (seen: -5 to 0 dB), because the app picks one of five recordings by chance |
| `check-loudness.py` | Moves are equally loud, also the first one after the menu | all about 50 |
| `check-variants.py` | Loudness and highest value of each recording | spread below 1 dB for the phone speaker, highest value below 1 |
| `check-menus.py` | Grip, height and scrolling of the menus on four screen sizes | each line begins with "ok" |
| `check-taps.py` | A tap on each movable piece at three camera angles | `wrong []` |
| `check-games.py` | Mate, replay, players, backup, reload | see the lines |
| `check-end.py` | Drag, undo after a mate, promotion, end of time | see the lines |
| `check-layout.py` | The whole board fits on eight screen sizes | "fits" |
| `check-start-button.py` | The Start button stays between the pieces | positive numbers |
| `check-review.py` | The words and buttons of a review | `[0, 4, 0, 1, 0]` |
| `check-drag.py` | During a drag, only a part of the screen is drawn, and the picture is the same as a complete one. A double tap selects nothing, and the app handles each touch on the board and the cards itself. Taps, drags and the pull for a new version work by touch. A button is grey only while a finger presses it, or under a mouse | `BAD: 0` |
| `check-picture.py` | The picture is complete after castling, promotion, undo, menus, themes, a review, and a restart of the graphics | `BAD: 0` |
| `check-old-browser.py` | Chrome without `light-dark()` and popovers, as Safari 16, looks the same as the normal one, in both themes. No element allows a zoom by touch | `BAD: 0` |
| `check-offline.py` | The app opens after the server has stopped, and a new version arrives | no failed requests |

**The fast order.** Too many at once disturb each other, and the checks of sound and time need a quiet machine:

1. `check-menus.py` and `check-drag.py` start first and run beside step 2 and 3.
2. Together: games, end, offline. Then together: layout, review, taps.
3. Together: start-button, old-browser, picture. Then wait for all of them.
4. In pairs: start and loudness, then signals and silence. Variants runs last.

Some checks have no fixed good result ("see the lines"). Keep the output of each version outside the project, and compare it with the version before. Only dates, version texts and measured values may differ.

If a check gives different results from run to run, find the reason before you publish. In version 26 this looked like a limit of the test, and it was a fault of the app.

One check runs by hand on a real device: `file-window.html` shows which way of opening a file window works there. Its public address is https://levnir.github.io/chessboard/tests/file-window.html
