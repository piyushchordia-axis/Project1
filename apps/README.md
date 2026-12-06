# Party Night applications

- `mobile` is a symlink to `../artifacts/party-night`. This keeps the requested
  application entry point while retaining Replit's managed Expo preview.
- `guest-web` is a symlink to `../artifacts/party-guests`, the React/Vite guest client.
- `server` contains the Cloudflare Worker and hibernating room Durable Object.

Offline native games and optional local guest rooms are implemented. The scaffolded `artifacts/api-server`,
database libraries and mockup sandbox are not used for app features.
See `../HANDOFF.md` for service mock boundaries, verification and release gates.
