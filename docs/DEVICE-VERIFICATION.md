# ExportDoc Copilot — device & install verification (v1.1.0; v1.2.0 changes noted)

Live pre-checker (v1.2.0): files nothing with customs, not a customs authority.
Real PDF text extraction, in-browser photo OCR, real accounts + synced history.
Plain-English wizard, no JSON required. (This document's layout verification was
done on v1.1.0; v1.2.0 keeps the same pages/shell and adds the account + document
-reading flows. No new live-browser visual check was possible from the agent that
made v1.2.0 — that check still needs a human pass.)

## How this was verified

Headless Chromium (Chrome for Testing, CDP device-metrics + touch emulation)
against the local server, plus unit tests (`npm test`, 29 tests at the time; 45 in v1.2.0) and live
checks after deploy. All 17 page routes were loaded at every width and
measured for horizontal overflow, elements sticking past the right edge,
header height, sidebar/bottom-nav visibility and small tap targets.
Screenshots were taken at each width (home, invoice step, result) and for the
install popup, iOS popup and drawer, and eyeballed. An interactive script
drove the real UI: sample → invoice → packing list → bill of lading → result,
drawer open/Esc, install popup accept/dismiss/cooldown, `appinstalled`, iOS
user-agent popup, standalone mode, and a fully offline check run.

Honest limits of this method: no physical phone/tablet was used;
`beforeinstallprompt` was simulated with the real event shape (headless
Chrome does not fire it for this origin) — the decision logic is unit-tested
and the popup/prompt/cooldown wiring was exercised end-to-end with the
simulated event; standalone was verified with a pre-load `matchMedia` stub
plus unit tests (headless shell ignores display-mode emulation); iOS was
verified with an iPhone Safari user-agent, not a real iPhone.

## Device matrix (after v1.1.0 fixes)

| Width | Class | Layout | Header | H-overflow | Result |
|---|---|---|---|---|---|
| 360px | phone | bottom nav + drawer menu, 1-col forms, compact wizard steps | 61px, one row | none on 17/17 routes | ✅ |
| 390px | phone | bottom nav + drawer, wizard sample→result driven end-to-end | 61px, one row | none on 17/17 routes | ✅ |
| 768px | tablet | drawer menu, **no** phone bottom-nav, centred ≤920px content, 4-col footer | 61px, one row | none on 17/17 routes | ✅ |
| 820px | tablet | same as 768 | 61px, one row | none on 17/17 routes | ✅ |
| 1280px | desktop | sidebar + content (max 1280), multi-col form grids | 67px | none on 17/17 routes | ✅ |
| 1440px | desktop | sidebar + centred content | 67px | none on 17/17 routes | ✅ |

## Bugs found by the audit and fixed in v1.1.0

1. **Phone header wrapped to two rows** (89px: Menu on its own row) at
   360/390px → compact one-row header (icon-only menu button, smaller
   logo/wordmark, hidden avatar chevron); 61px at every width ≤900px.
2. **Bell badge showed "0"** — `.badge-dot{display:flex}` overrode the
   `hidden` attribute → global `[hidden]{display:none!important}` (also fixes
   install buttons, line-items wrap, profile buttons).
3. **Sticky wizard Back/Continue bar floated bare over form fields** →
   styled as a proper action bar (solid blurred background, border, shadow,
   safe-area-aware offset above the bottom nav).
4. **Tablet (768/820) got the phone bottom-nav** → 701–900px now uses the
   drawer menu only, roomier centred content and a 4-column footer.
5. **Result/review tables crushed on phones** ("Edit" wrapped as "Ed/it",
   fixed 180px value column) → all tables (static + generated) sit in
   `.table-wrap` scroll containers, nowrap action buttons, narrower value
   column on phones, `overflow-wrap:break-word` (no mid-word breaks).
6. **Small tap targets**: small buttons/segmented control 38→42px (44px on
   coarse pointers), footer links block-level ≥40px, summary/crumb/menu
   targets enlarged, brand link ≥44px tall, bottom-nav items 52px.
