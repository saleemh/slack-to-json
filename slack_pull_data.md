# `slack_pull_data.js`

This file is a browser-side Slack message capture helper.

It is meant to be pasted into the DevTools console while viewing Slack in a web browser. Once loaded, it captures Slack API responses for channel history and thread replies, keeps them in memory, and lets you download the collected data as a JSON file.

In this repo, this script is the manual fallback path. The primary workflow is the side-loaded Chrome extension in `chrome-extension/`.

## What it captures

The script watches Slack web requests to:

- `conversations.history`
- `conversations.replies`

It stores:

- channel history messages
- thread replies
- basic capture metadata such as timestamps and request counts

The capture is in-memory only until you call the download function.

## Basic usage

### 1. Open Slack in a browser

Open your Slack workspace in Chrome or another Chromium-based browser and navigate to the channel you want to capture.

This script works in the Slack web app because it hooks the page's network activity.

### 2. Open DevTools

Open browser DevTools, then switch to the JavaScript console.

Common shortcuts:

- macOS: `Cmd + Option + I`
- Windows/Linux: `Ctrl + Shift + I`

### 3. Paste in `slack_pull_data.js`

Copy the full contents of `slack_pull_data.js`, paste it into the console, and press Enter.

If it loaded successfully, the console will show:

```text
✅ Slack capture enabled. Scroll to load messages, then run:
   __slackCap.stats()
   __slackCap.download({threads:true})
```

### 4. Load the messages you want

The script only captures Slack API responses that happen after it has been injected.

To collect data:

- scroll through the channel to trigger more `conversations.history` requests
- open thread panes to trigger `conversations.replies` requests
- continue until the history and replies you care about have loaded

### 5. Check capture progress

Run:

```js
__slackCap.stats()
```

This returns an object like:

```js
{
  history_msgs: 250,
  reply_msgs: 42,
  hits: 18,
  startedAt: "2026-03-28T12:34:56.000Z"
}
```

### 6. Download the JSON

To export both history and replies:

```js
__slackCap.download({ threads: true })
```

To export only channel history:

```js
__slackCap.download({ threads: false })
```

This downloads a file named roughly like:

```text
slack-capture-2026-03-28T12-34-56-000Z.json
```

### 7. Reset and start over if needed

Run:

```js
__slackCap.reset()
```

This clears all currently stored messages and resets capture metadata.

## Output format

The downloaded JSON has this shape:

```json
{
  "meta": {
    "startedAt": "...",
    "hits": [],
    "exportedAt": "...",
    "history_msgs": 0,
    "reply_msgs": 0,
    "userAgent": "..."
  },
  "history": [
    {}
  ],
  "replies": [
    {}
  ]
}
```

Notes:

- `history` contains channel messages collected from `conversations.history`
- `replies` contains thread messages collected from `conversations.replies`
- messages are deduplicated in memory before export
- both arrays are sorted by Slack timestamp (`ts`) before download

## Important limitations

- It only captures data loaded after the script is injected.
- It cannot export messages that Slack has not fetched into the page yet.
- Thread replies are only captured if the relevant threads are opened or otherwise requested by Slack.
- Reloading the page removes the injected hook and clears in-memory state.
- If Slack changes its client behavior or API request names, this script may need updating.

## Suggested workflow with this repo

1. Use the Chrome extension in `chrome-extension/` for the normal workflow.
2. Use `slack_pull_data.js` only when you want or need the manual DevTools path.
3. Convert captured JSON into XLSX using `slack_json_to_xls.py` if you are working from the command line.

## Can this be packaged as a Chrome extension?

Yes. The easiest approach is a Chrome extension with:

- a popup containing a `Start Capture` button
- a content script or injected page script that installs the same hooks as `slack_pull_data.js`
- a `Download JSON` button that asks the page script for the captured data and saves it using the Chrome downloads API

### Why it cannot be only a popup script

The current capture works because it patches `window.fetch` and `XMLHttpRequest` in the Slack page context. A normal isolated content script does not always share the exact same execution context as the page, so the extension usually needs to inject a script tag or use Chrome's scripting APIs to run the hook logic in the page context.

### Minimal extension architecture

- `manifest.json`
- `popup.html`
- `popup.js`
- `content.js`
- `page-hook.js`

Typical flow:

1. User opens Slack in Chrome.
2. User clicks the extension icon.
3. User presses `Start Capture`.
4. The extension injects the hook code into the current Slack tab.
5. User scrolls and opens threads in Slack.
6. User presses `Download JSON`.
7. The extension pulls the collected data from the page and downloads it as a `.json` file.

### Important caveats for an extension

- You still need the user to scroll and open threads so Slack actually requests the data.
- The extension would make the workflow easier, but it would not magically fetch channel history that Slack has not loaded.
- Slack UI or network changes may require maintenance.
- Depending on your organization's policies, browser extension distribution may need review.

## Extension status

This repo now includes an initial `chrome-extension/` scaffold for a simple Chrome extension. The current implementation direction is:

- keep the manual DevTools script working as-is
- inject the same capture approach into the Slack page context
- expose simple popup actions for start, stats, reset, and JSON download

The extension is intended to stay small and practical. It does not replace the need to scroll channels and open threads so Slack actually loads the data.
