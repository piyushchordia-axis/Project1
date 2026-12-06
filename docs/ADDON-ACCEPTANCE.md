# Party Night add-on: amended acceptance

This report amends—not rewrites—the historical milestone reports.
See [the original/follow-on/add-on archive and milestone mapping](ADDON-MAPPING.md)
and [migration, provider controls and erasure notes](ADDON-MIGRATION.md).

## Implemented scope

- Fixed the native knockout screen's shared configuration duration while keeping
  cricket's separate three-second pick deadline. Fixed Nakli's caught-nominee
  projection and tested that the fake's final-guess input works without leaking
  its secret word or a TV private view.
- Added independent 10/6/4/1 normalized outcomes, competition ties, teams,
  lowest-total Rummy, final knockout placements, explicit noncompetitive
  participation and evidence-only legacy conversion. Raw scores/matches remain.
  Pass/room/profile/group/recap dedup use stable result identities.
- Added first-game nights, explicit/12-hour-idle archival, append-only migration,
  per-session binding and archive selection. Native and room imports retain the
  roster and use canonical party-person IDs, not equal names.
- Added atomic roster-slot claims, roster-or-Add-myself entry, authoritative
  capacity/rate limits and lock/unlock. Hosts play privately; table view is
  separate and resets per new game. Retained connected host grace/transfer,
  spectator cricket, sponsors, removals and private public-TV boundaries.
- Added versioned pass/scorer/tool state, drafts, bracket/match history,
  foreground deadline refresh, safe handoff recovery, hub Resume and exit
  confirmation. Native room Resume retains public code/status, never a second
  private socket. Room activity also prevents profile entry during a game.
- Kept independent app/content language, Family/Friends/18+-gated Spicy,
  mute/haptics/account; no unreviewed Spicy content was populated.
  Expo audio requests silent-mode playback without overriding mute/background.
- Added compile-time development-only sample players, actual connected bot
  seats taking projected random legal actions and multiple own-view projections.
- Added optional DevAuth/Firebase-web phone profile contracts, +91 region default,
  serialized send/resend/attempt budgets, age/privacy/marketing consent,
  private profile/stat linking and shared native/guest account erasure.
  The provider failure path does not switch to a mock.
- Added safe-timing guest entry/results offers with persisted once-per-night
  dismissal, Kids/already-signed-in suppression and identity-free actual-action
  analytics. Profile deletion leaves anonymous seats/shared history intact.
- Added Expo Go-compatible hosted phone re-entry with bounded one-use
  state/verifier handoff. Native explicitly chooses "This is me"; matching a
  display name never links identity.
- Extended private external/development repositories and generated API contracts.
  Regional machine additions remain marked for native review and lazy in guests.

## Reproducible local checks

Run from the workspace root, with the existing local managed services running.
Fixture tests create only generated local parties/accounts and print no credentials.

```sh
pnpm --filter @workspace/api-spec run codegen
pnpm run typecheck
pnpm exec vitest run
node apps/server/test/live-regressions.mjs
node apps/server/test/milestone-six-regression.mjs
node apps/server/test/local-room-regression.mjs
node apps/server/test/addon-regression.mjs
PORT=18993 BASE_PATH=/guest/ pnpm --filter @workspace/party-guests run build
cd artifacts/party-night
pnpm exec expo export --platform ios --platform android \
  --output-dir ../../generated-artifacts/addon-native
```

Room scripts share the deliberate unknown-peer admission bucket locally. Running
the whole suite repeatedly in one ten-minute window may correctly hit admission
limits; do not weaken production defaults or spoof forwarded IPs to get a pass.

## Evidence and qualification

- Workspace typecheck passed after API generation.
- Automated checks cover both baseline defects, outcome/migration adapters,
  tournament tie/replay/final placements, canonical rejoin totals, trusted-edge
  admission, concurrent phone budgets, independent consent/timestamps, one-use
  handoff and provider/room/account erasure fences.
- Existing connected suites passed: 49 local workerd/WebSocket/privacy/sharing
  assertions; Milestone 6 read-only TV/ballots/moderation/removal/dedup; retained
  host/sponsor through table/reconnect, genuine host transfer, private ballots and
  impersonation rejection.
- Guest production build passed with separate lazy profile, Firebase and regional
  chunks. Both iOS and Android Hermes exports succeeded without changing Expo/RN
  pins. Generated outputs are ignored, not checked into Git or a deployment.
- Mobile-sized guest home/profile screenshots and the Expo web-rendered native
  hub rendered without application errors. The first cold Expo capture was blank
  while Metro compiled; the warm capture showed the hub. This is not a claim of
  physical native UI verification.
- **329 automated tests passed across 33 discovered files.** Code generation and workspace
  typecheck passed, including the named profile-sync request contract.
- **16 additional connected add-on checks passed:** atomic roster claim,
  lock/unlock, normalized result/raw retention, private own-profile sync,
  token-free TV, account deletion/unlink/revocation, night rollover, and rejection
  of public internal-route attempts.
- The one focused mobile browser pass covered anonymous host creation/play,
  result-offer dismissal/reload, safe manual entry, required age/privacy and
  unticked marketing, privacy navigation, labelled no-SMS DevAuth verification,
  persisted profile/stats, confirmed deletion and retained anonymous seat/history.
  It also checked that profile entry is disabled during a live game.
  The test's ten-second question elapsed before fixture answers, so its tied
  result was completed through the normal host Next action. The tester re-armed
  the offer marker once after a stale reference during development refresh;
  the actual Not now click and subsequent persisted dismissal then passed.
  Privacy-only-with-age-unticked was not isolated in that browser pass; both
  required server consent fields are independently enforced by automated checks.
  A transient result-card observation during development refresh was not
  isolated as a reproducible failure; reload showed the correct ledger.
- Completion checks identified and corrected two additional failures:
  native End night now closes its linked authoritative room before local archival,
  and delayed room snapshots cannot reactivate an archived night. Three focused
  coordinator regressions cover result → native end → same-room next game,
  offline/missing-seat/host-transfer refusal and an in-flight newer-night update.
  The native wrapper privately retains its anonymous seat capability for this
  command; that capability is never added to roster/party/TV projections.
- OTP's captcha node stays mounted while the form switches to code entry, so
  Resend can reach the same verification session. Reproduce in labelled DevAuth:
  send once with required consents, remain on code entry, wait at least 31 seconds,
  press Resend, and verify a second successful send plus remaining budget 3 → 2.
  Do not enable real SMS for this check.
- A focused browser follow-up verified that exact resend regression: the captcha
  DOM node remained identical across both form branches; after the real cooldown,
  a second `/phone/send` succeeded and the remaining counter changed 3 → 2.
  No console/page errors or SMS occurred. It did not create an extra account by
  verifying the resent code; session reuse is enforced by the server tests.

## Explicit external/physical acceptance gaps

No live SMS/Firebase provider, direct-provider bypass protection, recaptcha on
physical Expo Go, production Neon migration, production Cloudflare publish,
real purchases/models, iOS silent switch, actual call/lock/background/process-death,
OS sharing, store submission or native-speaker review was exercised.

The privacy copy is a development notice; owner/legal publisher/contact/retention
review remains required before release. No marketing was sent. The live-SMS gates
must stay off until approved provider-side direct-send controls are verified.
