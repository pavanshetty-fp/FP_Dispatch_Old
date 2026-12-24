# Shift Planner V2 — the build brief

> Written 2026-11-20 from Pavan's answers. **Settled items are final** and I
> build them without asking again. Six items are still open and are drawn in
> `prototypes/ui2-options.html`.

---

## Settled

### Levels
- **Level 3 is a side sheet** that slides over the planner (FPDS `RecordSheet`,
  right side, 56px gap).
- **Two sheets, not one**: an **order sheet**, and a **combined driver + truck
  + trailer sheet**.
- **No lane collapses.** The resting lane, the open lane and the sheet all stay.
  (The 160 → 56px collapse comes later, as part of putting the planner on the
  main page. Not now.)

### Opening things
- An order card does **not** open its sheet on click. **Selection stays** on
  click; a **dedicated button on the card** opens the order sheet.
- A lane opens on click as it does now; an **icon** opens the driver sheet,
  where the old "View detail" link was.

### New on the order card
- A **checkbox**, so several orders can be picked and dragged onto a truck in
  one go.
- **Distance and a drive estimate from the hub** to the ship-to — the hub is a
  real place, so the figure is real work.

### Order card hierarchy
1. **Primary:** order number · order type · planned / unplanned.
2. **Primary, lower:** ship-to.
3. **Kept:** the address.
4. **Products:** every product its own chip. (Arrangement open — see below.)
5. **Fit:** hidden until a truck is picked.

### The delivery window
- The window is **important** and stays on the card.
- It is **matched against the selected driver's shift**, and **says so when it
  conflicts**. The window itself carries the warning, not the whole card.

### Detail below the third level
- Tooltips and hovers carry what is below sheet-level, judged per fact.

### Header
- The label is **V1** / **V2**, beside "Shift Planner".
- **The date and time range come out of the header.**

### Theme
- **Light only.** Dark once light is finished.

### From FPDS, not asked
Type 12 / 14 / 16 / 18 (+10, 11 for named narrow jobs) · card text levels
14 semibold → 13 medium muted → 12 muted · units grouped by spacing with 10px
uppercase headings, no field labels · radii 6 / 8 / 10 / 14 / full · status by
kind · **render the absence** · "+N" opens the shared BreakdownCard on click ·
no visible scrollbars · `RecordSheet` for level 3.

---

## The six Pavan left to me (2026-11-20) — built as picked

| # | Question | Built |
|---|---|---|
| 8 | How the product chips arrange | **8B** — a chip per product, each on its own row, the quantity on one right edge, the blend's share between them |
| 11 | The truck at rest | **L-C** — the compartments survive as an 18px strip, each filled to its own level in its product's colour, still a drop target |
| 12 | Hours at rest | **Exception only** — a chip naming the binding clock when it is amber or red, nothing when every clock is fine. The full four-clock strip is in the open lane; the dials, cycle, ELD graph and duty log are in the sheet |
| 14 | What the lane states | One capacity read-out — "82% · 7,400 of 9,000 gal" — and the order count beside the stops |
| 9 | The DS "Card fields" menu | **Not built.** Good defaults instead of a menu that defers the decision |
| 15 | Can you act from the sheets | **No.** Both are read-only, no footer, Esc or ✕ to close. Changing a driver, a truck or a load stays in the lane, so the two can never disagree |
| 16 | A rail on the order sheet | **Yes** — a tinted Order summary card (products, window, run from the hub, fit against the chosen rig, then Total ordered) and an Activity card |

---

## What V2 is, as built

`prototypes/shift-planner-ui2.html` — **V1 is untouched** apart from gaining its
own `V1` label.

**The order card** now leads with the order number, its type disc and its
planned / unplanned pill on their own row, with a checkbox at the left and the
button that opens the order sheet at the right. Below that the old split holds:
ship-to, address, the delivery window and the run from the hub on the left; the
product chips in aligned rows on the right; the fit across the foot.

**Several orders at once** — tick any number of cards and drag one of them;
they all go, packed in turn into the same rig, with one toast at the end. A
"N picked · Clear" chip sits in the orders header while anything is ticked.
Dragging an unticked card is still one order.

**The run from the hub** is a stable pseudo-distance per hub + ship-to pair, so
it never moves for the same pair and it changes when you look at a driver who
sets out from somewhere else. No routing engine behind it.

**The delivery window** is matched against the selected driver's shift. A window
that merely opens before the shift is not a clash — the delivery still has hours
inside the shift. Only a window that cannot be met turns amber, and the window
itself carries the colour.

**The resting lane** is ~112px instead of 160px: name, duty, the hours chip when
one bites, shift, hub, then the truck with one capacity read-out and the
compartment strip. Every tool (+Trailer, Move, Unload, Change driver) and the
full HOS strip belong to the open lane, which is unchanged.

**Scale** — the off-ramp 7.5, 9.5 and 15px type and the 3, 5 and 9px radii are
gone; scrollbars are hidden everywhere, as the DS has them.

### Checks
`_smoke.js` runs against both files and branches on the six checks that read
V1's lane and card structure. **V1 54/54, V2 54/54**, no console errors and no
clip or overflow findings on either, at 1512×950.

### Not done
V2 is not in the merged `prototypes/fleetpanda.html`; it is a standalone file.
Dark theme is deliberately out until light is finished.


---

## The order card, rebuilt (2026-11-20, round 2)

Pavan: *"it's not good enough."* Three lo-fi directions went to him in
`prototypes/ui2-card-sketches.html`; he picked **B, capped**.

**What was wrong with the first card**

1. No headline figure — the total gallons, the number that decides everything,
   was not on the card at all.
2. Four zones at one volume (head row, left column, right column, foot strip)
   with no reading order; the height was set by whichever column was taller.
3. The products floated in an unlabelled right column.
4. The loudest thing was the least useful — a full-width tinted fit strip.
5. Five pills competing: type, status, blend, the window when it clashed, the fit.

**B, as built** — three bands, grouped by space, no rules between them:

| Band | Holds |
|---|---|
| **Which order it is** | checkbox · order number · type disc · planned / unplanned · **the fit**, quiet, on the right (a planned order says who has it instead) · the button into the sheet |
| **Where it goes** | ship-to · address · the delivery window (amber only when it cannot be met) · the run from the hub |
| **What is on it** | a chip per product, the blend's share beside the name, every quantity on one right edge — **capped at two** — then a foot: "3 products · 2 in a blend" · **+1** · **8,950 gal** |

The `Blend` pill is gone; the load foot says it in words. The fit strip is gone;
the fit is a line in the head where its question belongs.

**Height** 178–207px, near-constant whatever is on the order, because the cap
holds the load band to two rows. Uncapped it ran to 248.

**Checks** V1 54/54, V2 54/54, no console errors, no clip findings at 1512×950.
`_smoke.js` gained a V2 branch for the band stack, the capped load band and its
"+N", and the blend label moving to the foot.

---

## The order card, round 3 (2026-11-20) — Pavan driving

Pavan: *"it's not working, so let me guide you on how to design this."* What
follows is his spec, not mine. It replaced the band card on **every** card.

**Two units, a rule between them.**

| Unit | Holds |
|---|---|
| **Which order, where, when** | checkbox · order number · order type · **status and a forward chevron on the right edge** · a pin and the ship-to, with the address one hover away · the delivery window as a clock time with AM/PM, behind a clock icon |
| **What was asked for** | the FPDS **lines table**, in a card of its own 6px off the order card's left, right and bottom edges |

**Off the card:** the fit ("13% fits"), the run from the hub, the external-link
icon, the address as a printed line.

### The lines table
The FPDS `unit.lines-table`: a tinted header band, 44px rows, cells that *are*
the control rather than a bordered box inside a cell, everything left-aligned,
a total closing it with a top rule only.

**Product · Blend ratio · Quantity · Type.** The quantity and the type are
editable in place; the product is not. Type defaults to `gal` and offers
`L · each · case · drum · pail`.

**A blend is its constituents, one row each** (Pavan, second pass): CLR DSL at
B5 · 95% and Biodiesel at B5 · 5%, each with its own quantity, **joined by a
bracket** so two blends on one order read as 2 + 2 rather than four unrelated
products. Typing into a constituent moves the whole blend and its partner
follows in ratio — a blend trimmed on one side is off-spec fuel, not a smaller
order.

### The lane, and the card itself
- **No status rail.** Plain white cards, a soft resting shadow lifting on hover.
- **The orders lane is white**, and its sticky hour ruler with it.
- The horizontal view's cards are auto-height and each lane takes its tallest;
  the card widened from 290 to 400 to hold the table.

---

## Fill the rest (2026-11-20)

Under the drawn truck in the open lane: the orders that would fill the room
left. Each is a **whole order** — no splitting — and has to clear four things
at once:

1. the fuel fits the compartments still open,
2. the delivery window can be met inside this driver's shift,
3. the run there, the drop and the run back fit what is left of the shift,
4. and that time also fits the hours Samsara says the driver has.

Picked greedily, so the list builds on itself. Each suggestion is a **row with
its own filled Add button** — an order goes on without being dragged — plus
"Add all N" when there are several. Drag and drop is untouched.

**Room is not placeable room.** One product can spread across the empty
compartments and top up compartments already holding that product, but it
cannot share a compartment with something else. So the head states both —
"3,055 gal of room · at most 2,500 in one order" — and when nothing fits, the
strip says why rather than going blank.

### The data had to change for it to be testable
The day's orders are cut to fill **whole rigs**, so on a part-loaded truck
nothing fits and the strip only ever fired on an empty one. A handful of the
unplanned orders are therefore **re-cut at load** to the room the fleet
actually has left — one per driver who would otherwise be offered nothing —
with a ship-to near that driver's hub and a window that closes with their
shift. No orders were added: the pool is still 26, and the smallest went from
2,100 gal to 1,300.

**18 of the 20 on-duty drivers** can now be offered something, part-loaded rigs
among them. Two cannot, correctly: their rigs are full, or their hours will not
cover the run. The figure is a *starting* one — plan orders yourself and the
fleet drifts away from what those orders were cut for.

### Checks
`_smoke.js` V2 **55/55**, V1 **54/54**, merged file green, no console errors and
no clip findings at 1512×950. Two V1-only checks (the left/right split, the
constituent chips) are skipped for V2, which has its own: the card's bands, the
inner card's 6px inset, the blend brackets, the ratio-preserving edit, the
suggestion rules, and a guard that at least 15 drivers — 4 of them part-loaded —
can be offered a real order from the day's own pool.

---

## Cleaning up the right column (2026-11-20, round 4)

Pavan's spec again, in his order.

### The driver
Avatar · name · **an edit pencil** (changes the driver) · **a forward chevron**
(opens the record). Then the shift time behind a clock icon, and under it what
is left of it — "starts in 30m", "4h 12m left", "ended 1h ago", "Off duty" —
**dotted-underlined**, because there is more behind it.

**Hovering the shift** opens a card holding everything about that driver's
clock: the shift drawn with its buffer, the four Samsara boxes, and a filled
**Open driver details** CTA. The card sits inside the hovered group with no
gap, so the pointer can travel into it.

Off the lane: the duty-state pill, the hub and sync line, the always-on HOS
strip, the "Change driver" link. **Cost, stated:** the at-a-glance HOS warning
chip is gone — a driver near a limit now only shows it on hover.

**The driver is its own card**, standing beside the truck's: white, outline
rim, 10px corners, a resting shadow lifting on hover, the selected rim on the
chosen lane. The column behind them is white and its sticky header with it;
the lane is only the row that holds the two cards. Width 180 → 264px, because
the longest name in the roster ("Owen Fitzgerald", 109px) has to sit beside the
avatar, the grip and two controls.

### Moving a lane
The **Move** link is gone. **Six dots** at the head of the driver card, grab
cursor. It indicates; clicking it runs the same move the link did. *True
drag-to-reorder is not built.*

### The truck, collapsed
With **nothing planned**, the card says only what the rig is — `LT-46 ·
Transport · 5 compartments · 10,500 gal` — and then **"Load planning not
started."** No empty compartment boxes, no divider, no "0 orders", no
"0% · 0 of 10,500 gal".

With **load on it**, the order count moves up into the head as its own group
and the divider above the stops goes:
`TW-7 · Tank wagon · 3 compartments   1 order   62% · 3,100 of 5,000 gal`

---

## Rearranging fuel: the load is a table (2026-11-20, round 5)

Pavan: *"not satisfactory, or not even intuitive."* Three ways went to him in
`prototypes/ui2-move-fuel.html`; he picked **A**.

**What was wrong.** Five steps — click the source, read a toast, click the
target, set a number in a popover, press Move. It was a mode, and the mode was
invisible between the two clicks. It was the one thing on the screen you
clicked twice. The rules (full, wrong product) only arrived after you had
picked. And the number field being asked for was already there, three clicks
deep.

**A, as built.** The compartments are the lines table: **Comp · Product ·
Gallons · Full**, the gallons typed in place. It is a budget you balance — take
400 out of C3 and the card holds **"400 gal of CLR DSL still to place"**, the
rim goes amber, and every empty compartment reads **"Empty — takes CLR DSL"**.
Type it into C4, or press **Put it where it fits**. **Undo** restores the whole
round, not the last keystroke.

The rules now arrive as you type: a compartment clamps to its capacity and says
why; one product per compartment is refused by name; a second product cannot be
loosened while one is still loose. *Only one product is loose at a time — two
pools would need the foot to list both.*

The two-click move is retired. Compartments on the drawing are still drop
targets for orders.

---

## The open lane's middle, side by side (2026-11-20, round 6)

The compartment table on the **left at 300px**, the truck drawn **beside it on
the right**, one band instead of two. Head and foot of the card unchanged.

**The drawing drops its numbers there.** It used to print `C1 · 1,200 / Empty /
0 gal / 0% · Empty` in every compartment — all four now sit in the table a few
inches away. Beside the table it keeps `C1 C2 C3` and does what it is for: the
shape, the fill levels, the colours. It scales to its column rather than
scrolling.

Checked on the worst case — a transport **and** a trailer, eight compartments:
eight table rows, the drawing a readable silhouette at 52px. *Cost, stated: on
a full rig the drawing is a thumbnail.*

One real bug this surfaced: `sp2FitRig` redraws the SVG after layout once it
knows the width, and it did not know about the split — it was putting the
labels back and sizing to the card. It now draws bare and measures the column.

### Checks
V2 **55/55**, V1 **54/54**, merged file green, no console errors and no clip
findings at 1512×950. Checks that read the drawing's product, gallons and fill
now read the **table**, and one asserts the drawing does not repeat it; the rig
geometry check measures "fits its column" rather than V1's fixed side padding.

---

## The day, down the driver card (round 7)

**Asked for.** Once orders have been added, the driver card shows the order
numbers, the expected delivery time, and whether that time falls in the
delivery window — as a vertical timeline.

**Built.** A `Route` block at the foot of the driver card, under a hairline,
drawn only when the rig has orders. One row per stop, in the order the day runs
them:

- a node on a rail — green in window, blue early, red late
- the expected time, tabular, and the order number
- under it, the verdict in words plus the window itself: `In window · 8a–11a`,
  `Waits 2h 46m · 12:55p–3:55p`, `13m late · 6:16a–8:16a`

The head reads `Route · 3 stops`, and adds `· 1 outside` when a stop misses.
A row selects its order, the same as the stop chip does. Hovering it gives the
ship-to, the window and the gallons. A shut lane shows four stops and offers
`+N more stops`, which opens the lane; the open lane shows them all.

**How the time is worked out.** Twenty minutes to load out of the hub, then
drive; thirty minutes on the hose at each ship-to; legs between two ship-tos
are pseudo-distance from the same hash the hub trips already use, so the day is
consistent with itself. A driver who arrives before the window opens **waits** —
the wait is carried into the next leg, which is how a run drifts late. The
verdict is the raw arrival against the window, not the waited one.

**Said out loud.**

- *The colour is on the node, not the words.* Thirty lanes of coloured text is
  not a reading. The words carry the fact; the node carries the glance.
- *The lane got taller.* A driver card with five stops is about 110px taller
  than one with none, and the lane takes the taller of its two cards.
- *The stop chips at the foot of the truck card now repeat the order numbers* —
  and carry the order's own time, not the expected one, so one lane shows two
  times per order. Left alone pending a decision.

---

## The row, and the day behind it (round 8)

**The row.** Ship-to first and largest, the expected time at the right-hand
edge, the order number and the verdict on the line below:

```
●  Harbor Marine — Slip 40                  07:24
   D-5157218 · In window
```

The window itself moved into the row's tooltip, with the ship-to and the
gallons, because the three facts plus a window do not fit 226px and the verdict
already answers the question the window would.

**The time model is no longer mine.** It is the one in
`FP-DS-2026/docs/context/fleet-trucks-and-routes.md`:

| Component | Rule |
|---|---|
| Dispensing | gallons ÷ the truck's own meter gpm |
| Service | 20 min + 1.2 min × assets, per ship-to |
| Buffer | <500 gal 5 min · <1,500 10 · <3,000 15 · else 20 |
| Loading | gallons ÷ 600 gpm + 25 min, once, at the hub |
| Travel | miles ÷ 25 mph wagon / 31 mph transport |
| Return | the last stop back to the hub always counts |

Assets sit at the low end of the doc's 5–100 (fuel sites with a handful of
tanks), which is ~25–40 min on site. **That skew is load-bearing**: at the
middle of the range the model says five stops will not fit an eight-hour shift,
which is also why the field research reads "3–4 deliveries per shift".

A wait shorter than ten minutes is not called a wait — the stop's own buffer is
5–20 minutes wide and absorbs it.

**The day rebuilt as runs.** The orders were cut to fill whole rigs one at a
time, which is the opposite shape to a route. So the planned side is now built
from the dispatch docs:

- *"typical 3–4 deliveries per shift"* and *4.0 stops per load* on the
  consolidated Corpus Christi day → **every planned rig runs 4 or 5 ship-tos**
- *"drivers own regions; cross-region delivery is unusual"* → a hub serves the
  states around it, read off the ship-to's own address. Twenty-two sites were
  added so each of the five regions holds two whole runs
- *"single truck per ship-to is the norm"* → sites are reserved as runs are
  built, so two rigs out of one hub never share a stop
- *"low product mix"* → one product down the run, a second on the last stop
- average fill 76% on the consolidated day → runs are cut to 74–92% of the rig,
  and the rigs that left the yard full stay full
- a trip **out of region** is now 160–500 miles, so the planner refuses it
  instead of quietly offering a Denver rig a Tampa drop

The whole-rig cuts stay in the unplanned column, where the fit chip and the fit
sort still need them. The day now reads: 10 rigs with runs, 45 planned orders,
54 unplanned, 50 ship-tos, 31 stops in window, 11 waiting, 3 late.

**Said out loud.**

- *Capacities were not touched.* The class bands are fixed in the truck-types
  doc, and a 2,800-gal bobtail running five 500-gal drops is a real day.
---

## Does the driver get home? (round 9)

The stops answer *"does this one make its window"*. The run as a whole has its
own question, and the return leg is the part nobody sees until it is too late.
So the route closes with a line:

```
Back at the hub 14:12 · 1h 12m past the shift
```

Always the hub time; the overrun only when there is one, and only that clause
is red. It counts the wait at the last stop, the time on site there, and the
drive home — the return leg always counts, as the docs have it. Five of the ten
runs come in clean; the other five overrun, two of them by about ten minutes.

**And the truck stands on the card.** The drawing beside the compartment table
was centred in the band; it now sits on the table card's baseline, so the
bottom of the truck and the bottom of the card are the same line.
- *The miles are still a hash.* In region they are 2–30 miles and the arithmetic
  on top of them is now the documented model, but no road distance is real.
- *Off-duty drivers no longer carry planned orders.* They have no shift to run
  one in. Yard rigs still read "Load planning not started", which is the point
  of the yard.

---

## The head of a column (round 10)

Both columns are now built the same way, and nothing that narrows a list sits
on the line that names it.

```
Orders 54                               [funnel] [sort] [≡ ⋮] [↗]
[ Unplanned 54 | Planned 45 | Outside 3 | All 99 ]

Driver & truck 30   [search driver, truck or hub]           [↗]
[ All 30 | Available 20 | Driving 10 | On duty 10 | Off duty 10 ]  [🕐 All AM PM]
```

- **The count sits with the name**, not out in the row.
- **Quick filters are out**, on their own line under the name: Unplanned ·
  Planned · **Outside** · All for the orders, the availability tabs and the
  shift for the drivers.
- **Outside** is new: the planned orders a run does not reach inside the window
  the customer was given. It is a property of the *run*, not of the order — the
  same order on another rig may well be made — so it is read off the routes
  once per render, and the quick filter and its count come from that one read.
- **The funnel** holds the rest of the filters. Blend lives there now, and the
  funnel carries a dot whenever anything behind it is narrowing the list, so a
  short list never passes for the whole list.
- **Sorting is its own icon** beside it: Time · Fit · **Driver**. Only one of
  the two menus stands open at a time.
  - *Driver* puts every driver's orders together, in the order their day runs
    them. It is a planned reading, so orders nobody has taken fall to the
    bottom rather than scattering through the list.
  - *Fit* is offered only while a rig is chosen, and names the rig it would
    rank against. Clicking the open lane lets go of it — and letting go puts
    the list back in time order.
  - A time axis cannot be re-ordered, so the horizontal view is locked under
    any sort but Time.
- **The shift unit names itself from the inside** — a clock in the unit instead
  of a SHIFT label beside it.
- **`fit vs BT-4` is gone.** The rig the fit is measured against is now named
  on the Fit row in the sort menu, where the fit sort is chosen.
- **Collapse / expand is gone**, root and branch: the switch, the handler, the
  state and the eighteen compact rules.

**Said out loud.**

- *Every lane is now drawn in full.* Dropping compact cost about a third of the
  drivers that used to fit on a screen.
- *The driver column's funnel has nothing to hold yet*, so it has none. Hub
  would be the obvious first filter to put behind one.

---

## Built on the design system's own unit (round 11)

The head was in two control rows. **`unit.toolbar` forbids that** — *"Don't add
a second toolbar row"* — and the second row was also the bug: a menu opened
from the tools dropped straight onto the quick filters underneath it. Both
columns are now the DS list page:

```
Orders 54                                              ← the name, alone
[ Unplanned · Planned · Outside · All ] [⚲] [⇅]   [≡][⋮] [↗]   ← unit.toolbar
```

Taken from `unit.toolbar` and `template.list-page`:

- **One control row, never two.** Left narrows, right scopes and presents.
- **Quick filters lead the left, before search** — *they decide which set you
  then search inside* (ui §10c).
- **Every control in the row is 32px.** Search is the DS's 320px, shrinking
  before it wraps.
- **The display switch is icon tools on the right, the current one on the chip
  fill** — `--chip`, not the accent (ui §10p).
- **Filters carries its applied count** in a bubble, the way the DS's trigger
  does. Sort carries what the list is in — nothing while it is in time order,
  because that is the list's natural order and not something the reader did.
- Both are icon triggers named by their tooltip, as the DS's icon tools are.

**The bug.** Two things were wrong and both are fixed: the menu hung off its
own button, so on a two-row head it landed on the filters — it now hangs off
the **head**, lines itself up under whichever button opened it, and always
clears the head onto the list. And picking a sort left the menu standing open
over a list it had just re-ordered — a sort is one choice, so the menu closes
behind it. Filters is a set, so that one stays open until you click away.

**Said out loud.**

- *The availability tabs no longer stretch.* They filled the row because they
  were told to; they are 376px of content now, not 735px of air.
- *Both heads come out at 83px*, one toolbar row each, with 4px to spare in the
  orders column at the default split — which is what makes the two columns
  behave alike. A test holds them to it.
- *Filters and Sort lost their words* to make that 4px. The tooltip names them,
  which is how the DS names an icon tool, but a word is always clearer than a
  glyph — if the orders column were wider they could carry one.

---

## The card states its load, and opens for the detail (round 12)

An order card is a table most of the time, and most of the time nobody needs
the table. So at rest the card ends in **one line** instead:

```
▸  3 products        Blend        5,700 gal
```

- **The count is the table's own rows**, so what the line says and what opening
  it shows are the same thing — a splash blend's constituents count as the
  products they are.
- **The total is the table's total**, printed by the same code.
- **A blend says so on the line.** Every place an order's products are listed
  has to carry that label (blends §3.10), and a summary is such a place.
- Opening swaps the line for the table **inside the same frame**, so the card
  changes its contents and not its shape. The caret moves to the Total row,
  which is where you shut it again.
- **One icon does the lot**, in the toolbar's right cluster beside the view
  switch: expand every order, or collapse every one. The glyph and the tooltip
  say which it will do next.
- **Everything starts collapsed.**

The cards drop from ~340px to 150px, so the column holds four or five orders
at a glance instead of one and a half. The horizontal view's lane heights know
the difference — a shut card is one line, an open one is a row per line the
table actually draws.

**Also.** The pop-out moved from the toolbar to the name line. It is a window
action, not a view tool, and the toolbar needed the 36px: with the new icon in
it, the orders row was wrapping again and the two column heads stopped matching.
They are both 95px now, one control row each, with 24px to spare.

---

## A planned order answers with its own rig (round 13)

A planned order already has a driver, and therefore a truck. Nobody else can
take it without releasing it first. So the question "which rig?" is already
answered, and thirty rows of fleet are thirty rows in the way of the answer.

Selecting a planned order now:

- **opens that driver's lane** — the truck, the compartments, the load and the
  whole day's route, with this order's stop marked as the one selected;
- **shows that rig and no other.** The column is pinned to it, whatever the
  availability tabs and the shift filter say, because those narrow a search and
  this is not a search any more;
- **carries no tick.** The checkbox gathers orders to drag onto a rig; a
  planned order is already on one.

Picking another planned order moves the column to that rig. Three things let
the fleet back: picking an unplanned order (any rig might take it), pressing an
availability tab, or typing in the search — each of them is the reader asking
the column a question of their own.

**Said out loud.**

- *The pin has no control of its own.* There is no "show all" button; the way
  out is to ask the column something, which is what a reader does next anyway.
  If it turns out to strand people, a chip on the driver head is the fix.
- *The counts on the availability tabs still describe the fleet*, not the one
  rig shown. They are what you would get if you pressed them, which is the
  useful reading.

---

## The Unified View's list head, on the driver column (round 14)

The orders column is untouched. The driver column is now headed by the units
the Unified View uses, in the DS list page's order:

```
Driver & truck 30                                          [↗]
All · Denver Hub ⟳ ⋯            + View                     [Export]   ← unit.view-row
[All·Available·Driving·On duty·Off duty] [🕐 All AM PM] [search] [Filters 1] [Group ▾]
Hub Denver Hub ×   Clear all                                          ← unit.chip-shelf
```

