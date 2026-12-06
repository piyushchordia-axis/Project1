---
name: Connected room verification
description: Why room lifecycle checks need genuine simultaneously connected participants
---

Use actual authenticated WebSockets for both the host and at least one guest
when checking projection switches, reconnects, automatic handover and shared
premium retention.

**Why:** HTTP-created/API-only guest seats are marked disconnected. They cannot
expose ownership-transfer races caused by a host socket closing, so an apparently
passing table-mode test with only API bots can miss a real multiplayer failure.

**How to apply:** API-only participants remain useful for content and ballot
fixtures, but do not call them connected guests. Exercise socket lifetime and
ownership changes together, and distinguish local transport evidence from
physical-phone or deployed-service verification.

For seat removal, verify revoked authentication and an immediate terminal
notice rather than waiting only for the client's final close callback.

**Why:** The local workerd/proxy can leave a server-closed connection in
`CLOSING` for several seconds. Treating that callback as the revocation itself
causes misleading tests and leaves the removed person's UI looking active.

**How to apply:** Separately check that the server rejects the old credentials,
the client receives the removal notice, and the socket is no longer open.
Keep the removed screen terminal without reconnecting that seat.
