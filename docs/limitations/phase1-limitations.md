# Foundation Limitations

The active web app requires a deployed Apps Script Web App and its three mapped tabs. Automated tests mock the proxy and cannot validate a live Google deployment, its permissions, or browser cross-origin behavior. A live login and read/write round trip is required before production use.

The `NuLl` account deliberately has an empty password. Anyone who knows its username and endpoint can access that tab. Apps Script limits failed login attempts per username, but this does not protect a passwordless account.

The local API, database vault, and plugin runtime remain separate foundations. They are not used by the hosted web app.
