# DailyTrack v3.2: Small habits, daily glow

A local-first habit tracker PWA for desktop and mobile. Current release: v3.2.0.

Created by apache2op. Design inspired by Monkeytype.

No account, no cloud, no noise. Your habits, notes and settings stay in your browser on your device, and the app keeps working offline once loaded.

v3 rebuilds the app around a Today-first check-in, fair streak rules and a living flame. It stays a zero-build static PWA you can host on GitHub Pages.

## Preview

| Desktop | Mobile |
| --- | --- |
| <img src="docs/screenshots/dailytrack-desktop.png" alt="DailyTrack desktop Today view with habits, streak flame, weekly strip and daily reflection" width="760"> | <img src="docs/screenshots/dailytrack-mobile.png" alt="DailyTrack mobile Today view with bottom navigation and floating add button" width="230"> |

The screenshots show the default `serika dark` theme. Every part of the interface recolors with the active theme, including icons, accent lines, the flame, heatmaps and the browser tab icon.

## How to use DailyTrack

### 1. Open the app
- Visit the deployed app or run it locally with `npm start`.
- On first launch, finish the short onboarding: enter your name (optional), pick a few starter habits, choose a theme, pick the first day of your week and optionally enable browser nudges.
- You can skip onboarding and add everything later. This is a local-first app: no account, no cloud and no tracking.

### 2. Check in on Today
- Today lists only the habits due today, grouped by Morning, Afternoon, Evening and Anytime.
- Tap the check button on a habit to mark it done. For count or duration habits, use the circular button to add steps or start the timer inside the day sheet.
- Use the leaf button to skip a day as a rest day when you need it. Rest days never break your streak.
- Click or tap a habit row to open the day sheet: change status, log a minimum day, adjust the value, add a timer, or write a note for that day.
- Use the Undo action in the toast after any change, including check-ins, skips, archive, restore and delete.
- Add a short reflection in "A line for today" with optional mood and energy. It stays on this device.
- The date line shows a live `hh:mm:ss` clock. Switch between 24-hour and 12-hour time in Settings > Clock format.

### 3. Create and manage habits
- Add a habit from the "new habit" button on desktop, the floating `+` button on phones and tablets, the `N` shortcut, or Settings > Habits.
- Choose an icon, habit type (yes/no, count or duration), target, optional minimum, schedule (every day, specific weekdays, N times per week, or every N days), time of day and optional reminder.
- In Settings > Habits you can edit, reorder, pause, archive or delete habits. Archived habits keep their history and notes and can be restored.
- A minimum day is a smaller version of a habit (for example 4 of 8 glasses) that still keeps the flame alive.

### 4. Review progress
- **Tracker:** use Week or Month view to see your check-ins in a calendar grid. Click or tap an open day to log it, backfill a past day, skip it as a rest day or add a note.
- **Insights:** read your weekly review, eight-week rhythm, weekday pattern, yearly heatmap, mood comparison and per-habit cards. Use "Recap card" to save a weekly PNG locally.
- **Journal:** search and filter reflections, mood and habit notes. Edit a reflection or open the related habit day from the list.
- **Habit page:** open any habit to see its flame stage, current and best streak, consistency stats, yearly heatmap and notes timeline.

### 5. Change the theme
- Click the theme button in the desktop footer (palette icon + theme name) or press `T` to open the compact Monkeytype-style theme window.
- Hover a theme to preview it live across the page. Move away or press `Esc` to restore the active theme. Click a row or press `Enter` to apply it.
- Use the search field to filter themes, the star to add or remove favorites, and `Up`/`Down` arrow keys to preview themes from the keyboard.
- Go to Settings > Change theme for the full preset grid, random theme picker and custom 10-color palette editor. Enable auto switch theme to follow your device's light or dark preference.

### 6. Use it on phone and tablet
- The mobile and tablet layout uses a compact top bar and a five-item bottom navigation: Today, Tracker, Insights, Journal and Settings.
- On Today, the floating square `+` button sits above the bottom navigation on the right to add a habit quickly.
- The desktop footer is hidden on mobile and tablet to keep the bottom navigation clean.
- Install DailyTrack to your home screen from your browser menu for a full-screen, offline-ready app.

### 7. Keep your data safe
- Everything stays in IndexedDB in this browser on this device. Clearing site data removes your habits.
- Go to Settings > Your data, your device to export a JSON backup, export CSV for spreadsheets, or import a backup on another device.
- After the first online load, the service worker caches the app so check-ins, notes and reflections continue to work offline.

