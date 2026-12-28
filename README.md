# Chessboard for two

A 3D chessboard for two people who play on one device, with a chess clock. It runs in the browser of a phone, a tablet or a computer. There is no server behind it, and nothing leaves the device.

**Play:** https://levnir.github.io/chessboard/

- **Board:** realistic Staunton pieces on wood, graphite or a tournament board. The camera angle is free.
- **Play:** drag a piece, or tap it and then its new square. The app knows all the rules.
- **Clock:** twelve common time controls, a custom one, or no clock.
- **Seats:** side by side, face to face, or pass the device.
- **Sounds:** recorded wood for the pieces, a ticking clock for the last ten seconds, a bell when the time is over.
- **History:** past games with a review of each move, a page for each player, and a backup file.
- **Offline:** after the first visit to its web address, the app opens without internet too.

## Open it on your own machine

    python serve.py

Then open http://localhost:8000. `serve.py` also shows the address for a phone or a tablet in the same Wi-Fi. A double click on `index.html` is not enough, because browsers load JavaScript modules only from a server.

There is no build step and nothing to install. Change a file, and reload the page.

## More

`DOCUMENTATION.md` is the full record of the project: how it works, each decision with its reason, and the measurements. `tests/` holds the checks.

## Parts by other people

three.js (MIT), chess.js (BSD-2-Clause), the font Barlow Semi Condensed (OFL), and sounds by Kenney, AntumDeluge, PWL and MouseBYTE (all CC0). The license texts stand beside the files.
