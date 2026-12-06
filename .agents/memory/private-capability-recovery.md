---
name: Recoverable private sharing
description: Why organizer-issued Santa links must survive cancelled sharing and lost responses without weakening room-seat privacy.
---
Organizer-created per-person capabilities need authenticated, idempotent recovery. Keep room-issued per-seat links outside organizer recovery.

**Why:** An OS share sheet can be cancelled or fail after the server commits a claim; even the successful server response can be lost. Consuming a one-shot claim before delivery permanently loses the participant's link. A public/loggable draw ID must not serve as the capability derivation secret.

**How to apply:** Preserve a server-only per-draw secret and return the same owner's recoverable capability on retries without exposing that secret or the assignment map. Never enable organizer retrieval of other room seats' capabilities. Test cancellation, share failure, lost-response retries, different owners, revocation and expiry. Share-sheet success is not proof of delivery.
