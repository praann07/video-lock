# Store listing for Video Lock

Text and answers to paste into the Chrome Web Store (and Edge Add-ons) forms.

## Name
Video Lock

## Summary (132 characters max)
Removes the dark shade and pop-ups over videos, stops window switching from waking the player, and can hide the seek line.

## Category
Tools (or Accessibility)

## Language
English

## Description
Watching a video and the player keeps dimming the picture, showing a pop-up card, or waking up every time you switch windows? Video Lock keeps the video clear.

Press Alt+V on any video page, or click the toolbar button, and Video Lock:
• removes the dark gradient and dimming layers that players draw over the picture
• hides pop-up cards that cover the video
• stops switching windows or apps from waking the player
• can hide the progress line while you watch (your choice, in the popup)

It keeps what you need: the player bar, buttons, subtitles and keyboard shortcuts like Space, the arrow keys and F all keep working. It starts off on every page, so normal browsing is never affected.

Private by design: no data collection, no analytics, no network requests. The only thing it saves is your progress-line setting, in your browser's own storage.

Free and open source (MIT). Report a site that doesn't work, or help improve it: https://github.com/praann07/video-lock

Made by Praneeth (github.com/praann07).

## Single purpose
Video Lock removes visual overlays (dark shades, pop-up cards and optionally the progress line) that video players draw on top of videos, and stops window switching from waking the player, when the user turns it on.

## Permission justifications
- **storage:** saves one user setting, whether to show the progress line, so it is remembered between pages.
- **Content script on all sites (`<all_urls>`, all frames):** videos and embedded players appear on any website and inside iframes. The script does nothing until the user presses Alt+V or the toolbar button on that tab, and it never reads or sends page content.

## Remote code
No. All code is in the package.

## Data usage (privacy practices tab)
- Collects none of the listed data types.
- Certify: not sold to third parties; not used for purposes unrelated to the single purpose; not used for creditworthiness or lending.

## Privacy policy URL
https://github.com/praann07/video-lock/blob/main/PRIVACY.md

## Homepage / support URL
https://github.com/praann07/video-lock

## Images
- Store icon 128×128: `video-lock/icons/icon-128.png`
- Small promo tile 440×280: `store/promo-440x280.png`
- Screenshots 1280×800 (at least 1, up to 5), to take in Chrome with the extension loaded:
  1. A video page with the lock on and the picture clear, the "Video Lock: ON" note in the corner.
  2. The same moment with the lock off, showing the shade, for comparison.
  3. The popup open, showing "Lock this tab" and "Show the progress line".

## Package
Zip the contents of the `video-lock` folder (manifest.json at the top of the zip). Each release on GitHub has this zip attached.
