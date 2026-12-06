---
name: Regional dictionary loading
description: Preserve the guest download budget without freezing English fallback text or breaking native offline translations.
---
Keep guest regional dictionaries lazy, and invalidate translated-copy caches when a dictionary arrives. Native translations must remain available offline.

**Why:** Loading every regional dictionary at startup exceeded the guest's 150 KB gzip initial-JavaScript budget. Conversely, translating objects once before a lazy dictionary arrives can permanently cache English fallback text.

**How to apply:** Guest imports should use the lightweight translation runtime, load only the selected dictionary and redraw on registration. Do not introduce eager dictionary imports through shared helpers. Check the actual initial dependencies, not just individual chunk sizes; native bootstrap still needs synchronous bundled registration.
