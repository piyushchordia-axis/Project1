# Add-on migration and operational boundaries

## No production changes were applied

Continue using the existing Cloudflare Worker/Durable Objects, external Neon
schema and AuthProvider/Firebase boundary. Local workerd, development repositories
and DevAuth OTP do not prove a deployed provider. Real SMS remains off.

## Preserve data before installing

Back up the existing phone's AsyncStorage/exported parties and external database
before a release. Do not clear device data, reset Wrangler storage, rewrite old
score entries or delete legacy parties to "migrate" them.

- Saved raw `entries[].points` and score/stat history stay unchanged. New
  `outcome` metadata stores versioned placement points and independent win flags.
- Existing evidence of winners survives. Infer individual ordering only for
  documented formats such as quiz/Rummy. Unknown team/placement data is labelled
  legacy participation, not fabricated runner-up ranks.
- Nights are append-only records with explicit per-round bindings. Legacy
  history groups by its recorded timestamps; unknown interrupted-session timing
  gets a separate recovered archive. Resuming cannot revive an expired night.
- Existing active-game/imposter saves are read alongside version-2 envelopes.
  Toolkit and scorer extras also read legacy payloads before writing version-2
  envelopes. Draft saves are device-local and can contain secrets; device storage
  is not an encrypted vault. Backgrounding resets local peek flags.
- Never remap people by name. Old seats initially retain their old IDs as
  canonical IDs; newer seats explicitly carry `personId`. Native imports,
  group history, rejoined room totals and private profiles use that mapping.
- Knockout match histories retain raw results; only the complete tournament
  emits normalized placement points. An old, already-running guest bracket that
  lacks the new tournament identifier stays a legacy per-match session; finish
  it before starting a new add-on knockout.
- Group snapshots retain their existing bounded schema. Saving beyond its bounds
  fails instead of pruning prior nights or raw device history.
- Native room recovery retains a **private anonymous seat capability** alongside
  room status. End night uses it to close the authoritative room first. If that
  request cannot succeed, the app reports failure rather than closing only its
  local copy. Older saves without that capability must reopen the room first.
  Historical snapshots never reopen an ended local night.

## External Neon (owner-approved deployment step)

Review and apply `apps/server/migrations/0003_guest_profiles.sql` to the **existing
external Neon database**, after its existing migrations, using the owner's normal
migration process. Do not run a Replit database replacement or automatic production
migration. The additive private tables are `consents`, `guest_profiles` and
`participant_links`; the existing users cascade owns deletion.

Development equivalents live in the private account Durable Object partition.
Consent records carry independent adult/privacy/marketing values, notice version
and server timestamp. Profile totals derive from idempotent own-result records.
No marketing is sent. The phone number is not duplicated into these tables.

## OTP enforcement and direct Firebase sends

- DevAuth OTP is explicitly labelled; code `123456`, no SMS. It is unavailable
  with `DEV_AUTH=false` or when a Firebase provider is configured.
- Missing Firebase configuration and configured-provider errors never select
  the mock. Firebase web recaptcha loads only after an approved explicit send.
- The server serializes reservations across sessions: 4 sends/hour/device,
  4/hour/private phone hash, 12/hour/trusted peer, 3 resends per verification
  session, 30 seconds between resends, 5 verification attempts and a 10-minute
  session lifetime. Starting a fresh session or simultaneous requests cannot
  reset those budgets. Provider-send failures still consume their reservation.
- Only +91 Indian mobile formats are accepted. Input/body forwarded IPs are
  ignored. `TRUST_CF_CONNECTING_IP=true` is permitted **only** behind Cloudflare's
  header-rewriting edge with real `Request.cf`; otherwise all traffic shares a
  conservative unknown-peer budget. Review this when deploying behind another
  proxy. Room admission uses the same trust rule and serialized reservations.
- A public Firebase web API key cannot enforce this app's quotas by itself:
  a caller could directly invoke Firebase's send API. **Do not enable live SMS
  solely by flipping an application flag.** Configure and verify Firebase/Identity
  Platform SMS-region policy (+91), authorized domains, supported application
  attestation/recaptcha protections, provider quotas and billing alerts, and
  provider-side blocking/rate controls covering direct send calls. Exact custom
  per-session resend limits must also be enforced at that provider boundary
  (for example an owner-provisioned before-SMS blocking control tied to one-use
  server permits). Verify bypass attempts cannot send without a reservation.
- `PHONE_SMS_APPROVED=true` and `FIREBASE_OTP_PROVIDER_CONTROLS=enforced` are
  explicit operational gates, **not evidence that those provider controls exist**.
  They must remain unset until the owner approves provisioning and the controls
  pass direct-send acceptance. No provider was provisioned or SMS sent here.

## Native re-entry and deletion

Expo Go uses an incognito hosted WebView and explicit Continue to app. A two-minute,
one-use handoff is bound to random state and SHA-256 verifier challenge. Only an
opaque code and state cross the bridge; provider tokens/phones never enter
redirect URLs. Native validates origin/path, state and single consumption.
Firebase opaque logins cannot outlive their verified provider token; development
phone sessions last 30 days. Sign out clears the current device, not other seats.

The native account's "This is me" choice links a canonical roster ID explicitly;
it is never inferred by matching names. Own pass/room rounds sync idempotently.
Both guest and native deletion use the same account deletion route: remove owned
parties/library/profile/consent/mapping data, fence future writes, unlink known
room accounts, remove provider identity when configured, and revoke private phone
sessions/mappings. An account fence retains minimal cleanup metadata to allow
retrying failed unlink work. Anonymous current seats and others' shared history
remain. Recently re-verifying an erased Firebase account can issue a deletion-only
session, but cannot recreate its profile or consents.

## Remaining owner/device acceptance

Do not claim these from automated mocks: live Firebase recaptcha/SMS, authorized
domain behavior inside physical Expo Go, provider deletion failures/retries,
real external Neon migration, iOS silent switch and interruptions, Android
background/lock/process death, OS sharing, native speakers and final legal
publisher/contact/policy review. Keep the real-service gates closed until accepted.
