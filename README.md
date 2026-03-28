# slack-to-json

Side-loaded Chrome extension and supporting tools for:

- capturing Slack Web message data already loaded in the browser
- exporting captured data to JSON or XLSX
- converting captured JSON into XLSX from the command line when needed

## Important Notice

This project is not affiliated with, endorsed by, or sponsored by Slack.

Use of these tools may violate Slack terms, workplace policies, retention rules, export restrictions, or other legal obligations depending on how and where they are used. Only use this project with authorization from the relevant workspace owner or administrator, and only for data you are independently authorized to access and export.

This project is provided "as is", without warranty of any kind, and use is at your own risk. To the maximum extent permitted by law, the maintainers disclaim liability arising from use of this project. See `LEGAL.md`, `PRIVACY.md`, and `LICENSE` for additional details.

## Primary Workflow

The intended end-state of this repo is a side-loaded Chrome extension.

Use the extension when you want the normal workflow:

1. Load `chrome-extension/` into Chrome with `Load unpacked`.
2. Open Slack Web.
3. Click `Start Capture`.
4. Scroll channels and open threads so Slack loads the data you want.
5. Export the result as JSON or XLSX.

## Load The Chrome Extension

The repo includes a Chrome extension in `chrome-extension/`.

### Install It In Chrome

1. Open `chrome://extensions`.
2. Turn on `Developer mode`.
3. Click `Load unpacked`.
4. Select the repo's `chrome-extension/` directory.

After loading, Chrome should show a new extension named `Slack Capture Export`.

If you change files in `chrome-extension/`, go back to `chrome://extensions` and click the extension's reload button before testing again.

### Use It On Slack Web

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

## Supporting Tools

### `slack_pull_data.js`

Manual fallback capture script for the Slack web app. Paste it into DevTools, then scroll channels and open threads so Slack loads data into the page. It hooks Slack's `fetch` and `XMLHttpRequest` traffic for:

- `conversations.history`
- `conversations.replies`

It keeps captured messages in memory, deduplicates them, and can download a combined JSON export.

### `slack_pull_data.md`

Usage notes for the manual DevTools capture flow, including what gets captured, how to trigger more data to load, and how to export JSON.

### `slack_json_to_xls.py`

Python converter that reads Slack JSON variants and writes a tabular `.xlsx` file. It normalizes common message fields such as timestamps, text, reactions, files, attachments, and thread metadata.

## Manual Fallback Workflow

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
  README.md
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

The extension is the main product in this repo. The standalone script and Python converter remain useful as fallback and support tools.
