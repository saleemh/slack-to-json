# slack-to-json

Focused tools for:

- capturing Slack Web message data from the browser
- exporting the captured data to JSON
- converting captured JSON into XLSX for analysis

This repo is intentionally narrow. The immediate goal is a practical capture workflow that works today, followed by a simple Chrome extension so users can click a button instead of pasting code into DevTools.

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

The repo now contains an initial `chrome-extension/` scaffold that starts this milestone. The extension is meant to stay simple and practical rather than becoming a large browser app.
