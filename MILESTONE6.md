# Milestone 6 — sharing and three room games

> Add-on amendment: [current acceptance and limitations](docs/ADDON-ACCEPTANCE.md).
> Room imports/TV now use canonical nights, canonical participant mappings and
> normalized placements, while retaining raw scores and private projections.
> Host-transfer/sponsor/removal/Santa recovery protections remain required.

This extends the working Party Night app. Milestones 7–11 are not implemented.
This is a development delivery, not a production deployment or a store launch.

## What works

- **TV:** the guest artifact's `/tv/CODE` route (served at `/guest/tv/CODE`)
  is read-only and does not require a seat or consume a player slot. Lobby QR,
  players, timers, anonymous answer choices, vote progress, reveals and scores
  use public projections. WebSockets reconnect with HTTP fallback. Draw & Guess
  strokes are relayed ephemerally, not persisted. Host screens offer Show on TV
  links and the room code; this is browser viewing, not automatic casting.
- **Jhootha Jawab:** 3–12 players; fake collection, truth-equality retry, merged
  duplicate fakes, shuffled anonymous options, 1000 for truth and 500 per fooled
  voter. True-option identifiers and moderation responses do not reveal truth.
- **Punchline:** 3–12 players; anonymous answers, no self-vote, 100 per vote and
  200 per vote in the final round. Removing an answer invalidates its ballots.
- **Kitna Jaante Ho?:** 3–20 players; host-selected one-person or two-partner
  stars, private answers, private guesses and a public reveal. Five occasion
  subsets: birthday, couple, bride and groom, best friends, family.
- All three new games are free, room-only and available in English, Hindi and
  Hinglish, with **25 items per language per game: 225 items total**. Kitna has
  five questions in each occasion subset per language. Existing KV
  `party-manifest.features.gameFlags` can disable games without code paywalls.
- **Moderation:** host answer removal and player removal; family-mode masking
  of common English, Hindi and Hinglish abusive words before persistence.
  This is a bounded word filter, not comprehensive language moderation.
- **Stats/recap:** engines expose completed-game wins, aggregate votes received,
  correct-answer counts, best correct-answer latency, successful bluffs and
  scores. Stable event/round IDs are deduplicated. Existing saved rounds retain
  their scores. Bridge imports remap stat and score player IDs together.
- **Native recap:** Tonight → Share tonight's recap; 9:16 PNG at 1080×1920 and
  square PNG at 1080×1080; evidenced awards, ties, first names and emoji only,
  Party Night footer and optional public HTTPS download-link slot. All five
  evidenced award categories fit either ratio, with photo as the background.
  Tied names are capped in the image with a `+N` count.
- Real Expo Go-compatible `react-native-view-shot` capture and `expo-sharing`
  system sheet; temporary captures are released. Photo permission rejection,
  blocked-permission Settings, image-load errors and unavailable sharing are
  handled. Browser preview explicitly says image sharing requires the phone app.
- A selected group photo and optional link live only in screen state. The photo
  is not placed in party records, account sync, analytics or a server upload.
  Sharing the image is the user's explicit action through the OS share sheet.

## What remains mocked or unverified

- No new M6 gameplay/TV method is mocked.
- Previous boundaries remain: real **local** Wrangler/DO/KV/R2; labelled
  DevAuth, KV account storage and purchase/restore development mocks.
  External Cloudflare, Neon, Firebase and RevenueCat are not newly connected.
- Physical iOS/Android Expo Go image capture, permission dialogs, native WebView
  bridge and actual WhatsApp image delivery still require the phone checklist
  below. Native exports are build evidence, not a claim that WhatsApp was tested.
- No low-end-Android frame-rate measurement was made. The new screens reuse
  the existing components, lazy-loading and transform-based transitions.
- Live drawings have no replay: a TV joining/reconnecting mid-drawing sees
  subsequent strokes. No drawing history has been added to storage.
- OS sharing does not report whether a person actually sent the image.
  `recap_shared` records the handoff to the system sheet, not confirmed delivery.

## Decisions I made

1. Punchline awards 100 per vote, doubled in **every** final round (including a
   one-round game). Duplicate punchlines remain separate anonymous entries;
   only Jhootha duplicates merge.
2. Every co-author of a duplicate Jhootha fake earns the full 500 per fooled
   non-author. Nobody may vote for their own/co-authored fake.
3. Removing any Jhootha option during voting skips the entire question with
   no points. Refusing only truth removal would let the host identify truth.
   After reveal, safety removal hides text without changing awarded points.
4. One-star Kitna uses exact matching after Unicode normalisation, lowercasing
   and removing punctuation/spacing. Spelling, accents and meaning still matter.
   There is no AI matching. Couple stars answer independently; a guesser can
   earn 100 for matching each partner, up to 200.
5. Missing timed answers/guesses earn no points. A star timeout before all
   partner answers skips that question and clears partial private answers.
