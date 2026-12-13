# Lab Board: A Sidebar App That Leads With Live Status — Design Spec

**Date:** 2026-12-13
**Status:** Draft
**Target:** the app (repository root)
**Branch:** `claude/project-thread-473jqc`
**Spec PR:** this one · **Implementation PR:** not opened yet

## 1. Summary

The UI review of 2026-12-01 found the same things said several times over:
three stacked strips above every page (the bar, the status strip, a banner),
three search boxes (the home box, the header's ⌘K field, the map's own), a tool
page that states its location three times, and an admin with a section bar and
a tab row under it. Three directions were mocked. The owner chose **C · Lab
board** on 2026-12-13.

Lab board changes the frame, not the features. The top bar and the status
strip become one **sidebar** that holds every destination, public and staff,
with the lab's hours at its foot. The home page becomes **Lab now**: how many
machines are free, in use and out of service, who is on shift, then the tools
with their status beside them. The tool page gains a **rail** that says the
machine's status once and holds every action. The admin Overview becomes a
**work queue** of three columns: fix now, this shift, needs a decision. The
map marks each station by status. The assistant gets a page of its own beside
the panel it has today.

**No ability is removed and no route moves.** Every address that works today
opens the same content. There is no schema change, no new capability, no new
model call. The architecture change is the root layout: `GlobalChrome` (a top
bar) is replaced by an `AppShell` (a sidebar and a content column), and
`DESIGN.md` §8.12 (Navigation and IA) is rewritten with it.

## 2. Goals / Non-goals

### Goals

- One navigation surface. Every public page and every admin section the viewer
  may open is one click from the sidebar, at every width from 390 px up.
- The header's three strips are gone. Hours and "open now" sit in the sidebar;
  the tool count is the number beside **All tools**.
- A visitor sees on `/`, without scrolling at 1280 × 800, how many units are
  free, in use and out of service, and who is on shift.
- A tool page states status and location once, in the rail, with Ask, Report a
  problem, Suggest a correction and QR & share under it.
- Staff see everything waiting on a person on one screen at `/admin`, in the
  order it should be worked.
- One search field (the palette), in the same place on every page.
- Everything a person can do today, they can still do, at the same address.

### Non-goals (this iteration)

- **No new data.** No reservations, no sensors, no automatic "in use". A unit
  is in use when staff or the assistant marked it so, exactly as today.
- **No live polling outside the kiosk.** Lab now is as fresh as the catalogue
  cache and its invalidation. A polled home page is a cost question (Article 4)
  for a later spec.
- **No route moves and no deletions.** Components this replaces are listed in
  §9 phase 7 for a separate approval (working agreement: never `rm`).
- **No merge of the admin's queues into one table.** The work queue links to
  the existing queues; their pages stay.
- **No merge of the info pages** (About, Product, Quick start, Assistant,
  Connect an AI). The review flagged the overlap; it is content work and gets
  its own spec.
- **The kiosk is untouched.** It already has no site chrome.
- **Not a rebrand.** Colours stay CSS variables a fork overrides (Article 6).

## 3. Architecture

Presentation only. Nothing under `src/lib/capabilities/` changes, so chat and
MCP are unaffected (Article 2 has nothing to register).

### 3.1 The shell

```
RootLayout
└─ SiteChrome                       (unchanged: nothing on /kiosk)
   └─ AppShell                      src/components/shell/AppShell.tsx (server)
      ├─ SideNav                    shell/SideNav.tsx (client: pathname, identity)
      │   ├─ HeaderBrand
      │   ├─ public links           shell/nav-items.ts  (was PrimaryNav's ALL_LINKS)
      │   ├─ staff links            sectionsFor(surfacesFor(identity))  (lib/admin/surfaces.ts)
      │   └─ foot: LabHours · ProfileMenu | Sign in · LanguageSelector · ThemeToggle
      ├─ TopStrip                   shell/TopStrip.tsx: HeaderSearch (the one search), DemoDataBanner
      └─ <main>{children}</main>
```

- `SideNav` reads who is signed in the way `PrimaryNav` does today
  (`loadSharedIdentity`, one request per page load, shared with the palette).
  The layout stays statically shelled.
- The staff group is `sectionsFor(surfacesFor(identity))`, the list `AdminNav`
  already draws, so a person is offered only what `can()` lets them open. The
  page's own check stays the control.
