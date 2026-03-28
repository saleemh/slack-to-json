# Privacy Notice

This privacy notice describes the behavior of the code in this repository as published in source form. It is not a promise about third-party forks, repackaged builds, or modified versions.

## Summary

The current tools in this repository are designed to capture Slack message data that has already been loaded into the user's browser session, package that data into JSON, and optionally convert exported JSON into `.xlsx`.

Based on the current source code in this repository:

- the Chrome extension and browser script capture message data, replies, and related metadata from Slack Web requests loaded in the user's browser
- captured data is kept in browser memory until the user resets it or downloads an export
- the extension's JSON export is downloaded to the user's own machine through the browser download flow
- the Python converter processes local JSON files supplied by the user and writes a local `.xlsx` file
- the repository code does not send captured Slack data to project maintainers or third-party servers

## Data The Tools May Handle

Depending on what Slack has loaded into the browser, exported data may include:

- message text
- replies and thread metadata
- reactions
- attachments and file metadata
- timestamps and capture metadata
- browser user agent included in export metadata

Users should assume exported content may contain confidential, personal, regulated, or employer-owned information.

## User Control and Responsibility

Users are responsible for:

- deciding whether they are authorized to capture and export the data
- reviewing exported files before sharing, storing, or further processing them
- protecting local files created by the browser export or `.xlsx` conversion workflow
- deleting local exports when they are no longer needed

## No Maintainer Access

The current repository code does not provide a backend service for maintainers to receive, host, review, or delete exported Slack data. If you use a fork, packaged build, or hosted derivative, review that distributor's privacy terms separately.

## Public Distribution Notes

If you publicly distribute this project or a derivative build to third parties, you may need additional disclosures, a support contact, incident reporting procedures, and a jurisdiction-specific privacy policy. Slack's terms and browser-store rules may impose additional requirements beyond this repository notice.

## Security and Issue Reporting

If you discover that a distributed build of this project is transmitting data unexpectedly or handling exports insecurely, stop using that build and contact the distributor or maintainer for that specific version. If this upstream repository provides a public issue tracker, use it for source-code security reports unless a different reporting channel is published.
