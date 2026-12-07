// Dynamic Expo config.
//
// Its only job is to inject the admin API token from an env var at BUILD time
// instead of committing it. The token used to be hardcoded in app.json's
// `extra.adminApiToken` and leaked in git history, so it was removed; the app
// (src/api/client.ts) still reads it from `extra.adminApiToken`, which we now
// populate here from process.env.ADMIN_API_TOKEN.
//
// Set it as an EAS secret before building (run inside apps/mobile):
//   eas secret:create --scope project --name ADMIN_API_TOKEN --value <token>
// EAS exposes secrets as env vars during the build, so this picks it up.
// Locally (no secret) it resolves to '' and client.ts simply sends no auth
// header — the app still runs, admin endpoints just return unauthorized.
//
// Expo passes the static app.json content in as `config`, so every field there
// is preserved; we only add/override extra.adminApiToken.
module.exports = ({ config }) => {
  config.extra = {
    ...(config.extra || {}),
    adminApiToken: process.env.ADMIN_API_TOKEN || '',
  };
  return config;
};
