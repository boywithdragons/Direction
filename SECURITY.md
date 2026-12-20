# Security Policy

Report security issues privately through a repository security advisory or another private contact channel. Do not post credentials or sensitive records publicly.

The active web app sends login credentials only to the configured HTTPS Apps Script endpoint. Google spreadsheet access and password checks run in Apps Script. Session tokens and current jobs stay in browser memory and are cleared from the active workspace on logout; a reload requires login. Apps Script validates the username-to-tab mapping on every operation and rejects writes when the sheet revision has changed.

Do not commit `.env`, Apps Script password properties, personal records, or exported backups. The `NuLl` account is passwordless by explicit product requirement, so its tab is accessible to anyone who knows the account name and endpoint.
