# Party Night — development handoff

> **Add-on amendment:** Read [current acceptance](docs/ADDON-ACCEPTANCE.md),
> [source/milestone mapping](docs/ADDON-MAPPING.md) and
> [migration/security controls](docs/ADDON-MIGRATION.md) first.
> The add-on's standing rules in `replit.md` supersede older claims below.
> The exact original brief was recovered and archived; no source was fabricated.
> The two confirmed Milestone 7 defects are now separately fixed and tested.
> Raw points remain raw; Tonight uses independent normalized placements.
> DevAuth OTP is a labelled **no-SMS development mock**, not real phone verification.
> No production migration, provisioning, integration, publishing or store submission
> was performed. Exports do not establish physical-device/OS/provider acceptance.

**Current extension:** Milestones 7–11 extend the working development build.
Reports: [7](MILESTONE7.md), [8](MILESTONE8.md), [9](MILESTONE9.md),
[10](MILESTONE10.md), [11](MILESTONE11.md). The existing
[Milestone 6 report](MILESTONE6.md) remains the TV/recap baseline.

The new delivery adds five games, six tools, persistent lineups, groups,
private custom packs, five occasion presets, five regional languages, Mystery
Night, a capped generation interface/mock, and real Cloudflare/in-memory
transport implementations. **It does not activate declined integrations,
publish anything, make purchases or call a model provider.**

## Current verification and remaining human checks

- Workspace TypeScript: passing.
- Shared engine/content/transport/API/native-sharing suite: **297 tests passing**.
- `node apps/server/test/live-regressions.mjs`: **49 real local
  Cloudflare/connected WebSocket checks passing**. Only generated fixture
  rooms/accounts are touched. Covers private views, chain lifecycle,
  spectator-host cricket, Santa link consistency and pack report/revocation.
- The public Mystery TV page was visually checked, with no private sheets
  or input controls. Browser import-to-play and final native exports are
  recorded in the final acceptance addendum below.
- Physical Android/iOS Expo Go, low-end FPS, WhatsApp delivery, screen-reader
  operation, native-speaker review and external production services are
  **not verified**. No build/export is evidence of those physical checks.

### Final acceptance addendum — 6 December 2026

- Both iOS and Android Hermes exports succeeded after the final app changes.
  Generated outputs and the final validation log are in the ignored
  `generated-artifacts/` directory, not Git or deployment assets.
- Final guest build: **126.82 KB gzip initial JavaScript**, below the existing
  150 KB budget. Regional dictionaries are genuinely dynamic imports, loaded
  only for the selected regional language, not eager preloaded chunks.
- Browser checks passed for anonymous private-pack import, repeat-import
  update without duplication, reload persistence and literal-text rendering.
  The first pass found a stale lobby after Start. Versioned snapshots,
  read-after-write refresh and socket health checks fixed it; a targeted
  follow-up confirmed one Start click opens the ready panel and then the
  writing timer without reload. It did not repeat the already-passed import
  checks or exercise every subsequent voting phase.
- The native web Party extras route and public Mystery TV view rendered.
  Native signed-in screens were **not visually verified**. Account/library
  endpoint and ownership tests are not a substitute for that UI acceptance.
  The five regional guest language switches also still need visual review
  after their lazy dictionary arrives.
- New analytics events now fire from successful actions, not just type
  declarations. They carry bounded game/mode/count/mock/update information,
  never player identities, pack titles, private text or capability tokens.
  Native pack creation/import means a successful **device save**; cloud
  synchronization is separately reported and can still fail. The development
  adapter does not enable an external analytics service.
- Recommendation metadata includes Imposter as well as the other games.
  Offline lineups cannot select room mode even when everyone has a phone.
  Rejected room actions do not reset connected sockets, and a failed private
  Santa draw restores the previous round rather than exposing a provisional
  assignment.
- Final access checks reject internal feature paths for existing and nonexistent
  rooms, strip client-supplied internal identity/entitlement headers, and allow
  only named public feature actions. Encoded path traversal and forged generation
  entitlement attempts are covered against the actual Worker.
- Authenticated account/device owners can retrieve the same Santa capability
  after a lost response, cancelled sharing or a sharing failure. A private,
  per-draw signing key stays server-side; it is absent from library/public
  projections. Room-issued per-seat links cannot be recovered through the
  organizer claim API. Native sharing marks completion only when the platform
  reports a successful share action; that is not a WhatsApp delivery receipt.
