# Architecture Overview

## Active web app

`apps/web` is the active React and TypeScript single-page app. It can be hosted on GitHub Pages. The entire workspace is gated by a server-validated login. Sessions and current jobs are held in memory; a reload requires login.

The web app calls a Google Apps Script Web App over HTTPS. Apps Script validates the exact username and password, issues a short-lived session token, selects the user's fixed tab, and reads or writes the hardcoded spreadsheet. The browser never receives Google credentials. The 15 tracker columns keep their original order. `Column 1` carries tagged rich-job metadata while preserving any existing text in that cell. Writes include the last read revision and fail if the sheet changed.

```mermaid
flowchart LR
    User --> Web[React web app]
    Web -->|username and password at login; session token afterward| Proxy[Apps Script Web App]
    Proxy -->|fixed spreadsheet and mapped tab| Sheet[Google Sheet]
```

`apps/api`, `packages/database`, and related packages are retained local API foundations and are not used by the active hosted web app.

## Product constraints

- Do not put passwords, Google credentials, or write permissions in Vite variables or client code.
- Do not send communications or submit applications without explicit user approval.
- Treat job-source content as untrusted.
