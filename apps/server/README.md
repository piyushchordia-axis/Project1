# Party Night Cloudflare backend

Hono Worker with one hibernating Durable Object per room. It imports the shared
engines, validates actor identity, and sends only each socket's private projection.
Actual local KV and R2 bindings provide manifest/pack storage. Accounts use an
explicit KV development mock until external Neon is connected.

`wrangler dev` was successfully run; no Node replacement was needed. Start the
managed `artifacts/party-guests: Cloudflare rooms` workflow. Do not deploy or use
the scaffolded Express/database services. `DEV_AUTH=true` enables labelled
development auth/purchase mocks and must not be shipped publicly.

See `../../HANDOFF.md` for endpoints, migration boundaries and activation gates.
