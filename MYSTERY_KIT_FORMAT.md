# Writing an original Mystery Night kit

`MysteryKit` is a plain JSON-compatible document:

```ts
interface MysteryKit {
  id: string;                    // unique lower-case letters/numbers/hyphens
  name: string;
  setting: string;               // public introduction
  characters: {
    id: string;                  // 6–10 unique IDs
    name: string;
    briefing: string;            // private: knowledge, motive, constraints
  }[];
  clues: string[][];             // exactly three nonempty public clue rounds
  culprit: string;               // one existing character ID, never public early
  reveal: string;                // public only after accusation ends
}
```

Use `validateMysteryKit(document)` before publishing; `createMysteryGame(kit)`
returns the existing `meta/createState/reduce/viewFor/result` engine contract.
Player count equals the number of character sheets. The seeded shuffle maps
characters to seats privately. Timing comes from injected action timestamps;
there are no timers, network calls or React dependencies inside the engine.

The bundled `weddingNecklace` document is the complete six-character reference.
Its narrative is original: a necklace was misplaced for safekeeping at an
Indian wedding, rather than stolen. It includes a public setting, all six
private briefings, nine clues across three rounds and the final explanation.

## Editorial acceptance

1. Use original fictional people and material: no existing characters, lyrics
   or copyrighted recordings. Label language and audience honestly.
2. Each sheet must be playable without knowing anyone else's sheet. Specify
   what can be concealed and prohibit fabricated evidence.
3. Make every clue consistent with a single explanation. Include plausible
   red herrings without contradictory timestamps or identity mappings.
4. Validate 6–10 characters, a real culprit, all three clue rounds and bounded
   text. Play-test time limits; the host cannot reveal the next round early.
5. Guest/TV renderers consume only `viewFor`, never raw kit state/seat mappings.
   A public static story is not a seat's private assignment.
6. Add and review a corresponding KV premium flag before distributing another
   paid kit. The shipped sample remains free. No production publishing or
   provider activation is implied by writing a document.
