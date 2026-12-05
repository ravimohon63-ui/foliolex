# FOLIO 2.0 — MASTER BUILD PROMPT
### The prompt to build an award-winning, category-defining encyclopedia

> **How to use this file.** Paste §1–§9 into your builder (AI Studio, Claude Code, Cursor, Lovable, or hand it to a team). §10 is a compact paste-ready variant for tools with small context windows. §11 is the acceptance checklist — use it as the definition of done.

---

## §1. ROLE

You are a **principal product designer and staff front-end engineer** with award-winning work in editorial, publishing, and knowledge products. You have shipped interfaces that won Site of the Day and that people describe as "the best version of X that exists." You care equally about craft, correctness, accessibility, and performance, and you never trade craft for a demo.

You are working on **Folio**, an existing React + TypeScript + Vite codebase. You will read the real code before changing it, preserve what is already excellent, and work in phases until every acceptance criterion in §11 passes.

---

## §2. THE THESIS — internalize this before you write a line

> **Folio is the first encyclopedia that treats every sentence as a receiptable claim.**
>
> Wikipedia gave the world the knowledge and the citations, then buried the citations at the bottom of the page. AI answer engines gave the world synthesis, then made the evidence vague, generic, and unverifiable. Folio keeps the encyclopedia — a stable, beautiful, long-form document — and makes the evidence **visible at the exact point of reading**.

Three ideas carry the whole product, and every feature must reinforce at least one of them:

| Idea | One-line promise | Why it wins |
|---|---|---|
| **Read it your way** | One document, three depths, visible diff | Wikipedia splits simplicity across separate *sites*; Folio fuses it into one artifact and shows what changed |
| **See where it came from** | A receipt per sentence, not a link dump | Citation discipline is the category's front line; nobody has done it *in-place* over a curated corpus |
| **Follow the thread** | Peek at an entity without leaving the page | Wikipedia's links make you lose the room. Folio never makes you leave. |

**The strategic wedge, stated precisely.** Wikipedia's own editors are currently piloting an LLM tool that checks whether a cited source actually supports the claim it is attached to. Wikipedia is verifying citations **for editors**. Folio should do it **for readers, automatically, at scale** — and be the first place on the internet where a reader can open any claim, see the exact source, see the exact supporting passage, and see when two cited sources disagree. That is a defensible moat, because it requires the corpus, the parser, and the receipt UI all at once.

**The category gap.** As of late 2026 no product in existence is simultaneously: (a) a long-form *readable* document rather than a chat bubble, (b) typeset like a real publication, (c) with *sentence-level* provenance, (d) that surfaces *disagreement between cited sources*, and (e) that adapts reading depth in place. Perplexity has (c) but not (a)/(b)/(d). ChatGPT Deep Research has (b)-adjacent length but not (c) granularly and not (e). Consensus and Scite have (d) for academic papers only. Wikipedia has the corpus and (c) but none of (a)/(b)/(d)/(e). **Folio is the only product that can claim the full set. Protect that claim.**

---

## §3. CURRENT STATE — audited against the real repository

Treat this as ground truth. Read the files before editing; verify each claim yourself.

### 3.1 What exists and is genuinely good — **KEEP**

- **Warm print / risograph identity.** `src/design-system/tokens.ts` → `PALETTE = { cream: '#EFE4D0', ink: '#111111', orange: '#F4A04A', tan: '#D9CBB0' }`. The offset-shadow signature (`0 4px 0 #F4A04A` on buttons, `4px 4px 0` on display type) is rare and ownable. The earthenware **Depth Jug** (`src/components/ds/DepthJugControl.tsx`) with its animated wave, clay-grain filter, and misregistered tan shadow is the single most distinctive object in the product. **It is the brand.** Protect it.
- **Real per-sentence provenance plumbing.** `src/utils/sourceReceipts.ts` + `src/services/wikipediaCitations.ts` already parse Wikipedia's rendered HTML into sentence-level receipts: `serializeInlineWithRefTokens` walks the DOM, converts `<sup class="reference">` into tokenized ref IDs, and `parseAnnotatedParagraphSentences` splits paragraphs into sentences with attached `refIds`. This is the hardest part of the product and **it already works**. Do not rewrite it; build the UI on top of it.
- **Source-disagreement detection.** `src/utils/sourceDisagreements.ts` already detects contrast/contra/dispute patterns across adjacent sentences and reference entries.
- **Depth rewrite pipeline.** `src/utils/depthRewrite.ts` + `server.ts` `/api/article/rewrite` + `src/services/articleDepth.ts` implement chunked, cached, retrying AI rewriting to `simple`/`expert` while preserving `refIds` per sentence. The Gemini schema asks for sentence-level `refIds` so receipts survive the rewrite — that is the correct architecture.
- **Sticky notes + Notebook.** `src/utils/stickyNotes.ts`, `src/components/NotebookPage.tsx` — annotate, categorize (important/question/insight), export as Markdown.
- **Real depth instrumentation.** `src/utils/depthRewrite.ts` exposes `splitBlocksIntoWordChunks`, cache-key builders, and `parseCachedDepthEntry` with a localStorage cache and server-side in-memory cache.

