# Party Night add-on: source archive and standing milestone mapping

## Source archive

The exact original upload was recovered from the conversation workspace's
retained attachment history, rather than reconstructed from a summary.
The original, follow-on and add-on are archived verbatim:

- [Original build brief](briefs/original.txt)
- [Follow-on build brief](briefs/follow-on.txt)
- [Add-on](briefs/add-on.txt)

The original upload's filename ends in `1796495733737.txt`; the follow-on ends
in `1796530765158.txt`; the add-on ends in `1796544724474.txt`.
These documents are requirements, not claims of physical or production acceptance.

## Milestone inheritance

| Add-on | Primary milestone | Inherited by |
|---|---|---|
| Normalized points and canonical nights | 1 | 3, 5, 6, 8, 9; every completion/import/recap |
| Canonical party-person identity | 3 | 1 roster, 8 lineup, 9 groups/statistics |
| Host's own private view; separate public toggle | 3 | 6 TV and every secret room game |
| Recoverable sessions, absolute deadlines, safe exits, silent-mode audio | 5 | All pass games and toolkit/tournament flows |
| Development-only samples, connected bots and projections | 5 | 3 connected guests and host testing |
| Durable briefs and ground rules | 1 documentation | Every current/future milestone |
| Settings, joins/locks/removal and limits | 1 and 3 | 4 accounts, 9 Kids safeguards |
| Optional phone profiles/consent | 4 | 3 guest UI, 9 groups/Kids, 10 regional text |

## Product rules for future work

1. Extend the existing Party Night native/guest/Cloudflare artifacts; retain
   Night Out styling and the existing Expo/RN pins. Pure engines take injected
   time and randomness. Never replace the external Neon/Firebase boundaries.
2. Keep raw scores separate from Tonight's editable 10/6/4/1 placement points.
   Competition ranking is 1,1,3. Rank teams as units; participation is not a win.
   Completed tournaments award placements once, not for each qualifying match.
3. A canonical party-person ID is not a name or a seat credential. Never merge
   by equal names. Atomically claim vacant roster slots; reconnect only with
   the private seat credential. Optional accounts link to these IDs privately.
4. Start nights on the first game; archive on explicit End night or 12 idle
   hours; keep the roster and raw history. Bind sessions at start, including
   tournaments/scorers. A recovered expired game never silently moves to Tonight.
5. The host plays privately by default. Public table view is explicit and resets
   for each new game; no extra private socket or host-grace reset. Preserve
   removals, late-join/spectator cricket, host transfer and sponsorship.
6. Version saves, retain drafts/turn/bracket state, use absolute end timestamps,
   re-evaluate foregrounding, confirm exits, and restore private handoffs safely.
   Mute, haptics and background lifecycle remain authoritative.
7. Guest play is always anonymous-capable. Phone sign-in is optional, adult-only,
   safe-timing-only, never offered in Kids mode and at most once automatically
   per canonical night. Separate age/privacy and optional unticked marketing.
   Store server-timestamped consent; send no marketing.
8. Configured providers must fail explicitly rather than switch to mocks.
   No live SMS, purchases, models, provisioning, production migrations,
   publishing or store submission without fresh owner approval.
9. Keep public route/action allowlists, server-created internal headers,
   seat-specific projections, Santa capability recovery and deletion fences.
   Phone/OTP/provider identity/consent never belong in public rosters, TV,
   analytics, URLs or logs. Ulta artwork remains transient-only.
10. Regional machine text remains marked for native review. Guest dictionaries
    stay lazy; native dictionaries remain bundled/offline. Never claim physical
    devices, OS shares, recaptcha, real SMS or native-speaker acceptance from exports.

See [migration and security notes](ADDON-MIGRATION.md) and
[amended acceptance report](ADDON-ACCEPTANCE.md).