- The existing `local-room-regression.mjs` also passed after the route changes:
  real host/premium retention through table switching/reconnect, genuine
  departure handover, and private Jasoos ballot/impersonation checks.

Use each milestone's physical-phone checklist before release. Machine-written
regional UI/content, mystery fairness, native audio/sensors, accessibility,
low-end rendering, signed-in native flows and all external providers remain
explicit acceptance work, not claimed passes.

### External setup remains owner-approved work

The actual development Worker uses local DO/KV/R2. External-Neon schema
extension is `apps/server/migrations/0002_party_extensions.sql`; it has not
been applied to production. Firebase, RevenueCat and provider adapters retain
their boundaries; existing development account/purchase mocks are labelled.
Do not substitute the scaffolded Replit API/database/auth/storage.

KV `party-feature-settings` controls game/feature gates, custom-pack free/item/
UTF-8 byte limits, monthly generation cap and kit premium flags. Default pack
limits are two free / no premium count limit, 100 items and 60,000 bytes;
generation defaults to ten completed drafts per UTC month. The bundled mystery
kit is free. Optional model credentials are listed in Milestone 11, not enabled.

Account-owned deletion is serialized with library writes and rejects late
resurrection. **Local clear is different:** shared pack links persist until
source deletion/moderation; Santa links expire at 45 days or revocation.
Removing an anonymous device key loses access to its remote anonymous library.

Ulta chains are RAM-only, with a bounded 15-minute active lease and explicit
lost-chain recovery on restart/expiry. Never add artwork to persisted state,
accounts, R2, analytics or logs. Native LAN serving/discovery remains outside
Expo Go; the transport lab is explicitly in-memory, not real hotspot play.

## Delivery and integration boundaries

The authorised milestones 2–5 extend the original Expo Go foundation. All 25 game
engines and their specified native/room screens are implemented. This is a
**development delivery**, not a production deployment or a store submission.

The user declined the Cloudflare and RevenueCat connections and requested that
work continue without them:

| Area | What actually runs | What has not been verified |
|---|---|---|
| Offline games/toolkit | Real local reducers, native screens, bundled packs and device storage | Physical Expo Go sensors, audio, haptics and accessibility |
| Guest rooms | Actual local Wrangler/workerd Durable Objects, KV and R2; Hono; WebSockets | Externally deployed Cloudflare bindings, public load and production routing |
| Optional identity | Explicit **DevAuth** device identity behind `AuthProviderAdapter` | Firebase OTP, Google and Apple sign-in |
| Saved parties | Explicit **KV development storage mock**; save/load/delete endpoints | External Neon migration and live database queries |
| Lifetime unlock | Explicit **development purchase/restore mock**, persisted by account | RevenueCat Test Store, native store receipt, real price or real payment |
| Remote content | KV manifest, R2 validated pack reader, bundled fallback, device cache | A publisher-managed live catalogue |

There are no ads or real-money mechanics. No real purchase, Worker deployment,
account-provider connection or store submission was performed. The scaffolded
Express server, built-in database, auth and storage are not app dependencies.

## Source and managed previews

- `apps/mobile` → `artifacts/party-night`: the Expo source, not a second copy.
- `apps/guest-web` → `artifacts/party-guests`: the React/Vite browser client.
  Both symlink aliases stay outside pnpm workspace discovery to prevent duplicate
  service launches.
- `apps/server`: Hono Worker and one SQLite-backed Durable Object per room.
- `packages/engine`: six pure game families and the shared engine contract.
- `packages/content`: validated native English, Hindi and Hinglish packs.
- `packages/tokens`: shared Night Out tokens.

Managed workflows:

- `artifacts/party-night: expo`
- `artifacts/party-guests: web`
- `artifacts/party-guests: Cloudflare rooms`

Guests use `/guest/`. Worker endpoints use `/api/rooms-api/`. Native networking
uses the build-injected `EXPO_PUBLIC_DOMAIN`, never a hardcoded production host.
The ordinary scaffold `/api/healthz` contract remains separate.

## Milestone 2 — offline games

Add a roster on the hub, then open Games. Everyone is selected by default up to
the game's limit. How-to, setup, play, results, Play again and Back to hub are
available. Interface language and content language are independent.