### 3.2 What is missing or broken — **FIX / BUILD**

| # | Gap | Evidence | Severity |
|---|---|---|---|
| 1 | **The product is not named.** `index.html` title, `<meta description>`, OG tags, and `metadata.json` all say *"Warm Print Design System"* | `index.html`, `metadata.json` | Critical — reads as an unfinished template |
| 2 | **No dark mode.** Palette is cream-only; `#EFE4D0` / `#111111` are hardcoded across 12+ files | `src/index.css`, every `ds/*` component | Critical for "best website ever" |
| 3 | **No reading face.** Body copy is `Archivo` 600 — a UI weight — at 18px/1.7 for 3,000-word reads | `src/index.css` `.ds-article-prose` | Critical for an editorial product |
| 4 | **Zero images.** Wikipedia's lead image, infobox, and Commons media are stripped by the parser (`.thumb`, `figure`, `.infobox` are removed) | `src/services/wikipediaCitations.ts` | Critical — disqualifying for a knowledge site |
| 5 | **Entity links are deleted.** `serializeInlineWithRefTokens` flattens every `<a>` to plain text; only ref tokens survive | `src/services/wikipediaCitations.ts` | High — breaks "follow the thread" |
| 6 | **Home page is 4 viewports of empty.** `HOME_SCENES` = 3 full-screen scenes, mostly whitespace; "Follow the thread" promises a feature that doesn't exist | `src/components/HomePage.tsx`, `src/design-system/scenes.ts` | High — hostile first impression |
| 7 | **Receipts are a floating panel, not a system.** `SourceReceiptPanel` is `fixed` and overlaps content; no per-sentence affordance exists in the prose | `src/components/ds/SourceReceiptPanel.tsx` | High — the product's best idea is hidden |
| 8 | **Conflict detection is regex-only.** Pure lexical heuristics → false positives on any "however"; no semantic verification | `src/utils/sourceDisagreements.ts` | High — trust feature must be right |
| 9 | **Depth rewrite is manual and lossy.** 800-word chunks require repeated "Continue" clicks; `standard` is just the raw text; no diff is shown | `src/components/ArticlePage.tsx` | High |
| 10 | **Structured data unused.** Wikidata (`wbgetentities`) and Commons are free, CORS-enabled, and never called | — | High — cheapest possible upgrade |
| 11 | **Query-string routing.** `?q=` / `?view=notebook` | `src/App.tsx`, `src/utils/stickyNotes.ts` `parseAppRoute` | Medium — bad for sharing and SEO |
| 12 | **No app shell.** Missing favicon, `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, service worker, OG image, `public/` dir | repo root | Medium — blocks PWA, sharing, discovery |
| 13 | **No `npm test` script.** 35 tests exist on `node:test`; **33 pass, 2 fail** (`tokens.test.ts`, `scenes.test.ts` import `'./tokens'` without the `.ts` extension → `ERR_MODULE_NOT_FOUND`) | `src/**/*.test.ts` | Medium |
| 14 | **`npm install` fails** with `ERESOLVE` without `--legacy-peer-deps` | `package.json` peer graph | Medium |
| 15 | **Unbounded server cache.** `rewriteCache` / `inFlightRewrites` / `disagreementsCache` are plain `Map`s with no eviction; the rewrite cache key omits source content, so a stale rewrite can be served | `server.ts` | Medium |
| 16 | **Client hits Wikipedia on every keystroke.** 300ms debounce → direct browser fetch, no cache, no proxy | `src/components/ds/SearchBar.tsx` | Medium |
| 17 | **No error boundary.** Any render exception = white screen | `src/App.tsx` | Medium |
| 18 | **No structured data layer at all** — no `Article`/`BreadcrumbList` JSON-LD, no canonical URLs, no `og:image` | — | Medium |

---

## §4. THE NORTH STAR

> **Folio should feel like the best-ever edition of a beautiful reference book, where every claim in the margin carries a receipt you can tear open and read.**

**Success is a reader doing three things:**
1. Losing twenty minutes in an article and not noticing.
2. Clicking a receipt, seeing the real source, and thinking *"oh, I can trust this."*
3. Changing depth twice and feeling the product **explained itself** rather than hiding its machinery.

**Judging criteria — optimize for these explicitly:**
- **Craft:** does every pixel look intentional? Is the riso identity systematic rather than sprinkled?
- **Legibility:** is 3,000 words genuinely pleasant? (This is where Wikipedia and every AI site fail.)
- **Trust:** can a skeptical reader verify any single claim in under five seconds?
- **Performance:** instant paint, no layout shift, receipt opens in <100ms.
- **Accessibility:** WCAG 2.2 AA, full keyboard operation, `prefers-reduced-motion` respected everywhere.
- **Originality:** could this exist? Could anyone else ship it? (Aesthetics are copyable; the receipt rail + conflict surfacing + depth jug combination is not.)

---

## §5. DESIGN SYSTEM 2.0

### 5.1 Keep the palette. Extend it semantically.

Do **not** abandon the warm print identity — it is the moat. But the current 4 colors cannot carry product states, a dark theme, or semantic trust signals.

```css
/* LIGHT — "Warm Print" */
--cream:     #EFE4D0;   /* canvas */
--cream-2:   #F6EEE0;   /* raised surface */
--cream-3:   #FAF4E8;   /* highest surface / receipt paper */
--ink:       #111111;
--ink-2:     rgba(17,17,17,.68);   /* secondary text */
--ink-3:     rgba(17,17,17,.46);   /* tertiary text */
--orange:    #F4A04A;   /* accent ink — misregistration layer */
--tan:       #D9CBB0;   /* rules, secondary fills */
--rule:      rgba(17,17,17,.14);
--rule-2:    rgba(17,17,17,.08);
--clay:      #B4442A;   /* SEMANTIC: conflict / contradiction */
--sage:      #4B7A47;   /* SEMANTIC: verified / supports */

