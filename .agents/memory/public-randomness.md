---
name: Public identifiers and randomness
description: Keep seeded game randomness separate from public room and event identifiers.
---

Never include the game RNG seed or raw RNG outputs in public round IDs, response IDs, analytics or view projections.

**Why:** A public seed allows a determined guest to reconstruct shuffled decks and private assignments even when the JSON view omits the secrets. Semantic option IDs can also expose the truth or author before voting.

**How to apply:** Use independent public round sequences and opaque shuffled option aliases. Test projections and moderation outcomes for indirect leaks, not just missing secret fields. In particular, refusing to remove only a trivia truth option reveals it; cancel the question uniformly when moderating anonymous trivia.
