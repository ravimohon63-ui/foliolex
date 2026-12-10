# Folio Motion Specification — The Living Press

Every animation in Folio follows one law: **loud at the door, quiet in the room.** Home, loaders, transitions, and empty states are letterpress theatre; the Article reading room moves only in direct answer to a reader action, hover, or scroll anchor. All motion animates compositor-friendly properties (`transform`, `opacity`, `clip-path`) or CSS custom properties updated via a single `requestAnimationFrame` loop (`src/motion/gsapKernel.ts`).

## 1. Motion Kernel & Springs

- **Smooth Scroll**: Lenis (`lerp: 0.085`, `SmoothScroll.tsx`) synchronizes directly with GSAP's ticker and `ScrollTrigger.update()` so scroll-scrubbed scenes, marquee skew, and amber misregistration drift share a single rAF frame.
- **Velocity Plate Misregistration**: Lenis scroll velocity updates `--scroll-misreg-y` (`clamp(-12px, 12px)`) and `--marquee-skew` on the root element so Plate Amber drifts subtly out of register during fast scrolling and settles back into alignment at rest.
- **Pointer Light & Press Ink**: `CursorAccent.tsx` drives a lerped ink-dot follower (switching modes across `[data-cursor="loupe"]`, `[data-cursor="stamp"]`, `[data-cursor="drag"]`), magnetic button pull (`8–12px`), and subtle radial paper-vignette light vars (`--light-x`, `--light-y`).
- **Springs**: `snap` (`420 / 28`), `settle` (`260 / 30`), `pour` (`190 / 22`), `stamp` (`520 / 25` crisp overshoot), and `press` (`380 / 32` tactile settle).

## 2. Choreography & Screen Inventory

| Name | Trigger | Duration | Easing / Spring | Animated Properties | Reduced-Motion Equivalent |
| --- | --- | --- | --- | --- | --- |
| **First-Visit Press Loader** | Initial visit (`PressCurtain`) | <= 1200ms (skippable on click/key) | `stamp` / `--ease-press` | `transform` (`translateY`), `opacity` | Immediate mount; loader bypassed |
| **Plate Press** | Button/card hover & tap | 120ms | `--ease-press` | `transform` (`translate3d`) | Instant border/background state |
| **Press Roller Sweep** | Forward navigation (`PressCurtain`) | < 700ms (interruptible) | `--ease-press` | `clip-path`, `transform` | Instant swap (`none`) + focus reset |
| **Theme Ink-Flood** | `ThemeToggle` click | 520ms | `--ease-out` | View Transitions `clip-path: circle(...)` | Instant theme variable switch |
| **Route Cross-Fade** | Browser Back/Forward (`fade`) | 120ms | `--ease-out` | `opacity` | Instant swap |
| **Shared Element Morph** | Title / lead image navigation | 520ms | `--ease-out` | Browser ViewTransition rect + crossfade | Instant swap |
| **Hero Typeset Reveal** | Home Hero mount | 60ms stagger / ~900ms | `--ease-press` | `transform` (`translateY`), `opacity` | Static text visible immediately |
| **Press Roller Illustration** | Home Hero press (`PressHeroIllustration`) | 5.2s ambient loop | `sine.inOut` | SVG `transform` (`translateX`), ink drop `opacity`/`translateY` | Resting illustration; no cycle |
| **Variable Axis Hover + Idle Breathe** | Pointer within 180px on Hero / Section titles | Continuous (`rAF` throttled) | Linear falloff + gentle sine idle | CSS vars `--wght` / `--wdth` | Static `"wdth" 75, "wght" 800` |
| **Search Typesetting Kick** | Hero stick keystroke | 60ms | `--ease-press` | `transform` (`translateY(1px)`) | None |
| **Scroll-Velocity Topic Marquee** | Scroll speed on Home | Scroll-scrubbed | `--ease-out` | `transform` (`translate3d`, `skewX`) | Static wrapped chip row |
| **Manifesto Word Ink + Vignettes** | Scroll through Home Manifesto | Scrubbed (`100svh+`) | ScrollTrigger scrub | Opacity & Plate highlight per word + SVG vignette reveal | All words inked; vignettes static |
| **Three Pulls Scroll Story** | Scroll progress across Home showcase | Scrubbed | `pour` / `stamp` | Jug tilt, torn slip `transform`, `CONFLICT` stamp slam | 3 stacked static plates |
| **Entry Index Duotone Follower** | Row hover/focus on Home | Spring | `settle` (`260 / 30`) | `transform` (`translate3d`, velocity rotation), `opacity` | Static inline preview card |
| **Almanac Broadsheet Drag Tape** | Drag / arrow scrub on Home | Momentum / `settle` | `settle` | `transform` (`translateX`) | Native horizontal scroll + buttons |
| **Depth Jug Liquid Pour** | Depth detent change (`DepthJugControl`) | Spring | `pour` (`190 / 22`) | SVG `transform` (vessel tilt, liquid level) | Instant detent level + 120ms fade |
| **Per-Word Depth Flash** | Depth rewrite applied in `ArticleBody` | 1200ms fade settle | `--ease-out` | Amber highlight wash settling to rest | Instant rewritten prose swap |
| **Receipt Thread & Slip FLIP** | Citation `[n]` click | 240–320ms | `settle` (`260 / 30`) | SVG `pathLength`, `transform`, `opacity` | Slip opens directly (`120ms` fade); no FLIP |
| **Sticky Note Card Drag** | Margin note grab (`StickyNoteCard`) | Spring | `snap` (`420 / 28`) | `transform` (`translate3d`, `rotate`) with snap-back | Static card; focus ring only |
| **Entity Peek Unfold** | Inline entity click (`EntityPeekPanel`) | 240ms | `press` (`380 / 32`) | `transform` (`translateX`, `scaleX`), `opacity` | 120ms `opacity` fade |
| **Constellation Graph Modal** | Constellation button click (`ArticlePage`) | 240ms | `press` (`380 / 32`) | `transform` (`scale`, `translateY`), `opacity` | Instant dialog mount |
| **Overprint Loupe Wipe** | Drag registration rule on `ComparePage` | Pointer-driven | Direct 1:1 pointer | `clip-path: inset(...)` & loupe `left` % | Interactive drag / keyboard slider still works without spring inertia |
| **STET & Conflict Stamps** | Verification supports / contradicts | 180ms | `stamp` (`520 / 25`) | `transform` (`scale`), `opacity` | Stamp appears cleanly at rest |
| **PressRun Roller Sweep** | Async loading states | 1.2s loop | `--ease-inout` | `transform` (`translateX`) | Static ink rail + 3-step 600ms counter |
| **Press Pass Lead Parallax** | Article hero scroll (`<= 24px`) | Scrubbed | Scroll progress | `transform` (`translateY`) | Static position |

## 3. Reduced Motion Guarantee

When `(prefers-reduced-motion: reduce)` matches or `MotionProvider` resolves `motionOk === false`:
1. `SmoothScroll` disables Lenis smoothing and falls back to native scrolling.
2. `CursorAccent` unmounts the custom follower cursor and resets ambient light coordinates.
3. All `.ds-word-flash`, `.ds-hero-drop`, and CSS keyframe animations cancel via `@media (prefers-reduced-motion: reduce)`.
4. `motion/react` receives `reducedMotion="user"` globally via `MotionConfig`, while spring components short-circuit to `{ duration: 0 }` or non-translating fades.
