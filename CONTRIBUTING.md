# Contributing to Video Lock

Thanks for helping. Most fixes are about one site's player, and those are very welcome.

## Report a problem
Open a [bug report](https://github.com/praann07/video-lock/issues/new/choose) with the site, a link to a public video if there is one, your browser and version, and what you see.

## Make a change
1. Fork the repository and create a branch.
2. Load the `video-lock` folder with **Load unpacked** (see the README) and reproduce the problem.
3. Add a failing test to `tests.html` that shows the problem, then fix it.
4. Run the tests (see the README) and check that every one passes.
5. Open a pull request. Say which sites and browsers you tried.

## Ground rules
- Keep it small: no build step, no dependencies, plain JavaScript.
- No data collection, no analytics and no network requests.
- Don't add permissions unless the change can't work without them, and explain why in the pull request.
- Changes to `main` go through a pull request with one approval.

By contributing you agree that your work is released under the [MIT License](LICENSE) and that you follow the [code of conduct](CODE_OF_CONDUCT.md).