**unit.view-row.** All first, never "Default". Saved views after it, each with
a gray `RefreshCw` **update icon** while it has unsaved changes and a ⋯ menu
(Update view · Rename · Delete) that fades in on hover. `+ View` opens *Save
current view*; the box is empty with a **suggested name** read from what is
narrowing the list, and → or Tab takes the suggestion. Export is rightmost and
goes through a sheet that states the narrowing — never a silent export.

Each tab keeps its own unsaved changes: leaving a view parks them, coming back
finds it as it was left, and **pressing the tab you are on is the reset**. A
view stores the whole state — availability, shift, search, facets and the
grouping — and opens in it.

**unit.toolbar.** Left narrows, in the order somebody actually narrows: quick
filters (availability, shift), then the 320px search with its glyph and clear
X, then Filters, then Group by.

**unit.filter-panel.** 600px, the facets down a 200px menu with their ticked
counts, options to the right, and a footer that counts the rows **before** you
commit — ticks stage until Apply, and Esc discards them. Four facets: Hub ·
Truck class · Trailer · Planning. Clear All empties and applies at once.

**Group by** puts the lanes in headed sections — Hub · Truck class · Shift ·
Planning — with a count per section; pressing the same dimension again ungroups.

**unit.chip-shelf** appears only while something narrows the list, one removable
pill per value, with Clear all.

**Said out loud.**

- *Availability and shift stayed out as quick filters* rather than becoming
  facets. They are short, exhaustive and flipped many times a session, which is
  the DS's own test for a quick filter.
- *The head is 186px* — a view row, a toolbar that wraps its Filters and Group
  onto a second line at this column width, and a chip shelf. The orders column
  stays at 95px, which is what you asked for, so the two no longer match.
- *Hub and truck class move together in the sample fleet* — both are assigned
  off the same index, so filtering to one hub leaves one class. The facets are
  right; the data behind them is correlated. Decorrelating it needs more
  ship-tos per region, since the run builder reserves five per rig.
- *Views live for the session only.* The DS keeps them in localStorage per
  list; this is a prototype in one file.

---

## Nothing narrows from the row (round 15)

The driver column's control row is now **search and Filters, and nothing else**.

- **Available is a saved view**, not a tab — the one the planner opens on. Its
  state is the single facet `Availability: Has room`, and arriving at it still
  freezes the ordering so the rig you are loading does not slide out from under
  you.
- **Every other narrowing is a facet**: Availability · Duty · Shift · Hub ·
  Truck class · Trailer · Planning. The availability tabs and the AM/PM segment
  are gone from the row.
- **Group by is gone.** The lanes are a working surface, not a report.

`sp2SetDrvFilter()` and `sp2SetShift()` survive as the way to set those facets
in one call — the controls moved, the narrowings did not.

A bug fixed on the way: a wrapping flex box asks for its widest child, not the
sum, so the left cluster shrank to the search box's 320px and sent Filters onto
a second line. It takes the row's width now.

---

## Filters worth adding — for review

Built, and on the row before this round:

| Facet | Values | What it answers |
|---|---|---|
| Availability | Has room · Full | Can this rig take anything at all? |
| Duty | Driving · On duty · Off duty | Is the driver out, in, or off today? |
| Shift | AM · PM | Which half of the day is this rig working? |
| Hub | the five hubs | Which region's rigs am I planning? |
| Truck class | Bobtail · Tank wagon · Transport | Is the rig the right size for this order? |
| Trailer | Hitched · None | Is there pup capacity behind it? |
| Planning | Planned · Not started | Which rigs still have no day on them? |

**Proposed — none of these are built.**

| Facet | Values | What it answers | Worth it? |
|---|---|---|---|
| **Room left** | Empty · under ¼ · ¼–½ · over ½ | "I have a 2,000 gal order — who can take it whole?" Availability says yes/no; this says how much. | **Yes** |
| **Compartments free** | 0 · 1 · 2 · 3+ | One product cannot share a compartment, so free gallons are not placeable gallons. This is the number that decides whether a NEW product can go on. | **Yes** |
| **Product on board** | UNL87 · CLR DSL · … | Topping up a compartment needs no empty one. "Who already has CLR DSL?" is the fastest way to place a diesel order. | **Yes** |
| **Hours left** | over 4h · 2–4h · under 2h · out | The binding Samsara clock. A rig with room is no use if the driver cannot legally finish the run. | **Yes** |
| **Run risk** | misses a window · ends past the shift · clean | The exceptions list — the rigs that need a decision today. Pairs with Outside on the orders side. | **Yes** |
| **Shift state** | not started · mid-shift · ended | A yard rig not yet started is the one to load first; one whose shift ended cannot take anything today. | Maybe |
| **Stops planned** | none · 1–3 · 4–5 | Find the under-used rigs against the 3–4 a shift the field reports. | Maybe |
| **Line of service** | Tank wagon · Transport · Lubes & packaged · Propane | The packing rules change per line — splitting, one-full-compartment, warehouse loading. | **Needs the data model first** — trucks carry no line of service yet; truck class is standing in for it |
| **Region / state** | CO · AZ · OR · FL · CA | Redundant while a hub serves exactly one state, which is how the sample data is built. | Skip |
| **Meter rate** | under 300 gpm · 300–500 · over 500 | Dispensing is gallons ÷ meter, and a slow meter on a big drop is what pushes a run past the shift. Too thin to filter on by itself. | Skip |

The first five are the ones a dispatcher asks while planning. Say which you
want and they go in behind Filters.

---

## The five filters, built (round 16)

Added behind Filters, in the order a dispatcher reaches for them:

| Facet | Values | Why |
|---|---|---|
| **Room left** | Empty · Over half · Quarter to half · Under a quarter · None | Availability says whether; this says how much. |
| **Compartments free** | None · 1 · 2 · 3 or more | One product cannot share a compartment, so free gallons are not placeable gallons. |
| **Product on board** | the products carried, or Nothing | Topping up needs no empty compartment. A rig answers with a LIST, and a tick matches if any of them is on it. |
| **Hours left** | Over 4h · 2–4h · Under 2h · Out | The binding Samsara clock. Room is no use if the driver cannot finish. |
| **Run risk** | Misses a window · Ends past the shift · Clean · Not planned | The exceptions. A run can both miss a window and finish late, so this one is a list too. |

Facets can now answer with a list, not just a value — `sp2FacetMatch` takes an
overlap where it gets an array.

**A contradiction fixed on the way.** Availability read *Has room / Full*, but
`sp2Avail` also excludes off-duty drivers — so ten rigs that are completely
empty read as "Full" while Room left called them Empty. The values are now
**Available / Not available**, which is what the test actually asks: can this
rig take work, on duty and with space. How much space is the facet underneath.

Not built, and why:

- **Shift state** and **Stops planned** — useful, not asked for yet.
- **Line of service** — the one worth most, since the packing rules change per
  line. Trucks carry no line of service in the model; truck class stands in.
- **Region / state** and **Meter rate** — redundant and too thin.

---

## The environment's servers (round 16)

`FP DS 2026/.claude/launch.json` now lists three, down from five:

| Kept | What it runs |
|---|---|
| `unified-view` | `dev:unified` — the Unified View prototype |
| `service-work` | `dev:service` — the Unified View locked to Service Work (`SERVICE=1 vite`; the script was added to `FP-DS-2026/package.json`, which only had `build:service`) |
| `shift-planner` | the static server on 4810 that serves the planner prototypes |

Removed: `fp-ds-gallery`, `customer-portal`, `design-reference`.

**Pricing has no server to keep.** It is not an entry point — there is no
`PRICING` flag in `vite.config.ts` and no pricing module; it is the
`pricing-handoff` **branch** of FP-DS-2026, which runs as the Unified View once
checked out. Wiring a launch entry would mean switching branches on start,
which is not something a server config should do.

The copy inside `FP-DS-2026/.claude/launch.json` still lists all five. It is a
tracked file in that repo with its own push and sync drill, so it was left
alone.

---

## Cross-checked against the design system (round 17)

Checked the driver column's head against `unit.view-row`, `unit.toolbar`,
`unit.filter-panel`, `unit.chip-shelf`, `template.list-page`, UX-36, UX-167 and
IX-12.

**Three real deviations, all fixed.**

1. **The chip shelf had the wrong anatomy.** I built one chip per *value* with
   the label in bold. The unit is one chip per **facet**: one value reads
   `Label: value ✕`; several collapse to `Label` + a count bubble + ✕, with a
   hover card listing each value and its own ✕. The label is muted and the
   value is ink, and the pill is 28px. Rebuilt.
2. **"Clear All" and "Apply Filters" carried capitals.** `unit.filter-panel`
   and IX-12 spell them that way, but **UX-167** (2026-11-13, later, and
   eval-enforced by `copy-case`) says sentence case for every button. Later
   wins: **Clear all** and **Apply filters**. *The DS contradicts itself here —
   worth settling in the DS rather than per prototype.*
3. **Two facets disagreed about the same rigs.** Availability read *Has room /
   Full* while `sp2Avail` also excludes off-duty drivers, so ten rigs that are
   completely empty read "Full" under one facet and "Empty" under another. The
   values are now **Available / Not available**.

**Already right:** All first and never "Default"; no preset view tabs; the gray
`RefreshCw` update icon on a changed view; ⋯ with Update view · Rename ·
Delete; the suggested view name with → / Tab, and Save with an empty box taking
it; Export rightmost and always through a sheet; each tab keeping its own
unsaved changes and the tab you are on being its reset; one control row, left
narrows and right presents; the 320px search with its glyph and clear X;
Filters carrying its applied count; the 600px panel with a 200px facet menu,
ticks that stage until Apply, Esc discarding them, a live "N results" on the
left and Clear all beside Apply on the right; the shelf only while something is
applied, with Clear all directly after the last chip.

**Deviations kept, and why:**

- The orders column's display switch is two icon tools on the chip fill, not
  the DS's bordered segment (2026-10-23). You asked for that column untouched.
- No per-facet search in the panel. The DS marks facets `searchable`; the
  longest list here is eight products.
- No Create CTA on the view row — rule 8, no create handler means no button.
  Drivers are not created from the planner.
- Views live for the session. The DS keeps them in localStorage per list; this
  is one HTML file.
- Recent history in the filter panel is not built.

---

## The filters, regrouped (round 17)

The panel's left menu now lists **groups**, and each group's dimensions are
headed sections inside its options pane — the DS's own `sections`, used for
what a dispatcher actually asks about a rig:

| Group | Dimensions |
|---|---|
| **Driver & shift** | Availability · Duty · Shift |
| **Location** | Hub |
| **Truck & trailer** | Truck · Trailer |
| **Load** | Room left · Compartments free · Product on board |
| **Planning** | Planning · Hours left · Run risk |

The **dimension** is still the DS facet: ticks inside one are OR, every
dimension with ticks must match, and the chip says the dimension, not the
group. The group is a menu heading, not a filter.

**On leave** joins Duty. It is a word, not a fourth state — everything that
asks whether a rig can work today already answers no for off duty, and leave is
the same answer. Three of the ten off-duty drivers are on leave.

---

## Six groups, the rigs themselves, and a capacity slider (round 18)

**Driver and shift are their own groups.** They were one, and they are two
questions: who is on, and when are they on.

| Group | Dimensions |
|---|---|
| **Driver** | Availability · Duty |
| **Shift** | Band (AM/PM) · Shift window · Hours left |
| **Location** | Hub |
| **Truck & trailer** | Truck · Class · Trailer |
| **Capacity** | Room left (slider) · Compartments free · Takes product |
| **Planning** | Planning · Run risk |

Hours left moved under Shift — it is a fact about the driver's clock, not about
the plan.

**The rigs list themselves.** Truck and Trailer no longer offer class names;
they offer the actual rigs, each saying what it is on a second line:

```
☐  BT-4          ☐  TR-410
   Bobtail · 3 compartments · 2,800 gal      Tandem pup · 3 compartments · 5,000 gal
```

Thirty trucks is more than you can scan, so that facet is **searchable** — the
DS's per-facet search field, which matches the name and the description, so a
rig is found by "transport" or by "10,500" as well as by its number.

**Capacity is a range you slide**, not a set of buckets: two thumbs over
0–17,500 gal of room left, reading out as you drag. At its full width it is not
a filter, so it takes itself off rather than sitting on the shelf saying
"0–17,500". The chip reads `Room left: 2,000–8,000 gal`.

**Takes product** replaces "Product on board", because the useful question is
not what a rig is carrying but what it could take: a product it already has
with room left in that compartment, or **anything at all if a compartment is
empty**. Tick Kerosene and only the rigs that can actually place it remain.

**Said out loud.**

- *A facet can now be a range.* It is held as one value, `"2000-8000"`, so the
  chips, the saved views and the suggested name all keep working unchanged.
- *"Compatible" means placeable, not permitted.* The model has no rule about
  which products a truck may legally carry — every compartment takes anything —
  so a rig with an empty compartment takes all eight products. If some trucks
  cannot carry some products, that rule has to exist in the data first.
- *Class stayed* beside Truck. The thirty rigs answer "which one"; the class
  answers "what size", which is the coarser cut you usually want first.

---

## V1 archived, and V2 is the one that ships (round 19)

`prototypes/archive/` now holds the planners that came before:

| File | Was |
|---|---|
| `shift-planner-v1.html` | the design V2 replaced |
| `shift-planner-v0.html` | the earliest planner — orders grouped into load orders by driver |

Both still open and run on their own, and the smoke suite keeps their checks
(every branch guarded by `!V2`), so an archived file can be opened and tested
without reviving it. Nothing builds them.

**And the combined file now carries V2.** This was the standing Pending every
round — "V2 is not in `fleetpanda.html`" — and the reason given was wrong. The
merge renames the **18 globals that collide between screens**; V2's are all
`sp2`-prefixed and collide with nothing, and its CSS is scoped per screen like
everything else. Pointing `merge.py` at `shift-planner-ui2.html` was the whole
job.

The bundle is 515 KB (from 377) and runs **89 of 89**: create-order 16,
load-order 10, shift planner 63.

---

## One head for the whole planner (round 20)

The filter unit came out of both columns and went above them. There is one of
it now, because a preset like *"available orders and drivers"* narrows the
whole planner, not one half of it.

```
Shift Planner V2                                     ‹ Thu 19 Nov 2026 › Today
─────────────────────────────────────────────────────────────────────────────
All · Available orders and drivers        + View                      [Export]
[search orders, ship-tos, drivers or trucks]   [Filters 2]
─────────────────────────────────────────────────────────────────────────────
Orders 54          [sort][⇕][≡ ⋮][↗] │ Driver & truck 20                  [↗]
Status: Unplanned ✕  Clear all        │ Availability: Available ✕  Clear all
─────────────────────────────────────────────────────────────────────────────
```

