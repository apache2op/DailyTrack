# DailyTrack v3: Small habits, daily glow

A local-first habit tracker PWA for desktop and mobile.

No account, no cloud, no noise. Your habits, notes and settings stay in your browser on your device, and the app keeps working offline once loaded.

v3 rebuilds the app around a Today-first check-in, fair streak rules and a living flame. It stays a zero-build static PWA you can host on GitHub Pages.

## What v3 includes

### Today-first daily ritual
- Today view shows only the habits due today, grouped by Morning, Afternoon, Evening and Anytime.
- One-tap check-ins for yes/no habits, incremental counters for count and duration habits (6 → 7 → 8 glasses), quick skip for today, and Undo on every change.
- Rest days live in a separate "Resting today" list instead of looking like failures.
- Minimum days let a smaller effort keep the flame alive on low-energy days.
- A quick daily reflection with optional mood and energy, plus per-day notes on any habit.
- A streak card shows the strongest active flame, the next color milestone and a nudge to keep going.

### A flame that grows, and goes out
Each habit has its own streak flame. While the streak is alive, the flame burns with a visible tip and changes color as the streak rises. A broken streak puts it out: a cold wick with a wisp of smoke. One check-in relights it.

| Tier | Daily / interval streak | Weekly-flexible streak | Flame |
|---|---|---|---|
| Out | 0 | 0 | Grey wick and smoke, no glow |
| Spark | 1–2 days | 1 week | Golden yellow |
| Ember | 3–6 days | 2–3 weeks | Warm orange |
| Blaze | 7–13 days | 4–7 weeks | Red-orange |
| Azure | 14–29 days | 8–15 weeks | Electric blue |
| Aurora | 30+ days | 16+ weeks | Violet to pink, max glow |

How streaks are counted:
- Completion, minimum days and skipped or rest days count as neutral or positive and never break a streak.
- A skipped day is removed from the denominator instead of counting against you.
- Today is never treated as missed until the day ends; future days stay locked.
- Non-scheduled weekdays, paused days and every-N-days rest days do not break a streak.
- For "N times per week" habits, streaks count in weeks, not days.
- Missing a scheduled occurrence before today breaks the streak. The best streak is remembered.

### Flexible habits and fair progress
- Habit types: yes/no, count with a unit, and duration in minutes with an optional stopwatch inside the day sheet.
- Minimum version: a smaller daily target (4 of 8 glasses) that still counts as a minimum day.
- Schedules: every day, specific weekdays, N times per week (flexible days), or every N days.
- Pause and resume, archive and restore, reorder, edit, and delete with undo. Archived habits keep their history and notes.
- Progress uses elapsed scheduled days, not the full calendar month. Future days and pending today are excluded from consistency, so an early-month perfect streak looks perfect.
- Backfilling past days is allowed and marked as "logged late".
- Duplicate names among active habits are blocked.

### Tracker
- Week view (default on phones): a 7-day table with weekday alignment, today highlighted, cell notes and late indicators, and a per-habit flame streak.
- Month view (default on desktop): a horizontally scrollable calendar matrix aligned by weekday, with a sticky habit column, today highlighted, and future or not-scheduled days disabled.
- Click or tap any open day to log, backfill, skip, add a note or run the duration timer.
- Week starts on Monday or Sunday, your choice in Settings.

### Journal
- A searchable timeline of daily reflections and habit notes with source and mood filters.
- Daily reflections autosave as you type and flush when you close the dialog.
- Optional mood (1–5) and energy (1–5) scales.
- Notes are stored per habit and day, so they also show up in the habit timeline and the year heatmap.

### Insights
- Weekly review in plain language: check-ins, strongest day, top habit, active days.
- Eight-week rhythm and weekday pattern bar charts.
- A year in pixels: an all-habits heatmap with month labels and a legend.
- Mood and habits: a private comparison shown only once there are enough entries on both sides ("a pattern, not proof").
- Per-habit cards with current and best streak, weekly and monthly consistency, and a flame icon for the current tier.