| Game | Players | Distinct behaviour |
|---|---:|---|
| Imposter | 3–15 | Private word/role, clue turn, discussion, private votes, caught imposters' last guesses |
| Jasoos | 3–12 | Hidden spy/location roles, timed questions, private group accusation ballot and spy's anytime guess |
| Raja Mantri Chor Sipahi | 4 | Shuffled chits, Mantri accusation, 1000/800/500/0 points; wrong guess transfers Mantri's 800 to Chor |
| Wink Murder | 6–20 | Private killer and optional detective; self-elimination marks; private accusations |
| Dumb Charades | 4–20 | Teams, actor-only film/show card, pass/correct and team timer |
| Sar Pe Phone | 2–20 | Forehead/landscape display, tilt down correct/up pass, manual controls when sensors are unavailable |
| Mat Bolna! | 4–20 | Word plus five banned words, opposing-team buzzer and team points |
| Emoji Decode | 2–20 | Emoji puzzle, private answer and correct/pass scoring |
| Antakshari | 2–20 | Letter/theme and timed turns; no lyrics or recordings |
| Dhamaka | 3–20 | Hidden seeded fuse, accelerating ticks, passing and holder loses a life |
| Truth or Dare | 2–20 | Seeded rotating/spinner-style selection, real truth/dare choice and prompts |
| Never Have I Ever | 2–20 | Prompt reader turns, participants mark “I have”, public participation marks |
| Hot Seat | 3–20 | Current player, rapid prompts and timed rounds |

Each word/prompt game has at least 25 items in each language. Quiz has 40 in each.
Imposter retains 30 family and 25 friends items per language. Other family/friends
starter packs currently share the same curated safe content; neither implies
invented adult content. Spicy remains empty behind an explicit 18+ gate.

## Milestone 3 — rooms and guest games

From a native Room game or Toolkit → Buzzer, open the room client. Create a room,
share its real QR link or four-letter code, then guests choose names/emoji in a
browser. No guest login or installation is required.

- Capacity: 20 seats. Names are normalised and duplicates rejected.
- Seat bearer tokens stay on the joining browser/device; only token hashes are
  stored in room state. Do not put tokens in logs, analytics or screenshots.
- The server authenticates every actor, including the host, and never allows the
  host to vote, claim or act as another guest.
- Only each seat's `viewFor` projection is sent. Table views hide roles, words,
  unrevealed votes and tickets. Final role/word reveals are intentional where
  the rules call for them. Tambola tickets remain private even after results.
- Late joins wait for the next game. WebSockets reconnect with backoff; normal
  and secret-free table projections have HTTP polling fallbacks.
- Host handover is available. A disconnected host has a persisted 10-second
  reconnect grace period. Only a genuine departure hands hosting to the oldest
  connected guest and clears the former host's premium sponsorship.
- Table/private projection changes use the **same authenticated WebSocket**.
  Server frames label their projection, so an in-flight private frame cannot be
  mistaken for a public table snapshot.
- Rooms expire after 12 inactive hours. This is not an archival party account.
- The room buzzer uses the first server-accepted tap, not a local simulated race.
- Draw strokes are normalised, size/rate checked, relayed transiently and never
  persisted. Reconnecting clears the canvas rather than pretending to replay it.

Room games: Imposter, Jasoos, Raja Mantri Chor Sipahi, Wink Murder, Truth or Dare,
Never Have I Ever, Most Likely To, Would You Rather, Two Truths & a Lie, Quiz Night,
Name Place Animal Thing, Draw & Guess, Mafia, Tambola, Poker tracker and Teen Patti
tracker.

Additional rules:

- Jasoos: an accusation starts private yes/no ballots, never an immediate result.
  Everyone votes, including the nominee and spy. Strict majority of **all**
  players approves the accusation; a correct conviction wins for the non-spies,
  a wrong conviction wins for the spy. A tie/rejection resumes questions without
  resetting the original clock. The spy can still guess during voting, and the
  original timeout remains active. **Decision:** the brief specified a vote but
  no threshold; strict majority avoids one-player vetoes or instant accusations.
- Most Likely To reveals totals only, never voter identities.
- Would You Rather shows a live split.
- Two Truths & a Lie keeps the lie/correctness private until reveal.
- Quiz has four options, optional category and speed-weighted correct-answer
  points. Scores/correctness are not leaked before reveal.
- NPAT accepts four timed answers, permits revision before the deadline, awards
  unique 10/shared 5 points and supports majority vetoes.
