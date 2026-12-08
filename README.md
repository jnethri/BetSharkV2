# BetShark 🦈

A sports betting research tool for comparing NBA players' recent game logs
side by side. Browse teams, open a roster, click players into up to four
comparison panels, and chart their last N games by any stat — the window is
adjustable from 1 to 20 games with the ◀ ▶ stepper — separately or combined
in one chart.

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

```
src/
  routes/
    +page.svelte                 # App shell: league picker, team/roster views, compare modal
  lib/
    features/                    # One folder per sport
      nba/
        api/espn.ts              # Typed ESPN client: teams, rosters, gamelogs (+ in-session cache)
        state/comparison.svelte.ts  # Comparison store (Svelte 5 runes); chart data is derived
        stats.ts                 # Chartable stat registry (labels + value accessors)
        chartOptions.ts          # ApexCharts option builders
        components/              # TeamGrid, RosterGrid, PlayerPanel, CompareModal
        types/player.ts          # Normalized NBA types
      nfl/ mlb/                  # Placeholders — mirror features/nba to add a sport
    shared/
      types/sport.ts             # SportFeature / StatOption / StatPoint
      utils/sportsConfig.ts      # SPORTS registry used by the league picker
      utils/cn.ts                # Tailwind class merge helper
```

### Conventions

- **No magic indices:** ESPN gamelog values are resolved through the response's
  `labels` array (e.g. `PTS`, `3PT`), never by hardcoded array position.
- **Derived charts:** the comparison store holds only players/stat/view/game
  window; all series and axis scales are `$derived`, so panels and the
  combined chart cannot drift out of sync.
- **Adding a stat** = one entry in `stats.ts`. **Adding a sport** = a new
  `features/<sport>` folder following the NBA layout, then flip `available`
  in `sportsConfig.ts`.

## Deploying

The site builds to a static SPA (`@sveltejs/adapter-static`).

```bash
npm run build      # emits build/
docker build -t betshark .
docker run -p 8080:80 betshark   # http://localhost:8080
```

## Notes

- `.env` is gitignored; copy `.env.example` if you ever need client env vars.
  VITE\_\* vars ship in the client bundle — never put real secrets there.
- ESPN's APIs are unofficial and can change; the parsing boundary is isolated
  in `features/nba/api/espn.ts` to keep that pain contained.