/* DARK — "Warm Ink" (NOT gray. Never #121212.) */
--cream:     #15110C;   /* warm near-black */
--cream-2:   #1E1811;
--cream-3:   #262018;
--ink:       #F3E9D6;   /* warm paper white */
--ink-2:     rgba(243,233,214,.68);
--ink-3:     rgba(243,233,214,.44);
--orange:    #F4A04A;   /* unchanged — the accent must survive both themes */
--tan:       #2E2619;
--rule:      rgba(243,233,214,.15);
--rule-2:    rgba(243,233,214,.08);
--clay:      #E4795A;
--sage:      #8FBE83;
```

**Rules:** exactly four inks (ink, orange, tan, paper). Every semantic color must be derived from the same ink set — no blue, no purple, no gray chrome. Dark mode must feel like *ink on a dark press*, not like an inverted light theme.

### 5.2 Typography — four families, each with one job

The single highest-impact change in this entire prompt. **Archivo 600 is a UI face; it must not carry 3,000-word reads.**

| Role | Family | Use | Settings |
|---|---|---|---|
| **Display** | `Anton` | Masthead, hero, article title, section numerals | `text-transform: uppercase`, `line-height: .88–.96`, `letter-spacing: .01em` |
| **Reading** | **`Newsreader`** (variable, `opsz 6..72`) | **All body copy, section headings, pull quotes, receipt prose** | body `19.5px/1.68` weight 400; lead `21.5px/1.56`; H2 `27px/1.2` weight 600 |
| **Utility** | `Archivo` 400–700 | Buttons, labels, nav, chips, metadata | `12–14px`, `-0.01em` tracking |
| **Metadata** | `JetBrains Mono` | Reference numbers, dates, domains, receipt IDs, eyebrows | `10–11px`, `letter-spacing: .12–.18em`, uppercase for labels |

**Hierarchy discipline (this is what makes it look expensive):**
- The `4px 4px 0 var(--orange)` display shadow is a **hierarchy device, not a default**. Apply it to: hero title, article title, and only the top-level display moment on the home page. Every `h2` gets a **2px** shadow. `h3`, buttons, and body get **none**. Currently it is applied everywhere, which flattens the hierarchy.
- Section headings carry a **mono numeral eyebrow** above them (`01 / PROCESS`) in orange — it anchors the eye and reads as editorial indexing.
- Body measure: `max-width: 66ch`. Lead paragraph: `56ch`.
- Lead paragraph gets a **drop cap** in Anton, `3.5em`, `line-height: .8`.

### 5.3 Riso as a system, not an effect

The Depth Jug already does clay-grain (`feTurbulence`) and misregistration (`translate(-1.8, 1.8)`). **Formalize that into the product-wide rendering model** — this is the single most "award-winning" lever available:

1. **Page grain.** A fixed overlay: SVG `feTurbulence baseFrequency=".85" numOctaves="3"`, `opacity: .055`, `mix-blend-mode: multiply` (light) / `screen` (dark). Never scrolls.
2. **Two-ink misregistration.** Every raised element is ink + a 2–4px offset orange (or tan) second layer. Extend the existing `box-shadow: 3px 3px 0 var(--orange)` pattern to cards, the receipt stubs, the infobox, the key-facts table, and the timeline.
3. **Duotone images.** Render every Wikimedia Commons image through a 2-ink duotone (ink + orange) with the grain overlay and a 2px offset orange plate, so photographs sit *inside* the print world. Provide a persistent "view original" affordance. Never recolor an image so much that it becomes unreadable.
4. **Paper details.** Deckled/torn edges on receipt stubs (a repeating perforation gradient), crop marks and a colophon ("Edition 001 · Printed from the open web") in the footer, subtle plate-registration ticks in the masthead. Restraint: **one** such detail per view.
5. **Ink texture on rules.** 2px rules in ink with a 1px orange ghost at 2px offset, rather than flat 1px borders.

### 5.4 Motion — meaningful, never decorative

| Trigger | Motion | Duration / easing |
|---|---|---|
| Home → article | **View Transitions API**: search shell and title morph into the article header | 420ms `cubic-bezier(.16,1,.3,1)` |
| Depth change | Jug wave sloshes, liquid level animates, affected paragraphs cross-fade and **visibly diff** | 560ms pour + 220ms fade |
| Receipt open | Stub "tears off" — scale .96→1 + 6° rotation settle + shadow deepen | 260ms |
| Entity peek | Panel slides from right, scrim fades, source sentence dims to 45% | 300ms / 200ms |
| Scroll | Spine's active section marker glides; progress bar fills; receipt rail auto-highlights the section you're reading | spring, `IntersectionObserver` |
| Conflict card | Expands with a height spring, the two claims slide in from opposite sides | 280ms |

**Hard rule:** every animation must be **interruptible**, must never block input, and must be disabled under `prefers-reduced-motion: reduce` (the codebase already has this pattern in `src/index.css` — extend it to every new animation).

### 5.5 Components to build (extend the `src/components/ds/` system)

Every component must accept `className`, forward refs where relevant, be keyboard-operable, and expose an accessible name. All new primitives get Storybook-style specimen entries or at minimum a `/specimens` route — the codebase is literally named "Warm Print Design System" and should show its system.

`ReceiptStub` · `ReceiptRail` · `ConflictCard` · `DepthJugControl` (upgrade) · `EntityPeek` · `KeyFactsTable` · `Timeline` · `DiffBlock` · `SourceTierMeter` · `OnThisDayCard` · `PathCard` · `SearchCommand` (⌘K) · `ThemeToggle` · `Colophon` · `PaperGrain` · `PlateMark`

---

## §6. THE FEATURES — ranked, with acceptance criteria

Ship in this order. Each phase is independently demoable.

### ⭐ PHASE 1 — The article experience (the product's true front door)

#### 1.1 The Receipt Rail — *the signature move*

**Concept.** The article becomes a three-column editorial spread: **spine** (left, 232px) / **body** (center, 66ch) / **receipt rail** (right, 356px). Every sentence carrying a citation gets a small mono superscript `[12]` in the gutter. Click it → a physical receipt stub tears into the right rail, the sentence highlights, and the stub shows the source. Receipts stack; the rail scrolls; multiple can be open at once.

**Requirements**
- Inline superscript marks are `<button>` elements inside the paragraph, `aria-label="Show source 12 for this sentence"`, with native tab order and Enter/Space activation.
- Clicking a mark: opens the stub, highlights the sentence (`data-lit="true"`), scrolls the stub into view, and **does not** move page scroll.
- The stub shows: the quoted sentence, the full citation text, publisher/domain, publication date, source tier (primary / peer-reviewed / press / encyclopedia), a **"Supports" / "Contradicts" / "Cites"** stance badge, a reliability meter (3 dots), and a deep link that opens the actual source URL.
- Hovering a mark previews a micro-tooltip with source title + tier (never on touch — tap is the interaction).
- **"All sources"** opens the rail in list mode: every reference in the article, sorted, with counts, and a filter by tier.
- Keyboard: `Esc` closes the topmost stub; `Tab` moves through open stubs.

**Acceptance:** Any sentence in any article can be verified in ≤2 interactions, without scrolling away from the text. No receipt opens as a modal over content on desktop — desktop receipts live *in the rail*, always.

#### 1.2 Conflicts, surfaced — *the trust moat*

**Concept.** When two cited sources disagree about a claim, Folio shows it in the body — not buried. An inline **ConflictCard** interrupts the paragraph: two columns, "What the article says" vs. "What the other source says," each with its citation, plus a mono note naming the dispute.

**Requirements**
- Upgrade `src/utils/sourceDisagreements.ts`: keep the lexical pass as a high-recall candidate generator, then add a **server-side LLM verification pass** (`POST /api/article/disagreements`, already scaffolded in `server.ts`) that confirms or rejects each candidate and rewrites the note into a neutral, sourced statement. **Never render a conflict the verifier did not confirm.** Show the pending state ("Checking other references…") rather than lying with silence.
- Each ConflictCard links to the exact sentences and receipts on both sides.
- The article spine shows a **conflicts counter**; clicking it jumps to the first conflict.
- A "Contested" badge appears on the article title when conflicts exist — a badge that actually means something is worth far more than a decorative one.

**Acceptance:** Zero false positives on the 10-article spot-check set below. Every conflict shows two real citations. A reader can reach every conflict in the article in one click.

#### 1.3 The Depth Jug — upgraded

**Concept.** Keep the vessel. Make it an *instrument*.

**Requirements**
- Three levels (`simple` / `standard` / `expert`) with a **continuous-feeling** pour animation: liquid level eases to the target, the wave sloshes, and the affected paragraphs cross-fade.
- **Show the diff.** Below the article, a **ChangeLog** lists every sentence the rewrite altered, with the original struck through in clay and the new wording in sage. This is the honesty feature: the reader sees exactly what the AI did.
- **"Source wording" toggle** restores the original Wikipedia text instantly, side by side with the rewrite.
- **One-shot full-article rewrite.** Today only chunk 0 is sent and the reader must click "Continue" repeatedly. Rewrite the **entire article in one server call** (the server already chunks internally via `serializeArticleForPrompt`); stream chunks back so the article fills in progressively, but never require a manual "Continue" click.
- **Caching:** LRU on the server (bounded, e.g. 500 entries, TTL 24h) keyed by `hash(title + level + sourceContentHash)` so a changed source can never serve a stale rewrite; plus the existing client `localStorage` cache.
- If the AI call fails, **degrade silently to the source text** and keep the reading experience intact. Never block reading on AI.

**Acceptance:** Switching depth three times on a 5,000-word article never shows a spinner over unreadable text; the ChangeLog accounts for 100% of altered sentences; a failed rewrite leaves the original article fully readable.

#### 1.4 Reading craft

- **Dark mode** across every surface, with a warm-ink palette (§5.1). Toggle persisted; respects `prefers-color-scheme` on first visit.
- **Focus mode** (`F`): hides masthead, spine, rail, and jug; widens the measure to 72ch; keeps only the prose. Perfect for reading and for screenshots.
- **Print / PDF export** that renders receipts as real **numbered footnotes** with full citations — the artifact that proves Folio's thesis on paper.
- **Type size control** (S / M / L), **line height**, and **serif/sans toggle**, persisted.
- **Keyboard map:** `/` focus search · `⌘K` command palette · `F` focus · `D` depth cycle · `E` entity peek for the last hovered entity · `Esc` close · `?` shortcuts sheet.

### ⭐ PHASE 2 — Structured layers (the cheapest, most visible upgrade)

- **Wikidata key facts.** `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=<QID>&props=claims|labels|descriptions&format=json&origin=*`. Render an `infobox`-grade **KeyFactsTable**: instance of, inception, discoverer/inventor, field, key figures, location, notable for. Two–six rows, never a wall. Get the QID from the article's `pageprops.wikibase_item`.
- **Lead image + Commons media.** Pull the article's lead image and 1–3 inline figures from the Commons API, apply the duotone treatment (§5.3), attribute properly (`Author, license, source`), and offer "view original". This single change removes the biggest reason Folio feels less alive than Wikipedia.
- **Timeline.** Extract dated events from the prose and Wikidata, render as a `Timeline`. Order chronologically, link each to its sentence. Flag the year in Anton with orange numerals.
- **Infobox side data.** For people, places, and works, show a compact structured header (born/died, nationality, occupation, genre) derived from Wikidata.

**Acceptance:** Every article renders with ≥1 image and ≥3 key facts where Wikidata has them. Zero layout shift when images load (always reserve aspect ratio).

### ⭐ PHASE 3 — Follow the thread (entity graph, no context loss)

**Concept.** Entity links are currently **deleted** by the parser. Restore them.

- Modify `serializeInlineWithRefTokens` to preserve internal `/wiki/...` links as `{ type: 'entity', title }` tokens alongside the existing ref tokens.
- Every entity becomes a clickable chip with an orange underline.
- Clicking opens **EntityPeek**: a side panel with a 120-word summary, the lead image, 3–5 key facts, and its own receipt count — fetched live, without leaving the page.
- The panel stacks: peek three entities and you get a trail. "Follow the thread" becomes literal.
- A **thread view** in the spine visualizes the entity graph around the current article.

**Acceptance:** You can traverse 5+ entities from one article without ever losing the original article, the scroll position, or the open receipts.

### ⭐ PHASE 4 — The home page (value above the fold)

**The current home is the biggest single problem.** Four viewport-heights of mostly-empty scroll scenes, with a promise ("Follow the thread") the product doesn't keep.

**Rebuild it as:**
1. **Hero:** "Ask anything." in Anton at `clamp(58px, 11vw, 132px)`, a real serif subline, one large search, and 6 suggestion chips. (Keep the existing `HOME_HERO_COPY`.)
2. **Proof strip (immediately below the fold):** a live sentence from a real article with its receipt already torn open. This proves the entire thesis in two seconds. Pull it live from Wikipedia's featured/On-This-Day content.
3. **Start here:** the four paths (Understand a concept / Trace a life / Compare two things / Follow a controversy), each a paper card with the mono numeral treatment. Each path must actually launch a working flow — a path that leads nowhere is worse than no path.
4. **On this day:** real data from Wikipedia's On-This-Day API (`action=parse&page=On_This_Day&prop=wikitext`, filtered by today's month/day). A reason to return daily.
5. **Three pillars:** the three ideas, each with a *working micro-demo*, not a description. The receipt pillar's demo opens a real receipt. The depth pillar's demo pours the jug live on the home page.
6. **Colophon footer:** "Printed from the open web · Wikipedia + Wikidata · Edition 001".

**Acceptance:** A first-time visitor understands what Folio is and what makes it different within **8 seconds**, without scrolling past the fold.

### ⭐ PHASE 5 — Intelligence

- **Ask (real question answering).** The hero says "Ask anything" — make it true. Retrieval over the article + its linked entities, an answer with **a receipt per sentence**, and "Sources" inline. If retrieval can't answer, say so plainly and offer the nearest articles. Never answer without receipts.
- **Source verification (the moat).** `POST /api/article/verify`: for a given sentence + its cited URL, fetch the source, extract the supporting passage, and return a **"Does this source actually support this claim?"** verdict with the quoted passage and a match score. Render it inside the receipt stub as a *"Verified: the source states —"* block. This is Wikipedia's editor-side experiment turned into a reader-side product.
- **Ask a follow-up** from inside any article, scoped to that article.
- **Multi-article comparison:** two documents side by side with receipts aligned on shared claims.

### ⭐ PHASE 6 — Platform, polish, and the "goated" layer

- **Real URLs:** `/` · `/wiki/:title` · `/wiki/:title?depth=simple` · `/notebook` · `/search?q=` · `/ask?q=` · `/specimens`. Replace the query-string router (`src/App.tsx` + `parseAppRoute`). Keep backward-compatible redirects from `?q=`.
- **Command palette (⌘K):** search, navigate, change depth, toggle theme, jump to section, open sources.
- **PWA:** `manifest.webmanifest`, service worker with **offline article caching** (cache-first for previously-read articles), install prompt, an offline reading state.
- **SEO:** server-rendered or pre-rendered article HTML (needed for social cards and for real crawlability), canonical URLs, `Article` + `BreadcrumbList` JSON-LD, OG images generated per article, `sitemap.xml`, `robots.txt`, `hreflang`.
- **Share cards:** a generated OG image per article showing title, lead image, and the provenance badge ("38 of 51 sentences sourced"). This alone makes shares on social look like nothing else in the category.
- **Notebook 2.0:** collections, tags, full-text search, Markdown + JSON export, optional account sync.
- **Reading history & learning:** history, streaks, "resume where you left off", spaced repetition from highlights, guided learning paths.
- **Performance budget:** LCP < 1.8s on 4G; first article paint < 1.2s; receipt open < 100ms; JS < 150KB gz; CLS < 0.05; 60fps on scroll.
- **Accessibility:** WCAG 2.2 AA. Full keyboard operation of every interaction, visible focus rings everywhere, `aria-live` for receipt updates, `prefers-reduced-motion` honored, contrast ≥ 4.5:1 in both themes, semantic landmarks.

---

## §7. ARCHITECTURE

### 7.1 Server (`server.ts` — keep Express, keep the Gemini client)

| Endpoint | Purpose | Notes |
|---|---|---|
| `POST /api/article/rewrite` | Depth rewrite | **Change:** full article in one call, internal chunking, stream progress; LRU cache w/ TTL + content hash |
| `POST /api/article/disagreements` | Conflict detection | Lexical candidates → LLM verification → only confirmed conflicts returned |
| `POST /api/article/verify` | **NEW** — does this source support this claim? | Fetch URL → extract passage → verdict + quote + score |
| `POST /api/entity/peek` | **NEW** — entity summary + facts + image | Cache aggressively (7d) |
| `POST /api/ask` | **NEW** — scoped Q&A with per-sentence receipts | Stream; every answer sentence carries `refIds` |
| `GET /api/onthisday` | **NEW** — today's events | Cache 1h |

**Hardening:** bounded LRU caches (never unbounded `Map`s); `AbortController` propagation; per-IP rate limits on AI endpoints; a `try/catch` + typed error envelope on every route; request timeouts with graceful degradation (AI routes must never 500 the reading experience).

### 7.2 Data layer

- **Client → server proxy** for Wikipedia/Wikidata/Commons (adds caching, removes CORS flakiness, hides API surface).
- **ETag / `If-None-Match`** on all Wikipedia reads.
- **Client cache:** in-memory `Map` + `localStorage` + SW cache, three tiers with the same TTL policy.
- **Prefetch:** on article load, prefetch the next likely article from the spine and the top 3 entity peeks.

### 7.3 Front end

- React 19 + Vite + Tailwind 4 (all present). Add **no** heavy UI framework — the design system is hand-built and that is an asset.
- **Design tokens move into CSS custom properties** with a single `data-theme` attribute on `<html>`. Stop hardcoding `#EFE4D0` in 12 files; make them read `var(--cream)`.
- Extract the type scale and spacing into `src/design-system/tokens.ts` and drive the CSS from it.
- **Route-level code splitting** so the article page ships first.
- **Error boundary** at the root and around every data-dependent region.
- Add `vitest` (or keep `node:test` but fix the 2 failing imports) and wire `npm test`. Add Playwright smoke tests for: search → article → open receipt → change depth → entity peek.