### Onboarding, themes and accessibility
- Skippable three-step onboarding: name, starter-habit templates, and theme, week start and optional browser nudges.
- The original candle logo in a classic tile, a standalone mark and a monochrome line mark, reused across the app shell, onboarding, settings and favicon.
- Light, Dark and System themes that respect the device, persist locally, and avoid a flash of the wrong theme. Each mode has its own accent: deep copper on warm paper in light, soft apricot on charcoal in dark.
- A restrained glass treatment on the two floating navigation layers: the desktop sidebar and the mobile dock.
- Semantic buttons, ARIA labels, focus restoration, keyboard shortcuts, reduced-motion support, safe-area padding, 16px mobile inputs and 44px touch controls.
- The app is usable on 320px-wide phones, tablets and large desktops.

### PWA, offline and data ownership
- Installable PWA with a service worker that precaches the app shell and works offline after the first load.
- Offline check-ins and notes save to IndexedDB immediately and remain there when you return online.
- IndexedDB storage with a versioned schema. No network calls are made with your data.
- Automatic v2 migration: on first launch, habits and notes in the old `localStorage` key `habits` are imported, with the raw v2 data kept as a local backup. The old v2 `theme` preference is carried over.
- Export backup (.json) covers every habit, logged day, note, reflection, theme and week-start choice.
- Import backup validates and sanitizes the file, asks for confirmation, then replaces local data. Use it to move between PC and phone.
- Export CSV (UTF-8 with BOM) covers habit days and daily reflections, with proper escaping for commas, quotes and newlines.
- Missing favicon references and the broken absolute `start_url` from v2 are fixed; relative paths work on any subpath.
- Shareable weekly recap card generated locally as a PNG, with no server and no upload.

### Reminders: private and honest about limits
- Optional browser nudges while DailyTrack is open. On first enable, the browser asks for notification permission.
- Per-habit reminder time (set in the habit form) plus an optional Calendar (.ics) download for daily, weekday or every-N-days schedules. The .ics is a recurring event with an alarm and works in Apple Calendar, Google Calendar, Outlook and similar apps.
- Because v3 has no account or server, notifications cannot be pushed while the app is closed. For reminders when the app is not open, use the .ics calendar event. "N times per week" habits do not offer .ics export because a single RRULE cannot express "any N days".
- Reminders are opt-in, never guilt-based, and there are no upsells or tracking.

### Desktop and mobile conveniences
- Desktop sidebar with Today count, habit quick links, local-first status and settings.
- Mobile bottom dock: Today, Tracker, +, Insights, Journal. Settings opens from the avatar.
- Command palette with Ctrl/Cmd + K or /, searching pages, habits and actions.
- Keyboard shortcuts: N for a new habit, D for the daily note, 1–5 to switch views, Ctrl/Cmd + K for the command palette.
- PWA manifest shortcuts for Today, New habit, Insights and Journal, plus an optional app badge with habits remaining today where the Badging API is supported.
- Daily-note autosave status, an offline indicator in the sidebar, and undo toasts for check-ins, skips, archive/restore, pause/resume and deletes.

## What is intentionally not in v3

- No account login, no cloud sync and no server-side storage. That is a deliberate product decision for this release: the app works fully offline and never sends your data anywhere. Use JSON export and import to move data between devices.
- No background push when the app is closed. Only while-open browser nudges and .ics calendar reminders are provided.
- No native widgets or Live Activities yet. The PWA installs to home screens; a future native wrapper could add widgets and Live Activities.

## Install on PC and phone

DailyTrack is a standards-based PWA. Once hosted (or served locally):

- Windows, macOS and Linux (Chrome, Edge): open the app, click the install icon in the address bar, then Install DailyTrack.
- Android (Chrome): menu, then Install app or Add to Home screen.
- iPhone and iPad (Safari): Share, then Add to Home Screen. Web notifications require an installed Home Screen app and permission, and only work while the app is open in this local-only release.
- Offline: load the app once while online so the service worker can cache it. After that, check-ins, notes and reflections all work offline.

## Data, privacy and backups