- `AdminNav` (the section bar) is no longer drawn. `SectionTabs` under each
  admin header stays through phase 5 and is then folded into the sidebar as
  indented sub-items of the current section.
- Below `lg` the sidebar is a drawer behind **MENU** (`use-nav-menu.ts`, the
  disclosure the short bar already uses: `aria-expanded`, Escape, focus
  return), and `TopStrip` carries the brand, the search icon and MENU in one
  48 px row. Nothing sticks on a short viewport, as today.
- `--sticky-chrome-height` becomes the height of `TopStrip` on small screens
  and 0 from `lg`; `GalleryShell`, `MapExplorer` and `DataTable` read it
  already.

### 3.2 Lab now

One new loader, no new query shape:

```ts
// src/lib/lab-now/types.ts — plain types, client-safe
export interface LabNowCounts {
  /** Units not retired, across published tools. */
  total: number;
  available: number;
  inUse: number;
  /** under_maintenance + out_of_service. */
  down: number;
}
export interface LabNow {
  generatedAt: string;
  /** Null when the count could not be read: never a zero it did not read. */
  counts: LabNowCounts | null;
  /** Open + in-progress tickets, or null when unreadable. */
  openTickets: number | null;
}
```

`src/lib/lab-now/load.ts`: `loadLabNow()` under `"use cache"`, tagged
`catalog` and `maintenance`, on the kiosk's cache profile. It calls the grouped
unit-status count in `lib/data/kiosk.ts` and `countOpenTickets`
(`lib/data/maintenance.ts`), the two statements the kiosk snapshot runs. Unit
status writes already call `invalidateCatalog()` and ticket writes
`invalidateMaintenance()`, so nothing new has to invalidate. Who is on shift is
read beside it with `loadOnShiftNames()`, never inside the cache (on-shift
spec).

The tool list under the counts is the existing gallery data
(`getCatalogTools` → `GalleryTool`), grouped by a pure function:

```ts
// src/components/home/lab-now-groups.ts
export type LabNowGrouping = "zone" | "kind";
export function groupForLabNow(tools: readonly GalleryTool[], by: LabNowGrouping, plan: FloorPlan | null): LabNowGroup[];
```

`"zone"` uses `placeTool` (`lib/map/placement.ts`); tools with no place go in
"Not on the map yet". `"kind"` is today's category grouping.

### 3.3 What moves where

| Today | Lab board | Behaviour-preserving? |
|---|---|---|
| `GlobalChrome` top bar + status strip | `AppShell` + `SideNav` + `TopStrip` | Yes: same links, same controls |
| `AdminNav` section bar | Staff group in `SideNav` | Yes: same list, same permissions |
| `/` = lockup, search, category tiles | `/` = Lab now; tiles and every filter at `/?show=all` and `/?category=…` as today | Default view changes; every existing URL renders what it did |
| Tool page hero buttons + "Where it is" + footer links | Tool rail | Yes: same dialogs and handlers |
| `/admin` Overview blocks | Work queue columns from the same `overview-model.ts` | Yes: same rows, regrouped |
| Chat `Sheet` only | `Sheet` plus `/ask` page | Additive |

## 4. Data model

No tables, columns or migrations. The Notion mirror is unaffected. The only
new shared types are `LabNow` / `LabNowCounts` above.

## 5. Behavior / flow

**A student opens `/`.** The sidebar shows Lab now (current), All tools 100,
Map, Projects, Ask MakerLAB AI, About, and at its foot "Open until 8 PM" (or
the hours text when `openNow` is unknown) and Sign in. The page shows the
search field, four readings (Free now, In use, Out of service, On shift), then
the tools grouped by kind with each tool's status glyph and "2 of 2 free".
Signed in, the grouping control also offers **By zone** and a small floor plan
appears beside the list.

- Counts unreadable: the three numbers read "—" with "Could not be read" and
  the list still renders. Never zeros.
- Nobody on shift: the fourth reading is not drawn (on-shift spec: nothing
  when nobody is).
- The demo catalogue: the DEMO DATA banner sits in `TopStrip`, as today.
- A lab with `map: false`: no Map link, no By zone, no floor plan.
- `/?show=all`, `/?category=…`, `/?q=…` and `/tools` behave exactly as today;
  **All tools** in the sidebar is `/?show=all`.

