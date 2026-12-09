# BetShark 🦈

A sports betting research tool for comparing players' recent game logs side
by side. Browse teams, open a roster, click players into up to four
comparison panels, and chart their last N games by any stat — the window is
adjustable from 1 to 20 games with the ◀ ▶ stepper — separately or combined
in one chart. Available for NBA, NFL, MLB and NHL.

Built with SvelteKit (Svelte 5 runes), TypeScript, Tailwind CSS,
flowbite-svelte, and ApexCharts. Data comes from ESPN's public sports APIs.

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

```bash
npm run check      # svelte-check (must stay clean)
npm run build      # static SPA build in build/
npm run preview    # preview the production build
npm run lint       # prettier + eslint
npm run format     # prettier --write
```

## Architecture

One generic comparison engine serves every sport; a sport is just a config
object.

```
src/
  routes/
    +page.svelte                   # App shell: league picker, team/roster views, compare modal
  lib/
    features/
      compare/                     # Generic engine used by every sport
        espn.ts                    # Typed ESPN client: teams, rosters, gamelogs (+ in-session cache)
        comparison.svelte.ts       # Per-sport comparison store (runes); chart data is derived
        stats.ts                   # Stat lookup by ESPN label + last-N window helpers
        chartOptions.ts            # ApexCharts option builders
        components/                # TeamGrid, RosterGrid, PlayerPanel, CompareModal
        types.ts                   # TeamSummary / Player / StatLine / StatDef / SportConfig
      nba/ nfl/ mlb/ nhl/          # One config each: ESPN path + chartable stat definitions
    shared/
      utils/sportsConfig.ts        # SPORTS registry powering the league picker
      utils/cn.ts                  # Tailwind class merge helper
```

### How ESPN stats are parsed

- Gamelog stat arrays are mapped through the response's own `labels` array
  (`PTS`, `YDS`, `+/-`...), never by hardcoded array positions.
- Labels vary by position (QB vs RB, pitcher vs hitter, skater vs goalie),
  so each parsed game stores a sparse `values` map keyed by the codes that
  player actually reports. A stat the player's position never reports renders
  as a gap in the chart — never as a misleading zero.
- When a label repeats in one player's gamelog (a QB reports passing `YDS`
  and rushing `YDS`), the FIRST occurrence wins, which is the player's
  primary category for their position. Per-sport semantics are documented in
  each `features/<sport>/config.ts`.

### Conventions

- **Derived charts:** the comparison store holds only players/stat/view/game
  window; all series and axis scales are `$derived`, so panels and the
  combined chart cannot drift out of sync. Each sport gets its own store —
  panels never mix leagues.
- **Adding a stat** = one entry in that sport's `config.ts`.
- **Adding a sport** = a new `features/<sport>/config.ts` with an ESPN path
  and stat list, then register it in `shared/utils/sportsConfig.ts`.
- **Roster order:** most expensive contract first, with the salary shown on
  the card. ESPN only publishes contract data for NBA/NFL; MLB/NHL rosters
  fall back to ESPN's own order.
- **Roster sections:** a config can define `positionGroups` to split the
  roster (MLB shows Position Players and Pitchers separately — their stats
  measure different games).
- Per-bar value labels auto-hide once charts get dense (tooltips take over).

## Deploying

The site builds to a static SPA (`@sveltejs/adapter-static`).

**Vercel** — `vercel.json` pins the settings the framework preset can't
guess: output directory `build/` and the ESPN/SPA routing as rewrites:

```bash
npm install -g vercel
vercel --prod
```

Or connect the GitHub repo in the Vercel dashboard; the committed
`vercel.json` is picked up automatically. (If the dashboard has its own
"Output Directory"/"Framework Preset" values set, they override the file —
clear them or set Output Directory to `build`.)

**Docker (nginx)** —

```bash
npm run build      # emits build/
docker build -t betshark .
docker run -p 8080:80 betshark   # http://localhost:8080
```

ESPN's site API has no CORS support, so the app fetches same-origin
`/espn/*` paths; Vite (dev/preview), nginx (Docker) and Vercel
(`vercel.json` rewrites) proxy them — keep all three in sync.

## Notes

- `.env` is gitignored; copy `.env.example` if you ever need client env vars.
  VITE\_\* vars ship in the client bundle — never put real secrets there.
- ESPN's APIs are unofficial and can change; the parsing boundary is isolated
  in `features/compare/espn.ts` to keep that pain contained.
