# Milestone 10 — regional languages

> Add-on amendment: [current acceptance](docs/ADDON-ACCEPTANCE.md).
> New night/profile/consent/recovery/accessibility copy follows existing languages.
> Regional additions remain machine text requiring native review. Guest regional
> dictionaries remain lazy; native bundles remain offline-capable. Bundle exports
> are not native-speaker acceptance.

## Implementation and content

The app adds Marathi, Gujarati, Tamil, Telugu and Bengali alongside English,
Hindi and Hinglish, with independent UI/content choices. Bundled regional
content is **family-level only** for Imposter, Dumb Charades, Sar Pe Phone,
Mat Bolna!, Truth or Dare and Never Have I Ever.

There are 25 entries for every game/new-language combination: **750 regional
starter entries**. Every regional pack/item is marked **needs native review**.
Games/levels without a bundled regional deck must show supported content choices
or an honest unavailable state, not pretend an English deck was translated.
User-authored custom packs remain separately selectable.

Settings, language contracts and validators preserve existing three-language
data. Script fonts load from bundled assets when selected: Baloo 2/Mukta for
Devanagari, plus Gujarati/Tamil/Telugu/Bengali Baloo/Noto families. This remains
Expo Go compatible and works without downloading fonts from a CDN.

Each new UI dictionary covers **1,160 English source phrases**, including
game rules, errors, accessibility, privacy and the new feature screens.
Placeholder parity and dictionary coverage are checked automatically.
All five UI dictionaries are also **machine-written / needs native review**;
proper names and player-authored content are not silently translated.

Guest dictionaries load only when their language is selected; the UI redraws
after loading rather than permanently caching English fallback. Native
dictionaries remain synchronously bundled for offline use. Plain native text
detects the content script independently of the UI language; nested/mixed
script layouts and system-font fallback still need phone review.

## Exact editorial review list

Each row is one 25-item family pack; review all six per language:

| Language | Pack IDs |
|---|---|
| Marathi | `imposter-family-mr`, `charades-family-mr`, `sarpephone-family-mr`, `matbolna-family-mr`, `tod-family-mr`, `nhie-family-mr` |
| Gujarati | `imposter-family-gu`, `charades-family-gu`, `sarpephone-family-gu`, `matbolna-family-gu`, `tod-family-gu`, `nhie-family-gu` |
| Tamil | `imposter-family-ta`, `charades-family-ta`, `sarpephone-family-ta`, `matbolna-family-ta`, `tod-family-ta`, `nhie-family-ta` |
| Telugu | `imposter-family-te`, `charades-family-te`, `sarpephone-family-te`, `matbolna-family-te`, `tod-family-te`, `nhie-family-te` |
| Bengali | `imposter-family-bn`, `charades-family-bn`, `sarpephone-family-bn`, `matbolna-family-bn`, `tod-family-bn`, `nhie-family-bn` |

The programmatic `NATIVE_REVIEW_LIST` and `NATIVE_REVIEW_CHECKLIST` in the
content package are authoritative if pack naming changes.

For each language, a native speaker must check natural wording, spelling,
script shaping, cultural/age suitability, title/film accuracy, clue ambiguity,
Mat Bolna's five usable banned words, safe dares, line wrapping and voice
pronunciation. Review UI rules, errors, accessibility labels, privacy and every
new feature screen too. Machine-written text is **not** human-approved text.

## Verification, mocks and configuration

Content checks validate counts, required fields and review tags. Workspace
TypeScript checks cover the expanded contracts. Physical script rendering,
VoiceOver/TalkBack and pronunciation are not claimed. No credential or external
translation service is needed or connected.

The final guest build retains the existing initial-JavaScript budget at
126.82 KB gzip. Visual regional switching after lazy loading has not been
browser-tested; see the consolidated acceptance evidence in `HANDOFF.md`.

## Physical-phone acceptance

Select each UI language and restart: it must persist. Independently choose
regional family content, play all six games and check hold-to-reveal text,
clues and taboo words. Switch to an unsupported game/friends level and confirm
an explicit supported choice/unavailable state. Test font switching offline,
large text, screen-reader labels, regional input keyboards and TTS.
