# Party Night

## Authoritative add-on ground rules

Read [the archived briefs and milestone mapping](docs/ADDON-MAPPING.md) and
[migration/security notes](docs/ADDON-MIGRATION.md) before subsequent work.
The exact original source has now been recovered from retained attachment history
and archived under `docs/briefs/`; do not fabricate unavailable source material.

- Tonight is normalized **10/6/4/1**, separate from immutable raw scores.
  Competition ties are 1,1,3; rank teams before expanding placements; participation
  never means victory. Award completed tournaments once, not each qualifier.
- Canonical party-person IDs connect roster/pass/room/group/profile records.
  Names never authenticate, reconnect, or merge people. Vacant roster claims and
  join capacity/rate reservations must be atomic and server-authoritative.
- First game starts the night. Explicit End night or 12 idle hours archives it
  without deleting history/roster. Bind games/scorers/tournaments at start; a
  resumed expired session must not silently enter a fresh night.
- Host plays privately by default; public table mode is a separate explicit
  per-game toggle with one private socket. Preserve host grace/transfer,
  spectator cricket, sponsor retention and terminal removal notices.
- All pass games keep versioned recoverable engine/draft/bracket state, absolute
  deadlines, safe private handoffs and exit confirmation. Sound may play through
  silent mode in Expo Go; mute/haptics/background lifecycle still win.
- Anonymous play never needs phone/OTP/account. Profiles are optional, 18+,
  safe-timing-only and suppressed in Kids mode. Automatic offers are once per
  canonical night; persist Not now. Age/privacy and optional marketing remain
  separate, server-timestamped consents. Send no marketing messages.
- Keep Firebase web/AuthProvider, external Neon and Cloudflare boundaries.
  Configured failures never fall back to DevAuth. No SMS/provider activation,
  purchases, model calls, production migrations or publishing without approval.
  Live Firebase sends require independently verified provider-side bypass controls.
- Phone/OTP/provider UID/consent are private: never in room/host/TV/analytics/logs
  or redirect URLs. Native Expo Go uses bounded one-use state/verifier-bound
  re-entry. Guest/native erasure share the deletion fence and reject late writes.
- Development samples/bots/multiple projections must be compile-time gated, use
  actual connected guest seats and only their allowed views; no production query
  flag or endpoint enables them. Regional copy stays marked for native review;
  guest dictionaries stay lazy, native dictionaries stay bundled/offline.
- Retain internal route/action allowlists, server-created authority headers,
  seat-specific projections, Santa capability recovery and transient-only Ulta
  artwork. Never count bundle exports as physical-device/OS/recaptcha acceptance.

Latest amended evidence and external acceptance limits:
[add-on acceptance](docs/ADDON-ACCEPTANCE.md). These rules override contradictory
older development-delivery claims below without rewriting historical reports.

An offline-first party-game hub for get-togethers in India. The full user build
brief was uploaded as `Pasted--Build-brief-Party-Night-working-name-Build-a-party-gam_1796495733737.txt`.

## Scope gates

- Milestones 1–6 have been delivered as a development build. The user has now
  asked to **complete all remaining milestones, 7–11**. This supersedes the
  brief's earlier instruction to stop after each milestone; retain a report
  for each milestone, but do not ask for permission between them.
- The follow-on brief is `attached_assets/Pasted--Build-brief-2-Party-Night-games-and-features-after-lau_1796530765158.txt`.
  Extend working code without rebuilding or restyling it; report conflicting
  requirements before changing them.
  Keep external publishing and real purchases behind separate explicit approval.
- Milestone 1: Expo Go host; saved roster; nightly leaderboard; all 25 game
  tiles, unbuilt ones marked Soon; offline toolkit; complete pass-and-play
  Imposter; English, Hindi and Hinglish with separate UI/content languages.
- Milestone 2: remaining specified pass-and-play games.
- Milestone 3: Cloudflare room infrastructure and guest browser, then room games.
- Milestone 4: trackers, music, accounts and premium.
- Milestone 5: accessibility/performance/offline polish and store handoff.

## Run and check

- Managed preview: `artifacts/party-night: expo`.
- `pnpm --filter @workspace/party-night run typecheck` — mobile TypeScript.
- `pnpm --filter @party-night/engine run typecheck` — shared engine TypeScript.
- `pnpm --filter @party-night/content run typecheck` — content TypeScript.
- `pnpm exec vitest run packages/engine packages/content` — engine/privacy/content tests.
- `pnpm run typecheck` — all workspace packages.
- No secrets are needed for Milestone 1.

## Source layout

- `apps/mobile` points to `artifacts/party-night` so the requested layout and
  Replit's managed Expo preview refer to the same source, not duplicate apps.
- `apps/guest-web` points to the managed browser client at `artifacts/party-guests`.
- `apps/server` contains the Hono Worker with local Durable Objects, KV and R2.
- `packages/engine`: pure TypeScript contracts, seeded RNG and all game reducers.
- `packages/content`: validated, bundled JSON packs.
- `packages/tokens`: shared Night Out palette and font tokens.
- `HANDOFF.md`: implementation decisions, limits and future integration requirements.

## Standing product constraints

- Expo Go only: Expo SDK modules and pure-JS dependencies. No custom native builds.
- Backend target is **Cloudflare**, not this project's scaffolded Express server,
  database, auth or storage. The generated API/DB packages are unused for app features.
- The future Worker uses Hono, per-room Durable Objects and hibernating WebSockets.
  Attempt `wrangler dev` when implementing that milestone; only if it fails may
  a thin Node preview adapter wrap the same room logic. Production stays on Cloudflare.
- Future accounts: the user specifically requested DevAuth behind an interface
  for development and Firebase as the target, not Clerk or Replit Auth.
- Future premium: one lifetime purchase, no ads. No real-money game mechanics.
  Poker/Teen Patti/Tambola are points-only trackers.
- Every engine must expose meta/createState/reduce/viewFor/result. No React,
  network, timers or `Math.random` in engine code. Inject seeded randomness and time.
- Private roles/words/votes must never appear in another viewer's slice, including
  the host/table public view. Keep a regression test for that contract.
- Reuse player roster and tonight's points across games. Preserve roster on a nightly reset.
- Use only game names in the brief. Film titles are permitted as content, but no
  song lyrics, copyrighted music or existing characters.
- Packs are written independently in all three languages. Spicy packs stay empty
  behind an 18+ confirmation gate until the user supplies content.
- All new games in the follow-on brief are free. Use KV settings for feature gates.
  New room text needs host answer/player removal and family-level abusive-word masking.
- Ulta Pulta chains must stay transient, never in accounts, room persistence or R2.
  Restart/expiry must explain the loss. Live Draw & Guess strokes are also transient;
  Nakli active-game canvases follow the room's normal retention instead.
- Mark every Jhootha Jawab question `needs fact check`. Milestone reports must
  list working features, mocks, decisions, missing secrets, review-needed content
  and phone test steps.

## Look and feel

The user specified Night Out: dark `#0B0B14`, raised `#151524`, white
`#F5F5FA`, glass cards, violet/pink/amber accents; Baloo 2 display and Mukta body.
Imposter uses neon cyan and magenta. Player emoji avatars are explicitly requested.
