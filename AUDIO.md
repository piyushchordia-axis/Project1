# Party Night audio inventory

| File | Purpose | Source and limits |
|---|---|---|
| `artifacts/party-night/assets/sounds/party-loop.wav` | Parcel/Freeze loop | Original programmatically generated eight-second loop, mono 16 kHz. No commercial recording, sampled song or lyrics. |
| `artifacts/party-night/assets/sounds/tap.wav` | UI interaction cue | Original generated tone. |
| `artifacts/party-night/assets/sounds/timer.wav` | Timer alarm | Original generated tone. |

`usePartyMusic` loops/pauses the music with game phase and mute; stop deadlines
come from the seeded engine. Device text-to-speech handles public Mafia/Tambola
narration. Neither device voices nor a browser voice are bundled licensed voice
packs; availability and sound vary by device.

Before a store release, audition volume/loop seams, interruption handling, mute,
speaker/headphone behaviour and low-end-device playback. Replacement music or
voice recordings must have explicit redistribution rights. Do not add commercial
music, song lyrics or copyrighted character voices.