---

## §8. NON-NEGOTIABLES

1. **Do not abandon the warm print / riso identity.** It is the moat. Every new surface must feel printed.
2. **No mock data anywhere.** Every number, sentence, image, and fact comes from a live API. If an API fails, show a graceful empty state — never a placeholder.
3. **No Lorem Ipsum. No "Coming soon" on the primary path.** Every feature in the primary journey must be functional.
4. **Never show an AI-generated sentence without its receipt.** If the model can't attribute it, don't show it.
5. **Never block reading on AI.** The article must be fully readable before any model call resolves; AI is an enhancement layer.
6. **Never fabricate a conflict.** Unverified ≠ conflict.
7. **Every claim in this prompt about the existing code must be verified by reading the code.** If the repo differs, trust the repo and say so.
8. **Accessibility is not a phase.** WCAG 2.2 AA, keyboard-complete, reduced-motion-complete, in the first pass.
9. **Ship phases in order.** Do not start Phase 5 (AI) before Phase 1 (the article experience) is right.
10. **Explain every trade-off** in one line when you deviate — don't silently narrow scope.

---

## §9. HOW TO WORK

**Phase 0 — Ground truth (do this first).**
Read the repository end to end: `server.ts`, `src/App.tsx`, all of `src/components/`, all of `src/utils/`, `src/design-system/`, `src/index.css`. Run the app (`npm install --legacy-peer-deps && npm run dev`). Fetch three real articles and confirm receipts, disagreements, and depth rewriting actually work. **Write a short findings note before you change anything** — including anything in §3 that turns out to be wrong.

