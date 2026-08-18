# FaithGate 🕊️

A warm, distraction-free Bible study web app: read Scripture, follow a reading plan, keep a daily
streak, write notes and highlights, and share reflections with a small community.

Built with **Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · Prisma · SQLite (Postgres-ready)**.

---

## Quick start

```bash
npm install
cp .env.example .env
npm run setup      # generates the Prisma client, creates the DB, and seeds it
npm run dev
```

Open <http://localhost:3000>.

`npm run setup` downloads the public-domain KJV text (~4.5 MB, cached to `data/kjv.json`), inserts
all **31,100 verses**, materialises the **10 reading plans**, and creates a small demo community so
the app isn't empty on first launch. It takes about a minute and is safe to re-run.

**Demo account:** `maria@example.com` / `password123` — or create your own from the sign-up page.

---

## Environment variables

Copy `.env.example` to `.env`. Every variable has a working default for local development.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Database connection. Defaults to `file:./dev.db` (SQLite — zero setup). |
| `AUTH_SECRET` | yes | Signs the session JWT. **Change before deploying**: `openssl rand -base64 32`. |
| `NEXT_PUBLIC_APP_URL` | no | Public base URL, used for share links. |
| `BIBLE_SOURCE_URL` | no | Where the seed downloads the KJV text from. Cached after the first run. |

---

## The Bible text

The app ships the **King James Version** — public domain worldwide, so there are no licensing
constraints. The text is stored in your own database rather than fetched from a third-party API at
request time, which means the reader, search and verse-of-the-day all work offline and instantly.

