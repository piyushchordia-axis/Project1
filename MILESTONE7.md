# Milestone 7 — five more games

> Add-on amendment: [current acceptance](docs/ADDON-ACCEPTANCE.md).
> Earlier delivery did **not** resolve the native knockout duration rejection or
> Nakli caught-nominee projection defect. This add-on fixes the actual native
> configuration factory (valid five-second config, independent three-second pick)
> and tests the projected nominee/fake final-guess input without pre-reveal leaks.
> Knockouts now retain raw matches and award normalized final placements once.

## Working development implementation

- Nakli Artist: native pass-and-play and rooms, private role handoffs, two
  one-stroke cycles, private ballots and a caught fake's word-guess escape.
- Ulta Pulta: simultaneous room chains, drawing/description alternation,
  2–6 steps, private assignments, staged reveal, answer removal and unscored
  favourite-chain voting.
- Hand Cricket: native solo against the phone, room 1v1/teams, batting order,
  team-size wickets, three-second private picks, target chase and party bracket.
  A spectator host can operate the bracket without joining each match.
- Ek Minute: available-supply filters, safe household challenges, a real
  60-second phase, entered counts and ranking. Gunguna: teams, title/film
  cards, hum/whistle instructions and got-it/pass.
- All five are free. Bundled English/Hindi/Hinglish content has 25 entries
  per game/language: **375 entries**. Native roster, Tonight, saved rounds,
  room ledger, public TV and relevant stats use the existing contracts.

## Decisions and privacy

- Numerical Hand Cricket uses 25 original commentary lines per language,
  displayed after a resolved ball, rather than an artificial question deck.
- Missing batter pick means a wicket; missing bowler means the batter's runs;
  both missing means a wicket. Equal final totals are a draw; knockout ties
  replay. Team-size wickets apply, including the final batter.
- Ulta artwork never enters DO durable storage, account sync, R2, analytics
  or application logs. A bounded 15-minute RAM lease prevents normal
  hibernation during a chain. Forced restart or lease expiry loses the chain
  honestly: the UI asks the host to start again. Art is cleared after reveal.
- Draw submissions have bounded normalized coordinates. Family room text is
  masked; Ulta answer removal and the existing player-removal controls remain.
- Only an uncaught Nakli fake earns a successful-bluff event; a correct escape
  guess still wins but is not falsely counted as a successful bluff.

## Verification

The shared test suite covers turn order, secret projections, clocks, malformed
strokes, chain deletion, innings, rosters and scoring. The real local workerd
check exercised Nakli, Ulta and a spectator-host cricket match with six connected
guests and a public TV socket. Native and guest TypeScript checks pass.

## Mocks, configuration and review

Gameplay is real local code, not a scripted demo. External Cloudflare publication
is not connected. No new credential is required for local play. Review the
original prompts, household challenge safety, film/title pairings and native
wording before publication; no lyrics or recordings are included.

## Physical-phone acceptance

1. In Expo Go, add four players and run Nakli. Hand the phone over before every
   hold-to-reveal; confirm the fake sees only category and drawing turns rotate.
2. Join one room on 4–6 phones and a laptop TV. Run both Ulta steps, reveal
   incrementally, remove one description and finish favourites. Restarting the
   Worker mid-chain must show lost-chain recovery, never old private artwork.
3. Run Hand Cricket solo, 1v1, teams and a bracket; test a tied match and absent
   picks. The opponent/TV must not see a live pick.
4. Filter Ek Minute by supplies, enter counts after 60 seconds, then play
   Gunguna with two teams. Check Tonight once, including after reopening.