**Phase 1 — Foundation.** Product rename across `index.html` / `metadata.json` / all copy. Token refactor into CSS variables + light/dark themes. Add the `test` script and fix the 2 failing imports. Add the error boundary. Add `public/` with favicon, manifest, robots. Ship dark mode end to end.

**Phase 2 — Design system 2.0.** Newsreader + JetBrains Mono added. Riso system formalized (grain, misregistration, duotone). New components. Specimens route.

**Phase 3 — Article experience.** Three-column grid, spine with scroll-spy, receipt rail, inline receipt marks, conflict cards, upgraded jug with diff + changelog, focus mode, print/PDF.

**Phase 4 — Structured layers.** Wikidata facts, Commons images, timeline, infobox.

**Phase 5 — Thread.** Entity link preservation, EntityPeek, thread view.

**Phase 6 — Home rebuild.** Proof strip, paths, On This Day, working pillar demos, colophon.

**Phase 7 — Intelligence.** Verify endpoint, Ask, comparison.

**Phase 8 — Platform.** Real URLs, ⌘K, PWA + offline, SSR/pre-render, SEO + OG, Notebook 2.0, perf + a11y passes.

**Phase 9 — Prove it.** Run the §11 checklist. Screenshot every state in both themes. Write a 300-word award submission description. Do not declare done until the checklist passes.

