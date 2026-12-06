# Milestone 11 — bigger bets

> Add-on amendment: [current acceptance](docs/ADDON-ACCEPTANCE.md).
> Optional profiles/private consent and account erasure use existing provider and
> external-schema boundaries. DevAuth OTP sends no SMS. Live provider bypass
> controls, approved provisioning, purchases and production migration remain
> outside this development delivery. Ulta artwork stays transient-only.

## Working development implementation

- Pure mystery engine and `validateMysteryKit` / `createMysteryGame` writer
  interface for 6–10 distinct characters, private sheets, three timed clue
  rounds, private accusations and scripted reveal. See `MYSTERY_KIT_FORMAT.md`.
- One complete original **English, family-level** Indian-wedding necklace kit,
  six characters, free by default. This sample's English content is explicit;
  interface-language support does not falsely translate the story.
- TV receives public clues and the eventual reveal, never private sheets,
  role mappings or individual in-progress accusations.
- Worker `PackGenerator` interface and an editable draft flow. Without a
  configured provider, the functional **DEVELOPMENT MOCK** returns bundled
  starter cards and says no model was called.
- Generation requires signed-in premium, family/friends level, valid
  game/language/description and an idempotency key. Default cap is ten per UTC
  month via KV. Per-owner serialization makes quota checks atomic; failures
  do not consume completed-generation quota, with a separate attempt limit.
- Validated draft output must pass size/field, profanity, HTML/control and
  conservative dangerous-topic checks before it can be edited/saved.
- `RoomTransport`, real Cloudflare adapter and an in-memory `RoomHost` adapter
  use actual viewer-filtered engine state. The native transport lab lets a
  developer compare six private seats with TV and rejection of guest controls.

## LAN boundary

This is a working in-memory protocol prototype, **not hotspot multiplayer**.
No native LAN server, custom build or discovery dependency was installed.
The regular guest app uses the real Cloudflare socket adapter.

Future work outside Expo Go requires serving the built guest page from the
host phone, socket lifecycle/background handling, secure seat credentials,
manual IP/QR joining and optional discovery, Android network/cleartext rules,
and iOS Local Network/Bonjour permissions. A permission description is not an
implemented server. Do not enable a LAN recommendation before real transport
and physical iOS/Android verification exist.

## Verification

Tests cover six/eight-character kits, malformed kits, private views, timed
accusation expiry, authenticated premium generation, concurrent monthly limits,
idempotency, unsafe output and in-memory seat impersonation. Real workerd/TV
checks confirmed public clues and private sheets; TV was visually inspected.

## Missing configuration, mocks and human review

No real provider/model request was made. Optional provider configuration:
`PACK_GENERATOR_API_KEY`, `PACK_GENERATOR_PROVIDER`, `PACK_GENERATOR_MODEL`.
The implemented adapter supports OpenAI; a key/provider must not be activated
without separate approval. External account/premium/Neon/Cloudflare setup is
still separate. Future kit premium flags live in KV; the supplied kit is free.

All generated drafts need human review. The explicit filter is a bounded
baseline, not a guarantee of comprehensive semantic or multilingual safety.
Review mystery timing, cultural tone and clue fairness with real players.

## Physical-phone acceptance

Run the sample with six phones and TV. Read only one's own sheet, wait through
all three clue rounds, vote, disconnect/rejoin, and check public reveal. In the
transport lab compare every seat and reject a non-host control. As a fixture
development-premium account, generate/edit/save a clearly labelled mock draft,
retry the same request and exhaust a reduced test quota without double charge.
No real purchase or model call is part of this acceptance test.