## What v3 includes

### Today-first daily ritual
- Today view shows only the habits due today, grouped by Morning, Afternoon, Evening and Anytime.
- One-tap check-ins for yes/no habits, incremental counters for count and duration habits (6 → 7 → 8 glasses), quick skip for today, and Undo on every change.
- Rest days live in a separate "Resting today" list instead of looking like failures.
- Minimum days let a smaller effort keep the flame alive on low-energy days.
- A quick daily reflection with optional mood and energy, plus per-day notes on any habit.
- A streak card shows the strongest active flame, the next tier milestone and a nudge to keep going.

### A flame that grows, and goes out
Each habit has its own streak flame: a fat, minimal three-layer teardrop colored by the active theme accent. Instead of changing color by tier, the flame grows in size as the streak reaches each week: spark for the first days, then small at 1 week, medium at 2 weeks, big at 3 weeks and mega from 4 weeks on. With the animated `rgb` theme the flame rotates with the rest of the UI. A broken streak puts it out: a cold wick with a wisp of smoke. One check-in relights it.

| Tier | Daily / interval streak | Weekly-flexible streak | Flame |
|---|---|---|---|
| Out | 0 | 0 | Muted wick and smoke |
| Spark | 1-6 days | - | Tiny flame |
| Small | 7-13 days | 1 week | Small flame |
| Medium | 14-20 days | 2 weeks | Medium flame |
| Big | 21-27 days | 3 weeks | Big flame |
| Mega | 28+ days | 4+ weeks | Mega flame, brightest core |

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

### Monkeytype-style UI, themes and accessibility
- Flat, high-contrast Monkeytype-style layout: sticky header with "dt" keycap logo, tiny "small habits" sub-label, icon navigation, bell notification toggle and profile name with badge; centered content; shortcut hints above the footer; footer links on the left with the theme toggle and version number on the right (the footer is hidden in the mobile and tablet layout).
- Desktop content opens up to a 1536px-wide grid with 32px gutters, matching Monkeytype's wide content column instead of leaving large side margins on big screens.
- 188 named themes: 187 adapted from Monkeytype (GPL-3.0) plus a custom Kuromi-inspired palette, with serika dark by default, plus search, favorites, random selection, auto light/dark switching and a live custom palette editor for ten color slots.
- Clicking the footer theme button or pressing `T` opens a compact Monkeytype-style theme window with search, favorites, swatches, keyboard navigation and live hover previews; Settings > Change theme opens the full preset grid and custom palette editor.
- Habit icon tiles, progress rings, check buttons, row accent lines, heatmaps and the streak flame all follow the active theme accent, so every part of the UI recolors together. The old per-habit color picker has been removed.
- Animated `rgb` theme rotates the accent color (and theme-colored icons and flame) through green, cyan, violet, red and yellow every 5 seconds, with `prefers-reduced-motion` respected.
- The browser tab favicon is regenerated as an inline SVG in the active theme's background and accent colors on every theme change, like Monkeytype's tab icon.
- Applied palettes are contrast-checked: low-contrast text, sub and error colors are lifted just enough to meet WCAG AA while keeping the theme identity.
- New DailyTrack "dt" keycap logo, with a theme-colored SVG mark, a monochrome mask icon and generated PNG app icons; the flame was redrawn as a fat, minimal three-layer teardrop.
- Skippable three-step onboarding: name, starter-habit templates, quick theme tiles, week start and optional browser nudges.
- Semantic buttons, ARIA labels, focus restoration, keyboard shortcuts, reduced-motion support, safe-area padding, 16px mobile inputs and 44px touch controls.
- The app is usable on 320px-wide phones, tablets and large desktops.