7. **File-upload input overflowed its card at 360px** (flex min-width) →
   `.row>*{min-width:0}`, file label flexes and wraps.
8. **Contrast**: white text on Signal Coral badge failed → coral-ink badge;
   muted text darkened; "pass" green darkened in light theme; placeholder
   opacity raised.
9. **Drawer a11y**: scrim, Esc-to-close with focus returned to the menu
   button, `aria-expanded`/`aria-label` sync, focus moves into the drawer,
   closes on navigation. Header menus: Esc returns focus; panels are
   `role="group"` (were `role="menu"` without menuitems).
10. Wizard steps on phones hide sub-labels (shorter, still 48px targets);
    16px inputs prevent iOS focus-zoom; dialogs cap at `100dvh`; install
    popup title no longer clipped by its close button.

Already good and kept: no horizontal overflow on any route/width before or
after, `:focus-visible` outlines, skip link, `prefers-reduced-motion`,
dark theme, safe-area insets, print stylesheet.

Remaining known minor items: inline text links inside paragraphs are
text-height (WCAG inline exception); the skip link is only visible on focus.

## Install popup behaviour per platform

Custom popup (`dialog.install-pop`, bottom-sheet on phones), shown **only**
after engagement — a completed check or a loaded sample (then ~2.5s later) —
or after ~30s on the page. Never when standalone/installed, never stacked
over another dialog, at most once per session. Dismissing (Not now / ✕ / Esc
/ backdrop) stores a **14-day cooldown** in `localStorage`
(`exportdoc.install`); after 3 dismissals the cooldown is 56 days. Manual
Install buttons (header, home/dashboard card, Help) always remain.

| Platform | Behaviour |
|---|---|
| Android Chrome / desktop Chrome & Edge | `beforeinstallprompt` captured (`preventDefault`), popup's **Install app** calls `prompt()`, `userChoice` handled: accepted → toast, dismissed → cooldown. `appinstalled` → popup closed, buttons hidden, toast, installed flag stored. |
| iPhone/iPad Safari (incl. iPadOS desktop UA) | No install API exists, so the popup shows 3 steps: **Share ↑ → Add to Home Screen → Add**. Other iOS browsers (Chrome/Firefox/Edge on iOS) get "open in Safari" guidance. |
| Already installed / standalone | No popup; install buttons hidden; install card reads "✓ App installed". Detected via `(display-mode: standalone)` + `navigator.standalone` + stored flag. |
| Firefox / other browsers without a prompt | No popup (nothing to offer); manual Install button opens written instructions. |

Manifest: `display: standalone` (+ `display_override`), `start_url`
`/dashboard?source=pwa`, scope `/`, Harbour Teal theme, icons
192/512/maskable-512 (+ SVG, apple-touch), shortcuts, and narrow/wide
screenshots for richer install UI. Service worker: versioned precache of
every route + assets (stale-while-revalidate), `/offline` navigation
fallback, POST `/api/check` never intercepted (offline checks run on-device
via `/checker.js`), API GET network-first with **only successful
`/api/samples` cached** — `/api/health` and error responses are never cached.

## Checklist to re-run after changes

- [ ] `npm test` green (checker, server, product, PWA, install/responsive).
- [ ] Load all routes at 360/390/768/820/1280/1440 — no horizontal overflow,
      one-row header ≤900px, sidebar ≥901px, bottom nav ≤700px only.
- [ ] Phone wizard: sample → 3 document steps → result with score + fixes.
- [ ] Install popup: appears after a check/sample (or ~30s), Install calls
      the native prompt, Not now suppresses it for 14 days, iOS shows the
      Share steps, standalone shows nothing.
- [ ] Offline: reload a visited page, run a check on-device, `/offline`
      fallback for unvisited navigation.
- [ ] Live: `/api/health` version, `/manifest.webmanifest`, `/sw.js` 200,
      sample check still scores correctly.