- Mafia supports adjustable Mafia, Doctor, Detective, Villager and optional
  Jester roles. Every living player makes a private night tap, including decoys.
  Day timer, private voting, victory conditions and public narration are wired.
- Tambola generates valid private 3×9 tickets (15 unique numbers, five per row,
  standard columns, ascending numbers), calls 1–90 without repeats and validates
  Early Five, three lines, Four Corners and Full House server-side.

## Milestone 4 — trackers, music, accounts and premium

Poker/Teen Patti also work in pass mode. They track **points only** and never
deal cards. Buy-ins/rebuys, stacks, contributions, folds, editable blind levels,
timers, main/side pots, eligible winner selection and net results are implemented.
Teen Patti adds boot, blind/seen chaal and show. Folding cannot leave an
unresolvable pot. Split-pot remainder points follow stable roster order.

Passing the Parcel uses a generated original loop, hidden random stops and 25
forfeits per language. Musical Freeze uses hidden stops and host elimination
taps. Both honour mute. See `AUDIO.md` for assets and replacement restrictions.

Accounts are optional: open Your party account only to save a party, purchase or
restore. DevAuth is **not** OTP/Google/Apple login. Its stable device identity
allows sign-out/sign-in restore on that device; it is not cross-device identity
recovery and is lost if the app/browser's entire data is erased.

Save/load/delete parties, account isolation and confirmed account deletion work
against the labelled local KV mock. Importing a saved party merges round IDs
without adding their points twice. Account deletion erases that account's server
record and local identity/entitlement cache; it deliberately preserves the shared
anonymous offline roster. Privacy offers a separate confirmed Clear this phone's
party action. Toolkit settings are not erased by that action.

The external Neon Drizzle schema and repository are prepared, with an unexecuted
SQL migration under `apps/server/migrations/`. The schema covers users, identities,
entitlements, purchase_events, saved_players, parties, party_games and custom_packs,
with cascading per-user deletion. The current saved-party payload includes its
roster and round history. No external database was connected or migrated.

Premium uses product `premium_lifetime` and entitlement `premium` behind
`PurchaseProvider`. The development paywall has no invented store price. It
explicitly says **DEVELOPMENT PURCHASE MOCK**, charges nothing and creates no store
receipt. Simulate unlock persists an account record; Restore reads that record
and reports “not found” for a fresh account. It never grants premium merely for
signing in. The mock is disabled in release client code and when Worker
`DEV_AUTH` is not true. Replace the provider only after an authorised RevenueCat
connection/Test Store setup; never describe this mock as a RevenueCat test.

A premium native host can share its server-checked entitlement with the room.
Guests do not need individual purchases. Private account tokens are not included
in guest snapshots. The server rechecks sponsorship before starting another game.

KV manifest key: `party-manifest`. R2 object key: `<pack-id>.json`. Packs carry
id/gameId/lang/tier/level/version/items, are validated, tier checked and cached.
Invalid/mismatched/downgraded updates preserve the last validated offline copy.
No network response is needed to play a bundled game; a remote fetch is bounded
to three seconds. Game flags are enforced server-side and on new native setups.
The manifest also advertises the installed themes and device-TTS voice option;
new licensed theme/voice asset implementations are not fabricated.

The authenticated RevenueCat webhook is idempotent and timestamp ordered.
It is inactive without a webhook secret. An entitlement mirror is not a product
catalogue or a substitute for RevenueCat/store receipt verification.

## Milestone 5 — polish and verification boundaries

- Native body typography is 17pt; metadata is smaller. Button text can wrap and
  scale rather than clipping. Inputs use keyboard-aware scrolling.
- Focus outlines, improved secondary-text contrast and reduced-motion handling
  are included. Background animations pause when screens lose focus; confetti
  is reduced and disabled for reduced motion.
- Empty/loading/error states, storage retry, first-run guidance, independent
  languages, privacy notices and deletion confirmations are present.
- Ordered storage writes and a hydration gate protect against early edits and
  out-of-order saves. Nightly scoring is deduplicated by round ID; Reset tonight
  preserves the roster.
- Mafia is noir/deep red; Imposter cyan/magenta; trackers felt green/gold;
  music screens amber/magenta.
- Device TTS is behind VoiceProvider. Sound/haptics respect mute. Game/table
  screens stay awake. Timers persist deadlines; background/terminated-app
  alarm delivery is not promised. Finger picker needs a multi-touch screen.