- **Source:** [`thiagobodruk/bible`](https://github.com/thiagobodruk/bible) (`json/en_kjv.json`),
  downloaded once by the seed and cached to `data/kjv.json`.
- **Normalisation:** the raw file marks translator additions (`{was}`) and margin notes
  (`{lemma...: Heb. …}`) with braces. `src/lib/bible-text.ts` keeps the supplied words, strips the
  apparatus, and handles the nested and malformed cases in the source.
- **Offline / air-gapped:** drop your own `data/kjv.json` in the same shape
  (`[{ name, abbrev, chapters: string[][] }]`, 66 books in canonical order) and the seed uses it
  without touching the network.
- **Re-seeding the text** after changing normalisation: `npm run db:reseed`.

To use a different translation (e.g. WEB), replace `data/kjv.json` with an equivalent file, or point
`BIBLE_SOURCE_URL` at one — nothing else in the app assumes KJV beyond the "King James Version"
labels in the reader.

---

## Using Postgres instead of SQLite

The schema is deliberately portable — no enums, no array/JSON columns, no database-specific
attributes — so switching is a two-line change:

1. In `prisma/schema.prisma`, set `provider = "postgresql"`.
2. In `.env`, set `DATABASE_URL="postgresql://user:pass@localhost:5432/faithgate?schema=public"`.
3. Re-run `npm run setup`.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and serve |
| `npm run setup` | Generate client + push schema + seed (first-run command) |
| `npm run db:seed` | Seed; skips scripture if already loaded |
| `npm run db:reseed` | Force a rebuild of the verse table |
| `npm run db:studio` | Browse the database in Prisma Studio |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run verify:streak` | Drive the streak state machine through 20 assertions with a stubbed clock |

---

## Features

**Reading**
- All 66 books, 1,189 chapters, in a serif reading surface with adjustable type size.
- Tap any verse to select it (multi-select supported) → highlight in five colours, write a note,
  bookmark, copy, or share via the Web Share API.
- Keyboard `←` / `→` page between chapters; two-step book → chapter picker on mobile.
- Per-book and whole-Bible completion tracking.

**Reading plans** — 10 seeded plans across whole-Bible, chronological, New Testament, devotional and
topical categories (Bible in a Year, Chronological in a Year, NT in 90 Days, Gospels in 30, Psalms,
Proverbs, Foundations, Peace in Anxiety, Hope in Grief, Prophecy and Promise). Plans are
**self-paced**: your next reading is the earliest day you haven't finished, so a missed day never
leaves you permanently behind. Completing a plan day marks its chapters read and counts toward the
streak.

**Streaks** — computed against the user's *own* timezone, so the day rolls over at their midnight,
not the server's. Every 7 consecutive days banks a **streak freeze** (max 3) that absorbs a single
missed day. The displayed streak expires lazily on read, so viewing a page never writes.

**Study library** — notes (anchored to a passage or free-form), comma-separated tags, full-text
search across your own notes, plus highlight and bookmark tabs. Private by default.

**Community** — reflections, insights and prayer requests, with **amen** and **I prayed for this**
reactions and comments. A sidebar shows what others are reading and the most-highlighted verses,
honouring each user's `shareActivity` setting. Notes can be published to the feed in one click.

**Also** — full-text scripture search with reference parsing (`1 cor 13` jumps straight to the
passage), verse of the day, 15 achievements with progress bars, a 17-week activity heatmap,
opt-in daily reading reminders, and light/dark themes.

---

## Project structure

```
prisma/
  schema.prisma          Data model (portable SQLite/Postgres)
  seed.ts                Scripture + plans + demo community
scripts/
  verify-streak.ts       Self-checking harness for the streak rules
src/
  app/
    page.tsx             Today dashboard (signed in) / landing (signed out)
    (auth)/              sign-in, sign-up
    read/                Book index and /read/[book]/[chapter] reader
    plans/               Plan catalogue and detail
    library/             Notes, highlights, bookmarks
    community/           Feed and single-post pages
    search/  profile/
    globals.css          Design tokens (warm palette, light + dark)
  components/            UI primitives, reader, community, library, toasts
  lib/
    auth.ts              bcrypt + JWT cookie sessions
    books.ts             The 66-book canon (generated from the KJV source)
    bible-text.ts        Source-text normalisation
    scripture.ts         Chapter/passage reads, search, verse of the day
    streak.ts            Streak state machine + heatmap
    plans.ts             Plan definitions and generators
    achievements.ts      Badge definitions and unlocking
    dates.ts             Timezone-aware calendar helpers
    constants.ts         Shared enums (kept out of "use server" modules)
    actions/             Server Actions: auth, reading, study, plans, community
```

### Architecture notes

- **Server Actions for every mutation** — no API route layer to keep in sync. Actions return
  `{ error }` objects for forms (`useActionState`) rather than throwing.
- **Ownership is enforced in the query**, not the UI: edits and deletes use
  `updateMany/deleteMany({ where: { id, userId } })`, so a forged id can't touch another user's data.
- **Sessions** are httpOnly, SameSite=Lax, signed HS256 JWTs (`jose`), `secure` in production.
  `getCurrentUser` is wrapped in React `cache` so a render costs one query no matter how many
  components ask.
- **Constants live outside action modules** — a `"use server"` file may only export async functions,
  so shared enums are in `src/lib/constants.ts`.
- **Batched reads**: community quotes, highlight text and per-book progress each resolve in a single
  query rather than one per card.

---

## Testing notes

- `npm run verify:streak` exercises consecutive days, same-day re-reads, broken streaks, freeze
  earning and spending, lazy expiry, and timezone boundaries against a scratch user (which it
  deletes afterwards).
- The signed-in flows were verified end to end in the browser: sign-up, sign-in and its error path,
  verse selection, highlighting, chapter completion with streak and achievement toasts, starting a
  plan and completing a day, note creation with tags, community posting, reactions and comments,
  search (both phrase and reference), and the profile page.

## Known limitations

- **Reminders are local notifications**, not push: they fire when the app is open at or after the
  chosen hour. Real push would need a service worker and a Web Push server.
- **Search uses SQL `LIKE`.** Fast enough for 31,100 verses; a larger corpus would want SQLite FTS5
  or a Postgres `tsvector` index. `searchScripture()` is the only function that would change.
- Community moderation is limited to authors deleting their own posts and comments.

## License

Application code is provided as-is for the requested build. The King James Version text is in the
public domain.