6. Player removal revokes the seat and sends an immediate terminal notice.
   New writing games withdraw the player; removing a star or leaving fewer
   than three ends the game while preserving earned scores. In older active
   games, the host confirmation explicitly ends that unfinished round without
   scoring it. Completed history stays. Removal is not a ban on rejoining.
7. Party MVP means most game wins; Best liar means most successful bluffs;
   Most suspicious means most received votes; Quiz champ means most quiz points;
   Charades star uses successful acting events, with score fallback for old
   nights. Bluff evidence currently comes from Jhootha Jawab. Equal leaders
   share an award. Unsupported awards are omitted.
8. Completed-game events roll up counts and best latency per player so the
   record does not grow for every individual question. Duplicate reimports do
   not create more points or trophies. Legacy nights cannot invent old bluff
   or vote counts.
9. Public round IDs no longer contain RNG seeds; unfinished legacy rounds are
   migrated. Anonymous option IDs reveal neither truth nor authors.
10. There is no store URL yet. The recap prints an honest unconfigured slot
    unless the owner enters a valid, credential-free HTTPS download URL.

## Secrets needed

**None new for local Milestone 6.** Continue without the dismissed integrations.
The existing production setup remains separate: Cloudflare deployment/bindings,
Neon (`NEON_DATABASE_URL`), Firebase configuration and RevenueCat/webhook setup.
See HANDOFF.md; do not put credentials into content, share cards or the repo.

## Content needing human review

All **75 Jhootha questions** carry `reviewStatus: "needs fact check"`:

- `jhootha-en-1` through `jhootha-en-25`
- `jhootha-hi-1` through `jhootha-hi-25`
- `jhootha-hinglish-1` through `jhootha-hinglish-25`

Source: `packages/content/src/packs/milestone6-starters.json`; the existing
pack parser adds the required tag to every trivia item and remote-pack
validation rejects trivia without it. Review factual wording/answers and
native language quality before publishing. Other new prompts are family-safe
starter writing, but benefit from editorial review as well.

## Verification

- 177 engine/content/server checks across 14 files passed.
- Workspace TypeScript and guest production build passed.
- Guest first JS: **101.32 KB gzip**; TV and writing families are lazy chunks.
- Both iOS and Android Hermes exports succeeded with the capture/share modules.
- Live local Worker regression with real host/guest/TV sockets passed:
  all three games, scoring, duplicate fakes, private answers, no self-votes,
  moderation/revote, family masking, stat deduplication, revoked seats and
  public drawing relay.
- Original connected-room regression passed: same-socket table switching,
  private Jasoos ballots, host reconnect grace and genuine host transfer.
- TV lobby and anonymous voting were visually checked in the running app.
- No physical-device share or measured 60-fps claim is made.

Useful commands:

```sh
pnpm run typecheck
pnpm exec vitest run packages/engine packages/content apps/server/src
node apps/server/test/milestone-six-regression.mjs
node apps/server/test/local-room-regression.mjs
```

## How to test on your phone

1. Keep the development workspace running. Open Party Night in **Expo Go** from
   its native preview QR; this is not a custom development build.
2. From Games, choose Jhootha Jawab, Punchline or Kitna Jaante Ho?, then open
   the room. Create the host seat. Join from two more phone/browser seats.
   Neither guests nor the TV need an app account.
3. In the host's **Show on TV** area, copy/share the URL and open it in a laptop
   browser. Scan its **join** QR from a guest phone. The TV must never show
   private drafts, star answers before reveal, roles or host controls.
4. Play Jhootha. Enter duplicate fakes on two phones, try the real answer on
   another when you know it, and verify retry. Confirm 1000/500 scoring.
   Try answer removal: the question should skip uniformly without exposing truth.
5. Play at least two Punchline rounds. Try self-voting (blocked), remove a voted
   answer before reveal (that voter can vote again), and check final-round
   doubling. Hide text after reveal without changing scores.
6. Play Kitna birthday with one star, then couple with two partners. Confirm
   only a star sees their own answer until the public reveal, and each guest
   submits a guess for each partner. Check 100 per match, up to 200.
7. Return to **Tonight** in the native host app. Verify completed games imported
   once, including after reopening the room. Open **Share tonight's recap**.
8. Select **9:16**, tap **Share image**, choose WhatsApp and send to your own
   test chat. Confirm an actual readable PNG is attached, not just text.
   Repeat with **1:1**, with and without a locally selected group photo.
9. Check no last names, answers, private votes or role text appear. Confirm the
   app footer/download slot and all evidenced awards stay within the image.
   Deny photo permission once, try Settings recovery, cancel sharing and retry.
10. Remove a guest and confirm its UI immediately shows an invalid/removed seat,
    its old token no longer acts and the TV is still read-only. Switch app/content
    languages independently and repeat a short round in Hindi and Hinglish.

Stop after Milestone 6. Do not start Milestone 7 without the user's instruction.
