# Chrome Extension

This directory contains the side-loaded Chrome extension for `slack-to-json`.

## Load It In Chrome

1. Open `chrome://extensions`.
2. Turn on `Developer mode`.
3. Click `Load unpacked`.
4. Select this `chrome-extension/` directory.

Chrome should then show an extension named `Slack Capture Export`.

## Reload After Changes

If you edit anything in this directory:

1. Go back to `chrome://extensions`.
2. Find `Slack Capture Export`.
3. Click the reload button.

## Basic Test

1. Open Slack Web in Chrome.
2. Click the extension icon.
3. Click `Start Capture`.
4. Scroll the channel and open one or more threads.
5. Click `Refresh Stats`.
6. Confirm message counts increased.
7. Click `Download JSON` or `Export XLSX`.

## Notes

- the extension only captures Slack data loaded after capture starts
- users still need to scroll channels and open threads so Slack fetches that data
- the capture logic is injected into the Slack page context