### PWA, offline and data ownership
- Installable PWA with a service worker that precaches the app shell and works offline after the first load.
- Themed launch and browser chrome: `theme-color` and Windows tile color follow the active theme live, the manifest carries matching splash colors, launch reuse and desktop/mobile install screenshots, Android installs use fullscreen edge-to-edge mode so the bottom navigation blends with every theme, and page changes use a subtle entrance animation with reduced-motion support.
- Offline check-ins and notes save to IndexedDB immediately and remain there when you return online.
- IndexedDB storage with a versioned schema. No network calls are made with your data.
- Automatic v2 migration: on first launch, habits and notes in the old `localStorage` key `habits` are imported, with the raw v2 data kept as a local backup. The old v2 `theme` preference is carried over.
- Export backup (.json) covers every habit, logged day, note, reflection, theme, custom palette, favorites, auto-switch choices and week-start choice.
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
- Sticky header: logo, icon links for Today, Tracker, Insights, Journal and Settings, search, bell toggle for browser notifications, and profile link with name and remaining-today badge.
- Mobile and tablet: compact header plus a five-item bottom navigation (Today, Tracker, Insights, Journal, Settings); on Today a floating square plus button sits bottom-right above the navigation bar to add a new habit.
- Footer (desktop only): local status, privacy and data links on the left; theme button with palette icon and theme name, plus version number on the right. Hidden on phones and tablets to keep the bottom navigation clean.
- Command palette with Ctrl/Cmd + K or /, searching pages, habits and actions.
- Keyboard shortcuts: N for a new habit, D for the daily note, T for the theme window, 1-5 to switch views, Ctrl/Cmd + K for the command palette.
- PWA manifest shortcuts for Today, New habit, Themes, Insights and Journal, plus an optional app badge with habits remaining today where the Badging API is supported.
- Daily-note autosave status, an offline indicator in the desktop footer, and undo toasts for check-ins, skips, archive/restore, pause/resume and deletes.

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

- Everything is stored in IndexedDB under the local origin, plus a cached `dt.theme` palette in `localStorage` so the right theme paints before first load.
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
├── icons/                      dt keycap logo SVGs, PNG app icons and maskable-512.png
├── assets/fonts/               self-hosted Roboto Mono + Lexend Deca (OFL)
├── css/
│   ├── base.css                design tokens, themes, buttons, shell, nav
│   ├── views.css               Today, Tracker, Habit detail, week strip, heatmap
│   ├── more-views.css          Insights, Journal, Settings
│   └── dialogs.css             modals, forms, day sheet, onboarding, palette, toasts
├── js/
│   ├── main.js                 boot, routing, shell, delegated actions, shortcuts
│   ├── db.js / store.js        IndexedDB persistence, migration, import/export, undo
│   ├── dates.js / schedule.js  local-date helpers and schedule semantics
│   ├── stats.js                streaks, flame sizes, consistency, insights, heatmaps
│   ├── templates.js / icons.js design data and inline SVG sprite + dt logo
│   ├── themes.js / theme.js        Monkeytype palettes and contrast-safe theme resolution
│   ├── ui.js                     flame/logo/tile fragments, modals, toasts
│   ├── widgets.js              week strip + heatmap widgets
│   ├── reminders.js            .ics builder + browser nudges
│   ├── exporters.js / recap.js CSV/JSON naming + local recap PNG
│   ├── downloads.js            backup download helpers
│   ├── views/                  today, tracker, habit, insights, journal, settings
│   └── dialogs/                habit form, day sheet, daily note, onboarding, command palette, theme window, theme picker, confirm
├── scripts/serve.mjs           tiny zero-dependency local server
└── tests/                      Node tests for pure logic
```

## Keyboard shortcuts (desktop)

| Key | Action |
|---|---|
| `N` | New habit |
| `D` | Today's reflection |
| `/` or `Ctrl/Cmd + K` | Command palette |
| `T` | Theme window |
| `1` to `5` | Today, Tracker, Insights, Journal, Settings |
| `Tab` / `Shift + Tab` | Move through controls; dialogs trap focus |
| `Esc` | Close a dialog |

## Credits and license

- Website and code: apache2op. MIT License. See [LICENSE](LICENSE).
- Design inspired by Monkeytype (monkeytypegame/monkeytype), including its landing-style layout, theme system and tab icon. Theme names and palettes are adapted from Monkeytype under GPL-3.0. The Kuromi theme is a custom DailyTrack palette inspired by Sanrio's Kuromi; Sanrio characters are the property of Sanrio.
- DailyTrack "dt" keycap logo: `icons/logo.svg` (favicon), `icons/logo-mono.svg` (monochrome source mark), `icons/badge-96.png` (notification badge) and generated PNG app icons.
- Roboto Mono and Lexend Deca are self-hosted under the SIL Open Font License; license texts are in `assets/fonts/`.
- Built with vanilla ES modules, IndexedDB, a hand-written service worker, and zero runtime dependencies.