- Everything is stored in IndexedDB under the local origin, plus a tiny `dt.theme` preference in `localStorage` so the right theme paints before first load.
- Clearing site data or browser storage removes your habits. Export a .json backup regularly if the data matters.
- Migration from v2 runs once when the app first opens v3. It reads `localStorage.habits`, converts month arrays (`YYYY-M`, zero-based month) and per-day notes into v3 habits and entries, keeps a backup copy in IndexedDB meta, and does not delete the original `localStorage` key.
- CSV export columns: `Date, Type, Habit, Status, Value, Target, Unit, Note, Mood, Energy`.

## Run locally

```bash
# Any static server works. No build step is required.
npm start          # serves http://127.0.0.1:4173 with scripts/serve.mjs
npm test           # Node's built-in test runner (dates, schedules, streaks, flames, migration, CSV, ICS)
```

You can also use `npx serve .` or GitHub Pages. Opening `index.html` directly from the filesystem is not supported because ES modules and service workers require HTTP(S).

When deploying to GitHub Pages, publish the repository root as-is. All URLs are relative, so project-page subpaths work.

### Browser support
Modern evergreen browsers (Chrome and Edge 111+, Firefox 121+, Safari 16.4+ recommended) with ES modules, IndexedDB, `<dialog>`, CSS `color-mix()` and `:has()`. Service workers need HTTPS or `localhost`. If IndexedDB is blocked or unavailable, the app shows a storage error screen with a retry button.

## Project structure

```
DailyTrack/
├── index.html                  app shell, pre-paint theme, PWA meta
├── manifest.json               PWA manifest + shortcuts + maskable icon
├── sw.js                       service worker (precache + offline + notifications)
├── icons/                      original icons, maskable-512.png and logo SVG variations
├── assets/fonts/               self-hosted Newsreader + Manrope (OFL)
├── css/
│   ├── base.css                design tokens, themes, buttons, shell, nav
│   ├── views.css               Today, Tracker, Habit detail, week strip, heatmap
│   ├── more-views.css          Insights, Journal, Settings
│   └── dialogs.css             modals, forms, day sheet, onboarding, palette, toasts
├── js/
│   ├── main.js                 boot, routing, shell, delegated actions, shortcuts
│   ├── db.js / store.js        IndexedDB persistence, migration, import/export, undo
│   ├── dates.js / schedule.js  local-date helpers and schedule semantics
│   ├── stats.js                streaks, flame tiers, consistency, insights, heatmaps
│   ├── templates.js / icons.js design data and inline SVG sprite + mascot
│   ├── theme.js / ui.js        theme resolution, flame/mascot/tile UI, modals, toasts
│   ├── widgets.js              week strip + heatmap widgets
│   ├── reminders.js            .ics builder + browser nudges
│   ├── exporters.js / recap.js CSV/JSON naming + local recap PNG
│   ├── downloads.js            backup download helpers
│   ├── views/                  today, tracker, habit, insights, journal, settings
│   └── dialogs/                habit form, day sheet, daily note, onboarding, command palette, confirm
├── scripts/serve.mjs           tiny zero-dependency local server
└── tests/                      Node tests for pure logic
```

## Keyboard shortcuts (desktop)

| Key | Action |
|---|---|
| `N` | New habit |
| `D` | Today's reflection |
| `/` or `Ctrl/Cmd + K` | Command palette |
| `1` to `5` | Today, Tracker, Insights, Journal, Settings |
| `Tab` / `Shift + Tab` | Move through controls; dialogs trap focus |
| `Esc` | Close a dialog |

## Credits and license

- Code and design: DailyTrack contributors. MIT License. See [LICENSE](LICENSE).
- Original candle logo and icon set: DailyTrack project. The mascot illustration follows the original logo: eyes, body and burning flame only.
- Newsreader (display) and Manrope (UI) are self-hosted under the SIL Open Font License; license texts are in `assets/fonts/`.
- Logo variations: `icons/logo-tile.svg` (classic tile), `icons/logo-mark.svg` (standalone mark) and `icons/logo-mark-mono.svg` (monochrome mark).
- Built with vanilla ES modules, IndexedDB, a hand-written service worker, and zero runtime dependencies.
