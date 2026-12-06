# Milestone 9 — groups, custom packs and occasions

> Add-on amendment: [current acceptance](docs/ADDON-ACCEPTANCE.md).
> Group victories exclude participation awards; player identity never merges by
> name. Kids mode suppresses optional profile login and keeps Family content.
> Existing erasure fences and private Santa capability recovery remain intact.

## Working development implementation

- Named groups: roster reuse, save Tonight, persistent nights, wins by game,
  trophies, streaks, head-to-head and Hall of Fame. Stable night/round IDs avoid
  counting a save or import twice.
- Custom packs: create/edit/delete, game-specific validated fields, language,
  family/friends level, pasted rows, device persistence and account-owned sync.
  They are selectable in core pass games, Imposter, supported M7 games and rooms.
  An empty selected pack is an error, never a silent built-in fallback.
- Private links/QR: safe plain-text preview, native import, browser Add to my
  packs, duplicate-import update, and host selection of browser-saved packs.
  Browser and native libraries are explicitly separate unless a link is imported.
- Reporting immediately hides a link. Only the configured owner can preview,
  approve or remove it. The first reviewer claim is explicitly development-only.
- Birthday applies a star/crown and Kitna birthday category; Sangeet applies
  couple/side choices and team setup; Kitty selects Tambola/Ek Minute/Lucky Draw;
  Office and Kids enforce family content, with age/energy-safe Kids choices.
  Room occasion handoffs use the WebView bridge, not personal data in URLs.

## Storage, limits and deletion

Development runs real Cloudflare DO/KV persistence with a labelled development
repository; it is not a connected production account service. The external-Neon
repository and migration include groups, members, stats, packs, reports,
generation records and Santa draws. No production migration has been run.

The default free limit is two packs; premium removes the pack-count restriction,
not per-pack safety bounds. Default bounds are 100 items and 60,000 UTF-8 bytes;
KV settings can change them within hard safety ceilings. Imported content is
untrusted bounded plain text. Family items are masked. IDs, scorer stats and
normalized sizes are validated.

Account erasure is serialized behind in-flight owned writes; a deletion marker
rejects late writes, preventing deleted libraries from returning. Frontend
generation guards also partition account changes and stale writes.

**Clear this phone / Forget this browser is local-only.** It does not revoke
server copies or existing private links. Shared pack links persist until their
source is deleted/removed; Santa links expire after 45 days or revocation.
Deleting an anonymous key loses that device's access to its server library.

## Verification

Automated checks cover owner isolation, validation, count limits, duplicate
nights/rounds, hidden reports, review authorization and late-write rejection.
The running workerd was exercised for real private-link save/open/report/delete.
The browser import-to-room journey has its separate acceptance result in the
consolidated handoff.

## Configuration and review

Neon/Firebase/Cloudflare production services remain unconnected as requested.
Review moderation policy and configured owner before publication; the explicit
word filter is deliberately small, not comprehensive multilingual moderation.
Review birthday/Sangeet naming and family safety editorially.

## Physical-phone acceptance

Create a group, save one night twice, reopen, and check Hall of Fame. Import a
shared pack twice; play it in Imposter and a room, report it on another browser,
then review/revoke it as owner. Test free limits and failed sync/retry. Apply all
five occasions and check actual stars/teams/levels. Switch accounts during a
pending sync, then delete only a fixture account and confirm its links/data are
gone without altering the other account or the saved local roster.
