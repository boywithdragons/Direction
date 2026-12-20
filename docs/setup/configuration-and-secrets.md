# Configuration and Secrets

The active web app loads Vite environment variables from the repository root. Copy `.env.example` to `.env` there. Set `VITE_SHEETS_PROXY_URL` to the deployed Apps Script `/exec` URL. This URL is public configuration; do not put passwords or Google credentials in `VITE_*` variables.

In the Apps Script project's Script properties, set `PASSWORD_BOYWITHDRAGONS` and `PASSWORD_MISSDRAGON` to the supplied exact passwords. The `NuLl` account has an empty password by request. Its `requirePassword` setting is in `apps-script/Code.gs`. Give the Apps Script deployer edit access to the fixed spreadsheet and deploy the Web App to execute as its owner. `boywithdragons` uses the existing `Sheet1`. The first successful login creates `Sheet2` and `Sheet3` if missing.

For GitHub Pages, set the repository Actions variable `VITE_SHEETS_PROXY_URL` to that `/exec` URL. The deployment workflow sets `VITE_BASE=/Direction/`. The UI can deploy without the variable, but login cannot finish until the Apps Script project is deployed and that variable is set.

The optional local API and SQLite vault are separate foundations. They do not supply authentication or sheet access to the active web app.
