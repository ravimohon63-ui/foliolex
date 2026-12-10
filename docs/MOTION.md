# Folio Motion Specification

Every animation in Folio follows one law: **loud at the door, quiet in the room.** Home and route transitions are choreographed; the Article reading room moves only in direct answer to a reader action or scroll anchor. All motion animates strictly compositor-friendly properties (`transform`, `opacity`, `clip-path`).

| Name | Trigger | Duration | Easing / Spring | Animated Properties | Reduced-Motion Equivalent |
| --- | --- | --- | --- | --- | --- |
| **Plate Press** | Button/card hover & active | 120ms | `--ease-press` | `transform` (`translate3d`) | Instant background/border state |
| **Press Curtain Wipe** | Forward navigation (`press`) | 320ms × 2 (<700ms) | `--ease-press` | `clip-path`, `transform` | Instant swap (`none`) + focus reset |
| **Route Cross-Fade** | Browser Back/Forward (`fade`) | 120ms | `--ease-out` | `opacity` | Instant swap |
| **Shared Element Morph** | Title / lead image navigation | 520ms | `--ease-out` | Browser ViewTransition rect + crossfade | Instant swap |
| **Hero Typeset Reveal** | Home page mount | 28ms stagger / 320ms | `--ease-press` | `transform` (`translateY`), `opacity` | Static text visible immediately |
| **Hero Plate Registration** | Home page mount | 520ms | `--ease-out` | `transform` (`translate3d(16px -> 4px)`) | Resting `4px` offset |
| **Variable Axis Hover** | Cursor within 160px on Home Hero | Continuous (`rAF` throttled) | Linear pointer falloff | CSS vars `--wght` / `--wdth` | Static `"wdth" 75, "wght" 800` |
| **Search Letterpress Kick** | Input keystroke | 60ms | `--ease-press` | `transform` (`translateY(1px)`) | None |
| **Scroll-Velocity Chips** | Page scroll velocity on Home | Scroll-scrubbed | `--ease-out` | `transform` (`translate3d`) | Static wrapped row |
| **Section Reveal / Unmask** | Element enters viewport (`once`) | 320–520ms | `--ease-out` | `clip-path` or `transform` + `opacity` | 120ms `opacity` fade |
| **Three Pulls Scroll Story** | Scroll progress across 300svh | Scrubbed | `pour` / `settle` | `transform`, `opacity` | 3 stacked static panels; no pin |
| **Manifesto Word Ink** | Scroll through viewport center | Scrubbed | Linear scroll | Color `--ink-3` -> `--paper` | All words visible at `--paper` |
| **Entry Index Preview** | Row hover/focus on Home | Spring | `settle` (`260 / 30`) | `transform`, `opacity` | Static inline thumbnail accordion |
| **Almanac Drag Tape** | Drag / arrow scrub on Home | Momentum / `settle` | `settle` | `transform` (`translateX`) | Native horizontal scroll + buttons |
| **Depth Jug Liquid Pour** | Depth detent change | Spring | `settle` / `pour` | `transform` (vessel tilt, liquid wave) | Instant detent level + 120ms fade |
| **Depth Simmer Bubbles** | Rewrite request pending | 1.4s cycle (pausable) | `--ease-out` | `transform`, `opacity` | Static caption (`Pouring full edition…`) |
| **Receipt Thread & Slip FLIP** | Citation mark click | 240–320ms | `settle` (`260 / 30`) | `pathLength`, `transform`, `opacity` | Slip opens directly (`120ms` fade); no FLIP |
| **STET Stamp Down** | Source verified (`supports`) | 140ms | `--ease-press` | `transform` (`scale`), `opacity` | Stamp appears cleanly at rest |
| **Conflict Plate Expand** | Query card toggle | 280ms | `settle` | `transform`, `opacity` | Instant column toggle (`120ms` fade) |
| **PressRun Roller Sweep** | Async loading states | 1.2s loop | `--ease-inout` | `transform` (`translateX`) | Static ink rail + 3-step 600ms counter |
| **Press Pass Lead Parallax** | Article hero scroll (`<= 24px`) | Scrubbed | Scroll progress | `transform` (`translateY`) | Static position |
