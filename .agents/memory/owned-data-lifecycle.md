---
name: Owned-data deletion races
description: Why cancelling a device request cannot protect account deletion from delayed external writes.
---
Treat account deletion as final relative to already-dispatched owned-data writes, not merely as a local state reset.

**Why:** A delayed external SQL upsert can recreate a deleted owner after the device has cleared its cache. Cancelling a request or ignoring its result on the client does not retract an external side effect.

**How to apply:** New account-owned features need an authoritative deletion fence and delayed-save/delete regression coverage. Review account changes separately from anonymous local clearing; do not confuse either with revoking already-shared content.

Do not hold a private account object's serialized request lock while waiting for
another object that may call back into that account.

**Why:** Room/profile synchronization can form a distributed callback cycle during
account erasure. A durable deletion fence must be committed before room unlink
work, and unlink work must run after the account lock has been released.

**How to apply:** Keep erasure retryable after provider or room failures; never
remove the fence merely to make a retry succeed.
