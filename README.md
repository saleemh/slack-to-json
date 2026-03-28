# slack-to-json

Focused tools for:

- capturing Slack Web message data from the browser
- exporting the captured data to JSON
- converting captured JSON into XLSX for analysis

This repo is intentionally narrow. The immediate goal is a practical capture workflow that works today, followed by a simple Chrome extension so users can click a button instead of pasting code into DevTools.

## Important Notice

This project is not affiliated with, endorsed by, or sponsored by Slack.

Use of these tools may violate Slack terms, workplace policies, retention rules, export restrictions, or other legal obligations depending on how and where they are used. Only use this project with authorization from the relevant workspace owner or administrator, and only for data you are independently authorized to access and export.

This project is provided "as is", without warranty of any kind, and use is at your own risk. To the maximum extent permitted by law, the maintainers disclaim liability arising from use of this project. See `LEGAL.md`, `PRIVACY.md`, and `LICENSE` for additional details.

## Current Tools

### `slack_pull_data.js`

Browser-side capture script for the Slack web app. Paste it into DevTools, then scroll channels and open threads so Slack loads data into the page. It hooks Slack's `fetch` and `XMLHttpRequest` traffic for:

- `conversations.history`
- `conversations.replies`

It keeps captured messages in memory, deduplicates them, and can download a combined JSON export.

### `slack_pull_data.md`

Usage notes for the manual DevTools capture flow, including what gets captured, how to trigger more data to load, and how to export JSON.

### `slack_json_to_xls.py`

Python converter that reads Slack JSON variants and writes a tabular `.xlsx` file. It normalizes common message fields such as timestamps, text, reactions, files, attachments, and thread metadata.

## Current Workflow

1. Open Slack Web in Chrome.
2. Paste `slack_pull_data.js` into DevTools.
3. Scroll through the channel and open threads you care about.
4. Run `__slackCap.download({ threads: true })` to save JSON.
5. Convert the JSON to Excel:

```bash
python slack_json_to_xls.py input.json output.xlsx
```

## Load The Chrome Extension

The repo now includes a minimal Chrome extension in `chrome-extension/` for a click-based workflow.

### Install It In Chrome

1. Open `chrome://extensions`.
2. Turn on `Developer mode`.
3. Click `Load unpacked`.
4. Select the repo's `chrome-extension/` directory.

After loading, Chrome should show a new extension named `Slack Capture Export`.

If you change files in `chrome-extension/`, go back to `chrome://extensions` and click the extension's reload button before testing again.

### Use it on Slack Web

1. Open Slack Web in Chrome.
2. Click the extension icon.
3. Click `Start Capture`.
4. Scroll the channel and open any threads you want included.
5. Click `Refresh Stats` to confirm messages are being collected.
6. Click `Download JSON` to save the raw capture, or `Export XLSX` to save a spreadsheet directly.

Important:

- the extension uses the same capture approach as `slack_pull_data.js`
- it only captures requests that happen after capture starts
- users still need to scroll and open threads so Slack actually loads the data
- the XLSX export is produced locally in the browser from the captured JSON data

## Distribution Recommendation

If you want the broadest practical distribution with lower risk, publish this project as source code for self-hosting or manual sideloading and avoid claiming that it is approved by Slack or suitable for the Chrome Web Store in its current form.

Because the extension works by injecting a page hook into Slack Web and capturing message traffic loaded in the browser, public distribution carries meaningful platform-policy risk that disclaimers alone do not eliminate.

## Target Repo Structure

This is the intended shape as the repo grows, while keeping scope tight:

```text
README.md
slack_pull_data.js
slack_pull_data.md
slack_json_to_xls.py
chrome-extension/
  manifest.json
  popup.html
  popup.css
  popup.js
  content.js
  page-hook.js
docs/
  extension-notes.md
examples/
  sample-export.json
```

Not every directory above needs to exist immediately. The next priority is a working extension scaffold, not a full repo reorganization.

## First Milestone

Build a minimal loadable Chrome extension that:

- works on Slack Web
- injects the existing capture logic into the page context
- shows capture status
- resets in-memory capture state
- downloads the captured JSON

This keeps the original DevTools workflow available while making the extension the first practical one-click alternative.

## Status

The repo now contains a working first-pass `chrome-extension/` scaffold for the initial milestone. The extension is meant to stay simple and practical rather than becoming a large browser app.