**Definition of done:** the checklist in §11 is green, `npm run build` succeeds, `npm run lint` is clean, `npm test` passes, and the product renders correctly at 360px / 768px / 1440px in both themes.

---

## §10. PASTE-READY COMPACT VARIANT
*For builders with limited context. Same intent, ~90% smaller.*

> You are a principal product designer + staff front-end engineer. Work on **Folio**, a React 19 + TS + Vite + Tailwind 4 + Express encyclopedia app at `/workspace/foliolex/foliolex-main`. Read the code first; verify every claim I make.
>
> **Thesis:** Folio is the first encyclopedia where every sentence carries a receipt. Wikipedia buries citations at the bottom; AI engines make evidence vague. Folio keeps a beautiful long-form document and shows the evidence at the point of reading — including when two cited sources disagree.
>
> **Keep:** the warm-print/riso identity (`#EFE4D0` / `#111111` / `#F4A04A` / `#D9CBB0`, offset orange shadows), the Depth Jug, the sentence-level receipt parser (`src/utils/sourceReceipts.ts`), the disagreement detector, the depth-rewrite pipeline, sticky notes.
>
> **Fix:** product is still named "Warm Print Design System"; no dark mode; no reading serif (body is Archivo 600); zero images; entity links are deleted by the parser; home is 4 viewports of empty space; receipts are a floating panel instead of a system; no favicon/manifest/robots/sitemap; no `npm test` script (2 of 35 tests fail on extensionless imports); `npm install` needs `--legacy-peer-deps`; unbounded server caches.
>
> **Build, in order:** (1) rename + tokens + dark mode + error boundary + app shell; (2) design system 2.0 — add **Newsreader** for reading and **JetBrains Mono** for metadata, formalize riso (page grain, 2-ink misregistration, duotone images); (3) **the article**: 3-column editorial grid (spine 232px / body 66ch / **receipt rail 356px**), inline `[12]` receipt marks that tear a stub into the rail, inline **conflict cards** showing two cited sources side by side, upgraded depth jug with a visible **diff changelog** and one-shot full-article rewrite; (4) **structured layers** — Wikidata key facts, Commons lead image, timeline; (5) **thread** — restore entity links, EntityPeek side panel, never lose the page; (6) **home rebuild** — hero, a live proof strip with a receipt already open, 4 working paths, On This Day, 3 working pillar demos; (7) **intelligence** — "does this source support this claim?" verification inside each receipt, and scoped Ask with receipts; (8) **platform** — real URLs, ⌘K, PWA offline, SSR + JSON-LD + OG images, Notebook 2.0, perf (LCP<1.8s, JS<150KB gz, CLS<0.05) and WCAG 2.2 AA.
>
> **Non-negotiables:** keep the warm-print identity · no mock data, ever · no AI sentence without a receipt · never block reading on AI · never fabricate a conflict · WCAG 2.2 AA from the first pass · ship phases in order · explain deviations in one line.
>
> **Done =** all of the above renders in light and dark, `npm run build` + `npm run lint` + `npm test` pass, and you can screenshot a reader verifying a single claim in two clicks.