**A student opens a tool.** Main column: name, description, **Before you touch
it** (PPE, training, emergency stop, the lab note), Documents, Specs, Built
with this. Rail: status and units, location with the map link, Ask about this
machine (the one filled button), Report a problem, Suggest a correction, QR
code and share, and for staff Edit this tool and Maintenance history. On a
phone the rail is the first block under the name, so status and Report are
above the fold when someone arrives from a QR label.

**Staff open `/admin`.** Three columns from the existing loaders: **Fix now**
(`needToKnow`: urgent tickets, Take it / Out of service), **This shift** (the
Shift checklist's due tasks, Done / Note), **Needs a decision**
(`waitingRows`: one card per queue with its count, linking to that queue).
Inventory health is one line under them. A loader that failed shows its column
as "Could not be read", not empty.

**Someone opens `/ask`.** The same `ChatPanel`, full width, with a rail of the
tools the conversation is about (`ChatToolCards` data) and the sources cited.
On every other page **Ask MakerLAB AI** in the sidebar opens the existing
sheet, so page context (the tool you are on) is kept. The floating button is
no longer drawn from `lg`, where the sidebar link is always visible; it stays
on small screens.

**Someone opens `/map`** (signed in). Stations are drawn by the worst status of
the tools placed there: ● free, ■ in use, ▲ problem or out of service. Shape
and colour both carry it (DESIGN.md principle 4). The side list shows the
selected zone's tools with status. The map's own search field goes; the
palette's field is the search, and a result with a place highlights it.

## 6. UI

New: `shell/AppShell`, `shell/SideNav`, `shell/TopStrip`, `shell/LabHours`,
`home/LabNowReadings`, `home/LabNowList`, `home/FloorThumb`, `tool/ToolRail`,
`admin/overview/WorkQueue`, `app/ask/page.tsx`.

Changed: `app/layout.tsx`, `home/HomeShell`, `DetailShell`, `map/FloorMap`,
`map/MapExplorer`, `app/admin/layout.tsx`, `app/admin/page.tsx`, `ChatFab`.

**Look.** The layout is the mock's. The tokens are the app's: paper background,
Safety Orange for the one action and "you are here", the mono label face, the
status glyph vocabulary, AA contrast pairs asserted in `tokens.test.ts`, light
and dark. The sidebar is the ink plate (`--on-surface` as a surface, paper as
text) in light mode and `--surface-container-low` in dark. Whether corners stay
square is §11 Q1. `DESIGN.md` §8.12 is rewritten, §8.17 (Tool page) amended,
and a new §8.19 (Readings) added, in the same PR as the code they describe.

**States.** Every reading has loading (skeleton), unreadable ("—"), zero (shown
as 0) and value. The sidebar's staff group renders nothing until the identity
answers, as `AdminLink` does today, so it never flashes for a student.

**Strings.** New keys under `nav.*`, `home.labNow.*`, `tool.rail.*`,
`admin.workQueue.*`, `ask.*` in `messages/en.json`; the other eleven locales
fall back to English until the translation pass (Article 6). No institution
name in any of them.

## 7. Relationship to existing work

- **Student Home (2026-10-07)**: its "one page: the list at rest" stays true at
  `/?show=all`. The landing lockup at display size is retired; `HeaderBrand`
  no longer steps aside on `/`. This spec amends it.
- **Admin Sections (2026-10-07)**: the six sections and their order are kept;
  only where they are drawn changes. "No counts in the bar" is amended: the
  sidebar shows one count, on the work queue. §11 Q3.
- **Kiosk (2026-09-27)**: Lab now reuses its two statements and its cache
  profile. The kiosk page is not changed.
- **On shift (2026-10-07)**: reused as is.
- **Map access (PR #98)**: zone grouping and the floor thumbnail on `/` follow
  `canSeeMap`. See §8.
- **Owner decision 2026-10-27**: demo and main share the same map and zones.
  Nothing here changes that.
- **UI system (2026-09-25)**: `DataTable`, `ReviewCard`, `FilterBar`,
  `LinkTabs`, `StatusGlyph` are used unchanged.
- No open branch touches the root layout (checked 2026-12-13; #222 is a
  maintenance PR).

## 8. Security and safety

- **Authorization.** No permission added or widened. The sidebar offers only
  `surfacesFor(identity)`; each page keeps its own `canView` check. The demo
  identity sees what it sees today.
- **Map data stays signed-in only.** Today a signed-out response for `/map`
  carries no plan data. The home page is one cached prerender for everybody,
  so zone names, the plan and By zone are **not** in it: they load in a
  signed-in island that fetches after `canSeeMap`, the way
  `SignedInToolLocation` does on the tool page. A test asserts the signed-out
  HTML and RSC payload of `/` hold no zone name.
- **Privacy.** `LabNow` has counts only. On-shift names are already public
  ("Alex M."). Ticket text never reaches `/`; the open-ticket count is already
  public on the kiosk.
- **Rate limiting.** No new route in phases 1 to 5. `/ask` is a page over the
  existing `/api/chat`, which keeps its tier.
- **External calls.** None added. Lab now is two cached reads behind
  invalidation (Article 4).
- **Writes.** None added. Take it, Done and Out of service on the work queue
  call the actions the Overview calls today.
- **Untrusted input / prompt injection.** No new input reaches a model.

## 9. Phased build order

Each phase is one PR and leaves `main` deployable.

1. **Shell.** `AppShell`, `SideNav`, `TopStrip`; the status strip and the top
   bar go; `AdminNav` no longer drawn; mobile drawer; `DESIGN.md` §8.12.
   Pages render unchanged inside the new frame.
2. **Lab now.** `lib/lab-now/`, readings, the status list by kind, All tools
   count in the sidebar. Then the signed-in island: By zone and the floor
   thumbnail.
3. **Tool rail.** `ToolRail`, "Before you touch it", location said once.
4. **Work queue.** `/admin` in three columns; the sidebar count.
5. **Map status.** Station marks by status; the map's own search removed.
6. **Ask page.** `/ask`; the floating button hidden from `lg`.
7. **Tidy.** `SectionTabs` folded into the sidebar; a list of components with
   no callers (`GlobalChrome`, `PrimaryNav`, `AdminNav`, `LandingLockup`,
   `landing-lockup-store`, the status-strip CSS) proposed for deletion,
   separately.

Phases 3, 4, 5 and 6 are independent of each other once 1 has merged.

## 10. Testing

- **Unit.** `groupForLabNow` (by zone, by kind, unplaced tools, a lab with no
  plan); `LabNow` assembly (a failed count is `null`, retired units excluded,
  the three counts sum to `total`); station status = worst status of its tools.
- **Integration.** `loadLabNow` against PGlite and the demo seed; the cache
  tags, by flipping a unit's status through the existing action and reading
  again.
- **Component.** `SideNav` for anonymous, student, SuperMaker, director and the
  demo identity (the staff group matches `surfacesFor`); `aria-current`; the
  drawer's keyboard behaviour; `LabNowReadings` in its four states;
  `ToolRail` for a viewer and for staff; `WorkQueue` with one loader failed.
- **E2E.** `header-stability.spec.ts` becomes `shell-stability.spec.ts`: the
  sidebar and `TopStrip` have the same box on every page at 390, 1024, 1280
  and 1440 and at 844 × 390. `navigation.spec.ts` and
  `admin-navigation.spec.ts` follow the links from the sidebar. Every existing
  spec that clicks a top-bar link is updated in phase 1, not skipped.
  `gallery.spec.ts` runs against `/?show=all` unchanged.

Cases that would embarrass us:

- A student sees a staff link flash before the identity resolves.
- "0 free" because a read failed.
- A zone name in a signed-out page's source.
- A twelve-language label wrapping the sidebar (German and Russian are the
  long ones); the sidebar has a fixed width and labels truncate with a title.
- A QR arrival on a phone where Report a problem is below the fold.
- Any existing bookmark (`/tools`, `/admin/proposals`, `/?category=…`) opening
  something else.

## 11. Open questions

| # | Question | Recommendation | Who · when |
|---|---|---|---|
| Q1 | The mock drew 8 px corners and a cool grey ground. Keep the app's square corners and paper palette, or take the mock's? | Keep the tokens and square corners. The layout is the change; the palette is a fork's to override and its contrast pairs are tested. | Owner · before phase 1 merges |
| Q2 | Should `/` open on Lab now for everybody, or only once "in use" is kept current? If staff rarely mark units in use, the reading says 0 and looks wrong. | Ship it, and label the reading "Marked in use". Revisit if a booking or sensor source arrives. | Owner · before phase 2 |
| Q3 | One count in the sidebar (work queue), against Admin Sections' "no counts in the bar"? | Yes, one, only for people who can act on it. | Owner · before phase 4 |
| Q4 | Spec and phase 1 in one PR, as with Admin Sections and Demo Pass, or the spec first? | Spec first: this changes every page's frame. | Owner · now |
