# Milestone 8 — tools and lineups

> Add-on amendment: [current acceptance](docs/ADDON-ACCEPTANCE.md).
> Scorers/toolkit/tournaments now inherit canonical nights, versioned recovery,
> local drafts, absolute timers and safe exits. Rummy ranks lowest totals first.
> Lineups/groups preserve raw history and canonical participant IDs.

## Working development implementation

- Judgement/Kachuful: cards, rotating spades/diamonds/clubs/hearts, bids,
  tricks, editable exact-hit rules (default 10 + bid) and last-bidder restriction.
- Rummy: Pool 101/201 or fixed deals, editable drop/count limits, eliminations,
  undo and **lowest-total** winners. Explicit win records prevent max-score
  leaderboards from awarding the losing scorer participant.
- Gully cricket: roster sides, overs/side size, 0–6/wide/no-ball/wicket,
  undo/recomputed scorecard, target and last-batter-alone rule.
- Lucky draw: roster, typed names or bounded number range, multiple winners,
  drumroll, no-repeat option and persisted history.
- Eight original sound pads: drumroll, applause, buzzer, sad trombone, airhorn,
  suspense, ta-da and crickets; mute/background lifecycle is respected.
- Secret Santa: pass handoffs or room seats, exclusions and wish hints,
  impossible-draw feedback and individual cryptographic links valid 45 days.
- Four-question recommendations use duration, energy, age, phone and internet
  metadata. Deterministic eligible 3–5-game lineups show total minutes, or a
  real no-match state. Progress and round IDs persist. A saved round offers the
  next game over the results screen, then advances after a 12-second countdown;
  Stay here cancels the transition and backgrounding pauses it.

## Decisions and privacy

Everything is points-only. No value-per-point, currency, payout or payment-link
control exists in the new tools. Santa links are separate from the room's
12-hour idle lifetime; room views and those links use the same authoritative
assignment. TV has no match, wish hint, assignment map or private link.

On a shared phone the organiser could impersonate another player during a
handoff; the UI explains this physical trust limit. Room seats are individually
authenticated. Revoke/account deletion invalidate stored links; expiry alarms
remove assignment data. Clearing only a phone/browser is not remote erasure.

For organizer-created link draws, the same authenticated account/device owner
can recover and resend a participant's capability. Cancelling sharing, a share
error or a lost network response does not consume the link permanently. A
server-only per-draw HMAC key enables idempotent retrieval without returning an
assignment map or key. Room-issued links remain participant-restricted and
cannot be claimed from the organizer's library.

Consecutive room games reuse the host room and preselect the next game's setup.
Host Start remains explicit so new guests, teams and private handoffs can be
confirmed. Restoring a saved lineup does not unexpectedly navigate the app.

## Verification

Pure checks cover scorer arithmetic, restrictions, extras/undo, eliminations,
ties, impossible exclusions, no-repeat draws and lineup deduplication. Local
workerd checks confirmed six Santa room assignments agree with their private
links, enforce exclusions and are absent from every TV frame.
Additional checks cover concurrent/repeated authenticated claims, owner isolation,
room-link restrictions and revocation. The native sharing helper has deterministic
tests for cancelled/failed sharing and failed authentication; physical OS sharing
and WhatsApp delivery remain unverified.

## Mocks, configuration and review

Sound clips are real, original synthesized WAVs, approximately 208 KB total;
provenance and the reproducible generator are in
`artifacts/party-night/assets/sounds/board/PROVENANCE.md`.
No licensed samples or real model/provider calls are used. Production link
availability still requires the separately approved Cloudflare deployment.

## Physical-phone acceptance

Finish/undo each scorer, reopen it and confirm totals. In Rummy make the lowest
score win and inspect Tonight/Hall of Fame. Play all sound pads with mute and
background/resume. Test valid/impossible Santa exclusions, hold-to-reveal,
individual sharing and revocation. Run a mixed pass/room lineup; wait on results,
cancel one automatic transition, reopen, resume and reconnect without duplicate
points. Confirm Lucky Draw completes its lineup step only after a real draw.
