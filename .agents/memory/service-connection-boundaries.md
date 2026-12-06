---
name: Service connection boundaries
description: Why development service mocks remain intentional for this Party Night delivery
---

The user declined both the Cloudflare and RevenueCat connection cards and asked
to continue without those integrations. Missing-service development mocks are
authorised, but they must be visibly labelled and must not be represented as
live-service or real-store verification.

**Why:** the user chose to continue building all remaining milestones without
connecting those services. Replacing mocks with another provider or retrying
activation silently would override that decision.

**How to apply:** retain working local/offline modes. Distinguish actual local
Cloudflare runtime behaviour from simulated identity/storage/purchase behaviour.
Only activate external services following a new explicit user request or
connection approval; do not infer publishing or real-purchase permission.
