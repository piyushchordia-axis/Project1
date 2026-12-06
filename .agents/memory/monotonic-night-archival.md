---
name: Monotonic night archival
description: Coordination rules for native local nights and authoritative shared room nights.
---
An ended night stays ended when delayed, cached or reconnect snapshots arrive.
Local End night must close its linked authoritative room before claiming success.

**Why:** Native and room state are independently persisted. Closing only the
device's copy leaves the room's old night live; its next game or a stale snapshot
can then put new scores back into an archive.

**How to apply:** Fail explicitly if the private seat cannot end the room, preserve
archive markers during reconciliation, and apply the captured night's closure to
the latest local state after network work. Never overwrite a newer night or
reactivate an old one simply because no local active ID is set.