Verification commands:

```sh
pnpm run typecheck
pnpm exec vitest run packages/engine packages/content packages/transport apps/server/src artifacts/party-night/lib/santa-share.test.ts
node apps/server/test/local-room-regression.mjs
PORT=18993 BASE_PATH=/guest/ pnpm --filter @workspace/party-guests run build
pnpm --filter @workspace/party-night exec expo export --platform ios --output-dir ../../generated-artifacts/native-ios
pnpm --filter @workspace/party-night exec expo export --platform android --output-dir ../../generated-artifacts/native-android
```

Historical M1–5 baseline (superseded by the current evidence above):
144 automated tests and workspace typechecks passed. Both iOS
and Android JavaScript/Hermes exports succeeded. Guest first-load JavaScript is
about **97.1 KB gzip**, below 150 KB; CSS is about 14.6 KB gzip. Engine code is
type-only in the guest and game families/QR load lazily.

HTTP/WebSocket checks through the shared preview verified create/join, seat
projection privacy, a complete Quiz round and one-time ledger entry, mock account
save/delete, simulated unlock/restore, premium sharing and handover revocation.
Rendered hub, game library, guest landing and development paywall were inspected.
The single critical browser pass verified a host plus two API-backed guest
seats playing Most Likely To, anonymous vote totals, three distinct completed
game entries surviving reload without duplication, and table-mode switching.
API-only guests were shown as away; this was not a three-physical-phone test.

A separate local transport smoke check connected **20 authenticated WebSockets**,
rejected a 21st seat, and submitted 20 simultaneous buzzer requests. Every seat
received the same single winner. The local request/snapshot batch took about
250 ms; that is not an Android, internet-latency or deployed-load benchmark.

The committed local regression script uses an actively connected host and two
actively connected guests. It verified repeated table/private switches, private
projection isolation, sponsorship surviving a brief reconnect and the cancelled
grace alarm, automatic handover/revocation after a genuine departure, and a full
Jasoos ballot with no premature score, no host impersonation and one ledger entry.

The browser tester was redirected to the platform's private-preview login gate
on the native Expo domain. Therefore native account save/delete, simulated
purchase/restore and the native nightly-reset UI were **not interactively
verified**. Their API/reducer contracts passed the checks above; the anonymous
paywall was visually inspected through the app-preview capture. No app auth was
removed or bypassed to make testing pass. A late-vote rejection in the guest
test was expected server enforcement after the test's timer expired.

These are **not** proof of physical-device performance, a 20-device live party,
screen-reader quality, native WebView-to-host score import or store readiness.
Native iOS/Android compilation, signing and submissions were not run.

## Phone and release checklist

1. Open the managed Expo preview with its Expo Go action/QR. The first bundle
   needs connectivity. Once loaded, play the bundled offline games with airplane
   mode; development Expo Go reloads may still need the development server.
2. Add players, complete a game and reload; verify roster and one score entry.
3. Check tilt/landscape on a real phone, mute/audio, TTS, haptics, keep-awake,
   interruptions, large text, TalkBack/VoiceOver and table readability.
4. Use the native room WebView with a second physical phone's guest browser;
   verify reconnect, host handover and completed room scores imported once.
5. Profile a low-end Android device and a full 20-device party before release.
6. Before any external activation, obtain explicit approval and configure
   Cloudflare bindings/allowed origin, external Neon, Firebase and RevenueCat.
   Set `DEV_AUTH=false`; do not ship development purchase/auth endpoints enabled.
7. Use a separate `NEON_DATABASE_URL`, not the scaffolded `DATABASE_URL`.
   Other optional bindings are `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`,
   `REVENUECAT_WEBHOOK_SECRET`, `ALLOWED_ORIGIN`; public host routing uses
   `EXPO_PUBLIC_DOMAIN`. Supply values securely, never in source or chat.
8. Finish Firebase client adapters, store product/price/offerings, receipt
   verification, refund/restore reconciliation and privacy disclosures against
   live services. The user has not authorised those connections or live charges.
9. Add the publisher's legal identity/contact and final hosted privacy-policy
   and deletion information. Review content age rating, screenshots, device
   permissions and points-only wording. Development policy text is not a
   publisher-specific legal policy.
10. Do not deploy, publish or submit stores automatically. Check the platform's
    current supported publishing flow when the owner explicitly asks.
