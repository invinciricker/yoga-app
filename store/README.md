# The store folder

Everything Google Play asks for that can be made without Google (Phase 11). You upload these in Phase 13: `docs/PLAY-STORE.md` has the clicks, section by section.

| File | What it is | Where it goes in the Play Console |
|---|---|---|
| `icon-512.png` | The app's icon, 512 × 512, a full square (Google rounds the corners and adds the shadow). Made by `npm run icons` from `tools/assets/candle/icon.svg`: never edit it by hand. | Main store listing → **App icon** |
| `feature-graphic.png` | The wide picture at the top of the store page, 1024 × 500, no transparency. Its source is `source/feature-graphic.html`, which says how to make it again. | Main store listing → **Feature graphic** |
| `listing.md` | The words: the app's name, the short and the full description, "What's new". A draft by the architect, for you and Maria to edit before Phase 13 (its first lines say the rules). | Main store listing → **App name**, **Short description**, **Full description**; "What's new" goes with each release |
| `data-safety.md` | An audit, from the code, of exactly what leaves the phone, when, and to whom, with the permissions of the store build. The architect writes the answers to Google's form from it. | App content → **Data safety** (through `docs/PLAY-STORE.md`) |
| `screenshots/` | **Empty for now.** The phone pictures are made in Phase 13, once Maria's real content is in: sample content must never be in the listing. | Main store listing → **Phone screenshots** (2 to 8) |

## Making the phone pictures (Phase 13)

```bash
npm run content:build
```

```bash
npm run build:web
```

```bash
npm run store:shots
```

This saves six pictures into `screenshots/`, 1080 × 1920 each (a 9:16 phone, no frame, no added words): Today, a lesson, Practice, the Breathe player, a sitting and the Journal. They show what the store app shows: the published content only, no drafts. Add `-- --light` for the light theme, or `-- --demo` for candles lit and a journal begun. Chrome is needed (`CHROME_PATH`). Look at every picture before you upload it.

Phase 11 drew a draft set with the sample content into `docs/screens/phase-11/store-draft/`, only to prove the tool works: never upload those.