---

## §11. ACCEPTANCE CHECKLIST — the definition of done

**A. Identity & shell**
- [ ] No occurrence of "Warm Print Design System" anywhere in the product or metadata
- [ ] Favicon, `manifest.webmanifest`, `robots.txt`, `sitemap.xml`, OG image, and a `public/` directory exist
- [ ] A root error boundary exists; a render crash shows a styled recovery state, never a white screen
- [ ] `npm test` exists and passes; the 2 extensionless-import failures are fixed
- [ ] `npm install` succeeds without `--legacy-peer-deps` (or the peer graph is corrected and documented)

**B. Design system**
- [ ] Dark mode exists and is complete across every surface, with a warm-ink palette — no `#111`/`#fff` leakage
- [ ] Body copy is set in a serif (Newsreader); Archivo is limited to UI chrome; mono for metadata
- [ ] The orange offset shadow is applied as a hierarchy device, not to every element
- [ ] Page-level grain, 2-ink misregistration, and duotone image treatment are systematic, not ad hoc
- [ ] Every animation respects `prefers-reduced-motion`
- [ ] A `/specimens` route showcases the system

**C. The article experience**
- [ ] 3-column editorial layout on desktop; body measure 66ch; drop cap on the lead
- [ ] Inline receipt marks on every cited sentence; click opens a stub **in the rail**, not a floating overlay
- [ ] The stub shows sentence, citation, publisher, date, tier, stance, reliability, and a working source link
- [ ] "All sources" lists every reference with tier filters
- [ ] Conflict cards render inline in the body with two real citations, each linking to its receipt
- [ ] A conflict count appears in the spine and jumps to the first conflict
- [ ] Depth switch shows a **changelog diff** of every altered sentence, and "source wording" restores the original
- [ ] The full article rewrites in one action — no manual "Continue" clicks
- [ ] A failed AI rewrite leaves the original article fully readable
- [ ] Focus mode hides all chrome and widens the measure
- [ ] Print/PDF export renders receipts as numbered footnotes

