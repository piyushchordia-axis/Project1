---
name: Internal Durable Object route boundaries
description: Why a shared Durable Object class must not expose internal feature endpoints through a public room proxy.
---
Public room dispatch must allowlist exact operations and methods. Internal feature identities and entitlements are assertions made by authenticated server code, never proof supplied by a client header.

**Why:** Room and feature objects share a class/binding. A catch-all room proxy can accidentally expose newly added internal feature routes before room/seat checks, including account deletion. Namespace naming and special header names do not establish trust. Interpolating an unrestricted action into an internal URL also permits encoded path normalization to escape its intended route.

**How to apply:** Review every new external-to-object forwarding path, strip internal authority headers, and keep public feature actions explicitly enumerated. Add actual Worker regressions for unauthenticated internal paths on existing and nonexistent rooms, encoded actions and forged entitlements; view-projection tests alone cannot detect this class of failure.
