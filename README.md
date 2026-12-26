# Video Lock

A small browser extension for Chrome, Edge and Brave that keeps videos clear.

![Video Lock removes the shade over a video and lets you hide the progress line](store/screenshots/3-progress-line.png)

- Removes the dark shade and pop-up cards that players draw over the picture.
- Stops switching windows or apps from waking the player.
- Lets you hide the progress line while you watch.
- Keeps the player bar, buttons, subtitles and keyboard shortcuts working.

It collects nothing and makes no network requests. See the [privacy policy](PRIVACY.md).

## Install

**From the Chrome Web Store:** coming soon.

**From GitHub:**
1. Download `video-lock-<version>.zip` from the [latest release](https://github.com/praann07/video-lock/releases/latest) and unzip it.
2. Open `chrome://extensions`, `edge://extensions` or `brave://extensions` and turn on **Developer mode**.
3. Click **Load unpacked**, choose the unzipped `video-lock` folder, then reload your video page.

## Use

- Press **Alt+V** on a video page to turn the lock on or off. It starts off on every page load.
- Or click the Video Lock icon in the toolbar and press **Turn on**.
- In the same popup, switch **Show the progress line** off to hide the seek bar line while the lock is on. You can still click where it was to seek.

If Alt+V does nothing, another extension or the site may be using it. Use the toolbar button instead.

## Limits

It aims to work on any site with an HTML `<video>` element, but not every player has been tested. Players drawn entirely on a canvas are not covered. If a site doesn't work, please [open a bug report](https://github.com/praann07/video-lock/issues/new/choose) with the site and your browser.

## Contributing

Bug reports, site fixes and new ideas are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md) and the issues labelled [good first issue](https://github.com/praann07/video-lock/labels/good%20first%20issue).

## Tests

Run `python -m http.server 8765 --bind 127.0.0.1` in the repository root and open `http://localhost:8765/tests.html` in Chrome. The page title shows `PASS` when every test passes. The same tests run in headless Chrome on every pull request.

## Author

Made by Praneeth: [website](https://praann07.github.io) · [GitHub](https://github.com/praann07). Released under the [MIT License](LICENSE).