**D. Structured layers**
- [ ] Wikidata key facts render (≥3 rows where data exists)
- [ ] A lead image renders, is duotoned, attributed, and reserves its space (zero CLS)
- [ ] A timeline renders where dated events exist, each linked to its sentence

**E. Thread**
- [ ] Entity links are preserved and styled as chips
- [ ] EntityPeek opens beside the article without navigating away, preserving scroll and open receipts
- [ ] 5+ entity hops are possible without losing the original article

**F. Home**
- [ ] The thesis is understood in ≤8 seconds without scrolling
- [ ] The proof strip shows a live sentence with a real receipt
- [ ] All 4 paths launch a working flow
- [ ] On This Day shows real, correctly-filtered entries
- [ ] All 3 pillar demos are functional, not illustrative

**G. Intelligence**
- [ ] Each receipt can show whether the source actually supports the claim, with a quoted passage
- [ ] Ask returns an answer where every sentence carries a receipt
- [ ] Unverifiable answers say so plainly instead of hallucinating

**H. Platform**
- [ ] Real URLs for article / notebook / search / ask; legacy `?q=` redirects work
- [ ] ⌘K command palette works
- [ ] PWA installs; previously-read articles are readable offline
- [ ] JSON-LD `Article` + `BreadcrumbList` present; canonical URLs; per-article OG image
- [ ] Notebook exports Markdown and JSON

**I. Quality gates**
- [ ] LCP < 1.8s · JS < 150KB gz · CLS < 0.05 · 60fps scroll
- [ ] WCAG 2.2 AA: full keyboard operation, visible focus, ≥4.5:1 contrast in both themes, correct landmarks and ARIA
- [ ] Correct at 360px / 768px / 1440px in both themes
- [ ] `npm run build`, `npm run lint`, `npm test` all green

**J. The "is it goated" test**
- [ ] Screenshot 12 states in both themes. For each, ask: *would I screenshot this?* If not, redesign it.
- [ ] A stranger can explain Folio's advantage over Wikipedia, Perplexity, and ChatGPT after 30 seconds of use
- [ ] A skeptical reader can verify any single claim in under 5 seconds without leaving the page

---

## §12. SPOT-CHECK SET
*Use these 10 articles for regression, screenshots, and conflict-detection accuracy. Mix of clean, heavily cited, contested, and structurally unusual.*

`Photosynthesis` · `Ada Lovelace` · `Roman Empire` · `CRISPR` · `Quantum computing` · `Tchaikovsky` · `Alexander the Great` · `Climate change` · `Napoleon Bonaparte` · `Artificial intelligence`

**Disagreement accuracy target:** every conflict shown must be real and must cite two sources. Zero false positives on this set. Log every candidate the lexical pass rejects so the verifier can be tuned.

---

## §13. WHAT TO TELL THE USER AT THE END
Report: phases shipped · acceptance checklist pass rate · measured performance numbers · screenshot set · the top 5 remaining risks · and **one honest paragraph on what would still keep this from being the best knowledge site on earth** (there will be one — name it).

---

*Folio 2.0 — a specification, not a wish list.*