- **Every facet knows its column.** The panel's menu runs Orders first, then
  the six rig groups. An Orders group counts orders in its footer ("54
  orders"), a rig group counts rigs.
- **The chips land in the column they narrow**, right under its name, and each
  shelf's *Clear all* clears only that column.
- **The search runs over both** — an order answers to its number, its ship-to
  and its address; a rig to its driver, truck and hub.
- **A preset is a narrowing of the whole planner.** The one the planner opens
  on is `Available orders and drivers` = Status *Unplanned* + Availability
  *Available*. Pressing All widens both columns at once; pressing the preset
  brings both back.
- **Each column keeps how it shows itself**, not what it shows: the orders
  column still has Sort, expand-all, the timeline switch and pop-out; the rigs
  column has its pop-out.

The status quick filters and the Blend toggle became facets (`ostatus`,
`oblend`). `sp2SetQuick()` and `sp2ToggleBlend()` stay as the way to set them
in one call — the controls moved, the narrowings did not.

**Said out loud.**

- *The per-value counts left the row with the quick filters.* They are in the
  panel now, against the values they count, which is where the DS puts them.
- *The rigs column's head is now just a name and a pop-out.* That is what is
  left once filtering is common — it will fill up again when you add to it.

---

## The orders column draws, the head narrows (round 21)

The orders column's head is down to three things: **the timeline switch, the
expand-all, and its chips.** Everything that narrows or orders a list is in the
common head.

- **Sort went up** beside Filters. It orders a list, which is the head's job
  now; the column is left with how it draws itself.
- **The pop-out came off the orders column.** The rigs column still has one.

**A preset speaks for itself.** While one is showing unchanged, neither column
puts chips up — the tab already says what is on, and a row of chips repeating
it is the same fact twice. The moment the narrowing stops matching the preset —
because you applied a filter yourself, on top of it or from All — the chips
come back, and they show the **whole** applied set, not just what you changed.
Putting the preset back takes them away again.

**Said out loud.**

- *Sort sits in a common head but only orders the orders column.* There is
  nothing to sort on the rigs side yet, so its tooltip says "Sort orders".
- *The two columns' heads are no longer alike* — one carries display tools, the
  other a pop-out. That followed from the instruction, not from a rule.

---

## Two tabs in the panel, one row in the head (round 22)

**The filter panel is two tabs**, because a tick narrows one list or the other
and the reader should never have to work out which:

```
┌ Orders 1 │ Drivers and trucks 1 ───────────────────────────┐
│ Order 1  │ ☑ Unplanned                                54   │
│ Products │ ☐ Planned                                  45   │
│          │ ☐ Outside                                   3   │
├──────────┴──────────────────────────────────────────────── │
│ 54 orders                        Clear all   Apply filters │
└────────────────────────────────────────────────────────────┘
```

Each tab carries a count of how many of its own dimensions are ticked, lists
only its own groups in the menu, and counts its own list in the footer —
"54 orders" under Orders, "20 rigs" under Drivers and trucks. The order
dimensions were split into two groups, **Order** (Status) and **Products**
(Blend), so the menu has something to list and there is somewhere obvious to
put the order filters that come next.

**The head is one row.** Search, Sort and Filters moved onto the right of the
presets row:

```
All · Available orders and drivers · + View    [search] [⇅] [Filters 2]
```

**Export is gone**, and its handler with it.

The head went from 180px to **37px** — the whole saving goes to the lanes.

**Said out loud.**

- *A tab is not a filter.* Switching tabs shows a different set of dimensions;
  it does not narrow anything by itself, and the ticks on the other tab stay
  staged while you are away from it.
- *Export was the only way the DS's view row offered to get data out.* It is
  not in the way of anything now, but the rule it obeyed — never export
  silently — goes with it.

---

## The head, settled (round 23)

```
All · Available orders and drivers · + View
[search]  [Filters 2]  [⇅]                        ‹  Thu 19 Nov 2026  ›  Today
──────────────────────────────────────────────────────────────────────────────
Orders 54                      [⇕][≡ ⋮] │ Driver & truck 20              [↗]
```

- **Search, Filters and Sort went back to their own row** under the presets.
- **Sort comes after Filters** — you narrow a list before you order it.
- **The date control joined that row, at the right.** What narrows and orders
  is on the left; what day you are looking at is on the right.
- **The planner's own header is gone** — title, V2 badge and all. The date was
  the only thing in it that did anything, and it has a better home.

The whole head is 94px: the presets row, the control row, and nothing else.
The page now opens straight onto the planner.

**Said out loud.**

- *The V2 badge went with the header.* The browser tab still reads "Shift
  Planner V2" and the file is still `shift-planner-ui2.html`, but nothing on
  the screen says which version you are looking at.

---

## Outlines, and a divider instead of a card (round 24)

**Every icon tool carries its own box now** — an outline and a surface — so it
reads as a control at rest rather than only when you hover it. The two timeline
icons are **one bordered pill of two segments** with the live view filled grey,
which is the DS's own shape for a display switch (2026-10-23). Expand-all sits
beside it in a box of its own.

**The products are a section of the order card, not a card inside it.** The
inner rim is gone; a single hairline divides the head from the products, and
the table runs to the card's edges — which the card's own radius and
`overflow:hidden` round off. Collapsed, the summary line sits under the same
rule. Expanding and collapsing are unchanged.

```
┌─────────────────────────────────┐   ┌─────────────────────────────────┐
│ ☐ D-5157100  D      Unplanned › │   │ ☐ D-5157076  D      Unplanned › │
│ 📍 Aguilar and Sons — Tampa HQ  │   │ 📍 Valley Co-op — Silo Row      │
│ 🕐 5:00 AM – 7:00 AM            │   │ 🕐 5:17 AM – 8:17 AM            │
├─────────────────────────────────┤   ├─────────────────────────────────┤
│ Product   Blend   Qty    Type   │   │ ›  1 product         9,000 gal  │
│ UNL87     E10·90% 3,150  gal    │   └─────────────────────────────────┘
│ …                               │
│ ⌄ Total           5,700 gal     │
└─────────────────────────────────┘
```

**Said out loud.**

- *The table lost its own rounded corners* and now takes the card's. At the
  card's bottom that reads as intended; at the divider it is a straight rule,
  which is what a divider should be.

---

## Three fixes (round 25)

**Expand-all moved right** of the timeline switch: `[↔│↕] [⤢]`.

**The band over the lanes is gone** — "Driver · availability | All shifts | 45
planned · 54 unplanned". The column already names itself, the count sits beside
the name, and the chips say what is narrowing it; the band was all three again
in small capitals.

**The compartment table was cropping its own head.** It had 300px and four
columns of 40 / 1fr / 76 / 66, which left the product name about 118px and the
word "Comp" short of its box. Now:

| | Was | Is |
|---|---|---|
| Band width | 300px | **348px** |
| Comp | 40px | **46px** — its head fits |
| Product | the rest (~118px) | the rest (~194px) |
| Gallons | 76px | **62px** |
| Full → **TM** | 66px | **46px** — the tank monitor, named as it is elsewhere |

The drawing beside it takes what is left (269px) and redraws itself to the
column, so the rig moved right rather than shrinking the table. Nothing in the
open lane clips.

---

## A constituent carries its share, not the blend's name (round 26)

The Blend ratio column read `E10 · 90%` on the UNL87 row and `E10 · 10%` on the
Ethanol row. **That was wrong.** UNL87 is not an E10 — it is one of the two
products an E10 is made *from*. Naming a constituent after the blend says the
truck is carrying E10 in that compartment, which is the thing splash blending
is not.

The cell now carries **the share alone**: `90%`, `10%`. The bracket down the
left already says which rows go together, and the column head is **Ratio**.
Hovering a row says the true thing — *"Blended with Ethanol · 90 : 10"*.

The order sheet's "What the truck carries" table had the same mislabel in its
first column; it carries the share now too. The blend's name stays where it
belongs: on the **ordered** line, which is what the customer actually bought.

A two-blend order reads without ambiguity on the brackets alone:

```
Product    Ratio   Quantity
● UNL87   ⌐ 90%     1,800
● Ethanol ⌙ 10%       200
● UNL87   ⌐ 30%       600
● Ethanol ⌙ 70%     1,400
● UNL93     —         400
```

The column lost 28px with the name — the product name took them.

---

## Round 27 — the filters say what a dispatcher actually asks

Seven changes, all inside the one head's **Filters** panel.

### Orders

**Products was one option.** It said "Carrying a blend" and nothing else, which
is not a product filter — it is a flag. The catalogue behind the planner was
six products wide, so there was nothing else to list.

The fleet's bulk list is now **25 straight products** — gasoline by grade,
diesel clear, dyed, premium, seasonal and marine, the two ULSD cuts, DEF,
kerosene, heating oil, the aviation pair, and the two blend components a
terminal also racks on their own — plus the **five blends**. Thirty options,
searchable, each counted against the day's orders. Every one of the thirty is
on an order today; nothing in the list is a dead control.

No ratio appears anywhere in the list. A blend's ratio is decided when the
order is written, not when the list is narrowed. "Carrying a blend" survives as
its own dimension underneath, headed **Blended**, because "show me every blend"
is still one tick rather than five.

**Customer and ship-to are two filters, not one.** A ship-to is already named
`Customer — Site`, so the customer is the part before the dash and the two
lists can never fall out of step. Ship-to carries its address on the second
line.

### Drivers and trucks

| Was | Is | Why |
|---|---|---|
| Duty | **Hours of service (HOS)** | What the clock is actually called |
| Location | **Hubs** | A hub is the only location a rig has |
| Capacity | **Truck capacity** | It is the truck's room, not the order's |
| Planning | *(gone)* | — |

**Truck and trailer became one list.** Two facets asked the same question
twice: a rig is a truck and whatever is hitched behind it, and a dispatcher
looking for *TR-410* does not first decide which of the two boxes it lives in.

One list now holds every unit by its number, each wearing a **Truck** or
**Trailer** pill and saying what it holds underneath — `Bobtail · 3
compartments · 2,800 gal`. Above it, a segment: **All · Trucks · Trailers**,
opening on All. Below that, a search box that says it takes a number.

The segment is a narrowing of the *options*, not a filter: moving it ticks
nothing and Apply is unaffected.

### Cost

64 steps green at 1512×950, no console errors, nothing clipped.

---

## Round 28 — the open lane says what it is about to do

### Half each

The band under a driver's head was **348px of table and whatever was left**
for the drawing — 348 / 554 at 1512px, so the table was cramped while the
drawing had room to spare. The two say the same thing two ways; neither
outranks the other.

Both halves are `flex:1 1 0` now. The ratio is fixed at 50/50 and the widths
follow the screen: 451 / 451 at 1512, 243 / 243 at 1280.

The table's fixed columns gave 6px back to the product name so that
`PREM DSL` still fits at the narrow end — Comp 46, Gallons 58, TM 46, 7px
gutters.

### "Fill the rest" said nothing

The strip under the drawing is the orders that would fit on this rig. "Fill
the rest" names no part of the truck. The heading now names the compartments
it is talking about, and it reads the rig to say which:

| The rig has | The heading says |
|---|---|
| Empty compartments only | Fill the empty compartments |
| Part-filled only | Fill the part-filled compartments |
| Both | Fill the empty and part-filled compartments |

The distinction is not decorative: an empty compartment takes anything, a
part-filled one only takes more of what is already in it.

### The Add button says where the fuel goes

Each row carried `→ 48%`, which is where the *rig* lands. Standing beside a
button that loads the order, it read as a property of the order.

The row now carries both, stacked:

```
Into C1 and C3
Rig at 88%          [ Add ]
```

Four or more and it says `Into 4 compartments`. The hover spells it out —
*"Goes into compartment 1 and compartment 3. The rig ends at 88% full."*

The compartments are not a guess. `sp2WouldFill()` is a dry run of the packer
itself — the same two passes (top off the same product, then take an empty
cell) on a copy of the cells — so what the row promises is what Add does. The
smoke suite adds an order and checks the compartments that actually grew
against the ones the row named.

### Cost

64 steps green at 1512×950, nothing clipped at 1512 or 1280.

---

## Round 29 — one expand-and-collapse pair, on the column tool

The orders column's expand-all tool sat on a pair of diagonal box arrows — the
"open this wider" sign, not "show me the lines". It acts on every card's
product table at once, so it should draw the lines it is acting on.

It now uses the pair Pavan supplied, where **the icon draws what the press will
leave behind:**

| State | Press does | Icon |
|---|---|---|
| Everything shut | opens every card | three list lines, chevrons pushing **apart** |
| Anything open | shuts every card | one list line, chevrons coming **together** |

Each list line is an outlined bullet and a rounded bar, as in the reference.
The reference's arrows are chevrons here — a head with no shaft, which is the
direction without the weight, and the same chevron the cards use.
`sp2ListRow(y)` draws one, so the two icons are the same part repeated three
times and once — they cannot drift apart.

**The cards keep their chevron.** It was tried there and taken back out: a
14px control inside a card is read at a glance, and a chevron is the fastest
"there is more" there is. The drawn pair earns its space on the column tool,
where it is a deliberate act on the whole list; inside a card it is detail
nobody reads. The smoke suite asserts both — list lines on the tool, no
circles in the card's caret.

### Cost

64 steps green at 1512×950, nothing clipped.

---

## Round 30 — the rack, and what a suggestion actually costs

### One heading

"Fill the empty and part-filled compartments" was precise and unreadable, and
it changed under the reader as the rig filled. One statement now, true of both:

> **Fill the compartments with room left**

### The truck does not deliver out of the yard

The suggestion row said `2.8 mi · 7 min`, measured hub → ship-to. That is not
how a day runs. A truck leaves the hub **empty**, drives to the terminal its
hub loads at, racks the load, and only then starts delivering. Miles from the
yard describe a trip nobody makes.

The planner now carries the rack:

| Hub | Loads at | Out of the yard |
|---|---|---|
| Denver | Commerce City rack | 12.4 mi |
| Phoenix | Phoenix rack | 9.8 mi |
| Portland | Willbridge rack | 7.6 mi |
| Tampa | Port Tampa rack | 11.2 mi |
| San Jose | San Jose rack | 14.5 mi |

A run now begins `shift start + drive to the rack + load`, and the first leg is
**rack → first stop**, not hub → first stop. `sp2RunEnd` still drives home to
the hub.

The windows the day is built with moved with it: they are laid out from the
moment the truck **leaves the rack**, not from the start of the shift.
Without that every run in the fleet read an hour late. One bucket's window span
was tightened to 105 minutes so the day still carries a run that misses — the
day reads 35 in window, 7 waiting, 3 late, 6 runs ending past the shift.

### The row shows its working

```
5,300 gal · 12:07 PM–2:07 PM · 23.2 mi from the rack · 2h 43m driving ⓘ
```

- **the miles** are the rack to this ship-to — the leg that actually gets the
  fuel there
- **the time** is everything driven to reach it: hub → rack → each stop ahead
  of it in window order → this one. Loading and time on site are the shift's,
  not the distance's.

Hovering ⓘ opens the arithmetic — every leg with its miles, the total against
the truck's own mph, and which stop of the run this becomes:

```
HOW THIS IS WORKED OUT
Denver Hub → Commerce City rack                12.4 mi
Commerce City rack → Arapahoe Schools — …      23.2 mi
Arapahoe Schools — … → Morris Group — …         3.2 mi
…
67.9 mi at 25 mph                               2h 43m

Stop 5 of 5 once this is on. The miles shown are the rack to
Arapahoe Schools — Bus Depot; the time is everything driven to
reach it, loading and time on site aside.
```

The smoke suite adds the legs up and checks they make the stated total.

### Delivery window is a filter

Under Orders, four bands — before 8 AM, 8 AM–12 PM, 12 PM–4 PM, after 4 PM. A
window that straddles two answers with **both**, so "show me the afternoon"
finds a window that runs into it rather than only one that opens in it.

### Cost

64 steps green at 1512×950, nothing clipped.

---

## Round 31 — a hover card you can reach

The shift card behind *"starts in 30m"* could not be got to. The card sat
`top:100% + 4px`, and those four pixels were dead ground: the moment the
pointer left the text, `.sp2-hv:hover` went false and the card closed before
the pointer arrived. The card was reachable only by luck.

Two things fix it, and they are now the house rule for every hover card in the
planner:

**A bridge.** Each card carries a transparent `::before` that reaches back over
the gap to the trigger. It belongs to the card, so crossing it keeps the card
hovered — the pointer never crosses nothing.

**A held-open window.** `display` cannot be delayed, so the cards are hidden
with `visibility` instead:

```css
.sp2-hv-card{visibility:hidden;opacity:0;
  transition:opacity .12s linear, visibility 0s linear .45s;}
.sp2-hv:hover .sp2-hv-card,.sp2-hv-card:hover{visibility:visible;opacity:1;
  transition:opacity .12s linear;}
```

The card stays hit-testable for **.45s** after the pointer leaves — long
enough to land on it from any direction, short enough never to be in the way.
Move somewhere else and it goes, which is what Pavan asked for: it should
survive the trip towards it, not outstay it.

Applied to all three: the driver's shift card (`.sp2-hv-card`), a filter chip's
values (`.sp2-chipf-card`), and the working behind a suggestion's miles
(`.sp2-why-card`). The plain address tooltip is left alone — there is nothing
in it to reach for.

Measured: visible on the trigger, visible mid-gap, visible and `:hover` on the
card itself, hidden 700ms after the pointer leaves.

### Cost

64 steps green at 1512×950, nothing clipped.

---

## Round 32 — three filters out of the Order drawer

Customer, ship-to and delivery window were sections inside the **Order** group,
behind Status. A dimension you have to go looking for is a dimension nobody
uses: the menu is the index, and anything not in it is hidden.

The Orders tab's menu is five entries now, each holding exactly one filter:

```
Order              Status
Products           Product · Blended
Customers          Customer      (searchable)
Ship-tos           Ship-to       (searchable, address on the second line)
Delivery window    four bands
```

A group with one filter draws no section heading, so each of the three opens
straight onto its own list — one click from Filters instead of a click and a
scroll.

### Cost

64 steps green at 1512×950, nothing clipped.

---

## Round 33 — the tick that was six characters

The sort menu read `✓⟋Time`. The tick was not a tick: the markup said
`<span class="sp2-tick">✓</span>`, and **HTML has no `\u` escape**. Six
literal characters were sitting in a box sized `width:14px` for one glyph, so
they spilled over the label beside them. A `title` attribute carried
`driver’s` the same way.

The cause is mine and mechanical: that popup's static HTML was written through
a Python heredoc, where `✓` IS an escape, and the escapes went into the
markup unchanged. It has been wrong since the sort moved into the head, because
nobody opened the menu after writing it — including me.

Four fixed, to the characters themselves. And the smoke sweep now refuses the
whole class: any `\uXXXX` left in rendered text, or in a `title`,
`aria-label` or `placeholder`, is reported as layout damage — `script` and
`style` excluded, since source legitimately contains them.

Logged as **M-055**.

### Cost

64 steps green at 1512×950, nothing clipped.

## Round 34 — the line is the switch

The chevron is gone from the order card. The product line itself — "3 products
· 5,700 gal" — is the control, and clicking it opens the table, clicking it
again shuts it.

The thing Pavan asked to be fixed was the hit area. Before, a shut card gave
the whole 44px line to click, and an open card gave a 13px chevron buried in
the table's Total row: the target shrank to a twentieth of itself the moment
you used it, and moved. Now it is one button that does not move. The line
stays in the same slot, at the same width and the same height, whether the
products are showing or not — measured at top 98.4px, left 3px, 272.5×44 in
both states — so a second click lands where the first one did without the
cursor travelling.

The table's **Total** foot row went with the chevron. It had carried the same
figures as the line directly above it, so keeping both would have printed the
order's total twice in one card. The line is the total now, and the table is
header plus rows.

### Cost

64 steps green at 1512×950. The step that drives the card now measures the
button's box in both states and fails if it shifts or resizes by more than a
pixel, so the hit area cannot drift back. The clip check is clean with all 55
cards open.

## Round 34a — the wash turns the corner

The hover on the product line ran to square corners inside a card with a 10px
radius, so the bottom of the wash cut across the card's own curve. Shut, that
line is the card's last band, so it now carries the bottom corners itself:
7px, which is the card's 9px inner curve less the 2px the band sits inside it.

Open, it goes square again — the table is the card's bottom edge then, and a
curve in the middle of a card would be a corner with nothing behind it.

### Cost

64 steps green at 1512×950. The suite now reads the radii in both states.

## Round 35 — the two columns match, and nothing is emptied by accident

**Both tools, both columns.** Orders had the expand-all and no way out to its
own window; Driver & truck had the window and no expand-all. Each now carries
both. A lane at rest is its driver and its rig — the two head rows — and the
press shuts or opens everything under them: the shift, the route, the load,
the stops. Lanes start open, so the first press collapses; 27 rigs read as a
list at 68px a row instead of 150.

**Unload.** It was there on a rig with nothing in it, offering to empty an
empty truck. It only exists once something is loaded, it says **Unload all**,
and it asks: the dialog names the gallons coming out and says the orders stay
planned, so the load can be built again.

**The tank monitor** read left to right in a 46px column, which left the bar a
stub and the number against the card's edge. It reads top-down now: the bar
across the whole column, the percentage under it in smaller text. The column
took 22px from the product name and keeps 12px of its own on the right, where
every other cell makes do with 7px.

**Over capacity.** The card offered to *cut an order by 1,600 gal* — a promise
to a customer quietly rewritten in the planner. It lists them instead: every
order past the line, its number, the gallons it adds, and a remove on the
right that names itself when reached for. An order comes off whole. The cut
is gone from the code, not just the screen.

**The route says where it breaks.** The run fills the rig stop by stop, so
there is a stop where it stops fitting. A red line sits there — between the
last stop that fits and the first that does not — reading "Tank capacity
exceeded. Remove orders." When the breach is further down than a shut lane
shows, the line goes under the "+N more".

### Cost

67 steps green at 1512×950, archived V1 52, merged bundle 93. The suite reads
the line's position against the running total, so it cannot drift off the stop
that causes it, and it fails if the cut ever comes back.

## Round 36 — point to point

**The route lost its boxes.** Every stop was a rounded panel that filled on
hover and gained a ring when picked — a list of cards drawn over a line that
was already doing the work. The dot and the thread between them carry the run
now. Hovering underlines where it is going; the stop that is picked fills its
own point rather than drawing a box around itself.

**A stop can be dropped from the stop.** Each row carries a remove that waits
at zero opacity until the row is hovered — it holds its 20px either way, so
nothing shifts when it appears. The row became a `div` with `role="button"`,
because a button cannot hold a button.

**The order pills at the foot of the day card are gone.** They listed the same
stops as the route, with the same remove, two cards apart. What is left is the
one thing they said that the route cannot: "No orders planned — drag one
here", on a selected lane with nothing on it, which is the only cue for where
to drop an order.

**The over-capacity readings stand side by side.** Each is a short line — a
number and its gallons — and a column of them was a column of white space.
They wrap, and the one being reached for grows in place as "Remove order"
slides out.

### Cost

68 steps green at 1512×950, archived V1 52, merged bundle 94. The new step
reads the computed fill, shadow and radius of every stop, so the boxes cannot
come back quietly, and checks the remove is hidden until the row is hovered.

## Round 37 — the chips are back, and they say how well they fit

The order chips are back at the foot of the day card, and the card now splits
the orders in two: **what fits is a chip outside the banner, what is over
capacity is a reading inside it.** Both are pills, so they read as one family
at two temperatures. The fit is stated only outside — inside the banner the
question is not how well an order fits but that it does not.

**Fit** is the order against the rig, on its own: pack it into the empty
compartments the way the real packer would, then ask how much of the
compartments it took up it actually fills. 100% is an order that leaves no air
in the tanks it uses; 48% is one that half-fills a compartment. It is a
property of the order and the rig, not of what else is loaded, so it does not
move as the day is built.

**Best fit** is the top fit on that rig and anything within two points of it —
a tie, not a band. Read against the other orders on the same rig, because a
6,000 gal wagon and a 16,000 gal transport are both on screen and absolute
thresholds would mark one and never the other. A lane of four usually lights
one or two. The chip is tinted violet with a violet rim, the way every
highlight in the system is, and states its own number either way.

Two things the suite would not have caught:

- `--accent-violet` **is not declared in this screen.** The first tint silently
  resolved to nothing and took the whole `color-mix` with it — the chip had no
  fill and no rim and still passed a test comparing it to its neighbours. The
  token carries its own fallback now, as the view-rail dot already did, and the
  step fails if the tint does not resolve.
- **The contrast sweep could not read `oklab()`**, which is what `color-mix()`
  computes to. A tinted chip was a layer it skipped, so violet was measured
  against the white page rather than its own fill. It parses oklab now. The
  reading on the chip was 3.7:1 at `#7c5cff`; it is taken down the same hue to
  5.6:1.

### Cost

69 steps green at 1512×950, archived V1 52, merged bundle 95. Nothing clipped.

## Round 38 — one chip in the banner, and a refusal that reads like one

**Two kinds of chip in the red banner.** The removable order readings, and a
`Drop D-5157062 (2,050 gal) and take D-5157066 (550 gal)` button that looked
like a third reading and did something else entirely. The banner is one kind of
chip now: a reading you can take off. The swap went with it — `sp2SwapOrder`
is gone from the code, and `sp2Overload` no longer works out a drop candidate
or a replacement, because nothing asks it to.

**"I added D-5157076, 9,000 gal, and nothing happened."** It did happen, and
the planner all but hid it. D-5157076 is 9,000 gal of Diesel DEF; BT-4 is a
2,800 gal wagon whose three compartments all held other products. The packer
needs an *empty* compartment for a new product — room inside an occupied one is
only usable by the same product — so **nothing was loaded**: the compartment
table did not move, which is the thing a dispatcher is looking at. The order
was still planned on the rig, which is deliberate (that is how a day is planned
past capacity and a trailer found afterwards), so it also left the orders
column. The only sign was a toast that read

> D-5157076 on BT-4 — Diesel DEF 9,000 gal would not fit; hitch a trailer

opening with the order and the truck like a receipt, on the success styling,
gone in 2.6 seconds.

Now a refusal is built as a refusal: the failed colour on its edge, two lines,
and 5.2 seconds.

> Nothing could be loaded: Diesel DEF 9,000 gal has nowhere to go in BT-4
> (2,800 gal).
> D-5157076 is on the rig with empty tanks — hitch a trailer or take an order
> off.

The partial case says what went in before what did not. The Add button in the
suggestion row took the same path and could say "loaded onto BT-4 · 0 gal"; it
now says the same thing as the drop.

### Cost

70 steps green at 1512×950, archived V1 52, merged bundle 96. The new step
drops the biggest unplanned order onto the smallest rig whose compartments are
all spoken for, and fails if the tanks move, if nothing is said, if the line
reads "loaded onto", or if it is not styled as a warning.

## Round 39 — split order

**The banner says two numbers.** It was narrating the arithmetic — "11,050 gal
planned onto 2,800 gal of rig — over by 8,250 gal". It now says what the tanks
hold and what is over:

> Tank capacity 10,500 gal · exceeded by 10,550 gal

**An order can be split across two trucks.** Where this rig could take *part*
of an order — an empty compartment, or room beside the same product in a
part-filled one — the chip carries a second icon that opens to **Split order**,
beside the remove. Offered only where there is something to split off: with
every compartment holding another product there is no room for any of it, and
the icon is not drawn.

Splitting asks first, with the three numbers:

> **Split D-5157062?**
> 2,050 gal was ordered. 1,950 gal fits on LT-46 now and stays as D-5157062.
> The other 100 gal becomes D-5157062-2, unplanned, for another truck — same
> ship-to, same window.

On confirm the fitting part is loaded and keeps the number the customer was
given; the remainder becomes a new order in the column, same ship-to and
window, carrying a **Split** pill whose hover accounts for all three figures.
The part that stayed carries one too. Split again and the next is `-3`.

The same two passes the packer runs decide what fits, on a copy of the
compartments, so the dialog cannot promise what the load would not do.

One thing this turned up: the first `sp2SplitId` stripped `-(\d+)$` from the
order number, which is the order number — `D-5157062` became `D`, and the
remainder was offered as `D-2`. A split suffix is one or two digits after a run
of four or more; nothing else comes off.

### Cost

71 steps green at 1512×950, archived V1 52, merged bundle 97. The step checks
the halves add up to what was ordered, that the dialog states all three figures
before anything moves, and that the icon appears exactly where a split is
possible.

## Round 40 — two readings, two colours, and a day that shows the split

**The banner's head is two readings now.** What the tanks hold is a fact and is
written in the ink every other fact uses; what is over them is the warning, and
only that is red. A 14px gap between them, the warning mark still red.

> ⚠ Tank capacity: 2,800 gal      Exceeded by: 1,500 gal

**"I don't see the split logic."** It was there, with nowhere to appear. The
split lives on the chips inside the red banner — the orders the rig cannot take
— and **no rig in the day was over capacity**, so there was no banner on any of
the twenty lanes, and nothing to split. A dispatcher would have had to drag
orders onto a truck until it broke before seeing any of it.

So the day now plans one rig past its tanks on purpose. The order that grows is
one whose product already sits in a part-filled compartment, so part of it
would fit and it can genuinely be split. BT-4 opens the planner at
`Tank capacity: 2,800 gal · Exceeded by: 1,500 gal`, with two readings in the
banner, both carrying the split.

This is the same rule as the no-empty-pickers one: a state the prototype
supports but never reaches is a state nobody can review. The suite now fails if
the day has none — or more than one, which would be a packing bug rather than a
seeded demo.

### Cost

72 steps green at 1512×950, archived V1 52, merged bundle 98. The capacity step
now counts rigs planned past their tanks and insists on exactly one; the new
step checks that rig draws the banner, lists its orders, and offers a split.

## Round 41 — the fit gets its own chip

The fit was a grey reading inside the order chip. It is its own chip now,
docked to the order's right end, and it carries the best-fit highlight instead
of the order pill carrying it — the highlight is about the fit, so it belongs
on the fit.

**The shape.** Its left edge is the order chip's rounded end cut back out of
it, and its right end is an ordinary rounded chip. A 13px disc centred 5px to
the left of the fit chip's box does the cutting: that is the pill's own 12px
arc plus the 1px of air between them, so the gap reads as **1px the whole way
round** instead of closing to a wedge at the top and bottom. A naive notch —
13px centred on the chip's own left edge — would have left 1px at the corners
and 14px at mid-height.

For the cut to be possible the chip's box overlaps the pill by 7px, which is
how far the pill's arc reaches back from its rightmost point at the chip's top
and bottom edge; the mask takes those 7px off again. A mask clips a box-shadow,
so the fit chip is tinted rather than rimmed — the rim stays on the order pill.

Violet on that 22% tint reads 5.0:1.

### Cost

72 steps green at 1512×950, archived V1 52, merged bundle 99. The step measures
the 7px overlap, checks the mask is a radial gradient and that the chip is
rounded on its right only, so neither the shape nor the gap can quietly change.

## Round 42 — the fit chip carries its verdict

**Three bands, in the status colours every other verdict uses.** Under 50% is
red, 50–79% amber, 80% and over green. A compartment left half empty is a tank
of air driven around the state; 80% is where a load stops wasting room worth
another order. The inks are taken down the hue far enough to clear 4.5:1 on
their own tint — 5.1 low, 6.4 mid, 5.4 high.

**The violet moved to the order pill.** Two things were competing for the fit
chip: how good the fit is, and whether it is the best on this rig. The chip now
says the first; the pill's violet tint and rim say the second.

**The split was there; the icon was wrong.** It has been on every banner chip
since round 39 — on Arpita Shah / BT-4, the one rig the day plans past its
tanks — but it was drawn with the **shuffle** glyph: two crossing strokes with
arrowheads, which reads "swap these two". It is a fork now: one stem that
splits into two arrows. Nothing else about it changed; the dialog, the
remainder order, the numbers and the `-2` suffix are as round 39 left them.

### Cost

72 steps green at 1512×950, archived V1 52, merged bundle 100. The step checks
every chip's band against the computed fit, that no two bands share an ink or a
fill, and that the split icon forks from one stem rather than crossing.

## Round 43 — one order named, and the lane you are looking at

**The banner names the order that broke it, and nothing else.** The day fills a
rig stop by stop, so one stop is where the running total crosses capacity; that
order is listed, and the ones behind it are not. Listing everything downstream
read as "all five of these are over capacity" when one order was the problem.
Take it off and the banner comes back pointing at whatever breaks it next, if
anything does.

**Why the split "still was not implemented".** It was, and it was on screen —
600px below the fold. The planner opens with a driver selected, and that
driver's lane was **the eleventh of twenty** in a 622px column, so the planner
opened on Yusuf Demir, Jenny Kwon and Diego Fuentes while the outline, the red
banner and both split icons sat under 1,277px of other lanes. Three rounds of
"where is it" were all this.

Startup now brings the selected lane into view (`sp2ShowSelected`, once; after
that the scroll is the dispatcher's). The planner opens on Arpita Shah / BT-4
with `Tank capacity: 2,800 gal · Exceeded by: 1,500 gal`, the breaching order
`D-5157202 · 2,800 gal` and its split, and the red capacity line in the route.
Splitting it loads 550 gal, leaves 2,250 as `D-5157202-2`, and clears the
banner.

The split step no longer inherits whatever the run has done to the day: it
builds its own rig — one compartment part-filled, one order of that product
bigger than the rig — so it tests the case rather than hoping for it.

### Cost

73 steps green at 1512×950, archived V1 52, merged bundle 99. The new step
scrolls the column to the top, calls what startup calls, and fails if the
selected lane is not in view; the banner step checks the named order is the one
where the running total crosses, by the clock.

## Round 44 — the fit is a share of the truck

The old number was the order against **the compartments it would land in**, on
an empty rig. That is why three orders on one truck could each read "100% fit":
each one filled the tanks it needed. Worse, on Priya Sharma's BT-34 a 3,450 gal
order on a 2,800 gal rig scored **100%** — the best on the lane — because the
650 gal with nowhere to go was never in the denominator.

It is now the order against the whole rig:

| order | gallons | was | now |
|---|---|---|---|
| D-5157060 | 550 | 46% | 20% of truck |
| D-5157061 | 700 | 58% | 25% of truck |
| D-5157062 | 2,050 | 98% | 73% of truck |
| D-5157063 | 3,450 | **100%** | **123% of truck** |

The chip reads "20% of truck" rather than "20% fit", because "fit" is the word
that made 100% ambiguous in the first place. Over 100% is red whatever the
other bands say, and an order the truck cannot hold is no longer a candidate
for the violet best-fit mark.

**The bands no longer carry much.** A day is four or five even stops, so the
seeded day now reads **42 amber chips, 2 red, 0 green** — every order is 14–20%
of its truck, because that is what five stops on one truck means. The three
colours were meaningful when the number was about compartments; against the
whole rig the share has no good or bad to it except "more than the truck
holds". Left as asked, flagged for Pavan.

### Cost

73 steps green at 1512×950, archived V1 52, merged bundle 99. The step now
recomputes each share against `sp2RigCap`, fails if two orders on one truck
both read 100%, and fails if the shares on a rig that is not over capacity add
up past 105%.

## Round 45 — the drawing gets a box

The truck floated beside the compartment card, standing on its bottom edge. It
has a card of its own now, built the same way — surface, 1px rim, `--r-md` —
and it takes the band's height, which is whichever of the two is taller. The
truck sits in the middle of it, across and down.

Two things the band taught:

- **A bordered column came out 22px wider than its neighbour.** With
  `flex:1 1 0` the padding and border are taken on top of the share the column
  is given, not out of it, `box-sizing:border-box` notwithstanding. So the
  column stays bare, exactly as the table's does, and the card sits inside it.
- **The 2px under the drawing is room for a scrollbar it does not have here**,
  and it put the truck 2px above the middle of its box. Zeroed inside the box.

### Cost

73 steps green at 1512×950, archived V1 52, merged bundle 99. The step reads
the box's rim and radius, checks its height against the taller of the two, and
measures the truck's centring both ways; the 50/50 check stands, which is what
caught the 22px.

## Round 46 — a rig cannot be planned past its tanks

Adding was free and the planner cleaned up after: take the order, go over
capacity, flag it red. Now the capacity is a ceiling. An order with more
gallons than the room left is **not taken** — it is not assigned, nothing is
loaded, and the line says what the room is:

> D-5157060 is 550 gal and LT-46 has 0 gal of its 10,500 left.
> LT-46 is full — take an order off before adding one.

The one way more goes on is the split, offered at the moment of the drop:

> **Split D-5157085 onto LT-61?**
> D-5157085 is 10,500 gal and LT-61 has 10,000 gal of its 10,500 left.
> Splitting puts 7,000 gal on, which takes LT-61 to 71% of its tanks. The other
> 3,500 gal becomes D-5157085-2, unplanned, for another truck.

Both the drag and the suggestion row's **Add** go through the ceiling.

**Why the split does not always reach 100%.** What fits is compartment work,
not arithmetic: that 10,500 gal order is 7,000 of UNL87 and 3,500 of UNL89, and
with one compartment already holding 500 gal of dyed diesel there is no empty
tank left for the UNL89. 7,000 is genuinely everything that can go on without
mixing two products in one compartment, so the dialog says 71% rather than
promising a full truck.

**The plan is held to the room, not to the free space.** Compartments can have
more space than the rig has unplanned gallons — planned fuel is not loaded fuel
— so `sp2SplitPlan` now takes a limit, and the split stops at the room. Without
it a split could put the rig straight back over.

The red banner stays: a rig can still end up over by having an order's gallons
edited upward on its card, and the day still seeds one so the state is on
screen.

### Cost

74 steps green at 1512×950, archived V1 52, merged bundle 100. The new step
fills a rig one order at a time, fails if anything is ever planned past the
tanks, and then checks the refusal states the capacity and that taking the
split leaves the rig at or under it.

## Round 47 — fit sorting answers "what fills this rig"

The fit was already measured against the rig **as it stands** — the packer's
two passes, so a part-filled compartment is topped up with its own product
first and an empty one is taken second. Both of the cases hold: an order for an
empty compartment, and an order whose product matches what is already in a
half-full one. What was wrong was the ranking and what the card said.

**Ranked by where the rig lands, not by how much of the order went on.** A
part-filled rig wants whatever brings it closest to full, and an order too big
to take whole still gets it there by being split — so it ranks with the orders
that fit, a shade behind the one that needs no splitting. With one compartment
half full of UNL87 and one full of clear diesel:

| rank | order | reads |
|---|---|---|
| 1 | D-5157085 (UNL87 + UNL89) | 64% fits · **rig 100% if split** |
| 2 | D-5157083 | 63% fits · rig 95% if split |
| 3 | D-5157076 (one product) | 61% fits · rig 88% if split |

The top one is the only one that uses the half-full tank: its UNL87 tops that
compartment up and its UNL89 fills an empty one. Everything below leaves 1,250
gal of UNL87 space behind, and stops at 88%.

**The card says the fit, and only when the list is ranked by it.** Two chips:
how much of the order goes on as things stand, and — when part of it fits —
what the truck would reach if it were split. The second says "rig", because two
bare percentages side by side are two different denominators and read as a
contradiction. `sp2FitChip` had been dead code since the V3 card replaced the
old one; it is wired into the live card now, under the window.

### Cost

75 steps green at 1512×950, archived V1 52, merged bundle 101. The step builds
the part-filled rig, checks every card's two readings against the model, that
the list is ordered by the rig's resulting fill, that the top order touches the
part-filled compartment, and that nothing reads out when the list is in time
order.

### Not built

Pairs. "A combination of two" — two orders that together fill the rig — is a
different question from ranking one at a time, and the suggestion row's "Add
all" is the nearest thing to it today.

## Round 48 — the product, and the split as a sentence

**The suggestion row names the product.** "Into C2" said where without saying
what, and what is the thing that decides it: a product goes in beside its own
or into an empty tank, and matches nothing otherwise. It now reads
**"REC90 into C3 and C4"**, one clause per product line, and the hover adds the
compartments spelled out plus, when a line cannot be placed at all, which
product and how many gallons have nowhere to go.

**The fit is one reading in one pill, beside the order number**, after the type
initial: `64% fit`, tinted by band. It was carrying "· fills the truck" and
"· rig 88%" as well, which is two facts in a pill.

**What a split would do is a sentence, not a second pill.** It was a percentage
beside a percentage — two different denominators reading as a contradiction.
Now, in blue, under the window:

> Split it and **6,750 gal** goes in — C1, C3, C4 and C5. 3,750 gal stays for
> another truck.

Gallons and compartments, which is what the question was.

### Cost

75 steps green at 1512×950, archived V1 52, merged bundle 101. The step checks
the pill sits in the card's head, that the split line states both figures in
gallons and carries no percentage at all, and that every product the preview
names is one the order actually carries.

## Round 49 — the pill is the sort

Fit sorting ranked by where the rig would land, which is a good question but
not the one the card answers. The pill says a percentage, so the list runs down
from the highest of them:

> 100% · 10% · 8% · 7% · 3% · 0% · 0% …

Among orders that fit equally — and there are many at 100% — the one that
leaves the rig fullest still comes first, so "which of these fills the truck"
is answered inside each band rather than across the whole list.

Round 47's ranking is the thing this replaces: a visible number that the order
of the list contradicts reads as no order at all.

### Cost

75 steps green at 1512×950, archived V1 52, merged bundle 101. The step now
checks the top card carries the best fit in the list, that no card out-fits the
one above it, and that equal fits are broken by the rig's resulting fill.

## Round 50 — utilization, not fit

"100% fit" was a lie in the case that matters: a 550 gal order onto a truck
with 750 gal of room read 100% because all of it fits, and an order that could
not be loaded at all — every compartment with room holding another product —
read 100% too, since nothing placed means nothing short.

The reading is **what the truck would be utilized at** once the order is on,
against its compartment capacity. On an empty truck a 10,500 gal order on a
10,500 gal rig is 100%; on a part-loaded one the number is what the tanks
actually come to. An order that can place nothing says **No room** rather than
a percentage.

On BT-4, loaded to 2,050 of 2,800:

| order | gallons | was | now |
|---|---|---|---|
| D-5157083 | 10,000 | 8% fit | **100% utilization** (by splitting) |
| D-5157060 | 550 | **100% fit** | 93% utilization |
| D-5157062 | 2,050 | 10% fit | 80% utilization |
| D-5157100 | 5,700 | **100% fit** | **No room** |

The sort runs down from the highest utilization, so the top of the list is the
order that leaves the truck fullest — which is round 47's ranking and round
49's "the pill is the sort", now the same thing because the pill is the number
the sort uses. The menu and the head button say **Utilization**.

One small thing: a flex box drops the whitespace between its children, so the
pill read "100%utilization" until the gap was put back as `gap:3px`.

### Cost

75 steps green at 1512×950, archived V1 52, merged bundle 101. The step checks
the pill against `rigPct`, that an order which can place nothing says No room,
and specifically that an order which fits whole never claims the truck is full.

## Round 51 — read against the free capacity, and say what it is

Round 50 measured what the truck would be utilized at **once the order was
on** — and an order that cannot go on still reached 100%, because the dry run
pours in whatever fits and the rest simply vanishes. On BT-4, D-5157083 is
10,000 gal; 750 fits the two part-filled compartments and 9,250 has nowhere to
go, and the pill said 100%.

**The chain, straightened out.** Free capacity first, then what the packer can
place, then one of three readings:

| state | reading |
|---|---|
| it goes on whole | `73% of free space` — its gallons against what is free |
| part of it places | `Needs a split` — no percentage; the blue sentence says the gallons |
| nothing places | `No room` — every compartment with room holds another product |

A percentage is only ever a percentage of something that can happen. BT-4, 750
gal free:

| order | gallons | round 50 | now |
|---|---|---|---|
| D-5157060 | 550 | 93% utilization | **73% of free space** |
| D-5157083 | 10,000 | **100% utilization** | Needs a split |
| D-5157062 | 2,050 | 80% utilization | Needs a split |
| D-5157100 | 5,700 | No room | No room |

Empty LT-61 reads what it should: `0 gal utilized · 0%` / `10,500 gal
unutilized · 100%`, and the list runs 100%, 100%, 95%, 95%, 86% — on an empty
truck 100% is an order that fills it, which is the case that always made sense.

**The sort** runs matches first by their share of the free space, then what
would need splitting, then what no tank can take.

**Under the truck**, two readings: `2,050 gal utilized · 73%` and
`750 gal unutilized · 27%`. They are what the whole orders column is measured
against, so they are on the screen rather than inferred.

Both cards now take the band's height, since the readings made the drawing's
card the taller of the two; the table keeps its row heights with
`align-content:start`, or the grid would share the spare height across every
row.

### Cost

75 steps green at 1512×950, archived V1 52, merged bundle 101. The step checks
each of the three readings against the model, that neither "No room" nor
"Needs a split" carries a percentage, that the sort runs match → split → none,
and that the two readings under the truck add up to its capacity.

## Round 52 — one definition of free capacity

Pavan tried to pull D-5157060 onto Arpita Shah / BT-4, where the card said
"73% of free space", and the planner refused it. Both were working correctly
from different numbers:

| | how it worked out free | BT-4 |
|---|---|---|
| the card, the sort, the suggestion row | capacity − **loaded** | 2,800 − 2,050 = **750** |
| the drop gate and the split | capacity − **planned** | 2,800 − 4,300 = **−1,500** |

On every rig whose orders all fit, the two are the same number. BT-4 is the one
the day plans past its tanks: 4,300 gal is committed to a truck that holds
2,800, so **2,250 gal of it is in no compartment at all** — and reading the
tanks reported that as space going spare.

**Free now means one thing everywhere: what the rig may still be committed to
carry**, `capacity − planned`, floored at zero. It has to be the commitment
rather than the air in the tanks, because a rig already planned past its
capacity has nothing to give, which is the ceiling of round 46. `sp2FitFor`
holds its dry run to that room, the way the split already did, so a card can
never promise what the gate would refuse.

**Three readings under the truck**, since planned and loaded are the pair that
makes the difference legible:

> ■ 4,300 gal planned · 154%  ■ 2,050 gal loaded · 73%  ■ 1,500 gal over capacity

and on a rig whose day fits:

> ■ 7,750 gal planned · 74%  ■ 7,750 gal loaded · 74%  ■ 2,750 gal free · 26%

**The suggestion row was the third place with its own arithmetic.** It was
still offering an order and an Add button on a truck the gate refuses; it now
reads "1,500 gal more is planned onto BT-4 than it can carry. Nothing more can
go on until an order comes off", and no suggestion may exceed the room however
much space the compartments show.

On BT-4 every order now reads **No room**, which is the truth: the rig is
1,500 gal over-committed.

### Cost

75 steps green at 1512×950, archived V1 52, merged bundle 101. The step now
compares the column's free against the drop gate's own arithmetic and fails if
they differ by a gallon, checks the three readings add up, and fails if the
suggestion row offers more than the room.

## Round 53 — the split line came back by opening somewhere plannable

Round 52's one definition of free is right, and it had a consequence nobody
chose: the planner opened on BT-4, **the only rig in the day planned past its
tanks**. There free is zero, so every order read "No room" and no split line
could appear — splitting an order *onto* a rig that is already 1,500 gal
over-committed is not a thing the planner should offer.

So the opening lane is now a rig that can still be planned: **Ivan Petrov /
LT-31**, 7,750 of 10,500 planned, 2,750 free. Sorted by utilization it reads

> 100% · 47% · 29% · 25% · 20% · 18% of free space, then **Needs a split**
> — "Split it and 2,750 gal goes in — C4 and C5. 6,150 gal stays for another
> truck."

which is the list he was looking for. BT-4 is still in the column with its red
banner and the split icon on the order that broke it, so that path is one click
away rather than in the way.

An order against an over-committed rig also says why in its hover now: "BT-4 is
1,500 gal over capacity, so nothing can be added until an order comes off it."

One slip worth recording: `sp2FitChip` has no `k` in scope — the driver it
reads is `sp2Driver` — and the first version of that hover threw
`ReferenceError: k is not defined` on every card. 24 steps failed at once,
which is what a suite is for.

### Cost

76 steps green at 1512×950, archived V1 52, merged bundle 102. The new step
fails if the planner opens on an over-committed rig or one with no room, checks
the over-committed rig still carries its banner and split, and the ranking step
now fails if a rig with room shows no split line while orders too big for it
exist.

## Round 54 — a compartment says whose gallons it holds

Pavan circled the four chips at the foot of Ivan Petrov's card — "20% of
truck", "17%", "20%", "17%" — and asked what they were and why the compartments
looked empty of them.

Nothing was wrong. The chips are his four stops, 2,150 + 1,750 + 2,050 + 1,800
= **7,750 gal = 74%** of LT-31, which is exactly what C1–C4 are holding. But
all four orders are REC90, and the load recorded only product and gallons, so
the fuel merged: C1's 2,500 gal is D-5157223's 2,150 plus 350 of D-5157224's.
Four chips, four tanks, and no line between them.

**The load now records who put the fuel there.** Every compartment is
`{ p, q, by: [{ id, q }] }`, with `by` always summing to `q`. The table reads:

| Comp | Product | Gallons | TM |
|---|---|---|---|
| C1 | REC90 · *D-5157223 · D-5157224* | 2,500 | 100% |
| C2 | REC90 · *D-5157224 · D-5157225* | 2,500 | 100% |
| C3 | REC90 · *D-5157225 · D-5157226* | 2,000 | 100% |
| C4 | REC90 · *D-5157226* | 750 | 38% |
| C5 | Empty | 0 | 0% |

and the hover gives the gallons per order. Each chip's hover now says where its
fuel is: "loaded in C1 and C2".

Every path that moves fuel keeps the books: the packer attributes what it
places, taking an order off removes **its own** gallons first and only then
anything else of that product, a hand edit trims the owners and hands them to
the fuel waiting to be placed, moving between compartments carries them across,
and unloading clears them. The day builder lays the seeded load order by order
rather than by product total, which is what made the attribution possible at
all.

### Cost

77 steps green at 1512×950, archived V1 52, merged bundle 103. The new step
checks every compartment's owners sum to its gallons, that no order holds more
in the tanks than it ordered, that the table names what each tank holds, and
that taking one order off leaves every other order's gallons where they were.
Rows went 34px to 42px for the second line.

## Round 55 — the truck was drawn empty because the fuel had no colour

LT-31 held 7,750 gal across four compartments and the drawing showed a bare
tanker. The cause is one line:

```js
var col = SP2_PROD_COLORS[l.p] || 'transparent';
```

**REC90 is not in the colour map** — nor are 16 of the other products the
catalogue has carried since round 27. A compartment holding one of them painted
its liquid transparent, which is indistinguishable from an empty tank. The
table's dot had the same gap and fell back to grey, which is why the table read
right and the picture did not.

Every product now has a fill, grouped by family so a tanker reads at a glance:
gasolines gold, clear diesel and its grades blue, dyed and off-road their own
red and orange, heating oils brown, kerosene pale, DEF teal, Avgas blue, Jet A
straw. An unknown product draws in neutral ink (`sp2ProdCol`) — fuel in a tank
is never drawn as nothing again.

**The drawing also names the product now.** Beside the table it had been
reduced to "C1…C5" on the grounds that the table carries the words; a coloured
compartment with no word in it is a colour nobody can read. It still leaves the
gallons and the percentage to the table.

So the picture answers the question it is there for: C1 REC90 full, C2 REC90
full, C3 REC90 full, C4 REC90 part, C5 empty.

### Cost

78 steps green at 1512×950, archived V1 52, merged bundle 104. A new step fails
if any product in the catalogue has no fill or if the fallback is transparent;
the drawing step now requires a product name on every loaded compartment and
still refuses the numbers.

## Round 56 — the rules written down, and the readings stop hiding

Three things, the third being the point of the other two.

**The reading was gated on the sort.** The pill and the split sentence rendered
only while the list was ranked by utilization — so in time order, which is how
the list opens, a rig was selected and the cards said nothing about it. That is
why "how much can I add if I split" had vanished: it was never computed, let
alone drawn. They now render whenever a driver is selected, in any order.

**The truck box carries two readings**, planned and free. Loaded was the third
and said the same thing as planned on every rig whose orders fit; the
compartment table is where the tanks are read.

**`docs/compartment-rules.md`** — the rules, once, in one place: the model, the
atomic rule (empty takes anything, part-filled takes its own grade, nothing
else takes anything), the seven cases of one order against one rig with what
each must read, splitting, blends, what every surface shows and must never
show, and a five-step procedure for checking a screen against the page. Every
case was then read off the live screen and recorded in §8; all seven agree.

The cross-check turned up one more thing: **the horizontal lane was sized by
constants** written before the pill and the sentence existed, so cards hung 30px
out of their lanes. The lane now takes its height from the cards after render
(`sp2FitLanes`), so the next thing added to a card cannot break it.

### Why this round exists

Pavan: "I tell something, something else goes away. One thing is added, another
thing is removed." He is right, and the cause is mine: across rounds 44–52 the
meaning of the reading was redefined three times — share of the order, then
utilization of the truck, then share of the free space — and each redefinition
dropped something already agreed. Settling the rules in a document and checking
the screen against it, rather than re-deciding the metric each round, is the
fix.

### Cost

78 steps green at 1512×950, archived V1 52, merged bundle 104. Two stale
assertions retired: the card no longer hides its reading, and "V2 took the fit
off the card" is settled — it lives in the head.

## Round 57 — the filter panel says which list it is filtering

Orders against Drivers and trucks was an underlined tab with a weight change —
too quiet for the choice the whole panel hangs on. It is the segmented control
this screen already uses for a one-of-these choice: a grey track, the selected
side filled in the primary with its label in the reverse ink, and its count
riding that fill at 24% white rather than sitting on it as a grey chip.

Same component as the Trucks / Trailers segment inside the panel, so the panel
now answers "which" the same way twice.

### Cost

79 steps green at 1512×950, archived V1 52, merged bundle 105. The new step
fails if the two lists are not one control, if more or fewer than one reads as
selected, if the selected one has no fill or shares the other's ink, or if
clicking a list does not move the selection.

## Round 58 — presets

The views row had one preset. It has six, each a question a dispatcher opens
the planner to ask, and each narrowing **both columns**, because an order list
means nothing without the rigs it could go on.

| preset | orders | rigs | shows |
|---|---|---|---|
| Available orders and drivers | Unplanned | Available | 54 · 20 |
| **Planned** | Planned | all | 45 · 30 |
| Outside the window | Outside | all | 3 · 30 |
| Morning runs | Unplanned, before noon | AM shift | 32 · 16 |
| Blends to place | Unplanned, carrying a blend | 2+ compartments free | 18 · 20 |
| Tank wagons with room | Unplanned | Available tank wagons | 54 · 8 |

**Planned** is the one asked for: every order that has a driver, against the
whole fleet, so "who has what" reads off one screen. `Planned` was already the
status facet's own word for an order with a driver, so the preset is that facet
and nothing else.

Two presets cross the columns rather than narrowing one of them — Morning runs
pairs the first half of the day with the shift that works it, Blends to place
pairs blended orders with the rigs that have a free compartment to put one in.

### Cost

80 steps green at 1512×950, archived V1 52, merged bundle 106. The new step
walks every preset, fails if one shows no orders or no rigs, if two share a
name, or if one asks a facet for a value that is not among its options; then it
checks Planned holds every order with a driver and nothing else. Seven tabs fit
the row at 1512 without wrapping, and the clip check is clean in all six.

## Round 59 — whose order it is

**The segment runs the width of the panel**, Orders and Drivers and trucks
sharing it equally at 285px each inside the 600px panel. It is the choice the
whole panel hangs on, so it is the width of the panel.

**The rig you are looking at comes first.** Select a driver and their own orders
float to the top of the lane, everything else below, in whatever order the sort
gives. One rule in every sort rather than a mode of its own — reading "who has
what" with a driver selected is the point of the Planned preset.

**A planned card names its driver**, between the window and the products, which
is the order Pavan listed: number, type, ship-to, delivery window, **driver**,
products. Avatar, name, rig — "AS · Arpita Shah · BT-4". The avatar carries
initials; the roster has no photographs, and a generated face would be a
fiction on a card that is otherwise all fact.

**A bug the step turned up:** picking a preset redrew only the rigs.
`sp2ViewApply` ended with `sp2RenderUnit()`, so switching to Planned left the
orders column showing the list from the view before it — 54 cards against a
45-order view — until something else happened to redraw it. A preset narrows
both columns, so it now draws both.

### Cost

81 steps green at 1512×950, archived V1 52, merged bundle 107. The new step
checks the card count matches the view the moment a preset is picked, that
every one of the selected rig's orders is above every other, that the driver
row sits between the window and the products and carries the avatar, name and
rig, and that an unplanned card carries no driver at all.

## Round 60 — faces, and one box

**Every driver has a face.** The roster is twenty invented names, so these are
drawn rather than photographed: head and shoulders in an SVG, the skin, hair
and shirt picked from the name's hash so the same driver always wears the same
one, with longer hair or a beard on some. They sit in the avatar circle the
initials used to fill — the lane's driver card, the crew sheet and the planned
order card — and an `<img>` can take the place of `sp2Face` the day there are
real files, without touching anything around it.

**The compartment table and the drawing are one box.** Two bordered cards side
by side drew four vertical rules between two things that are one thing. The
band carries a single rim and radius; the table's own ending edge is the
divider, and the drawing's half has no rim of its own.

### Cost

81 steps green at 1512×950, archived V1 52, merged bundle 108. The step now
reads the band's rim rather than the drawing's, and insists the drawing is not
boxed inside the box and that something divides the two halves; the planned
card's step checks the avatar carries a face, that the fleet's faces differ,
and that a driver's face does not change between renders.

## Round 61 — one bar under both halves

The table had a foot and the drawing had its readings, at different heights
inside the same box. There is one bar now, across the whole box, under both
halves: **planned** and **free**, which belong to the rig rather than to either
half. The table and the drawing end on the same line — both at 631px on LT-31,
the bar 887 of the box's 889.

**"Balanced · 7,750 gal placed" is gone.** It was the gallons column said over
again, row by row.

What was in the table's foot and is still needed moved into the bar: *"2,000
gal of REC90 still to place"* with **Put it where it fits**, and **Undo**, held
to the right of the two readings. They are the rig's state, not the table's.

### Cost

81 steps green at 1512×950, archived V1 52, merged bundle 109. The step reads
the two readings off the bar, fails if the table grows a foot of its own or if
the balanced line comes back, and measures that both halves end on the same
line and the bar runs the width of the box. Clip check clean on four rigs,
including with fuel waiting to be placed.

## Round 62 — 4px, measured from the button

The filter panel opened **16px** below the Filters button, and the CSS said
`top: calc(100% + 4px)`. The 100% was the header's, not the button's: the
header has its own padding under the control row, and the panel was hanging off
the bottom of that.

Every panel is now placed from the control that opened it, at one shared
`SP2_POP_GAP = 4`:

| panel | was | now |
|---|---|---|
| Filters | 16 | 4 |
| Sort | 16 | 4 |
| Truck and trailer pickers | 6 | 4 |
| A view's ⋯ menu | 8.75 | 4 |

The view menu had the same fault in miniature — its wrapper is taller than the
small button inside it, so "100%" landed 4.75px low.

### Cost

81 steps green at 1512×950, archived V1 52, merged bundle 109. The filter step
measures the gap from the button and fails if it is not 4.

## Round 63 — the bar reads left to right, Unload all at its far end

Centring the pair (tried first) left the bar with a hole at both ends and no
home for the one thing the planner does to a loaded rig. The bar now reads the
way the eye does: **planned and free at the near edge, Unload all at the far
edge of the same line.**

Unload all used to sit in the lane head, up beside the truck id, a long way
from the gallons it throws away. It is now in the rig's own bar, grouped with
the other things that act on the load — "still to place", "Put it where it
fits", "Undo" — all of them pushed to the right with one `margin-left:auto`.
The gate is unchanged: no load, no button, and it still asks before it empties.

### Cost

81 steps green at 1512×950, clip check clean at rest and with a pending load.
The bar's step now measures both ends — the pair within 14px of the near edge,
Unload all within 14px of the far edge and on the same line — and the unload
step fails if the button is anywhere but the bar, or if the lane head still
carries it. Two assertions that read the pair out of the whole bar had to read
it out of the pair's own group instead, or they picked up the new button.

## Round 64 — the rig you are planning leads the column and stays there

Two changes, both about not losing the rig you are working on.

**It leads the column.** Whatever the sort or the Available freeze would have
done with it, the chosen rig is moved to the head of the lane list. You scroll
back up to find the rig you are planning, not whoever sorts first. Letting go
of it puts it back where the ordering says.

**It stays at the top while the rest scrolls under it.** The lane is `position:
sticky`. A card taller than the column would pin its own bottom out of reach,
so the top offset is set per render to `min(0, port − card)`: a card that fits
holds from the first pixel, and a taller one is let up by exactly its overflow
and then holds, so its own last line is always reachable. The lane paints its
own ground, because a lane is two cards with air between them and the list
would otherwise show through. Recomputed on resize alongside the fit pass.

**Leaving a rig you loaded, with tank to spare, asks first.** Switching lanes
away from a rig this session has loaded or emptied, when it still has free
capacity, puts up the usual small confirmation: "LT-31 still has room — it is
74% planned, so 2,750 gal of its tanks is still free. Anything you meant for it
stays unplanned. Move to BT-4?" Cancel stays on the rig.

It is deliberately narrow:

| | asks |
|---|---|
| A rig you only looked at | no — arriving with orders is not working on it |
| A rig you filled to capacity | no — there is nothing left to say |
| A rig planned past its tanks | no — it has no free room either |
| Dropping an order onto another lane | no — that is planning, not leaving |
| The same rig, a second time | no — answering settles it |

The gate sits on the lane click, which is what switching rigs is. Picking a rig
from code or from a route chip does not ask.

### Cost

83 steps green at 1512×950 (two new), archived V1 52, clip check clean at rest,
scrolled, and with the dialog up. Four ordering steps had been reading the
column's order straight out of the DOM; with a rig pinned to the top that is no
longer the ordering, so they now read it through one helper that lets the rig
go, reads, and puts it back. The pinning has its own step.

## Round 65 — the toast goes, and the line speaks in every case

**The toast is gone.** Picking an unplanned order raised "D-5157060 has no
driver yet — it sits unplanned". The card already carries an Unplanned pill and
a reading of what the order would do to the chosen rig; a toast on every single
click repeated both and covered the column while it did it.

**Every card against a chosen rig now carries a line as well as a pill.** The
utilization and split messaging used to go quiet in two of its three cases:

| what the order does | pill | line |
|---|---|---|
| goes on whole | **N%** of free space | — (the pill is the reading) |
| needs a split | Needs a split | Split it and **1,500 gal** goes in — C5, filling **55%** of the 2,750 gal free. 4,200 gal stays for another truck. |
| places nothing | No room | No compartment on **TW-7** can take it — every one with room is holding another product. |
| places nothing, rig over | No room | **BT-4** is 1,500 gal over capacity. Take an order off it before adding this one. |

The split line now carries the share of free space it fills, which is the
utilization reading the whole order cannot be given — a split order does not go
on whole, so a percentage **of the order** would still be a lie. The reasons for
No room were in a tooltip only, where the decision they drive (take an order
off, or try another rig) could not be read.

The no-room line reads in the No room pill's red, not the blue that means a
split would work.

### Cost

84 steps green at 1512×950 (one new), archived V1 52, clip check clean at rest
and on an over-capacity rig. The reading step's split assertions were written
when the line existed only for splittable orders and banned every percentage in
it; they now check each of the three cases, and that the percentage in a split
line is the share that goes on, never the whole order's.

## Round 66 — the trailer goes under the truck, and the table breaks in two

**The drawing stacks.** A hitched rig was drawn nose to tail, the two vehicles
sharing one line's width. The box is ~293px across and 362px tall, so sharing
the width halved both of them — a truck 40px tall in a box with 200px of air
above and below it.

The trailer is now drawn **below** the truck, each unit given the whole width
budget rather than half of it, and both starting at the same left edge so the
rig reads downwards as one thing. The tractor stays on the first row, because
that is what it pulls. The drawing goes from 40px tall to 148px — each vehicle
drawn at roughly twice the size, in the space that was empty.

It is still width-bound: five compartments at the floor width plus the tractor
is 709 design units against a 293px box, so the rows cannot grow further
without taking width from the table. The slack above and below is what is left
of 362px after that.

**The table breaks where the tank does.** The truck's compartments and the
trailer's were one list of eight rows. They keep the one set of column headers
and now break into two units under it: 14px of air across the full width,
closed by a rule, then the trailer's rows. The Comp column already names them
(C1 … C5, then Trailer C1 …), so the break adds no labels of its own.

### Cost

84 steps green at 1512×950, archived V1 52, clip check clean on a plain rig and
a hitched one. The trailer step now also checks the viewBox is two rows deep,
that both units share a left edge, and that the table breaks exactly once,
after the truck's last compartment, with air in it.

## Round 67 — a drawing per vehicle, named in the clear, spaced evenly

Round 66 stacked the trailer under the truck inside one SVG. Two faults came
with it:

- **The names.** A unit's name was drawn at `TK.H - 4`, which is 4px above the
  bottom of its own tyres — it had always sat across the wheels, and the box's
  air hid it. Stacked, the truck's name landed on the trailer's roof and the
  trailer's name fell off the bottom edge of the drawing altogether.
- **The spacing.** One SVG is scaled to the box's width, so air added inside it
  shrinks the vehicles. The pair could only fill the height by getting smaller.

**Each vehicle is now its own drawing.** The box is a flex column with
`space-evenly`, so the air above the truck, between the two, and below the
trailer is equal and measured — 67.6px each on a hitched rig at 1512×950 —
without either vehicle giving up a pixel. Both drawings carry the **same
viewBox width**, or the shorter trailer would be scaled up to the box and come
out looking bigger than the truck pulling it.

**The name sits under the wheels**, in a 20-unit band the row now reserves
(`TK_TAG`), so it can never be clipped and never lands on anything.

`sp2FitRig` redraws every vehicle on a resize, not just the first.

### Cost

84 steps green at 1512×950, archived V1 52, clip check clean on a plain rig and
a hitched one. The trailer step now counts the drawings, checks they share a
viewBox and a left edge, measures the three gaps against each other, and
checks each name is inside its own drawing and below its own wheels.

## Round 68 — the card scrolls, then folds and holds

Round 64 pinned the chosen card to the top of the column at full size. It still
leads the column, but it now **scrolls with everything else** until a point, and
then folds.

**The fold point.** When the "Fill the compartments with room left" section
reaches the top of the column — the border just under the Driver & truck header
— the card folds into a strip that holds there while the rest of the list
scrolls under it. Scroll back up and the card comes back.

**The strip** is the chosen rig's card, collapsed: the driver's face, their
name, the rig, and what is planned against what is free. Directly against it,
with no air between, a banner: **"Load planning in progress"** and **N% of
compartments filled** — the fill of the tanks, not what is promised to the rig.
Clicking the strip takes you back to the card.

**It takes no room.** The strip is the first thing in the scroller, with its own
height cancelled by a negative bottom margin. Showing it therefore moves
nothing — otherwise it would shift the very section that triggers it and
flicker on and off. 8px of slack on the way back up is hysteresis, so a
trackpad cannot land between the two states.

**Leaving a rig** now says what becomes of the plan: "The previous load plan
will be drafted, and you'll be working on a new load plan. LT-31 is 74%
planned, so 2,750 gal of its tanks is still free. Move to BT-4?" The gate is
unchanged — a rig you loaded this session, that still has room.

### Cost

84 steps green at 1512×950, archived V1 52, clip check clean open and folded.
The step that checked the pinning now checks the card is NOT pinned, that it
folds exactly at the section (not 20px early), that folding shifts the list by
nothing, that the strip holds at 0px while the list moves, that the banner sits
flush against the card and carries the tank fill, and that scrolling back up
brings the card back.

## Round 69 — a split is an option, and a full rig says so in green

**Asked for.** Remove the "Needs a split" pill from the order card — the
sentence at the bottom is enough, because a split is not a requirement, only
something the dispatcher may choose. And when the compartments are full, the
"Fill the compartments with room left" banner reads "The compartments are full"
instead, with a white tick in a filled green circle, on 10% green with a green
stroke.

**The pill goes.** An order that cannot go on whole now carries no pill at all.
The card's head shows a reading only where there is a verdict to give: a
percentage of the free space for an order that goes on whole, "No room" for one
no compartment can take. Between those two sits the split, which is a choice,
and a choice belongs in a sentence, not a label. The sentence under the window
is unchanged: "Split it and 1,500 gal goes in — C5, filling 55% of the 2,750 gal
free. 4,200 gal stays for another truck."

**The full banner** is the same banner, re-coloured: a tenth of green behind it,
the success green all the way round the stroke, the heading in that green, and a
16px green disc with a white tick ahead of the words. It replaces the heading
rather than adding to it, and the sentence that used to read "The rig is full."
is gone with it — the heading says that now, and one fact is said once.

**Not the same as over.** A rig planned past its tanks keeps the reason it had:
nothing green, because nothing is done. Green is only for free space at zero
with nothing over.

### Cost

85 steps green at 1512×950 (create order 16, edit order 10), clip check clean on
a full rig. The pill assertions now expect no pill for a splittable order, and a
new step reaches the full state the way a dispatcher does — splitting an order
so what goes on lands the rig exactly on full — then checks the heading, the
filled green disc with its white mark, the tint and stroke, that the duplicate
sentence is gone, that a rig with room wears none of it, and hands the day back
as it found it.

## Round 70 — the day at the foot, in one line

**Asked for.** Show the number of load plans completed, the number of available
trucks, pending planned orders, pending unplanned orders, the total gallons
pending and the compartment capacity still free — a sticky bar at the bottom
with all of it in one line, opening out to a detailed overview of the same.

**Where it lives.** The last thing in the planner, under both columns and
outside both scrollers, so it is always on screen without being pinned over
anything: the body already takes the height that is left, so the bar simply
holds the foot of it. Pressing the bar opens the breakdown directly above it;
pressing again closes it.

**The six readings**, in the order they were asked for: `0 of 20 load plans
done · 20 trucks available · 45 planned orders pending · 54 unplanned orders
pending · 333,000 gal pending · 81,050 gal compartment space free`.

**What the words mean**, so the numbers can be trusted:

- **Load plans done** — a rig planned to its capacity, with nothing over. That
  is the only finish the day knows; over capacity is not done, it is broken, and
  it is counted apart in the breakdown.
- **Trucks available** — the planner's own Availability facet: on the roster
  today and the rig still has room. The bar does not get a second definition.
- **Planned / unplanned orders pending** — pending a delivery, pending a truck.
- **Gallons pending** — the gallons of the unplanned orders, which is what the
  free space beside it has to absorb. The planned gallons are in the breakdown.
- **Compartment space free** — the same free the card, the drop gate and the
  split work to, summed over the rigs on duty. Off-duty rigs are not the day's
  capacity.

**It states the day, not the list.** Every number is counted over the whole
roster and the whole order book, whatever the head is narrowing to: a filter
changes what you are looking at, never what the day is. Planning an order does
move it — one off unplanned, one onto planned, the gallons and the free space
with it.

**The breakdown** is the same facts grouped, with what the line had no room
for: load plans (done, in progress, not started, over capacity, rigs on the
roster), trucks (available, driving, on duty, off duty or on leave,
compartments with room), orders (planned, unplanned, planned but outside the
window, orders in the day) and gallons (pending, planned onto rigs, loaded in
the tanks, space free, fleet capacity on duty with the share planned). Colour
is kept for the two that are problems — over capacity, and planned but outside
the window — and for a day where every plan is done.

### Cost

86 steps green at 1512×950 (create order 16, edit order 10), clip check clean
with the panel shut and open. The new step checks where the bar sits, that the
lanes scroll under it, the six readings in order, that each number answers to
the model and not to the filters, that planning and unplanning an order moves
them, and that the panel opens above the bar without covering it or pushing the
page sideways.

**One collision found.** `.sp2-sum` was already the record sheet's summary card
— a 14px radius and 4px of padding — so the bar wore them until the new unit
was renamed `.sp2-day`.

## Round 71 — a view says what it is for, and shows what it narrows

**Asked for.** Let a saved view carry a description, so the saver can write
what they are looking at. And on the right of each view, an icon that opens out
on hover to "Show applied filters", which when pressed gives the view's filters
as chips.

**The description.** The save dialog takes a second field under the name,
marked Optional, three lines, with a placeholder that shows the kind of thing
to write. Rename opens with the description it already has, so both can be
changed from one box — its button now says "Save changes". Every preset in the
row was written up too, since a feature nobody can see is a feature nobody
uses: "Orders nobody has taken yet, against the rigs that are on duty and still
have room for them." The tab carries its own description as its tooltip.

**The funnel.** A 24px icon sits to the right of each view's name. Hovering it
opens the pill out to the words **Show applied filters**; pressing it hangs a
304px card under the row with the view's description and one chip per filter —
`Status: Unplanned`, `Availability: Available`. Shut, the label is not laid out
at all rather than clipped to nothing, so the clip check stays honest.

**One chip per value, and the view's own state.** A count would hide the very
thing the reader opened the card to see, so every value gets its chip. The
chips read the view's SAVED state, never what is applied now — a view you are
not on would otherwise describe somebody else's narrowing. A view that narrows
nothing says so in words.

**Only one open at a time**, and the row's own ⋯ menu closes it; the card flips
to the right edge of its view when it would otherwise hang off the screen.

### Cost

87 steps green at 1512×950 (create order 16, edit order 10), clip check clean
with the card shut, the card open and the save dialog open. The new step checks
that every preset describes itself in a sentence, that the tab carries it, that
the funnel is right of the name and starts shut, that its chips are the view's
own saved filters and not what is applied, that the card stays on screen and
only one opens at a time, and that saving keeps a description, renaming can
change it, and a name on its own still saves.

## Round 72 — one switch at the end of the row, and the pills go on the shelves

**Asked for.** Applied filters belongs at the end of the view row, not on every
saved view. Turned on, whatever is selected puts its filters up as pills below
the search and filters — the unit the design system already has.

**What changed.** The funnel came off the seven view tabs. One switch now sits
at the end of the row, pushed right past "+ View": shut to its icon, opening
out on hover to **Show applied filters**, and held open and tinted while it is
on. It reads `aria-pressed`, because it is a switch, not a menu.

**Where the pills go.** Nowhere new: the chip shelf under each column's name,
which the planner already uses for a narrowing you applied yourself. The rule
was that a preset showing unchanged keeps the shelves clear, since its own tab
says what it is. The switch suspends that rule — turned on, the selection puts
its narrowing up as pills too, `Status: Unplanned` on the orders and
`Availability: Available` on the rigs, each with its ✕ and Clear all, exactly as
a filter of your own behaves. It follows the selection: pick another view and
the pills are that view's.

**The card is gone**, and with it the only place the description was printed.
A view still carries its description as its tooltip on the tab.

### Cost

87 steps green at 1512×950 (create order 16, edit order 10), clip check clean
with the switch off and on. The round-71 step was rewritten: it now checks
there is exactly one switch, that no view carries its own, that it sits at the
end of the row, that the shelves stay clear until it is on, that the pills are
the selection's own narrowing and follow a change of view, and that turning it
off puts them away. The descriptions, the save box and renaming are unchanged
and still checked.

**One trap.** Every press redraws the row, so a reference to the switch taken
before a press is detached — and `getComputedStyle` on a detached node answers
with blanks, not with "none". The step reads the switch fresh each time.

## Round 73 — the switch gets a mark that says what it does

**Asked for.** A more appropriate and communicative icon for "Show applied
filters" — simple, but effective.

**The funnel was wrong twice.** It is the shape everything else uses for
narrowing, and this switch narrows nothing: it shows what the narrowing already
is. Worse, the row's Filters trigger stands a few pixels below it, so two marks
on one head both read "filters".

**An eye**, 14px, the standard outline with its pupil: the one thing an eye
says is show and hide, which is exactly the switch's whole job. The words still
open out beside it on hover, and the tint still says when it is on, so the mark
only has to carry show — it never has to carry which.

### Cost

87 steps green at 1512×950, clip check clean with the switch off and on. The
step now also refuses a mark that is the Filters trigger's own, so the row
cannot end up saying the same thing twice again.

## Round 74 — the mark carries both halves

**Asked for.** The eye alone does not say enough. Use the filter mark from the
Filters box, with an eye alongside it.

**One glyph, two halves.** The three narrowing lines Filters itself wears, then
a gap, then an eye: 20×14 in a 34×24 box, drawn in one SVG so the pair scales
as a single mark and reads as a single control. Because the box is taller-mapped
the same way as every other icon on the head, the stroke still lands at the same
weight as its neighbours. The lines say which filters; the eye says this only
shows them.

**Spacing was the whole job.** Drawn first, the eye's leading point touched the
middle line and the mark read as one smudged shape. The box was widened to 34
and the eye moved right, leaving 4 units — about 2.5px at size — of air between
the lines and the eye.

### Cost

87 steps green at 1512x950, clip check clean with the switch off and on. The
step now also checks the mark carries both halves: three narrowing lines and an
eye, and still refuses a mark identical to the Filters trigger's own.

## Round 75 - hitching moves into the drawing's box

**Asked for.** Move the trailer CTA inside the box the truck is drawn in, at
the bottom right.

**Where it was.** Up in the lane head, beside the truck number: "+ Trailer" as
a small button, and once a trailer was on, "Unhitch" as a link somewhere else
in the same row. Two looks for one control, in a row that is about what the rig
IS, not what you can do to it.

**Where it is.** The last thing in the drawing's box, right-aligned under the
art: "+ Trailer" when there is none, "Unhitch trailer" when there is - the same
button in both states, since it is one control. Hitching is about the drawing,
so it reads in the drawing's own box.

**In the flow, not over the art.** The button is a row after the drawing, not
an absolute corner: the art keeps whatever room is left and the two can never
overlap, whatever the lane's height. The vehicles still take their equal share
of the air above, between and below - measured 30 / 29 / 30 - because that
spacing is computed inside the drawing area, which the button is no longer part
of.

### Cost

87 steps green at 1512x950 (create order 16, edit order 10), clip check clean
with one vehicle and with two. The trailer step now also checks the control is
in the drawing's box within 12px of its right and bottom edges, never over a
vehicle, gone from the lane head, and reads Unhitch with a trailer on and
Trailer without one.

**One trap.** Taking the old block out left `''` with no `+` after it, which
ended the whole concatenation: the lane rendered its head and nothing else - no
band, no table, no drawing - rather than failing loudly.

## Round 76 - the acts move onto the readings' line, and nothing is unloaded

**Asked for.** Put the trailer CTA in line with the planned and free gallons.
After it, a vertical three-dot button holding Unload all / truck only /
trailer only - and truck only when there is no trailer. And find a better word
than "unload": this is planning, nothing is in a truck yet.

**The word.** Nothing is loaded; the gallons are PLACED into compartments on
paper. So the act is **clearing** a compartment, not unloading a truck. The
menu reads "Clear the whole rig", "Clear the truck only", "Clear the trailer
only", or, with nothing hitched, the single "Clear the truck". The confirm says
"Clear LT-31 + TR-200?" and keeps the line that matters - the orders stay
planned on the rig, so the load can be built again - and the toast says
"cleared, the orders stay planned". Unhitching a trailer with fuel placed in it
now says "clear it first". "Unplan" stays free to mean what it has always meant:
taking an order off the rig.

**The line.** The bar reads: planned, free, then at the far end what can be done
about them - hitch or unhitch, then the three-dot. Both acts sit on the
readings' own line, which is where the gallons they change are read. The
drawing's box is for the drawing again.

**The menu opens upward.** The bar is the last line of the band, so a menu
below it would hang over the suggestions. Items that have nothing to clear are
disabled rather than hidden: the control is the only place the act lives now, so
it must not come and go.

### Cost

87 steps green at 1512x950 (create order 16, edit order 10), clip check clean
with the menu shut, open, and open on a hitched rig. The foot step now checks
the hitch button and the menu are both on the readings' line, in that order,
against the bar's far edge, that the bar says nothing about unloading, and that
the menu offers one choice without a trailer and three with one, each live only
when there are gallons behind it. The emptying step became the clearing step:
it checks the confirm names the act, never says unload, and that clearing keeps
every order planned.

## Round 77 - the rig menu behaves like a menu

**Reported.** The three-dot menu was never shut and its choices sat in a row
across the bar.

**One line of CSS did both.** The readings bar carries
`.sp2-rig-foot span{display:inline-flex}` so the pairs and their swatches line
up. The menu is a span inside that bar, and `.sp2-rig-foot span` is more
specific than `.sp2-rig-menu` on its own - so the bar's rule won: `display:none`
never applied, and the card was laid out as an inline flex ROW. Hence both
symptoms at once, from one selector.

**The fix** is two rules at the same specificity as the bar's, after it:
`.sp2-rig-foot .sp2-rig-menu{display:none}` and `...on{display:block}`. Shut by
default, opens on a press, closes on the next press or a click anywhere else,
choices one under another with their left edges lined up.

**Why the suite missed it.** Every assertion about the menu read class names
and element boxes, both of which were correct; nothing read the computed
`display`. The step now checks `getComputedStyle(menu).display` is `none`
before it is pressed and not `none` after, that the bar's own text carries no
"Clear" while it is shut, that the card hangs off the button, and that each
choice sits below the one before it on a shared left edge.

### Cost

87 steps green at 1512x950, clip check clean with the menu shut, open, and open
on a hitched rig.

## Round 78 - a driver's orders are one block

**Asked for.** With All or Planned showing, a run of orders belonging to one
driver repeated that driver's name, avatar and truck on every card. One card at
the head of the run should say it instead, with the orders grouped under it.

**Half of it already existed.** The sort menu's "Driver" option put a driver's
orders next to each other and dropped the unplanned ones to the bottom - it just
drew no header, so the only thing marking a driver change was the name on the
cards. Grouping is what makes that sort legible, so it IS that sort now rather
than a new control: pick Driver and the list comes in blocks, pick Time and the
day is one list again. Being a sort and not a filter, it works in All and
Planned alike, and costs no new button.

**A block is a tray.** `.sp2-dg` is a tinted, rimmed container; at its top a
white head card (`.sp2-dg-hd`) with the avatar, the name, the truck + trailer,
and what the orders under it come to - `4 orders - 7,750 gal`. Under it the same
rows as before, time gutter, node and rail, on the tray's own rail so the
geometry does not change. Three planes, which is the whole of the grouping:
grey tray, white cards, white head card.

**The head card is sticky** to the top of the list, so an order in the middle of
a long block is never anonymous. Measured pinned at the scroller's top edge with
the block scrolled 210px.

**The cards stop repeating it.** `sp2OrderDriver` is dropped from the card
whenever `sp2Grouped()` - the one place the driver line was rendered, so there
is no second copy to keep in step. Ungrouped, the line is back on the card.

**Orders nobody has taken** are a block of their own at the foot, headed "Not
planned yet" with the same count and gallons. In Planned there is no such block,
because there is nothing in it.

**The gaps on the rail** ("1h later") are measured inside a block. Across a
driver change the gap is not a wait, so it is not drawn.

The horizontal timeline cannot group - its cards are positioned by the clock -
and picking Driver already moves the column to the vertical list, so nothing
there changed.

### Cost

88 steps green at 1512x950, clip check clean on the grouped list. The new step
checks every card in a block is that driver's, that each head card names a rig
and counts what is under it, that no card inside a block carries its own driver
line, that the head is sticky and the tray is a different surface from the cards
with an edge of its own, and that time order puts the day back to one list.

## Round 79 - the block is a handle, and the box comes off

**No box.** `.sp2-dg` keeps only its 20px of air between blocks. The head card
marks the block on its own - white, rimmed, sticky - and the selected rig's
block is now marked on that card (`.sp2-dg.on>.sp2-dg-hd`) instead of on a tray
that no longer exists.

**Drag the head card and the whole block goes onto a rig.** It hands over every
order id under it, through the same drop path several picked cards already use:
each order packed in turn, capacity caught the same way, one toast at the end -
"2 orders loaded onto BT-4 - 1,250 gal". `cursor:grab`, never a hand: nothing
on that card navigates.

**The drop had to learn the state the board is actually in.** `sp2Drop` read
`if (o.driver === k) return` - an order already on this rig was skipped
entirely. But most of the roster is assigned and NOT planned ("Load planning not
started", 0 of 20 load plans done), which is exactly the case this drag is for:
the orders are already the driver's, and what is missing is the gallons in the
compartments. So the guard now asks whether the TANKS hold the order
(`sp2OnRig`), not whether the driver does. Already placed, nothing happens;
assigned but not placed, it is packed. Its gallons are not taken off the room a
second time, because the room was counted from the orders on the rig.

An order planned on somebody ELSE is still refused, with the same line as
before - moving it across behind their back is how double-booking starts.

### Cost

89 steps green at 1512x950, clip check clean on the grouped list in All and in
Planned. Two steps: one that a block's head card is draggable, carries every id
under it, and lands the lot in the compartments; one that no box came back
around a block and the head card keeps an edge of its own.

## Round 80 - the fill section last, and tighter blocks

**"Fill the compartments with room left" moved to the foot of the rig unit**,
under the order chips. The lane now reads: who is driving, the compartments and
the drawing, what is on the rig as chips with how much of the truck each order
takes, and only then what would fill what is left. The chips are the reading you
make the decision on, so the offer comes after them.

**The folded strip was anchored to that section**, which was a proxy for "the
rig has scrolled past" - true while the section sat right under the
compartments, false once it moved to the bottom. It now trips at the foot of the
compartments band itself, which is what the anchor always meant, so the strip
appears at the same point on the page as before. The step reads the same anchor.

**Inside a driver's block the cards sit 12px apart and nothing comes between
them.** The "1h later" rail labels are gone from a block: they answer "what is
the shape of the day", and a block answers "what is this driver carrying". The
times are down the rail either way, and the labels only held the cards apart.
Ungrouped, in time order, the gaps are unchanged.

### Cost

89 steps green at 1512x950, clip check clean on the grouped list in All, in
Planned, and ungrouped. Two assertions added: the fill section sits below the
chips, and the rows in a block are 12px apart with no gap label among them.

## Round 81 - one search over the whole filter menu

**The panel searches itself.** A search field under the tabs, over every group
on that tab at once: type "morris" and the panel answers "Customers - Customer:
Morris Group" and "Ship-tos - Ship-to: three Morris sites", instead of being
clicked down group by group. Each result says which group and which dimension it
came from, because the same word can be a ship-to and a product and ticking the
wrong one is a filter that looks right. A dimension answers to its own name too,
range or not - "room left" draws its slider.

**It is the DS search field, not a box of its own making.** `molecule.search-field`
as the Unified View toolbar draws it: `Search` glyph inside on the left,
`type="search"`, the clear X only with a value, focus ring, 320px and not
stretched - the panel is 600px, so it sits left in a row of its own. The panel's
per-facet boxes were missing that glyph; they have it now, `pl-8` with the mark
inside, which is what the DS says a facet search is. The segmented tabs stay the
one thing in this panel that is ours.

**The menu stands down while the box has something in it** - the box is what the
menu is for - and comes back the moment it is cleared.

**Typing used to be impossible.** The panel redraws itself on every keystroke
and nothing handed the focus back, so the per-facet search lost the caret after
one letter: `document.activeElement` went to BODY and the rest of the word went
nowhere. `sp2FpDraw` now records the focused field and its caret and gives both
back after the redraw, which fixes the new box and the old ones at once.

### Cost

90 steps green at 1512x950, clip check clean searching, with the menu, and on a
facet's own box. The step checks the field is the DS one (wrapper class,
`type="search"`, 320px, the X showing only with a value), that results carry
their source, that a range found by name draws its slider, that ticking a result
stages it, that an empty search says what was looked for, and that the menu
returns when it is cleared.

## Round 82 - a view's description reads on hover, and the guide gets its pictures

**The description was on the browser's own tooltip** (`title`), which arrives a
second late and in the operating system's type. It is now the design system's
tooltip: `.sp2-vr-tip`, shown on hover of the tab, hidden again while that
view's own ⋮ menu is open, since both hang off the same wrapper. A view with no
description shows nothing at all. The step reads the tooltip's text and its
computed display, and - since `:hover` cannot be fired - checks the stylesheet
carries a rule that shows it.

**Fifteen screenshots for the feature guide,** rendered off a throwaway copy of
the planner rather than captured by hand. `_shot.html` was the file plus a
bootstrap that reads `location.hash`, puts the page into one named state
(filter panel searching, driver blocks, an overloaded rig, the split dialog, the
toast after a real split) and writes the box worth cropping into
`data-crop`. Headless Chrome at 1512x950 and a device scale factor of 2 took
each one with `--screenshot --dump-dom` in one pass, so the picture and its crop
box come from the same render; PIL cropped and sized them to 1400px. The file is
deleted, like `_clip.js`.

**Two traps in that method,** both worth remembering:

- **Virtual time runs the clock forward**, so a toast hid itself before the
  shutter. The recipe clears its timer and holds it open.
- **The window settles at its full height after the first layout**, so a box
  measured at 150ms put bottom-anchored elements about 87px high. Anything
  anchored to the bottom (the toast, the day bar) is cropped against the
  settled height instead.

### Cost

90 steps green at 1512x950, clip check clean with all six view tooltips forced
open and at rest.

## Round 83 - the reading is a match, and a banner

**"No compartment on BT-4 can take it" was on every card.** It is a property of
the RIG, not of any one order, so it is said once: a banner over the orders
list (`#sp2Bn`, 8px each side, above the scroller), and only while it is true of
every unplanned order on the list. The per-card sentence for that case is gone;
the card's own reading still says "No room on BT-4", which is the part that is
about the card.

**The reading is a MATCH now, not a share of free space.** The question the
utilization sort asks is whether the gallons ordered meet the gallons free, so
that is what it answers: `fits / total`, the share of the ORDER the rig can
take. 2,750 gal ordered against 2,750 free is **100% match**; 4,000 against
2,800 is **70% match - needs a split order**. The old number was the inverse
reading - how much of the free space the order would take - which answered a
question nobody was asking at that moment and went past 100% on anything too
big.

**And it is a banner on the card, not a pill in its head.** `.sp2-fitbar` is the
card's first child, `margin:-12px -14px 10px` so it runs edge to edge with no
air above it or at its sides; the card's own `overflow:hidden` rounds its top
corners. Green for a whole match, info-blue for one that needs a split, quiet
grey for no room. The head is back to the order, its type, its status and the
chevron.

A splittable order still carries the sentence under its window saying what the
split would put on, in gallons and compartments - the banner says how much, the
sentence says what and where.

### Cost

90 steps green at 1512x950, clip check clean ranked, with the banner up, and in
time order. The step now reads the bar's text against `f.pct`, checks the bar is
the card's first child and flush to its rim on three sides, and checks the list
banner is up only when every order on the list is stuck.

## Round 84 - air above the folded strip

The strip that holds at the top of the Driver & truck column once the open rig
has scrolled past was sitting against the column's own header. It now has 10px
above it.

**Padding, not margin, and the strip spans the column.** `.sp2-fold` keeps its
contract - a negative bottom margin equal to its own height, so showing and
hiding it moves nothing - and `offsetHeight` counts padding but not margin, so
the air had to be padding or the cancel would stop cancelling. The 16px gutters
moved from margin to padding too, which leaves the card exactly where it was
and gives the strip the full width of the column; with an opaque background
that air masks the lanes instead of letting them scroll through it.

### Cost

90 steps green at 1512x950, clip check clean folded and at the top of the list.
The fold step now checks the card sits at least 8px below the strip's top, that
the strip spans the column, and that it is not transparent.

## Round 85 - only the rig being worked on is open

Every other lane is collapsed to its two head rows: who is driving, and what
they are driving. Twenty expanded lanes were a column you scrolled past; now
the whole roster is scannable and the open rig is the one thing with detail in
it.

**A collapsed lane says what the load plan occupies.** The truck row already
carried the reading, so nothing new was needed: an untouched rig reads
`Transport · 5 compartments · 10,500 gal`, and a partly planned one reads
`4 orders · 73% · 2,050 of 2,800 gal` - how much of its tanks the plan has
taken. Collapsed lanes are 68px against the open rig's 530.

**The state is simpler than it was.** `sp2LaneShut` was a map of individually
shut lanes that nothing ever wrote except the column's own tool, and lanes
started open. It is one flag now - `sp2LanesOpen`, false by default - and
`sp2LaneIsShut(k)` is `k !== sp2Driver && !sp2LanesOpen`. The tool opens them
all and puts them back; the rig being worked on is open either way.

**The suite follows the board.** Eleven steps read what is INSIDE an unselected
lane - its bars, route, shift, warning banner, chips - so they open the lanes
first through `openLanes()`, the way the tool does. The step that asserts the
tool's own state asks for the default back first, since by then another step
has opened them.

### Cost

90 steps green at 1512x950, clip check clean collapsed, expanded, and collapsed
again.

## Round 86 - the collapsed lane wears its fill

A bar under the two head rows: the track is the rig's capacity, the fill is
what is in its tanks. The numbers beside the rig say the same thing, but a
column of twenty is read by its bars - 73, 78, 78, 80, 80, 86 down the roster
is a shape you take in at a glance and a list of percentages you do not.

It is `.sp2-ct-bar` again, the bar the compartments already wear, once for the
whole rig: 6px, pill, `--fp-card-1` track, `--fp-ink-1` fill. An untouched rig
shows an empty track, which answers "what is the full capacity" on its own.
The open rig does not carry it - it has the compartments table, the drawing and
the readings bar instead.

### Cost

90 steps green at 1512x950, clip check clean collapsed and expanded. The step
now checks every collapsed lane carries the bar, that its width matches the
tanks to within a point, and that the open rig does not carry it as well.

## Round 87 - Truck utilization, and the clock comes off the chips

The chips under the open rig now sit under a heading: **TRUCK UTILIZATION**, in
the same small caps as "FILL THE COMPARTMENTS WITH ROOM LEFT" below them, so
the two sections read as siblings. The heading takes a line of its own
(`flex:0 0 100%`) and leaves the chips the row they had.

**The time is off the chip.** A chip said `07:00 D-5157223 2,150 gal · 20% of
truck`; it now says `D-5157223 2,150 gal · 20% of truck`. The clock belongs to
the order's place in the day, which the route beside it already runs in order
and the orders column states on every card. In a row about how full the truck
is, it was the one thing not about that.

### Cost

90 steps green at 1512x950, clip check clean at rest and expanded. The step
checks the heading is there, names the unit, sits above the chips, and that no
chip carries its order's clock.

## Round 88 - cross-checked against the design system

**The small caps are the DS's own.** FPDS's order card spec: "Units, grouped by
spacing, no rules between them - a 10px uppercase heading + one shape", with
`unit heading text-[10px] font-semibold tracking-[0.14em] uppercase
text-muted-foreground`. Both headings on the rig card are exactly that, and so
is the filter panel's section heading. UX-167's sentence case governs the WORDS
("Truck utilization", not "Truck Utilization"); the small caps are the unit
heading's type, set in CSS.

**The spacing was genuinely off, and a dead rule was why.** The DS spaces a
card's units 16px apart and 6px inside one. `.sp2-ln-stops` was declared TWICE:
the real rule at the top of the sheet, and a later leftover
(`display:flex;align-items:center;gap:12px;`) from a design where the unit was
one unwrapping row with a label pushed to its end. The label had gone; the rule
stayed, and being later it won - no wrapping, 12px gaps everywhere. Deleting it
and its orphaned `.sp2-ln-stops-lbl` let the real spacing through.

Measured on the open rig now: compartments band to chips **16**, heading to its
chips **6**, chips to the fill section **16**, fill heading to its first
suggestion **6** (was 8).

### Cost

90 steps green at 1512x950, clip check clean at rest and expanded. The step
measures all three gaps, so a third copy of the rule cannot quietly win again.

## Round 89 - one match, and the best one first

**Two words for one idea.** A card said "70% match"; a suggestion said "Rig at
82%". There is now ONE match, defined once and said everywhere: **the smaller
of the two gallons over the larger** - what was ordered against what is free.
100% is an exact meeting either way round; under it the order leaves room; over
the room it needs a split, and the words say so.

That changes the card for an order that fits with room to spare: it used to
read "100% match" because the whole order went on, and now reads how closely it
meets the room - 550 gal against 2,300 free is a 24% match. Which is what the
Utilization sort was ranking by all along, and what Pavan asked for in round 83:
"if both are 2,750 gallons, then 100% match".

**The suggestions were climbing.** "Rig at 48% / 66% / 82%" was a running total
- each row assumed the rows above it had been taken - so the best-looking
number came last and the first row looked the weakest. Each row now carries its
own match against the room the section's own heading states ("2,300 gal of
room"), so the numbers are checkable by eye, and the list is sorted best first.
The rig's ending fill is still in the row's hover.

### Cost

90 steps green at 1512x950, clip check clean at rest, ranked by utilization,
and on a rig offering three suggestions. The step now derives the match itself
from the gallons, checks no reading goes over 100%, and checks the suggestions
never climb.

## Round 90 - the rig you are working in stays open

Clicking anywhere in the open rig collapsed it. The lane's own click handler
toggled: on the rig you were already on it set the driver to none, and since
round 85 the open state follows the driver, so the card shut under the hand
using it. Every press inside the card - a compartment row, an order chip, the
drawing, a suggestion - reaches that handler on the way up, so it happened
constantly.

`sp2LaneClick` now returns early when the lane is already the one being worked
on. You leave a rig by going to another one, which collapses the one you left
and opens the one you moved to, as before.

The planner therefore always has a rig selected. The one place that mattered -
Utilization is offered only with a rig to rank against - keeps its guard; the
step sets that state directly now instead of reaching it by a gesture that no
longer exists.

### Cost

90 steps green at 1512x950, clip check clean at rest, after a press inside the
open rig, and after moving to another one. The collapse step now presses inside
the open card and fails if it shuts.

## Round 91 - the rig you are working on leads the list as a block

The chosen rig's orders have led the column since round 64, but as the first
few rows of a long list. In its natural order the column now leads with the
BLOCK the Driver sort draws - head card, driver, rig, "4 orders · 7,750 gal" -
and the rest of the list follows under it. Planned, All, or any other view: if
a rig is chosen, its orders are one thing at the top.

Inside the block the cards drop their driver line, as in any block, and the
"1h later" labels go: the block answers what this driver is carrying, not the
shape of the day. The rest of the list keeps both. The head card is draggable
like any other block's, so the rig's whole run can be re-planned in one move.

It holds only where the list has a natural order (`sp2Sort === 'time'`). Ranked
by utilization the list is a ranking of candidates, so it stays a flat ranked
list; sorted by driver the whole column is already blocks.

### Cost

90 steps green at 1512x950, clip check clean in All, Planned, grouped by driver
and unplanned. The step checks the block leads the column, holds exactly that
rig's visible orders, is headed by the driver, carries no repeated driver line
or wait label, and that the planned cards below it still say whose they are.

## Round 92 - V2, switched in place

**One screen, two versions.** A V1 / V2 segment at the far right of the saved-
views row, after the filters switch. `sp2Ver` is the whole of the state and
`sp2V2()` the whole of the test; nothing is duplicated, so a change to the card,
the chips or the drawing lands in both unless it is explicitly one or the other.

**The head reads once, in both versions.** `74% · 7,750 of 10,500 gal` became
`74% of 10,500 gal`. What is in the tanks and what is free is on the bar under
the compartments, a few lines below; saying it twice on one card was the same
sentence in two places.

### What V2 changes

**The offers move into a sheet.** "Fill the compartments with room left" is
gone from the lane; a **Recommendation** button sits in the corner of the
drawing's box and opens a 560px sheet: the rig drawn at the top with what is in
its tanks and what is free, then an offer per recommendation - order, type,
ship-to, address, match, gallons, window, run from the rack, its product lines,
and where the fuel would land - each with **Add**. Adding plans it and redraws
the sheet, so the drawing fills under the hand that is choosing. **Apply**
closes it; the board behind has been moving with every Add.

**The utilization moves onto the reading.** The "Truck utilization" chips are
gone; hovering the share in the head brings up the table they stood for - a row
per order with its product, the compartments it is in, its gallons and its
share of the truck, and a total.

### Cost

91 steps green at 1512x950, clip check clean in V1, in V2, with the breakdown
open and with the sheet open. The V2 step walks the whole path - both units
gone, the head's wording, the breakdown's rows against the orders on the rig,
the button, the sheet's size and drawing, an offer's match, Add filling the
sheet without closing it, Apply closing it with the board agreeing - and puts
the day back as it found it.

## Round 93 - the recommendation card stays

A card the sheet has shown once stays on it, added or not. Add it and the card
does not change: a green tick and the word **Added** appear on its foot line,
the line names the compartments its fuel went into ("In C4 and C5"), and the
act beside it becomes **Remove**, which takes it off the rig and hands the card
back as it was. The rig at the top of the sheet moves both ways with it.
Tinting the whole card said the same thing a second time, loudly, and was taken
back out (round 93a).

The list only grows while the sheet is open: `sp2RecSeen` keeps the order the
cards first appeared in and whatever the picker offers next joins the end, so
nothing re-sorts under the hand. Each card keeps the match it was offered at
(`sp2RecMatch`), since that is the number you decided on. When nothing more
fits, the line that used to replace the list now sits under it: "Nothing else
fits on LT-31 as it stands."

### Cost

91 steps green at 1512x950, clip check clean with the sheet open, after an add
and after a remove. The step adds, checks the card stayed, carries a tick that
says Added, did NOT change colour, offers Remove and no longer offers Add, then
removes and checks the card and the rig both come back to where they were.

## Round 94 - two corrections to V2

**The added card keeps its colour.** A tinted card said the same thing the mark
says, and louder. Added now reads as a green tick and the word **Added** on the
card's foot line, with **Remove** beside it; the card itself is the card,
whatever state it is in.

**The Recommendation button sits top right** of the drawing's box, 10px from
each edge, clear of the rig.

### Cost

91 steps green at 1512x950, clip check clean in V1, in V2 and with the sheet
open. The step now checks the added card carries a tick and did NOT change
colour.

## Round 95 - the split detail moves behind an i, and V2 is the default

**The banner asks, the i answers.** A card reading "31% match — needs a split
order" now carries an **i** at the end of that line. Hovering it gives the
words that used to be a sentence under the window: "Split it and 2,750 gal goes
in — C4 and C5, filling 100% of the 2,750 gal free. 6,150 gal stays for another
truck." The sentence is gone from the card; the same words, on demand, where
the question is raised.

The card clips its own overflow, so the tooltip is held inside the card's width
(`left:12px; right:12px` off the banner, which spans it) and drops just under
the banner. The bar itself stops hiding its overflow - its words truncate on
their own span instead - or it would cut the tooltip off at 26px.

**The screen opens on V2.** `sp2Ver` starts at `'v2'`; V1 is one switch away at
the end of the views row. The suite reads V1 for its body - it is the fuller
screen - so its first step asserts the default and switches, and its last step
hands V2 back.

### Cost

93 steps green at 1512x950, clip check clean. Two new steps: the screen opens
on V2, and the run gives it back on V2. The split assertions now read the
tooltip's words and check it is hidden until the i is hovered.

## Round 96 - one tooltip, at the end of the banner

**Two tooltips were coming up.** The bar carried the browser's own `title`
("Against Ivan Petrov · LT-31 — 2,750 of 8,900 gal would load…") as well as the
one behind the i, so hovering raised both. The bar keeps its `title` only where
it has no i; a card with the i has one tooltip, the one with the answer in it.

**The i sits at the banner's right end** - the words take the room
(`flex:1`) - and reads heavier: 14px at stroke 2.6, full strength, dimming
slightly on hover rather than the other way round.

### Cost

93 steps green at 1512x950, clip check clean at rest and with the tooltip open.
The step now fails if a card with an i also carries a `title`, or if the i
drifts more than the bar's own padding off its end.

## Round 97 - the board recommends what should go where

A **Recommendations** entry in the Driver & truck header, after the two icons
and a rule, with the count beside it. It opens a sheet of pairings read across
the whole day.

**What it looks at.** Every rig on duty that still has room and is not over
capacity, against every order with nowhere to be - the unplanned ones, plus the
one order that broke each over-capacity rig, which is how a PLANNED order
enters the list. For each pair it asks the three questions the drop gate asks:
does the whole order fit the compartments as they stand, is it inside the
room the rig may still be committed to, and can this driver run it inside their
shift and hours. Nothing that would fail a drop is recommended.

**How it ranks.** By the same match said everywhere - the smaller of the two
gallons over the larger - with the rig's resulting fill as the tie-break. It is
greedy and says so: the best pair is taken, that rig's compartments and room
are updated, and the next best is found against what is left. So no rig and no
order appears twice, and the list is read and applied top to bottom.

**A row** is the order, its ship-to, the match, the gallons, the window, the
rig it goes to (or `BT-4 → BT-34` for a move off an over-committed rig), where
the fuel lands and what it takes the rig to, with **Add** - or **Move**, when
it comes off another rig. Applied, the row stays and reads "✓ Planned", and
the header's count comes down.

Seeded day: 15 recommendations, 1 of them a move, the first four at 100% match
taking their rigs to 100% full. The whole pass is memoised per render.

### Cost

94 steps green at 1512x950, clip check clean on the header, the sheet and after
applying. The step checks the entry sits after the rule, that the count matches
the list, that every recommendation is runnable and whole, that no rig or order
is spoken for twice, that the list never climbs, and that applying one holds
its row, marks it and takes one off the count.

## Round 98 - the match is drawn, and the breakdown has a shape

**A recommendation is a pairing, so it is drawn as one.** The sheet is 860px
and every row is three parts: the ORDER on the left (number, ship-to, window,
gallons, its product lines), the RIG on the right (truck, driver, class, the
gallons free, a bar showing what it holds with what this order would add drawn
on the end of it in green, and what it would come to), and between them a line
with the match sitting on it - `100% MATCH`, and "off BT-4" where the order
comes off another rig. One act under the pair: **Match and add**, or **Move it
here**.

**Applied, the row says what it did** - "In C3 on TW-7", "now 100% of 5,000
gal" - carries the tick and **Remove**, which takes it off and, for a move,
puts it back on the rig it came from. The header's count moves both ways.

**The breakdown is chips again.** Hovering `74% of 10,500 gal` gives the chips
the Truck utilization unit used to carry - one per order, each with its share
of the truck - rather than a table.

**And it has a shape.** A pie button on the readings' own line, beside planned
and free: pressing it opens the same breakdown with a donut beside it, a slice
per order in its product's colour, the free space in grey, the fill in the
middle. A click anywhere else shuts it, as with every other pop-up here.

### Cost

94 steps green at 1512x950, clip check clean at rest, with the donut open, with
the sheet open and after a match. The step now checks a match is two cards with
the percentage sitting between them on a line, one act under it, and that
applying and removing move the order, the row and the count both ways. Two
assertions that read "the last span" or the old table were made to name what
they meant.

## Round 99 - a recommendation is a LOAD, not a pairing

**A rig is offered as much as it can carry.** The engine builds each rig's best
load out of what is unplanned: it adds the order that fills the rig most, then
looks again at what is left of the room, up to four orders, stopping when
nothing else goes in - room, compartments or the driver's hours. The rig with
the best load is committed, its orders come out of the pool, and the next rig
is built against what remains. Every rig that can take something gets its turn.

The match is the whole load against the room: three orders making 2,750 of
2,750 gal free is a 100% match, and reads as one recommendation.

On the seeded day every recommendation comes out as a single order, and that is
the right answer, not a missing feature: each is already maximal - after it,
nothing else fits the room, the compartments or the shift (checked rig by rig).
Sets appear the moment no single order fills a rig.

**The match left the middle.** It sits on the row's own line above the pair -
`100% MATCH · 2 orders · 1,250 gal into TW-22` - with the tick beside it once
applied. Between the cards there is now only a line and an arrow, which is all
that join needs to say. The orders stack on the left, one card each, with where
each one's fuel lands; the rig is on the right with its bar; the act is alone
on the foot.

### Cost

94 steps green at 1512x950, clip check clean at rest, with the sheet open and
after a match. The step checks a recommendation's gallons add up and fit the
room, that no rig or order is spoken for twice, that a card is drawn per order,
that the match is on the head and NOT between the cards, and that applying and
removing move the whole set.

## Round 100 - four corrections

**The mark on the readings line IS the reading.** The pie glyph was a poor
drawing of a chart; it is now a 16px donut filled to what is in the tanks, so
the mark itself says 74% before anything is pressed. Hovering it opens the
breakdown; pressing it pins the same thing with the full-size donut beside it.
The card is as wide as the chips in it (340px hovering, 460px pinned) instead
of a fixed 520.

**Ticking orders says what they would do to the open rig.** The picked chip now
reads `3 picked · 2,750 gal · 100% of the 2,750 gal free on LT-31`, green from
95% of the room, red the moment it goes over: `5,700 gal · 2,950 gal more than
LT-31 can take` - while the ticks are still there to take back.

**The match reads as one line, on the act's line.** `100% match · 4 orders ·
5,800 gal into PB-10` with the button at its end, instead of a stacked pill
above the pair. Between the cards there is only the arrow.

**And the day now has a four-order load in it.** Every cut in the seed sizes ONE
order to a rig, so the board's best answer was always "this order fills that
truck" - checked rig by rig, each recommendation was already maximal. That is
the data, not the work: a tank wagon running four drops of four grades is an
ordinary day. So one untouched multi-compartment rig has four unplanned orders
cut to its own compartments, a different grade each, and the board recommends
the lot as one match: **4 orders · 5,800 gal into PB-10 · 97% match**.

The engine behind it now searches for the best LOAD rather than the biggest
order: a beam of fourteen partial loads, extended one order at a time to a
depth of four, and where two loads fill the rig within a fiftieth of each
other the one that clears MORE orders wins.

### Cost

94 steps green at 1512x950, clip check clean at rest, hovering the donut,
pinned, and with the sheet open. The step checks the picked chip's wording and
its two marked states, and that the match reads as one line on the act's line.
A stale-node bug in the chips step was fixed: it captured the lane, re-rendered
it half a dozen times, then measured a detached box and read zeros.

## Round 101 - less between the cards, less in the tooltip

**Nothing between the order and the rig.** The line and the arrow are gone; the
pair is two columns side by side, and the rig's own ground is what separates
them. The foot line already says which way it goes - "4 orders · 5,800 gal INTO
PB-10".

**The split says two things and stops.**

> **Split it**
> 2,750 gal goes into C4 and C5, and 6,150 gal needs another truck.

The percentage of the free space it would fill is out: the banner above it is
already a percentage, and the question the i answers is what happens to the
gallons, not how to feel about them.

### Cost

94 steps green at 1512x950, clip check clean at rest, with the tooltip open and
with the sheet open. The step now checks the split opens with the act, names
what still needs a truck, carries no percentage at all, and is two lines.

## Round 102 - the donut comes up either way

The breakdown behind the mark on the readings line carried the donut and the
share in its middle only once it was PINNED; hovering gave the chips alone. It
is the same answer either way now - 76px hovering, 92px pinned - so "74%" and
the slices are there the moment the pointer lands.

Two things the suite had to learn with it: the donut is an illustration, so it
is exempt from the oversized-icon check the way the tanker already is; and
whether the breakdown is open is read from its own class, not from computed
display, which depends on where the mouse happens to be sitting when the run
reaches that step.

### Cost

94 steps green at 1512x950, clip check clean at rest, hovering and pinned.

## Round 103 - the recommendations sheet is tabbed by kind

Fourteen recommendations in one list answers "what should go where" but not
"what KIND of thing is being suggested". Three kinds exist, and a planner wants
them apart: a rig standing empty that could take a load, a rig already
part-loaded that could take a little more, and an order on a rig that cannot
carry it, which has to move somewhere.

So each recommendation is stamped with its kind as it is made - while the board
still looks the way it looked when the answer was worked out, not after
applying one has changed the rigs underneath it - and the sheet leads with a
tab per kind: All, Unplanned to empty rigs, Unplanned to part-filled rigs,
Planned to another rig.

The number on a tab is what is still to apply there, so All always reads as the
header button does. A tab with nothing in it stays clickable and says "Nothing
of this kind today" rather than going dead - a dispatcher asking "are there any
moves?" deserves the answer, not a disabled control.

The tabs are each their own width in a track that hugs them. An equal split
gave "All" a quarter of an 860px sheet beside labels three times its length.

### Cost

94 steps green at 1512x950, clip check clean on all four tabs.

## Round 104 - the order card in the sheet reads like the order card in the column

The card on the order side of a match was a name, a time and a sentence. The
card in the orders column is the same facts behind marks - a pin for the
ship-to, a clock for the window, a drop for what is on it - and the sheet is
where you decide whether to accept a pairing, so it should not make you read a
different shape of the same order.

The sheet's order card now carries: the order and its state as a pill, the
gallons, then pin / ship-to, clock / window, drop / "3 products" with the Blend
pill where there is one, and an arrow line saying which compartments the fuel
goes into.

The lead paragraph above the list is gone. It explained the ranking to someone
reading the sheet for the first time and then cost every later reader four
lines before the first recommendation.

One thing the icons exposed: a recommendation is a whole LOAD, but the "where
it goes" sentence was asked of each order ON ITS OWN, so all four orders of the
PB-10 load said "into C1". They are packed against one rolling copy of the
compartments now - C1, C2, C3, C4 - which is what would actually happen.

### Cost

94 steps green at 1512x950, clip check clean on all four tabs. The step now
checks every line of an order card has its own mark, that the card says where,
when and what, and that no two orders of one load are sent to the same place.

## Round 105 - what is on the order, and how full the rig ends up

Two changes to the match, both about reading it at a glance.

The products line carried one mark and a count - "3 products" - and under it a
sentence saying which compartments the fuel would go into. The count is not
what you are matching; the grades are. So the line keeps its single mark and
lists every product with its own gallons, and the compartment sentence is gone.
"Match and add" is the act; where it lands is the rig's business.

With that line gone, the running pack of a whole load (round 104) is no longer
drawn, so it is no longer worked out.

The rig's bar was black for what is on it and green for what this would add,
whatever the result. It now runs grey until it fills, and the fill takes the
colour of the level the rig ENDS at: orange while there is room going spare,
amber in the middle, green from 95% up. Both parts of the fill take that
colour, the added part lighter, so the bar reads as one level rather than two
facts.

Nothing in the palette is a true yellow, and mixing orange with green gives
mud, so the three stops are declared as their own tokens in this prototype -
the low stop is the brand orange, the high stop the success green.

### Cost

94 steps green at 1512x950, clip check clean on all four tabs. The step now
checks the products line carries exactly one mark, that every product on it
shows gallons, that they add up to the order, that the compartment sentence is
gone, and that each bar's class and colour match where its rig would end up.

## Round 106 - one product to a line, and the Unified View's button

Three products wrapped across a line read as one long string of names and
numbers. They stack now, one to a line, with the gallons in a column of their
own beside them, so a four-product blend reads down instead of across. The
single mark stays on the first line, and the Blend pill holds the right edge of
that line - it marks the group, not a product.

The board's Recommendations entry is now the one Unified View already uses on
3PL's recurring orders: an outline in the sparkle's violet, the grayscale
sparkle, and the count in a light wash of the same violet. Nothing in FP DS
changed - the button was read from `prototypes/unified-view/threepl/
RuleRecommendations.tsx` and rebuilt here in this prototype's own vocabulary,
which keeps the violet as a fallback value rather than declaring the token.

A rig's own offer, beside the drawing, is a word now - no outline, no fill, no
mark. Two buttons of equal weight on one screen made the board-wide answer and
one rig's answer look like the same size of thing, and they are not.

### Cost

94 steps green at 1512x950, clip check clean at rest, on all four tabs of the
board's sheet and in a rig's own sheet. The step checks the sparkle and the
violet outline on the board's entry, that the rig's offer carries no border,
fill or mark, and that several products stack with their gallons in one column.

## Round 107 - the tabs sit closer, and the day has drops of several grades

With the lead paragraph gone the tabs kept its air: 32px above them against
18px below. They sit on the sheet's own padding now, 18px either side.

The second change is in the data. Every pass that cut an order to a rig cut it
to ONE grade, so the board's answers were a column of single-product orders
with the occasional blend. A drop of two or three grades into two or three
tanks is just as ordinary a day, and the sheet should show what one looks like.
So beside the four-order load, five more untouched rigs each get one unplanned
order cut across two or three of their own compartments.

Six of the fourteen recommendations now carry an order of several grades, two
of them at 100%.

A first attempt put the multi-grade cut inside the pass that sizes orders to
the fleet. It changed nothing: that pass only takes rigs with nothing to be
offered, which are the nearly-full ones, and a nearly-full rig has one empty
tank, not two. It came out again rather than sit there unexercised.

### Cost

94 steps green at 1512x950, clip check clean at rest, on all four tabs and in a
rig's own sheet. The step now checks there is no more than 20px of air above
the tabs, and that at least four recommendations carry an order of several
grades.

## Round 108 - the breakdown was never shut

The donut's breakdown came up on hover as well as on a press (round 102), which
put it over the lane whenever the pointer crossed the readings line. It opens
on a press now, and a press shuts it.

Underneath that was a plainer bug: the card was showing on EVERY lane all the
time. `.sp2-rig-foot span{display:inline-flex}` is a blanket rule on the foot,
and it outranks a single class, so `.sp2-pie-pop{display:none}` never applied.
Both of the card's rules are scoped to the foot now, which is enough to win.

The chips ran into the card's edge because hovering capped it at 340px while
its contents needed 377. The cap is one width now, the chips stack a line each
so the card is as wide as its widest line, and the padding went to 12/14.

### Cost

94 steps green at 1512x950, clip check clean at rest, with the breakdown open
and with the sheet open. The step now checks the card is shut at load - by
computed display, not just by its class - that nothing opens it on hover, and
that every line of it sits inside the padding.

## Round 109 - the rig side is the rig, drawn

The two halves of a match were the same width, and the wrong way round: the
orders are words and numbers and the rig was a bar. The pair is 0.82 / 1.18
now, and the rig half carries the lane's own drawing - the same tanks, filled
to the same levels, and the trailer under the truck when one is hitched.

The card reads: the driver's photo and name on one side of the head, the truck
icon and its name - plus the trailer's - on the other; the drawing under them;
the gallons free; what the rig would end up at; and, closing the card, what
kind of truck it is. The compartment count came off: the drawing counts them.

The progress bar is gone, and the three fill-ramp tokens from round 105 with
it. A bar said how full the rig would be in the abstract. The tanks say it in
the thing itself.

The drawing is made at a fixed 230px and scaled to the column, because the
sheet cannot know how wide the column is while it is building the row, and an
SVG does not mind.

### Cost

94 steps green at 1512x950, clip check clean at rest, on all four tabs and on a
hitched rig. The step checks the photo, the driver, the truck's name, one
drawing per vehicle, that no drawing is wider than its card, that the kind of
truck closes it with no compartment count, and that the rig gets the wider half.

### Correction - the "bundle-only failures" were the window, not the bundle

Three pushes carried a line about eight failures the merged bundle had and the
single screen did not. They were not the bundle's. The suite has to run at
1512x950 - it says so in its own first line - and the bundle runs were being
made at whatever width the pane had reset to. At 1512x950 the bundle has been
green the whole time, at round 108's code and at round 107's.

So round 108's commit message is wrong where it says the breakdown card
standing open was what those failures were. The card WAS standing open, and
that was a real bug worth fixing; it had nothing to do with the eight.

## Round 110 - the drawing keeps its own length, and the offer moves under it

A compartment never draws narrower than its floor, so every rig comes back from
the drawing at its own width: a three-tank wagon is a short picture, a
five-tank transport a long one. Stretching each one to fill the column threw
that away and magnified the short rigs - a bobtail came out the length of a
road train, and looked enormous for it.

One factor is applied to every drawing in the sheet instead, held between 150
and 300px. Three tanks now draw 208px, four 248px, five 289px, and the sheet
reads as a fleet of different vehicles rather than one vehicle at one length.

On the lane card, the rig's own Recommendation sat at the top right of the
drawing's box, which on a hitched rig is where the trailer is. It sits under
the drawing now, centred on it.

### Cost

94 steps green at 1512x950, clip check clean at rest, on a hitched rig's lane
and on all four tabs of the sheet. The step checks every drawing is inside the
floor and ceiling, that a rig with more tanks is drawn longer than one with
fewer, and that the offer is below the drawing and centred on it.

## Round 111 - the rig card carries its weight across

Everything on the rig side of a match hung off the left edge: the drawing, then
the gallons free under it, then what the rig would end up at. The card was all
weight on one side with air down the other.

The reading holds the left now and the rig the right, on one line between them.
The head and the kind of truck still run the card's full width.

The drawings came down a notch with it - 0.54 rather than 0.6, so 187 / 224 /
260px for three, four and five tanks - because at the old size a five-tank
transport left the reading 153px and "would be 100% of 10,500 gal" wrapped. It
is one line on every card now.

### Cost

94 steps green at 1512x950, clip check clean at rest, on all four tabs and on a
hitched rig. The step checks the rig sits to the right of the reading and
reaches the card's edge, and that the would-be line does not wrap.

## Round 112 - the rig opens where it sits

Choosing a rig hoisted its lane to the head of the column. The card you had
just pressed was no longer under your hand, and the next choice moved the list
again - the press and the card had stopped agreeing with each other.

The lane stays where the sort put it now. It opens in place, every other lane
stays collapsed, and the column keeps its order. Where the column is scrolled,
the card is held at the y it was pressed at: collapsing the rig you were on
changes what stands above this one, so the scroll gives that height back. At
the very top of the list there is no scroll to give, and the card rises with
everything else. A rig chosen from somewhere other than its own lane is
scrolled to instead, since an off-screen lane has no place to be held at.

What has not changed: leaving a rig with room still asks first - "LT-31 still
has room ... Move to PB-40?" - and the card opens where it sits once that is
answered. The folded strip still holds at the top of the column once the open
card has scrolled past, and the orders of the rig being planned still lead the
orders column as a block.

### Cost

94 steps green at 1512x950, clip check clean. The step was rewritten: choosing
a rig from down the list must not reorder the column or move that lane, only
one lane may be open, and pressing a lane in a scrolled column must leave it
within 2px of where it was pressed.

## Round 113 - the card is carried to the top as it opens

Round 112 left the card where it was pressed. Choosing a rig now carries it to
the top of the column instead - by scrolling, not by reordering the list, so
the column keeps the order the sort gave it.

It runs in two beats rather than as a jump and then another jump.

1. The card is put back exactly where the press left it, since collapsing the
   rig you were on changes what stands above this one.
2. It grows from the height it had collapsed to the height it needs, over
   300ms, and the column lifts it 90px while it does - enough to show it is on
   its way, not so far that the list is pulled out from under the eye.
3. Once it is open, the column carries it the rest of the way to the top,
   landing it on the same air the first card sits on - that air is the lane's
   own padding, so there is nothing to keep in step.

Near the foot of the list the column runs out of scroll and the card lands as
close to the top as the list allows. A rig chosen from somewhere other than its own
lane is scrolled to without the growth, since there was no collapsed card to
grow from. Reduced motion gets the end state with no animation at all.

### Cost

95 steps green at 1512x950, clip check clean. The suite grew an async step
form for this one: it presses a lane that is on screen, checks the card is
given a height transition rather than appearing at full height, waits for the
motion, then checks no inline styles are left behind, the card sits within 2px
of the top of the column (or the column is scrolled as far as it goes), and
the order of the column has not changed. It also checks the first beat is a
short lift: a card that has a long way to go must not have travelled more than
140px while it was still opening.

## Round 114 - the orders re-rank themselves for the rig in hand

Every order card says how well it would fit the rig being planned, but the
column stayed in the day's own order until you went into the sort menu and
asked for it. Choosing a rig now re-ranks the column itself: best match first,
then the ones that only go on as a split, then the ones with nowhere to go.
The sort button says Best match while it holds, and picking Time puts the
day's order back.

It fires on the three ways the rig in hand changes - pressing a lane, giving a
driver a different truck, and handing a rig to another driver. It does not
fire when you press an ORDER: that selects the rig the order is on, and
re-ranking there would move the card out from under the press. The horizontal
timeline is left alone, since a time axis cannot be re-ordered.

The ranking itself was wrong for this. It ordered by how much of the room left
an order would take, so the column read 94%, 13%, 9%, 59% - the number the
cards show is the match, and the match was not what the column ranked by.
Within a band it now ranks by the match on the card: 94%, 59%, 24%, 13%, 9%.
Equal matches fall back to the one that takes more of the room. The sort was
called "Utilization", which is what it used to do; it is "Best match" now,
which is what the cards say.

### Cost

95 steps green at 1512x950, clip check clean. The opening-motion step carries
the check: after the rig changes, the sort reads Best match and no order in
the column matches better than the one above it, the rig's own orders aside.

## Round 115 - the orders shuffle into their new order, and wait their turn

The column used to blink into its new ranking. Every card is measured where it
stands, the list is drawn again, each card is put back where it was and let
go - so they slide past one another into their new places over 420ms. A card
on the move passes over the ones standing still. Only the cards the eye can
follow move: one that was off the top and ends off the bottom has nothing to
show for the journey, so it is simply redrawn. The scroller is held where it
was, or the cards would be measured against a list that has already jumped.

And the two columns no longer move at once. Pressing a lane now reads as three
beats: the card grows and lifts, the column carries it to the top, and only
once it has come to rest do the orders re-rank and shuffle. The rig's motion
ends on a watch of the column's own scroll position rather than a guessed
delay, since a smooth scroll says nothing about when it is done.

Measured on a press from the foot of the visible column: growth and lift to
400ms, carried to the top by 900ms, settled at 1000ms, cards sliding from
1100ms to 1500ms.

### Cost

95 steps green at 1512x950, clip check clean. The step now also holds the
order of the beats - nothing may re-rank while the card is still on its way up
- and that the cards slide rather than blink, leaving no card off its place
when the shuffle is over.

## Round 116 - the shuffle every time, and the card comes to the middle

Two things were wrong with round 115.

The cards shuffled the first time a rig was chosen and sat still every time
after. The first choice moved the column from the day's order into the
ranking; after that the sort was already the ranking, so the render at the
START of the press drew the column in its new order and the shuffle, 1000ms
later, had nothing left to move. The column now HOLDS the order it is already
in while a card opens - every render until the card has landed draws the list
exactly as it stood - and only then is it let go. Changing a truck and handing
a rig to another driver hold it the same way, so the cards slide there too.

And the card went to the top, which the last cards in the list could never
reach. It comes to the MIDDLE of the column now, so the rig being planned has
room around it on both sides. The first cards cannot be scrolled that far down
and hold at the top, which is the only place a card may stop short. The column
carries room under its last lane - half of what the open card leaves of the
column's height - so even the last rig comes to the middle and stops there.

### Cost

95 steps green at 1512x950, clip check clean. Pressed three lanes in a row:
11, 7 and 10 cards slid each time, and each card came to rest 0px off the
middle. The step checks the landing against the middle of the column, that a
card at the head of the list is at the top instead, and that the column has
the room under it to centre the last lane.

## Round 117 - the driver block back under the ranking

The chosen rig's own orders lead the orders column as a block - a head card
with the driver, the rig, the count and the gallons, and the orders
underneath, the whole run draggable onto another rig in one go. Round 114 took
it away without meaning to: the block was only drawn while the column was in
the day's own order, and ranking by match is not that order, so from the first
rig you chose the block never came back.

The block no longer asks what the column is sorted by. Ranking the rest of the
list against the rig does not stop that rig's own run being one thing, and the
block keeps the rail, the head card and the group drag it always had. The
ranked column carries the rank numbers through it as before.

Where it shows: Planned and All, and any preset whose list holds the rig's own
orders. Available orders and drivers shows what is still to be assigned, so
there is nothing planned in it to group - that is the preset, not the block.

### Cost

95 steps green at 1512x950, clip check clean. The planned-order step now
switches the column to the match ranking and checks the block is still there,
still holds exactly the same orders, is still headed by the driver, can still
be dragged as one, and still says the driver once rather than on every card.

## Round 118 - every driver a group, and the DS's selected card

### The column reads as runs

Ranked by match, the orders column is no longer a flat list with one block at
the top. Every driver with orders in the list stands as a group: a head card
with their face, name, rig, count and gallons, their orders underneath on one
rail, and none of those orders repeating the driver the head card already
says. The head card drags the whole run onto a rig in one go, as it always
did. Orders nobody has taken stand on their own between the groups, and two
that end up next to each other read as one stretch of list rather than a box
each.

The groups are ordered by the best match in each - the rig being planned
leading, whatever its own match, because it is the one being worked on. On
PB-10 with 6,000 gal free the column read 57, 47, 46, 36, 33, 21, 19, 18.

Time is unchanged: the day in its own order, with the chosen rig's run blocked
at the top.

### The selected card

The planner dressed every selected card in the brand wash - `--fp-selected`
with its orange rim. The token table does call that "you chose this", but the
DS's own board card answers the narrower question: a card you have OPEN is
`bg-fp-table-header` with a `border-fp-outline-2` rim (BrokerBoard, the card's
`on` state), and the brand wash belongs to a ticked row or a chosen preset.

So the chosen rig's lane card, the selected order card and the chosen rig's
group head all wear the DS's selected card now: the neutral grey, the rim that
beats a card's own rim, and the lift the planner's card already had. Logged as
M-061, with M-060 for the grouping the sort change took away.

### Cost

95 steps green at 1512x950, clip check clean on the board and on the grouped
column. The planned-order step now checks there is one group per driver in the
list, that no grouped card names its own driver, and that no group matches
better than the one above it. The selected-card step checks the fill and the
rim against the tokens by name, and that neither is the brand wash.

## Round 119 - runs all the way down, and a chip you can follow

**Every driver, every sort.** The grouping is no longer a thing the match
ranking does: the vertical list IS runs now. Every driver with orders in it
stands under a head card - face, name, rig, count, gallons - with their orders
on one rail under it and none of them repeating the driver the head already
says. The head card stays at the top of the column while its own orders scroll
past and the next driver's head takes over from it. Ranked by match the runs
are ordered by the best match in each; in the day's own order, by the first
stop in each. The rig being planned leads either way. The per-card driver line
is the timeline's, which has no runs to carry it.

**The orders nobody has taken are the last run.** With planned and unplanned
both in the list they no longer sit between the drivers: they are one run at
the foot, headed "Not planned yet" with its own count and gallons.

**A status chip is one state, and a way in.** Status used to collapse into one
chip with a count and the states a hover away - you could remove it but not
follow it. Planned and Unplanned are two chips now, and pressing one takes the
column to its own orders: the unplanned run at the foot, the first planned run
at the head. It is a smooth ride and it lands within a few px of the run.

**The column opens on the rig at its head**, since the list is sorted by the
room each has left - passing over a rig already planned past its tanks, which
is the one lane where nothing can be added.

**The chosen rig's cards are white again.** A card you are working IN is not a
card at rest, so the DS grey came off them; the rim that beats a card's own
rim and a stronger lift carry the selection. The orders column's selected card
and the chosen run's head card keep the grey.

### Cost

96 steps green at 1512x950, clip check clean on the board and on the grouped
column scrolled. A new step holds the chips: two states are two chips, no
count chip with a hover card, the unplanned run exists and is out of view, the
chip reads as a way in, and following it lands on the run. The opening rule is
a function now (`sp2FirstPlannable`) so the step can check the rule rather
than whatever the run before it left selected.

## Round 120 - where the first load runs out

A run can ask for more than the rig carries in one go. The run now says where:
a rule across the cards, above the first order that tips the load over, reading
"Past the first load · BT-4 holds 2,800 gal · 2 loads for 4,300 gal". Everything
under the line needs the truck to go back and refill before it gets there. It
is drawn in the info colour, not the failure one - the run is plannable, it
just takes two loads. A run that fits in one load says nothing.

A run also reads in the order the day runs it now, whatever the column is
sorted by: the load boundary is about sequence, so sorting a driver's own
orders by match would have put the line in the wrong place.

This is the "load-boundary line" from the route/truck optimisation work
(DS Claude 2026 · docs/plan-load-rules.md R9.1), which pairs it with "N loads
required" and a per-compartment "product will run out before this stop" flag.
The first two are here; the per-compartment running balance is not.

### Cost

97 steps green at 1512x950, clip check clean on the line. The new step walks
every run in Planned: a run that fits one load carries no line; a run that
does not carries exactly one, directly above the order that breaks it, naming
the rig, what it holds and how many loads it takes - and every run reads in
time order.

## Round 121 - the add-ons, and the compartments set by hand

### Set what is on the truck

The compartments unit has an edit button in its own head. It opens a sheet
listing every compartment of the rig - truck and trailer - each with its
product, its gallons, what it holds and how full it is. Both are editable: a
compartment can be given any product in the catalogue and any amount up to its
capacity.

This is the other question from the one the table answers. The table moves fuel
between compartments and conserves it - what comes out waits to be placed. The
sheet says what IS on the truck, so it sets rather than moves, and the run is
measured against the answer. The foot of the sheet names every order the tanks
no longer cover and by how much; the same shortfall appears on those orders'
own cards in the run.

### Per-compartment running balance

The run is walked in the order the day runs it, each order drawing its products
out of the compartments holding them. An order that cannot be covered by the
time the truck gets there reads "N gal short by this stop", with the
compartments that are empty by then in its title. A product the tanks never
held is NOT short - that load simply has not been built yet - so only a product
the rig is carrying can run dry on the way.

### Coverage

The day bar leads with coverage: `18% of the day's gallons planned · 45% of its
orders`. The honest detail is in the day panel: per-product coverage, worst
first, so a product no truck carries reads 0% however good the rest looks.

### Why these offers, in this order

The recommendations sheet says it once over the list rather than on every card:
offered in the order that leaves the rig fullest, and to be offered at all the
whole order has to fit the room left, pack into the compartments without being
split, and be reached inside the shift.

### Already there

Two of the add-ons were already built. The route marks a stop whose projected
arrival is past its window ("29m late"), and it marks a stop the truck reaches
before the window opens ("Waits 24m") - the per-stop window check and the idle
wait. "A compartment too small" has no meaning in this model, where a product
spreads across compartments.

### Cost

98 steps green at 1512x950, clip check clean on the board, the sheet and the
day panel. The new step opens the editor from the unit's own head, checks a row
per compartment with both controls, that nothing reads short before anything is
set, that emptying a compartment makes the run answer in the sheet AND on the
order's card, and that a compartment never takes more than it holds.

## Round 122 - a run in two parts, and the pool brought in against a rig

### On the truck, and not

A run holds two different things, and they were drawn as one list. The orders
whose gallons are actually IN the compartments are settled work; the rest are
planned onto the rig and not loaded. The run reads in those two parts now:

- **Orders on the truck** - folded away behind its own count and gallons, with
  a "Show orders" CTA. Settled work does not need to be read every time.
- **Not added to the truck** - open, because that is what is left to do.

A compartment holding nothing credits nothing, whatever it was last promised
to: an empty rig has every order in the second part, which is what an unloaded
plan actually looks like.

### Show unplanned orders

A CTA beside the Orders headline brings the orders nobody has taken into the
column, however it is filtered, read against the rig being planned. They land
as a run of their own at the foot - "Unplanned · could go on LT-16" - ordered

1. what drops into the room left **without being split**, then
2. what only goes on as a split, then
3. nearest to a stop the run already makes.

and each card says how far off the way it is: "3.4 mi from Dean Ltd — Oakland
Depot". Splitting stays on offer on every card, as it was. Measured on LT-16
with 3,100 gal free: WHOLE 3.4mi · WHOLE 3.4mi · WHOLE 5.5mi · WHOLE 5.5mi ·
WHOLE 8.9mi · WHOLE 11.5mi · split 1.5mi · split 1.5mi.

### Cost

100 steps green at 1512x950, clip check clean folded, open and with the pool
in. Two new steps: one checks the fold holds exactly the orders in the tanks,
says how many, and draws none of them until it is opened; the other checks the
pool is absent until asked for, names the rig it is read against, holds no
planned order, never puts a splitting order above a whole one or a further one
above a nearer, and says the distance with the stop it is measured from. Three
older steps now open the fold before reading cards, the way a reader does.

## Round 123 - a day caught mid-load

Every rig left the yard with its whole run already in its tanks, so Planned
could only ever read one way: every order on the truck, every time. A real day
is caught mid-flight, and the column now opens on all three readings.

- **Nothing loaded** - TW-7, HV-28, HV-43. A run planned onto the rig with the
  tanks still empty. No fold and no sub-heading: there is nothing to contrast
  it with, so the cards simply stand.
- **Part loaded** - LT-16 2/4, LT-31 2/4, TW-52 2/4. The first drops are in and
  the rest waits on the rack, so the run reads in both parts at once.
- **Loaded** - BT-4, BT-19, PB-40, PB-55. The whole run in the tanks, folded
  away behind its count.

54 orders are still unplanned, so "Show unplanned orders" has a pool to offer.
The rig that is over capacity is left loaded: its banner is the point of it.

### Available means room to plan into

Emptying those tanks showed up an older reading. Available sorted the lanes by
what was IN the tanks, so a rig with a whole day planned onto it and nothing
loaded sat at the head of the list as if it were free. It ranks by the room
there is to PLAN into now (`sp2RoomRank`), which is what the tab means and
what the yard rigs win on. The same measure moves a lane when its grip is
pressed.

### Cost

101 steps green at 1512x950, clip check clean on Planned. A new step holds the
day's variety: at least one rig in each of the three states, and at least 20
orders still unplanned. Four older steps were corrected rather than worked
around - two that assumed every rig was loaded to the same point, and two that
read Available as fill rather than as room.

## Round 124 - planned is loaded, and Planned says what the day looks like

### Undone

Round 123's mid-load day is gone. A planned order is on the truck again: every
rig carries its whole run in its tanks, and what is wrong with a run - past the
tanks, short by a stop - is said on the orders themselves. The two-part split
stays in the code and still draws when a run is genuinely in two parts; with
every run loaded it reads as one fold per rig.

### The banner

Planned opens on the shape of the day rather than on twenty lanes to read:

`45 orders planned across 10 drivers` · `4 Low` · `4 Moderate` · `2 Great`

Bands are the rig's own fill, the same number its lane shows: **Low** 50% or
less, **Moderate** 50-90%, **Great** 90% and up. Each one is the way in -
press it and both columns hold just those rigs, press it again (or "Show them
all") and the day comes back. A band with nothing in it is held back rather
than offered. The band belongs to Planned: leaving the view puts the day back
whole.

### A day with rigs worth another order

Every rig was planned to 74% or better, so Low was always empty and the band
had nothing to find. A few runs are cut small now - 38% and 46% - which is
what a dispatcher is looking for when they ask which trucks are light.

That, in turn, is why Available ranks by room to plan into: a half-empty
15,500 gal transport has more room than an empty 2,800 gal bobtail, and the
yard-rig step now checks that rule rather than assuming the yard leads.

### Cost

101 steps green at 1512x950, clip check clean on Planned and inside a band. A
new step reads the banner against the model - the counts, the three bands, the
thresholds themselves - then presses a band and checks both columns hold only
those rigs, that pressing it again lets go, and that it does not follow the
reader out of Planned.

## Round 125 - the band on the run's own head card

The Planned banner says how the fleet divides; each run now says where IT
stands, in the same three words and the same three colours: a pill on the head
card beside the count - Low, Moderate, Great - with the fill and the threshold
in its title. The reader no longer goes back up to the banner to place a run.

The orders nobody has taken carry no band: that run is not a rig.

### Cost

101 steps green at 1512x950, clip check clean on Planned. The banner step now
also walks every run and checks its pill reads the band the model gives, is
coloured for it, and that the unplanned run has none.

## Round 126 - the drawing box keeps its own corners

The drawing beside the compartments named the rig and said what kind it was,
under each vehicle. The head row directly above it already says both, so the
name is gone from the picture - and with it the band that was reserved to hold
it. The Recommendations sheet's drawings are bare too, so they lose it as well;
their cards name the rig themselves.

The box's two controls moved into its corners, out of the drawing's way
whatever shape the rig is:

- the compartments pencil, which was floating at the right of the table's
  head row, is now at the TOP RIGHT of the drawing box. The drawing IS the
  compartments, so that is where they are set from.
- the Recommendation link, which sat centred under the drawing, is now at the
  BOTTOM RIGHT of the same box.

Measured: 8px in from the top-right, 10px and 8px from the bottom-right,
neither overlapping the drawing, on a plain rig and on a hitched one.

### Cost

101 steps green at 1512x950, clip check clean plain and hitched. Four steps
were turned round rather than deleted: two that required each vehicle to be
named inside the drawing now require that it is NOT, and that the head row
names it instead; one that wanted the offer centred under the drawing now
wants it in the box's corner and clear of the drawing; and one that measured
the box as exactly the drawing's height now allows the room its corner needs.

## Round 127 - four marks over the drawing, and a named ratio

### The marks

Everything you can do to the rig is in one row in the drawing box's top
corner, in this order:

`✦ Recommendation` │ `+ Hitch` `✎ Compartments` `🗑 Clear`

The offer leads, a divider parts it from the three that change the rig itself.
The plus becomes a minus on a hitched rig and unhitches it. The pencil opens
the compartments sheet. The bin clears the truck when that is the only choice,
and opens the three choices under itself when there is a trailer behind it -
the menu the readings' line used to carry, now hanging under the mark that
opens it. A truck with nothing in it has the bin disabled rather than hidden.

The drawing keeps at least 20px clear of that row, truck or trailer: the floor
is the drawing's own padding, so it holds whatever shape the rig is. Measured
72px on a bobtail and 77px on a hitched transport.

### The readings' line

Hitching and clearing left it, so it is readings only: planned and free at the
near edge, and at the far edge the donut, which now says what it is -
**Order ratio**. It was a 16px mark on its own, which said nothing until you
hovered it.

### Cost

101 steps green at 1512x950, clip check clean plain, with the ratio pinned,
with a trailer, and with the clear menu open. Eight guards moved with the
controls rather than being deleted: four now look in the tools row for the
offer, the hitch, the pencil and the bin; one checks the row is four marks led
by the offer with a divider after it, and that no vehicle comes within 20px of
it; one checks the far end of the readings' line is the named ratio and that
hitching and clearing have left it; one re-reads the clear menu as something a
hitched rig gets, hanging under its mark; and one centres the drawing in the
room below the marks rather than in the whole box.

## Round 128 - the two groups change places

Round 127 put the rig's marks over the drawing and the ratio on the readings'
line. They swap:

- **The four marks are at the far end of the readings' line**, after planned
  and free: `✦ Recommendation` │ `+ Add a trailer` `✎ Compartments`
  `⬇ Empty it`. Each one is boxed now - a bare glyph on a white card read as
  decoration rather than as something to press. The clear menu a hitched rig
  gets hangs upward off its mark, since the marks are on the card's last line.
- **The ratio took the drawing's top corner**, label and all. Its breakdown
  opens downward from there.
- The drawing keeps 20px clear of the ratio - the floor is measured from the
  MARK, not from the top of the box, which is what the first attempt got wrong
  (a tall rig came within 5px). Measured 75px on a bobtail, 80px and 210px on
  a hitched transport.

**A bin was the wrong glyph for emptying a tank** - it says "throw this record
away". It is a tank with an arrow leaving it now, and the words are "Empty
LT-46". Hitching reads "Add a trailer to LT-46" and its opposite "Remove
TR-660 from LT-46".

### The compartments sheet

It opens on the rig itself, drawn above the rows, so the tanks being set are
the tanks you can see. And a compartment can only be given a product this
rig's orders actually call for: the picker holds those, plus whatever is in
the compartment already, plus Empty. On BT-4 that is UNL87 and UNL89 and
nothing else. A rig with no orders on it says so rather than offering the
catalogue.

### Cost

101 steps green at 1512x950, clip check clean plain, with the ratio pinned,
with the sheet open, with a trailer, and with the clear menu open. The suite
caught a real break on the way: the clear mark took over the menu without
taking the id the opener looks for, so every press threw. Its waits for the
smooth rides were also rewritten - the ride starts late, plateaus in the
middle and is finished off by a second scroll, so "it stopped moving" was not
"it arrived".

## Round 129 — the order sheet reads as two columns

The order sheet was already two columns, but nothing said so and nothing held
them level. Two changes.

**A rule between them.** The grid is `1fr · 1px · 300px` with 24px either side
of the line, so the rule sits exactly between the columns rather than hanging
off one of them. It is `--fp-stroke-hairline`, the same line the cards use
inside themselves, and it stretches to the height of the taller column — a
divider for the pair, not a border on one card.

**One head line.** The left column opened with the ship-to's name at the very
top of the body; the right opened with "Order summary", which sits 12px lower
because the summary card spends 4px on its tinted rim and 8px on its own
padding. The two headings were a line apart. Both now declare a 22px line box,
and the left head carries the same 12px of top padding the card spends, so the
two heading texts start on the same pixel. The column boxes still start
together, as they did.

### Cost

102 steps green at 1512x950 — one new, which measures the rule's air either
side, its height against the grid's, and the two heads' tops against each
other, so a later change to either column's padding fails here rather than on
screen. Clip check clean with the sheet open.

## Round 129 — the order sheet becomes the record

Pavan opened the live FleetPanda delivery order beside this one and asked for
the parts the planner's sheet did not carry, and for the whole thing to be
read off the unified view rather than off memory. Three things changed: what
the sheet is made of, how wide it is, and how it is set.

### What was wrong, and what the DS actually says

The section headings were 11px letterspaced capitals, and I had told Pavan
that was the DS's convention. It is not — **nothing in the unified view is
uppercase**. Read from the components that own it:

| | |
|---|---|
| A read unit's heading | `text-sm font-medium text-muted-foreground` — 14/500, muted, sentence case (UV `RecordSheet` READ_HEAD) |
| A field's label | `text-sm font-medium text-foreground` — 14/500, full ink |
| A fact's label | `text-xs font-medium text-muted-foreground` — 12/500, muted |
| An editable table's column | `text-sm font-medium text-foreground` — 14/500, full ink |
| A read-only table's column | `text-xs font-medium text-muted-foreground` |

Rhythm with it: read units 24px apart, 10px from a heading to what it names
(the form rhythm is 40 and 16; a record being read sits closer together).

### How wide a sheet is

The unified view computes it rather than picking a tier (`RecordSheet`,
Pavan 2026-10-15): `form` is 600, `compact` 510, and a **data-intensive
record's detail is 1200 at least**, three facts across. A sheet carrying
tables passes its columns instead and is as wide as the widest of them —
`CELL` widths, plus 34 for the body's padding and the box's rims, plus 364
for the 340px rail and its gap — never under 600, and every width clamped to
`100vw - 56px`, the one constant.

This order's widest table is asset · product · ordered · delivered · status ·
bin = 772, which with the rail comes to 1,170 — under the data floor, so the
sheet is **1200**, where it had been 880. The rail went 300 → 340.

### What the sheet now carries

- **Delivery** — order type, window, hub, run from the hub, driver, truck,
  and now **trailer** and **common carrier**, both read-only labels.
- **Paperwork** — order number, ticket ID, PO number and whether a PO is
  required, BOL, carrier number, sales order number, transfer number, ERP ID,
  tags. All of it derived from the order's id, so a record reads the same
  every time without any of it being stored.
- **Lifecycle** — status, planned start and end, arrived at, completed at,
  geo in and geo out.
- **Assets** — the 3PL order sheet's table, brought over whole: one row per
  tank, asset and product as the cell's own select, gallons as the cell's own
  input with the unit beside the figure, the add hanging off the card's
  bottom-left corner (DS ui §10f), the bin pinned at the right edge behind
  its own rule and hidden until the row is hovered. The last tank keeps no
  bin — an order with no line has no meaning.
- **Ordered against delivered** — two columns and a status, which is what
  made the day's seed show its hand: the run builder lays every window from
  this moment, so at 06:30 half the fleet read as *driving* while not one
  stop had been made. A driver an hour into a shift has been somewhere. Each
  driver on the road whose shift opened an hour or more ago now has the first
  stop of their run where it must have happened, and marked done. Nothing
  else moves: the rest of the run keeps its windows and the rig keeps its
  gallons, because the day's plan is the whole day, not what is left of it.
- **Product charges** — product, the gallons the line already states, the
  rate, the amount, and a products subtotal. It prices what was *delivered*
  once the stop has been made, and what was ordered until then.

**What the truck carries** was redrawn in the same table as the tanks above
it. Two tables in one sheet at two sizes read as two kinds of thing.

### Cost

104 steps green at 1512x950 — two new. One reads the sheet against the DS: the
data width, the five units, the heading's case and size, the fact's label, the
facts four across, and that the paperwork, lifecycle and carrier labels are all
there. The other works the assets table: the add hangs off the card's own
bottom-left corner, it makes exactly one row, the gallons cell drives the
table's total, the bin takes the row back off, the last tank cannot be removed,
and a stop that has been made reads its delivered gallons and is priced on them.
Clip check clean on a delivered order, a blend order and the order with the most
tanks. Logged as M-062 — a convention remembered rather than read is a
convention invented.

## Round 130 — the order sheet IS the 3PL order detail

Pavan: the same structure, exactly, including the lifecycle as a stepper on
top. So the sheet was rebuilt on the 3PL order detail's own read view
(`threepl/BrokerOrderSheet.tsx`, the `locked` block) rather than on an
arrangement of my own that merely used the DS's type.

### The two shapes a unit takes

The 3PL detail does not draw every unit the same way, and that turns out to
be the whole structure:

- a unit of **facts** is a plain heading over an **outlined box**
  (`SheetSection variant="outline"`) — the heading sits outside the box, 10px
  above it;
- a unit that **is a table** is a **card with its name in a tinted band** and
  the table **flush** to the card's own edges (`variant="card"` + `flush`),
  because a table already draws a rim, a header band and a rule between every
  row, and inside a padded card that is two lines doing one job.

Units are 24px apart. Headings are READ_HEAD — 14px, weight 500, muted,
sentence case — in both shapes.

### The units, in the 3PL's own order

| | |
|---|---|
| **Order** | three groups side by side, ruled top to bottom at `1.2fr 1.4fr 0.8fr`: what kind of order (type, order number, PO and whether one is required, BOL, carrier, sales order, transfer), who and where (customer with its ERP id under it, hub, ship-to spanning two with its address under it, ticket ID), and its tags |
| **Schedule** | the facts four across: window, planned start and end, run from the hub, driver, truck, trailer, common carrier, arrived, completed, geo in, geo out |
| **Delivery order** | the editable tank table — asset and product as the cell's own select, gallons as the cell's own input with the unit beside the figure, ordered against delivered, a status pill, the bin pinned at the right edge, the add hanging off the card's bottom-left corner |
| **Load order** | what the terminal racks — product, its share of the blend, the gallons. Only where a blend splits; no blend, no unit, as the 3PL does with its own |
| **Pricing** | product, the gallons the line states, the rate, the amount, and a products subtotal |

### The stepper

`StageTrack`, the `rings` variant (`ui/stage-track.tsx`): a step behind is a
green disc with a white tick, the step the record is **in** is a violet ring,
the steps ahead are grey rings, and the line runs green up to where the record
has got to. In the **form's own column**, pinned, so the record scrolls under
it — which is where the 3PL puts it, and the reason it is there rather than
above both columns is that the sheet reads as three columns, steps · form ·
cards, and the track belongs to the middle one.

Three steps and no more, as Pavan set them:

1. **Created** — nobody has taken it.
2. **Driver assigned** — a driver has it and the rig has not left.
3. **Out for delivery**, or **On job** on anything that is not a delivery —
   the driver is driving, or the stop has already been made.

### What went, and why

The sheet's body had its own title block — the ship-to, a kind badge and a
Planned pill, with the address under it. The 3PL detail has none: the sheet's
header names the record and the Order unit carries the ship-to with its
address beneath. So the block went, the header now reads `D-… · <ship-to>`,
and the main column opens on the track.

That also settles round 129's alignment. The two columns still start on the
same line; what is on that line is now the **track** and the **summary card**,
not two headings. The guard was rewritten to measure that instead, rather than
deleted.

### Cost

105 steps green at 1512x950 — three on this sheet. One reads it against the
3PL: the data width, the units by name and in order, Load order appearing only
on a blend, a fact unit being a heading over a box and a table unit being a
banded card, no uppercase anywhere, the Order unit's three ruled groups, and
the schedule four across. One works the track: the three states, the ticks
behind, the name that changes with the kind of work, and that it stays put
while the record scrolls. One works the table: the add hanging off the card's
own corner, one row per press, the gallons cell driving the total, the bin,
the last tank that cannot go, and a made stop read and priced on what it
delivered. Clip check clean on a created, a delivered and a blend order, at the
top and scrolled.

## Round 131 — the sheet rail, read off the design system

> "The designs for Shift Planner V2 are not as per the design system at all.
> Cross-reference each and every single thing… on the side sheet, we can also
> remove the divider between the two columns. At the same time, the columns and
> the cards in the second column need to behave exactly like how they are in
> the design system."

### The rule between the columns goes

Round 129 put a hairline down the middle of the sheet. The DS body/rail grid is
`grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_var(--fp-rail-w,340px)]` —
two tracks, 24px apart, nothing drawn in the gap. The rule is out and the grid
is the DS's. The guard that asserted the rule was rewritten to assert its
absence, the gap, the two tracks and the 340px rail, rather than deleted.

### The rail behaves

`SheetRail` is not simply sticky. It is pinned at the top of the scroller and
**never taller than what the scroller shows** — the port's height with its own
padding taken off top and bottom, and never past the form beside it. What does
not fit scrolls inside the column, and a wheel over it stops at its ends rather
than carrying into the form. All of that is now in `sp2RailFit()`, which runs
on every sheet open and re-fits on a resize, exactly as the DS's ResizeObserver
does.

### The two cards are the DS's

| | was | is |
|---|---|---|
| Summary wash | a 135° gradient mixed by hand | `.bg-fp-highlight` — 170°, pastel-violet 55% → pastel-rose 30% at 28% → surface-1a at 60% |
| Summary inner | a padded box | `flex flex-col gap-3`, two `dl` groups with the dashed rule between |
| Statement row | 13px | 14px, label at full ink, figure muted |
| Rail card band | 9px 14px, no icon | `px-4 py-2.5`, 14/500 muted, 14px icon |
| Activity mark | a 9px dot | a 28px ring carrying the icon for the kind of change |
| Activity entries | gapped rows | a line running down the marks, stopping at the last |
| Activity line | 13px | 14px over a 12px stamp |

### Three things the whole screen had wrong

- **A card's rim is `--fp-outline-1`,** and `--border` is a structural divider.
  The DS says so in a comment on `SheetSection`. The banded card was drawing the
  divider weight round its outside.
- **`--accent-violet` was never declared,** so every highlight on the screen —
  the stage track's current step, the recommendations button, the picked day —
  ran on a `#7c5cff` fallback instead of the DS's `#8b5cf6`. Declared now, with
  `-soft` and `-ink` cut from it the way the DS cuts them. The radius scale is
  declared in full too (`sm 6 · md 8 · lg 10 · xl 14`), which it was not.
- **`font-weight:700` does not exist in the DS** — Geist ships 400/500/600.
  Seven places were using it; all are 600.

And one collision: the read-only table had been given `.sp2-rt`, which the run
column's route block already owned, so every priced table was inheriting a
top rule and 10px of margin from it. The table is `.sp2-ro` now.

### Cost

106 steps green at 1512x950. The rule guard became two: one reads the grid, the
gap, the tracks and the rail's pinning, cap and containment; the other reads
the two cards part by part — the wash, the 4px frame, the 16/600 title, the
inner card's `p-3 gap-3`, the two row groups and their rule, the 14px rows and
the 16/600 total, the card's rim and band, and the timeline's 28px marks, their
icons and the line that stops at the last of them. Clip check clean on a
created, a delivered and a blend order, at the top and scrolled.

## Round 132 — the driver record, same pass

> "Yes, do those" — carry round 131's design-system pass into the driver and
> HOS sheets.

### It was not a record sheet, and it is one now

The DS makes the ruling itself, in `DirectoryRecordSheet`: *"an existing record
is data-intensive (Pavan, 2026-10-15 — 'cramped'): 1200 at least."* The driver
sheet was 460px — a column of loose blocks under bare section labels, with a
duty log at 11px and compartments in a hand-rolled row list.

It is now the same shell the order sheet wears: the data width, the body/rail
grid at 24px with nothing between the columns, and every block a read unit —
a 14/500 muted heading over its box, or a banded card where the block is a
table.

| Unit | Was | Is |
|---|---|---|
| Driver | avatar, name and truck repeated under a header that already said them | facts — hub, shift, duty status, Samsara read |
| Hours of service | four dials and a binding line, unheaded | one unit |
| Weekly cycle | — | one unit |
| Today | a 392px fixed SVG with 7px labels | the same graph, scaling to its box, labels at 10px |
| Duty log | `div` rows at 11px | the DS read-only table — status, time, what, duration |
| Truck · xx | a strip of pipe-separated facts | a fact grid |
| Truck compartments | a hand-rolled row list | the DS read-only table, totalled |
| Trailer · xx | the same, or a bare line | a fact grid, and its own table where one is hitched |
| Today's route | a row list | the DS read-only table — time, order, ship-to, distance, gallons, totalled |

### The rail, filling

A driver record computes no money, so the rail carries the one card the DS
gives every record sheet — Activity — and takes `SheetRail`'s **`fill`** path,
which I had not built: the card runs the rail's full height and the list
scrolls inside it, so the last entry never hangs below the sheet. The feed is
the day as it happened: the shift assigned, the trailer hitched, every duty
change Samsara reported, and each order as it was planned on and delivered.

Twenty-three CSS rules went with the old markup.

### Cost

107 steps green at 1512x950. The two duty-log guards now read the DS table
instead of the old rows, and a new step reads the record whole: the data width,
the grid and its gap, the nine units by name, the 14/500 sentence-case heading,
the compartments table's columns and its total against the model, and the rail
— that it fills, that Activity is alone in it, that the card is the rail's own
height and that the list scrolls inside the card. Clip check clean on a driver
with a trailer and one without, at the top, mid-scroll and at the end, and on a
rig still in the yard.

## Round 133 — every side sheet, and the act bar at the foot

> "Check all the side sheets and make corrections accordingly to match… the
> Apply CTA is on top. It ideally should be at the bottom in a separate bar
> altogether."

### The act was in the scroll, and now it is a bar

Three sheets put their CTA in a `div` at the end of the body. On the
recommendations sheet that landed 336px down a 950px sheet, with 700px of
white under it; on the fleet recommendations sheet the bar — *and its counter,
"13 left to apply"* — sat **3,360px down**, past thirteen recommendations, so
the one number telling you how far you had got was the one you could never see
while getting there.

The sheet shell now has `#sp2HosFoot`, outside the scroller, built to the DS's
own footer: `flex shrink-0 flex-wrap items-center justify-between gap-3
border-t border-border py-4 fp-page-pad` — a hairline above it, 16px all round,
an aside on the left and the acts on the right. `sp2SheetShow` takes it as a
fourth argument; a sheet that passes none draws no bar.

| Sheet | Bar |
|---|---|
| Recommendations · rig | *N of M added · N gal of room left* · **Apply** |
| Compartments · rig | **Done** |
| Recommendations (fleet) | *N left to apply* · **Done** |
| Order · Driver | none — they save as you go, and the DS's `noFooter` is for exactly that |

### The widths

The DS's ladder says in its own comment that it *"replaces the fixed 560 / 864
/ 1120 tiers"*: form 600, compact 510, data 1200, or a fit width. The two `rec`
sheets were on 560, a retired tier — they are 600 now. `match` keeps 860, a fit
width for a two-column comparison, and it fills it.

### The chrome, and two headings

- The sheet header took the divider weight (`--fp-outline-1`) and 16/20 padding
  with a 14px title. It is `border-border`, 16px all round, and the title is
  16/600, as `SheetTitle` has it.
- The body is 16px on every size, not 18/20/28 on some of them.
- **The compartment editor's column headings were 11px letterspaced capitals.**
  An editable table's column heading is 14/500 at full ink on the table tint,
  sentence case — the same one the order sheet's delivery table wears. Two
  editable tables on one screen drawn two ways read as two kinds of thing. The
  head and the rows are one card now, as every table in a sheet is.
- "How this is worked out" was a 10px small-caps overline. A heading inside a
  sheet is a read unit's heading: 14/500 muted, sentence case. The overline is
  for a menu group or a board lane's title, and neither is this.

### Cost

109 steps green at 1512x950. Two new: one opens each of the three acting sheets
and reads the bar — outside the scroll, at the foot of the sheet, 16px, ruled
above, its act against the right edge and still on screen with the body scrolled
to its end — then checks the order and driver sheets draw none. The other reads
every sheet's width against the DS ladder and sweeps its body for capitals, and
reads the header padding, the title and the body padding. Clip check clean on
all five sheets, top and scrolled.

### One act, one word

> "Make all three say apply"

The three acting sheets do the same thing — take what you picked back to the
day — and two of them said "Done" while one said "Apply", which read as a third
act. All three say **Apply**. The footer guard reads the label, so a fourth
sheet cannot quietly invent a fourth word.

## Round 134 — the split question, in three readings

The confirmation behind a split carried all of it in one paragraph: what was
ordered, what fits on this truck, what is left over, and the order number
three times. It had to be read twice and counted on the fingers.

It is now a sentence and two rows.

- **The title** names the order and the truck: *Split D-5157083 onto BT-4?*
- **The sentence** is the request as it stands: *Current order request is
  10,000 gal.* Where the question came from a drop the rig had no room for,
  the same sentence goes on to say what room is left, and how many other
  orders had none.
- **Split 1** — the gallons this truck takes — *Will be moved to BT-4*
- **Split 2** — the gallons left — *Will stay as an unplanned order*

The order number is said once, in the title, and in neither row. The two rows
sit in a bordered block with a dashed rule between them — the summary card's
groups in the design system — so neither is read into the other, and their
gallons are set on one width so they line up.

`sp2Confirm` now takes either a sentence or `{ lead, parts }`; every value goes
in as text, never as markup. The guard in the smoke suite reads the title, the
sentence, both row names, both numbers, both lines, the dashed rule and the
absence of the order number in either row.

### Round 134a — which half moves

Split 1 is fuel leaving the order for a truck; split 2 just stays where it is.
Only one of them moves, so only one of them is marked.

- The Split 1 row sits on a 9% wash of `--status-info`, and its gallons are
  set in that blue. It is the colour this screen already uses for a split —
  the fit bar and the fit chip wear it too, so the box and the lane say the
  same thing the same way.
- Split 2 stays plain. The blue number reads 7.1:1 on its own wash.
- The colour is the whole mark. Three icons were tried under Split 1 — a drop,
  an arrow, the truck — and taken out again (Pavan, 2026-12-03): the wash
  already says which half moves, and the drawing only added a second thing to
  read. The guard holds that: no row in this box carries an svg.

### Round 135 — one planner in the folder

Pavan kept opening the planner and getting a much older design. Nothing live
was old: `shift-planner-ui2.html` was the only planner being worked on, and
the other two had been archived since round 19. The trap was the title —
both archived files call themselves “Shift Planner” while the current one is
“Shift Planner V2”, so a bookmark, a browser history entry or a Finder recent
reopened one of them and looked right until the design gave it away.

Archiving a file inside the folder it is archived from does not stop it being
opened. So the two were taken out of the working tree on 2026-12-04:
`prototypes/archive/` is gone, and `prototypes/` holds one planner. Git keeps
every version of both at `24670ee`, and the §“Archived” block in the README
carries the one-line command that reads one back out without reviving it.

The smoke suite is unchanged — its `!V2` branches still cover those files, so
a copy restored from git can still be opened and tested.

### Round 136 — timing conflict, drawn on one day

The shift clash moved off the truck and onto the drop (round 134): you meet it
when you pull the order, not when you pick the rig. This round is what that
confirmation says.

It began as a sentence — "outside Carla's shift" — and a card titled with the
order number. Both went. The title is **Timing mismatch**, because that names
the problem rather than the person. The order number came off the headline:
the mismatch is between a driver's shift and a delivery window, and the order
number is how you look it up afterwards, not what you are deciding now.

Then the words came off almost entirely. Two bars, stacked and close: the
driver's shift on top, the delivery window under it, both on the same day
scale, both titled plainly — **Driver shift** and **Delivery window**. Where
they fail to overlap, two vertical red dotted lines cut top to bottom and
mark the gap. That is the whole explanation. The shift name, the shift times
repeated under the driver, the blue summary box — all removed, because the
drawing already says it and a second telling only competes.

The driver sits above the bars: photo, name, edit icon, centre-aligned as one
group. The name is set back a weight; the hours lead, since the hours are what
the conflict is about. The edit icon opens the driver picker as a second step
that carries its own back and close at the top and nothing at the foot.

The day the bars draw is the day of the shift, with the dead hours cut out
rather than ruled across — a day that starts at 05:00 and ends at 13:00 draws
those eight hours, not twenty-four with sixteen greyed.

### Round 137 — the column says which line of service it is planning

Truck planning now opens on a line of service: **Fuel · Transport · Packaged
goods**, a segment control that carries a count of the trucks available on
each. The count moved off the "Truck planning" head and onto the segments,
because "16" means nothing until you know sixteen of what.

Each line owns its own fleet by truck type, its own orders, and its own day
bar. A tank wagon does not appear under Transport; a transport order does not
appear under Fuel. The totals at the foot of the screen count only the line
in front of you, which is why the same board reads 434,030 gal pending on
fuel and 60,025 on transport.

Splitting the fleet by line stranded thirteen seeded fuel orders that were
sitting on transport rigs — visible to neither column once the split landed.
They are rehomed at boot: to a fuel rig with room, or back to unassigned.

### Round 138 — packaged goods, in this planner's layout

The packaged-goods work from the earlier planner is brought in whole: the
deck of zones, the bulk bays, the pallet positions. What changed is the
layout around it, which is now element for element the layout fuel uses —
the same truck unit outside the card, the same map and route rail, the same
order cards, the same collapsed bar. Only the information differs, because a
deck of zones is not a set of compartments.

A packaged rig's deck is **one run of zones numbered straight through**. The
first two are bulk bays where the drums ride; the rest take pallets. There is
no second load on packaged goods — a deck is loaded once.

### Round 139 — on transport, a compartment is one ship-to's and nobody else's

The mandate that makes transport different from fuel: on a transport run, a
compartment carries one ship-to's product and nothing else. Two orders for
the same grade do not share a tank the way they do on fuel; each gets its
own. Sometimes a whole truck is one drop to one terminal.

The packer enforces it rather than the UI warning about it. Each compartment
records whose it is as it fills, and a later order is refused a tank that is
already claimed. Fuel is untouched: the same two orders for UNL87 still share
one tank on fuel and take a tank each on transport.

Searching the arrangements can run away — forty parcels across eight
compartments is a wide tree — so the search carries a step budget and gives
up rather than hanging the board. The seeded ladder solves in under a
millisecond.

### Round 140 — the demo ladders, for transport and packaged goods

Fuel already had a ladder of rigs to walk down in a demo: 100%, 95%, 80%,
70%, 20%, 10%. Transport and packaged goods now have their own, solved
against the real packer rather than written as labels — on packaged, against
both the deck's pallet positions and the truck's payload, so a rig that reads
100% is full by weight and has nowhere left to put a pallet.

Every transport run happens while its driver is at work: the windows are set
from each driver's own shift rather than written first and checked later, so
nothing on the ladder opens with a timing conflict nobody asked for.

### Round 141 — the collapsed bar is a table, not a sentence

An unselected rig used to read as a sentence in two boxes. It now reads as
the same bar the open rig wears, and its readings are **columns**: what the
rig is (type · compartments · capacity), then orders, then full, then
scheduled. Everything left-aligned, every column at one x down the whole
list, and the same columns across all three lines of service.

They are laid on a grid, not a row of flexible boxes. With flex, a column's
share of the leftover room is worked out from what is in it, so "Bobtail" and
"Tank wagon" resolved a few pixels apart and every column after them drifted —
close enough to look like a mistake, because it was one. A grid's tracks are
the same on every row by definition.

The tracks are fractions, not fixed widths. Fixed widths are a demand: six
columns plus the rig name and the driver asked for about a thousand pixels
whatever the card had to give, and in a narrow pane the readings walked out of
the card. Fractions hold the proportions, keep the rows identical, and give
way; each cell clips with an ellipsis.

The card itself kept its old box throughout — 16px in from the column's edge,
12px of air to the next card — and hovers the way every card on this screen
hovers: the rim darkens and it lifts. It does not tint.

### Round 142 — the line of service leads the head, and Today goes

The segment control moved up beside the date and reads first: the day only
means something once you know whose day it is. The **Today** button went with
it — the board plans tomorrow, so a button labelled Today was never where the
work is, and the arrows and the date field already reach any day.

### Round 143 — what the checks catch, and what they did not

Five layout faults in one session were pointed out rather than caught, and
four were the same mistake: a value written without reading the value already
there. A rule moved without reading what it absorbed. A container blanket-reset,
clearing three things that were not there and one that was holding the column's
spacing. A table row's hover tint given to a card. A class name taken that
already belonged to a card, so every reading on the bar wore a rim.

Neither check running could have found them. Clip-check finds content that is
cut off; it has no opinion about rhythm. So two were added, both in
`scripts/eval/`:

- **`spacing-check.mjs`** holds every px length in the file's own CSS to the
  DS 4px scale. It gates what changed; the full run found 1,242 older values
  off the scale, held back behind `--all` to be swept on purpose rather than
  in the middle of something else.
- **`style-diff.browser.js`** loads the previous version in a hidden frame and
  diffs, element by element, the computed properties that carry a design
  decision — plus every `:hover` rule that would match, since hover cannot be
  computed. It reports CHANGES, not faults: a change you meant is signal; a
  line you did not expect is the bug.

Three rules came out of it, logged as M-085 to M-087: read the value already
there before replacing it; never blanket-reset a container you did not write;
grep a class name before taking it. And measure layout at the narrowest width
it must survive, not at the pane in front of you.
