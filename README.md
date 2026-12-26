# Video Lock

A small Manifest V3 extension for Chrome, Edge and Brave. It removes the dark shade that video players draw over the picture, and stops window switching from waking the player. The player bar still appears when you move the cursor.

## Install
1. Download this repository (Code, then Download ZIP) and unzip it.
2. Open `chrome://extensions`, `edge://extensions` or `brave://extensions` and turn on Developer mode.
3. Click **Load unpacked**, choose the `video-lock` folder, then reload your video page.

Press **Alt+V** to turn it on or off. It starts off on every page load. If Alt+V does nothing, another extension is probably using it: try **Alt+Shift+V**.

## Limits
It aims to work on any site with an HTML `<video>` element, but not every player has been tested. Players drawn on a canvas are not covered.

## Tests
Run `python -m http.server 8765 --bind 127.0.0.1` in the repository root and open `http://localhost:8765/tests.html`.
