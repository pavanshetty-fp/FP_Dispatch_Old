// Drives each prototype through its real flow in the page and reports anything
// that errored, clipped or overflowed. Paste-run via the browser tool.
(async function () {
  const out = { page: window.__SMOKE_PAGE__ || location.pathname.split('/').pop(), width: innerWidth, steps: [], errors: [], layout: [] };
  window.onerror = (m, s, l) => out.errors.push(m + ' @' + l);
  const RUN0 = Date.now();

  // ONE VERSION AT A TIME (Pavan's standing rule, and "run a smoke test on
  // v3 only"). Set window.__SMOKE_VER__ before running and the suite will
  // refuse to render any other version: a step that starts by picking one
  // is SKIPPED and listed, not failed and not quietly passed. Unset, the
  // suite runs the whole thing as before.
  // AND A FILE ONLY HOLDS THE VERSIONS IT HOLDS (2026-12-23). V3 lives in
  // load-planning-fuel.html on its own now and V1 and V2 in the iterations
  // file, so a step about a version this file does not carry is skipped on
  // that ground alone — without it, picking an absent version is a no-op and
  // the step would run against whatever is on screen and fail for the wrong
  // reason. An explicit __SMOKE_VER__ still narrows it further.
  const HAS = (typeof SP2_VERS !== 'undefined' && SP2_VERS) || ['v1', 'v2', 'v3'];
  const ONLY = window.__SMOKE_VER__ ||
    (HAS.length === 1 ? HAS[0] : null);
  out.only = ONLY;
  out.has = HAS.slice();
  out.skipped = [];
  const skipVer = (v) => { const e = new Error('is about ' + v); e.skipVer = true; return e; };
  const caught = (name, e) => {
    if (e && e.skipVer) out.skipped.push(name + ' \u2014 ' + e.message);
    else out.steps.push('FAIL ' + name + ': ' + e.message);
  };
  const step = (name, fn) => {
    try { fn(); out.steps.push('ok   ' + name); }
    catch (e) { caught(name, e); }
  };
  // the same, for a step that has to let a scroll or a transition finish
  const astep = async (name, fn) => {
    try { await fn(); out.steps.push('ok   ' + name); }
    catch (e) { caught(name, e); }
  };
  // WAIT FOR THE SCREEN, NOT FOR THE CLOCK (Pavan, 2026-12-24: "do whatever is
  // required to make it faster without losing everything that has been set in
  // terms of the user flow"). Every call site keeps the number it always
  // passed, but that number is now a CEILING rather than a duration: settle
  // comes back the moment the page has stopped moving -- nothing mutating, no
  // transition still playing, nothing still scrolling, and the orders column
  // no longer holding its previous order -- and waits the whole way only when
  // the page really is still working. A screen that lands in 90ms used to
  // cost 2,200. Not one step changes what it does or the order it does it in.
  const QUIET = 70;              // this much stillness counts as arrived
  out.waits = { calls: 0, asked: 0, spent: 0 };
  // The map's tiles arrive on their own schedule and never stop rearranging.
  // No step is ever waiting to read one, so they do not count as movement.
  const dull = (recs) => recs.every(r => {
    for (let n = r.target; n && n !== document.body; n = n.parentNode)
      if (n.classList && (n.classList.contains('leaflet-tile-pane') ||
                          n.classList.contains('leaflet-tile') ||
                          n.classList.contains('leaflet-shadow-pane') ||
                          n.classList.contains('leaflet-overlay-pane'))) return true;
    return false;
  });
  const playing = () => {
    if (!document.getAnimations) return false;
    const a = document.getAnimations();
    for (let i = 0; i < a.length; i++) {
      if (a[i].playState !== 'running') continue;
      const t = a[i].effect && a[i].effect.getTiming && a[i].effect.getTiming();
      if (t && t.iterations === Infinity) continue;    // a spinner never stops
      return true;
    }
    return false;
  };
  // scroll-behavior is smooth in places, and a scroll mutates nothing
  const SCROLLERS = '.sp2-tl-wrap, .sp2-lanes-wrap, #sp2V2, .sp2-rt-wrap, ' +
                    '.sp2-sheet, .sp2-tbl-wrap, .sp2-dep-wrap, .sp2-mf-wrap';
  const scrollSig = () => {
    let s2 = '' + window.scrollY;
    document.querySelectorAll(SCROLLERS)
      .forEach(e => { s2 += '|' + e.scrollTop + ',' + e.scrollLeft; });
    return s2;
  };
  // WHERE THE PAGE IS DELIBERATELY PAUSING, THE CLOCK IS THE POINT. A beat
  // that gives way to the next one -- the unit rings, then the mark blinks --
  // leaves the screen perfectly still in between, so settle would call it
  // arrived and read the gap as the end. These few places sleep for real.
  const hold = (ms) => new Promise(r => setTimeout(r, ms || 700));
  const settle = async (ms) => {
    const cap = ms || 700, t0 = Date.now();
    out.waits.calls++; out.waits.asked += cap;
    let last = t0, sig = scrollSig(), ob = null;
    try {
      ob = new MutationObserver(recs => { if (!dull(recs)) last = Date.now(); });
      ob.observe(document.body,
        { childList: true, subtree: true, attributes: true, characterData: true });
    } catch (e) { ob = null; }                   // no observer: fall back to the clock
    while (Date.now() - t0 < cap) {
      const now = scrollSig();
      if (now !== sig) { sig = now; last = Date.now(); }
      const held = typeof sp2HeldIds !== 'undefined' && sp2HeldIds;
      if (!ob) { last = t0 - QUIET; }            // nothing to watch with, so just wait
      if (!held && !playing() && Date.now() - last >= QUIET) break;
      await new Promise(r => setTimeout(r, 16));
    }
    if (ob) ob.disconnect();
    out.waits.spent += Date.now() - t0;
  };
  // A smooth ride takes a moment to start, can plateau in the middle of itself
  // and is finished off by a second scroll, so "it stopped moving" is not "it
  // arrived": these waits are long enough for the whole thing to play out.
  const rest = () => settle(1800);
  const fire = (el, ev) => el.dispatchEvent(new Event(ev, { bubbles: true }));
  // V2 asks before it clears a rig; V1 does not. Tests want the act itself.
  const unloadRig = k => (window.sp2ClearGo || window.sp2UnloadGo || window.sp2Unload)(k);
  // Only the rig being worked on is open; the rest are collapsed to their two
  // head rows. A step that reads what is INSIDE another lane opens them first,
  // the way the column's own tool does.
  const openLanes = () => { if (typeof sp2LanesOpen !== 'undefined' && !sp2LanesOpen) sp2LanesAll(); };
  // A run folds away the orders already in the tanks. A step that reads those
  // cards opens the fold first, the way a reader does.
  const openTruck = () => {
    let b;
    while ((b = document.querySelector('.sp2-sub-h[aria-expanded="false"]'))) b.click();
  };
  const shutLanes = () => { if (typeof sp2LanesOpen !== 'undefined' && sp2LanesOpen) sp2LanesAll(); };

  if (out.page.startsWith('create-order')) {
    step('pick customer', () => {
      const s = document.getElementById('custSel');
      s.value = 'morris|112|Denver, CO, USA'; fire(s, 'change');
    });
    step('next to order planning', () => goToOrderPlanning());
    step('load order starts as a CTA', () => {
      if (document.getElementById('s3LoSection').style.display !== 'none') throw new Error('load order already open');
      if (document.getElementById('s3LoAdd').disabled) throw new Error('CTA locked though lines exist');
    });
    step('add a load order', () => {
      document.getElementById('s3LoAdd').click();
      if (document.getElementById('s3Body').dataset.split !== 'lo') throw new Error('did not focus the load order');
    });
    step('focus switches back to delivery', () => {
      document.getElementById('s3FocusDo').click();
      if (document.getElementById('s3Body').dataset.split !== 'do') throw new Error('focus did not move');
      document.getElementById('s3FocusLo').click();
    });
    step('pick driver (auto-picks truck)', () => {
      const d = document.getElementById('s3DriverSel'); d.value = 'alex'; fire(d, 'change');
    });
    step('truck was auto-selected', () => {
      if (document.getElementById('s3TruckSel').value !== 'Hi-12') throw new Error('truck not set');
    });
    step('compartments planned', () => {
      if (!s3.assignments.length) throw new Error('no assignments');
    });
    step('order lines show loaded/status', () => {
      const st = [...document.querySelectorAll('#bdBody .bd-status')].map(e => e.textContent.trim());
      if (!st.length || st.some(x => !x)) throw new Error('status cells empty');
    });
    step('edit a quantity re-plans', () => {
      const q = document.querySelector('#bdBody input[type=number]');
      q.value = 4200; fire(q, 'change');
      if (s3.products[0].qty !== 4200) throw new Error('qty not picked up');
    });
    step('go to best buy', () => goToStep4());
    step('best buy priced', () => {
      if (!document.querySelectorAll('#s4Modes .bb-mode').length) throw new Error('no sourcing modes');
      if (!document.getElementById('s4Total').textContent.trim()) throw new Error('no total');
    });
    // In the combined file every colliding global is renamed per screen, so bind
    // the sourcing ones by whichever name actually exists.
    const S = (() => {
      const pick = n => typeof window['create_' + n] !== 'undefined' ? window['create_' + n] : window[n];
      return { RACK: pick('RACK'), cheapest: pick('cheapestTerminal'),
               preferred: pick('preferredTerminal'), why: pick('preferredWhy'),
               landed: pick('landed'), freight: pick('freightFor'),
               unexplained: pick('unexplained'), applyMode: pick('applyMode'),
               pickTerminal: pick('pickTerminal'), REASONS: pick('SRC_REASONS') };
    })();

    step('freight is in the price, so the cheapest rack can lose', () => {
      const flipped = Object.keys(S.RACK).filter(p => {
        const r = S.RACK[p];
        const byRack = Object.keys(r).sort((a, b) => r[a] - r[b])[0];
        return byRack !== S.cheapest(p);
      });
      if (!flipped.length)
        throw new Error('no product where freight changes the winner — the model does nothing');
      Object.keys(TERMINALS).forEach(t => {
        if (!(S.freight(t) > 0)) throw new Error(t + ' has no freight');
      });
    });
    step('preferred is not the same as cheapest', () => {
      const diff = Object.keys(S.RACK).filter(p => S.preferred(p) !== S.cheapest(p));
      if (!diff.length)
        throw new Error('preferred always equals cheapest — nothing was actually fixed');
      diff.forEach(p => {
        const why = S.why(p);
        if (why === 'cheapest landed')
          throw new Error(p + ' differs from cheapest but claims it is the cheapest');
        if (!/contract/.test(why)) throw new Error(p + ': unexplained preference "' + why + '"');
      });
      // the whole point: a preferred source is allowed to cost more
      const dearer = diff.filter(p => S.landed(p, S.preferred(p)) > S.landed(p, S.cheapest(p)));
      if (!dearer.length) throw new Error('no case where the preferred source costs more');
    });
    step('leaving the preferred source demands a reason', () => {
      S.applyMode('best');
      if (S.unexplained().length) throw new Error('the default sourcing already owes a reason');
      if (document.querySelector('.bb-reason')) throw new Error('a reason is asked for on the preferred source');
      const line = s4.lines.find(l => Object.keys(TERMINALS).some(t => t !== S.preferred(l.name)));
      if (!line) throw new Error('nothing to move');
      const away = Object.keys(TERMINALS).find(t => t !== S.preferred(line.name));
      S.pickTerminal(line.name, away);
      if (!S.unexplained().length) throw new Error('deviation went unrecorded');
      const box = document.querySelector('.bb-reason.needed .bb-reason-sel');
      if (!box) throw new Error('no reason prompt appeared');
      // and it blocks the create until answered
      const before = getComputedStyle(document.getElementById('scrim4')).display;
      createOrderAndLoad();
      if (getComputedStyle(document.getElementById('scrim4')).display !== before)
        throw new Error('the order was created with an unexplained override');
      box.value = S.REASONS[0];
      fire(box, 'change');
      if (S.unexplained().length) throw new Error('the reason did not stick');
      if (document.querySelector('.bb-reason.needed')) throw new Error('still flagged after a reason');
      // going back to preferred drops the reason again
      S.pickTerminal(line.name, S.preferred(line.name));
      if (document.querySelector('.bb-reason')) throw new Error('reason still asked on the preferred source');
      S.applyMode('best');
    });
    step('the wording is about preferred, not cheapest', () => {
      S.applyMode('best');
      const sheet = document.getElementById('s4Blocks').closest('.modal, .wiz, section, body') || document;
      const txt = sheet.textContent;
      if (/cheapest source|cheapest sourcing|Cheapest per product/.test(txt))
        throw new Error('the old cheapest wording is still on screen');
      if (!/preferred/i.test(txt)) throw new Error('nothing says preferred');
    });
  }

  if (out.page.startsWith('load-order')) {
    step('pick driver', () => { const d = document.getElementById('driverSel'); d.value = 'shriya'; fire(d, 'change'); });
    step('equipment revealed', () => {
      if (!document.getElementById('equipRow').children.length) throw new Error('no equipment');
    });
    step('compartments planned', () => {
      if (!document.querySelectorAll('#compAssignBody tr').length) throw new Error('no assignment rows');
    });
    step('pre-loaded product kept', () => {
      const c1 = loPlan.assignments.find(a => a.label === 'C1');
      if (!c1 || !c1.product) throw new Error('C1 lost its heel');
    });
    step('running gallons built', () => {
      if (!document.querySelectorAll('#rgBody .rg-row').length) throw new Error('empty rail');
    });
    step('edit an order line re-plans', () => {
      const q = document.querySelector('.do-prod-qty');
      q.value = 2500; q.dispatchEvent(new Event('input', { bubbles: true }));
    });
    step('sourcing starts as a CTA', () => {
      if (document.getElementById('srcBody').style.display !== 'none') throw new Error('sourcing already open');
    });
    step('create sourcing takes the room', () => {
      document.querySelector('.src-cta').click();
      if (document.getElementById('loBody').dataset.split !== 'src') throw new Error('sourcing did not take focus');
      if (!document.querySelectorAll('#srcBlocks .bb-prod-block').length) throw new Error('no product blocks');
      if (!document.getElementById('srcTotal').textContent.trim()) throw new Error('no total');
    });
    step('three units trade focus', () => {
      document.getElementById('focusDo').click();
      if (document.getElementById('loBody').dataset.split !== 'do') throw new Error('delivery focus failed');
      document.getElementById('focusLo').click();
      if (document.getElementById('loBody').dataset.split !== 'lo') throw new Error('load focus failed');
      document.getElementById('focusSrc').click();
      if (document.getElementById('loBody').dataset.split !== 'src') throw new Error('sourcing focus failed');
    });
    step('whole-load terminal re-prices', () => {
      const before = document.getElementById('srcTotal').textContent;
      document.querySelectorAll('#srcModes .bb-mode')[3].click();
      if (document.getElementById('srcTotal').textContent === before) throw new Error('total did not move');
    });
  }

  // ════════════════════════════════════════════════════════════════
  //  BOTH PLANNERS · FUEL AND LUBES
  // ════════════════════════════════════════════════════════════════
  // "Split order will not be applicable in the whole function of load
  // planning fuel or lubes." (Pavan, 2026-12-16) So it is asked of both, on
  // whichever one is loaded, before either suite's own steps.
  if (out.page.startsWith('load-planning')) {
    const noSplit = (what, found) => {
      if (found) out.steps.push('FAIL load planning never splits an order: ' + what);
    };
    const btns = [].slice.call(document.querySelectorAll('button, a, [role="button"]'))
      .filter(b => /\bsplit\b/i.test(b.textContent));
    noSplit('a Split button is on the screen', btns.length);
    noSplit('the screen offers to split an order',
      /needs a split|Split it|Split order|Split 1|Split 2/i.test(document.body.innerText));
    noSplit('an order is carrying a split of its own',
      (window.SP2_ORDERS || []).some(o => o.split));
    noSplit('a card is wearing the split pill', document.querySelectorAll('.sp2-pill-split').length);
    noSplit('a fit bar is wearing the split state', document.querySelectorAll('.sp2-fitbar.split').length);
    if (!out.steps.some(x => /never splits an order/.test(x)))
      out.steps.push('ok   load planning never splits an order');

    // SCHEDULED AND FREE LEAD THE TRUCK'S BAR (Pavan, 2026-12-17), in both
    // planners: the share first, then the quantity, a step up in size from
    // the rest of the foot, in the two status colours.
    await astep('the truck bar leads with what is spoken for and what is free', async () => {
      // this block runs before the per-planner helpers are declared
      const must = (c, why) => { if (!c) throw new Error(why); };
      // Open a truck whichever planner this is, by clicking the lane the way a
      // reader does: the planners name their own functions, and the lanes are
      // not always drawn the moment the page settles.
      // V3 MOVED THE READINGS ONTO THE TRUCK'S OWN BAR (Pavan, 2026-12-22)
      // and stopped drawing the foot they used to sit in, so "is a truck
      // open" is asked of either place.
      const READ = '.sp2-rig-read, .sp2-v2-room, .sp2-bq';
      const openOne = () => {
        if (document.querySelector(READ)) return true;
        const lane = [].slice.call(document.querySelectorAll('[onclick]'))
          .filter(e => /^(sp2LaneClick|lbLaneOpen)\(/.test(e.getAttribute('onclick') || ''))[0];
        if (lane) { lane.click(); return true; }
        return false;
      };
      let read = null;
      for (let i = 0; i < 8 && !read; i++) {
        openOne();
        await settle(400);
        read = document.querySelector(READ);
      }
      must(read, 'no truck bar on the open truck');

      // WHAT THE BAR SAYS DEPENDS ON THE VERSION, and both ways are right.
      // V1 keeps "38% · 5,900 gal scheduled" in the rig's own foot. V3 moved
      // the pair onto the truck's head and dropped the percent on purpose
      // (Pavan, 2026-12-18: "38% of 15,500 gal asked the reader to do the
      // subtraction to learn the one thing they wanted") — free and
      // scheduled are each said outright, in gallons, free leading.
      const v3bar = document.querySelector('.sp2-v2-room');
      const px = e => parseFloat(getComputedStyle(e).fontSize);
      const ink = e => getComputedStyle(e).color;

      if (v3bar) {
        const plan = v3bar.querySelector('.sp2-bq.plan');
        const free = v3bar.querySelector('.sp2-bq.full');
        const txt = e => e.textContent.replace(/\s+/g, ' ').trim();
        must(plan, 'nothing on the open truck says what is scheduled');
        must(free, 'nothing on the open truck says how full it is');
        must(/^[\d,]+ (gal|lb) scheduled$/.test(txt(plan)),
          'the scheduled reading is not "4,000 gal scheduled": "' + txt(plan) + '"');
        // HOW FULL, NOT HOW FREE (Pavan, 2026-12-23). Two gallon figures side
        // by side made the reader subtract one from the other to learn the one
        // thing they wanted \u2014 is this truck worth sending. A truck filling up
        // is a proportion, so the first reading is the proportion, and it is of
        // the load on the rig: a day of four trips is 100% full, never 325%.
        must(/^\d+% full$/.test(txt(free)),
          'the fill reading is not "60% full": "' + txt(free) + '"');
        must(parseInt(txt(free), 10) <= 100,
          'the truck reads ' + txt(free) + ', which no truck is');
        // AND HOW WELL IT IS FILLED READS AS A COLOUR (Pavan, 2026-12-23:
        // "below 40% let it be red; 40 to 80 orange; 80 and above green"). A
        // rig going out quarter full spends a trip's fuel, a shift and a slot
        // at the rack on a quarter of a load, and the number should say so.
        const pc = parseInt(txt(free), 10);
        const band = pc >= 80 ? 'ok' : pc >= 40 ? 'mid' : 'low';
        must(free.classList.contains(band),
          txt(free) + ' is not banded ' + band);
        must(['ok', 'mid', 'low'].filter(b => free.classList.contains(b))
               .length === 1,
          'the fill reading wears more than one band at once');
        const bi = ink(free.querySelector('b'));
        must(bi !== ink(free),
          'the fill percent is the same ink as the word beside it');
        // how full leads, because it is what decides whether more goes on
        must(free.compareDocumentPosition(plan) & Node.DOCUMENT_POSITION_FOLLOWING,
          'what is scheduled is read before what is free');
        // EACH STANDS OUT FROM THE WORDS IT SITS AMONG, by ink. V1 made the
        // readings bigger or bolder than their line and gave each its own
        // colour; V3 sets both in the strong ink against the grey of the
        // truck's own head, at the head's own size. That is the whole point
        // of the pair — two plain gallon figures, read at a glance, neither
        // one shouting over the other — so asking them to differ in weight,
        // size or colour would be asking V3 to be V1.
        must(ink(plan) !== ink(v3bar) && ink(free) !== ink(v3bar),
          'the readings do not stand out from the words around them');
        must(ink(plan) === ink(free),
          'how full and what is scheduled are set apart from each other, ' +
          'which the pair is not');
      } else {
        const plan = document.querySelector('.sp2-rig-plan');
        const free = document.querySelector('.sp2-rig-free');
        must(plan, 'nothing on the open truck says what is scheduled');
        const lineOf = e => (e.closest('.sp2-fold-c,.sp2-rig-read,.sp2-rig-tail') || e.parentNode)
          .textContent.replace(/\s+/g, ' ').trim();

        // the share comes first, then the quantity, then the word
        const shape = /\d+%\s*\u00b7\s*[\d,]+\s*(gal|lb)\s*(scheduled|planned)/;
        must(shape.test(lineOf(plan)),
          'the scheduled reading is not "38% \u00b7 5,900 gal scheduled": "' +
          lineOf(plan) + '"');
        if (free)
          must(/\d+%\s*\u00b7\s*[\d,]+\s*(gal|lb)\s*free/.test(lineOf(free)),
            'the free reading is not "62% \u00b7 9,600 gal free": "' + lineOf(free) + '"');

        const host = plan.parentNode;
        must(px(plan) >= 13, 'the readings are still at ' + px(plan) + 'px');
        must(getComputedStyle(plan).fontWeight >= 600 || px(plan) > px(host),
          'the readings do not stand out from the words around them');

        const grey = ink(host);
        must(ink(plan) !== grey || getComputedStyle(plan).fontWeight >= 600,
          'what is scheduled does not stand out from its own line');
        const sw = plan.querySelector('i');
        if (sw) must(getComputedStyle(sw).backgroundColor === ink(plan),
          'the scheduled swatch and its text disagree');
        if (free) {
          must(ink(free) !== grey || getComputedStyle(free).fontWeight >= 600,
            'what is free does not stand out from its own line');
          const sw2 = free.querySelector('i');
          if (sw2) {
            must(ink(free) !== ink(plan), 'scheduled and free read in the same colour');
            must(getComputedStyle(sw2).backgroundColor === ink(free),
              'the free swatch and its text disagree');
          }
        }
      }
    });
  }

  if (out.page.startsWith('load-planning-fuel')) {
    // the gate goes on the picker itself, so every step that reaches for
    // another version stops at its first line instead of half-running
    {
      const pick = window.sp2VerPick;
      window.sp2VerPick = function (v) {
        // not in this file at all, or not the one version asked for
        if (HAS.indexOf(v) < 0) throw skipVer(v + ', which is not in this file');
        if (ONLY && v !== ONLY) throw skipVer(v);
        return pick.apply(this, arguments);
      };
      if (ONLY) { sp2VerPick(ONLY); await settle(700); }
    }
    // ────────────────────────────────────────────────────────────────
    //  THE FUEL PLANNER, AS IT STANDS ON 2026-12-16
    // ────────────────────────────────────────────────────────────────
    // Rewritten whole. The suite before this one asked about a screen that
    // had not existed for weeks — a V1/V2 switch, Unplanned and Planned, rigs
    // "over capacity", split orders — and failed 57 of its 109 steps while
    // the screen itself was fine. A step that fails when nothing is wrong
    // teaches you to ignore the suite, so each step below names a rule that
    // holds TODAY, and goes red only when that rule breaks.
    const q  = s => document.querySelector(s);
    const qa = s => [].slice.call(document.querySelectorAll(s));
    const must = (c, why) => { if (!c) throw new Error(why); };
    const home = async () => { sp2VrPick('vAvail'); await settle(500); };
    const gal  = o => sp2Gal(o);
    // A rig with nothing planned onto it AND nothing in its tanks. Both
    // halves matter: a rig that arrives racked full of fuel has nothing
    // planned either, but it takes no orders until it is emptied — which is
    // the compatibility rule working, not a rig free to plan into.
    const emptyRig = () => sp2DriverKeys().filter(k => {
      const r = sp2RigRoom(k);
      return r.free === r.cap && sp2Held(k, 'all') === 0;
    })[0];
    // Steps that LOAD a rig leave the day changed for every step after them,
    // so the suite photographs the day as it opens and puts that day back.
    // Wiping the board instead would be worse than the mess: the seeded rigs
    // that arrive with fuel in their tanks are the only ones some steps have
    // to work with.
    // Keyed by the rig and the compartment, never by position in a list:
    // sp2DriverKeys() is the rigs THIS VIEW shows (20 of the yard's 30), so
    // an index taken on the whole day points at another rig inside a view.
    const allRigs = () => Object.keys(SP2_DRIVERS);
    // IT GAVE THE GALLONS BACK BUT NOT WHO THEY BELONG TO. The snapshot kept
    // only p and q, and the reset emptied `by` \u2014 so after the first reset no
    // compartment knew which order put its fuel there. Tooltips lost their
    // order numbers and the depletion, which is built entirely out of `by`,
    // had nothing to drain. The day is given back whole now.
    // PUTTING THE DAY BACK MEANS THE WHOLE DAY (2026-12-22). The snapshot held
    // which rig each order was on and what stood in the tanks, and nothing
    // else — so a step that rewrote an order's PRODUCTS, its minute or its
    // ship-to to make the case it was about handed every later step a day
    // that was not the one it was written against. That is how a run cut to
    // three products an order came to be read as two, and how the seeded
    // demo stopped cutting its loads where the steps after it expected: a
    // dozen failures that all passed on their own. An order is put back
    // whole now, and the rigs' trailers with it.
    const dayOpened = JSON.stringify({
      rigs: allRigs().reduce((m, k) => {
        m[k] = sp2Cells(k).map(c => ({ p: c.l.p, q: c.l.q,
          by: (c.l.by || []).map(x => ({ id: x.id, q: x.q })) })); return m;
      }, {}),
      trls: allRigs().reduce((m, k) => { m[k] = SP2_DRIVERS[k].trailer || null; return m; }, {}),
      shifts: allRigs().reduce((m, k) => { m[k] = SP2_DRIVERS[k].shift || null; return m; }, {}),
      ords: SP2_ORDERS.reduce((m, o) => {
        m[o.id] = { driver: o.driver, t: o.t, ship: o.ship, addr: o.addr,
          prods: o.prods.map(pr => ({ p: pr.p, q: pr.q })) };
        return m;
      }, {})
    });
    const resetDay = async () => {
      const was = JSON.parse(dayOpened);
      // trailers first: the cells a rig has depend on what is hitched to it
      allRigs().forEach(k => {
        const d = SP2_DRIVERS[k];
        if (k in was.shifts && was.shifts[k]) d.shift = was.shifts[k];
        const trl = was.trls[k];
        if ((d.trailer || null) === (trl || null)) return;
        d.trailer = trl;
        d.tload = trl ? SP2_TRAILERS[trl].caps.map(() => ({ p:'', q:0, by:[] })) : [];
      });
      allRigs().forEach(k => sp2Cells(k).forEach((c, j) => {
        const had = (was.rigs[k] || [])[j]; if (!had) return;
        c.l.p = had.p; c.l.q = had.q;
        c.l.by = (had.by || []).map(x => ({ id: x.id, q: x.q }));
      }));
      SP2_ORDERS.forEach(o => {
        const had = was.ords[o.id]; if (!had) return;
        o.driver = had.driver; o.t = had.t; o.ship = had.ship; o.addr = had.addr;
        o.prods = had.prods.map(pr => ({ p: pr.p, q: pr.q }));
      });
      // AND THE DAY HAS NOT BEEN ASKED ABOUT SECOND LOADS YET. The dialog
      // carries "accept additional multiload for this truck for today", and a
      // step that ticked it silenced the question for every step after it —
      // so three steps whose whole subject is that the planner ASKS before it
      // cuts a second load were reading a planner that had been told not to.
      // All three passed on their own and failed in the suite.
      // nothing is left standing in front of the screen (2026-12-23)
      const scrim = document.getElementById('sp2CfmScrim');
      if (scrim && scrim.classList.contains('on')) {
        const no = document.getElementById('sp2CfmNo');
        if (no) no.click();
        scrim.classList.remove('on');
      }
      if (typeof sp2MultiOk === 'object') Object.keys(sp2MultiOk)
        .forEach(k => { delete sp2MultiOk[k]; });
      // AND THE COLUMN IS SHOWING WHAT IT SHOWS WHEN THE PLANNER OPENS. The
      // day was put back and the SCREEN was not, so a step that narrowed the
      // list, ticked some cards, sorted by fit, opened a load tab or walked a
      // stop handed the next step a planner looking somewhere else. The steps
      // that drag "the top three cards" were then dragging three other
      // people's orders, which is why they asked no load question and read no
      // second load. The view is part of the day. (2026-12-22)
      sp2Quick = 'unassigned';
      sp2Facet = { ostatus:['Unassigned'], room:['Available'] };
      sp2Band = null; sp2Sort = 'time'; sp2Rel = {};
      sp2SelOrder = null; sp2OnlyDriver = null; sp2Picked = {};
      sp2LoadTab = 1; sp2LoadStop = 0;
      if (typeof sp2AvailOrder !== 'undefined') sp2AvailOrder = null;
      const sch = document.getElementById('sp2DrvSearch');
      if (sch) sch.value = '';
      const osh = document.getElementById('sp2OrdSearch');
      if (osh) osh.value = '';
      sp2RecsCache = null; sp2Render(); await settle(500);
    };
    // A real drag, the way the browser hands one over. The lane's own handler
    // is sp2Drop(event, 'auto', -1, k) — 'auto' meaning no compartment was
    // named, so the orders pack where they fit.
    const dragOnto = (ids, k) => {
      const dt = new DataTransfer();
      sp2DragGo({ dataTransfer: dt, preventDefault(){}, stopPropagation(){} }, ids);
      sp2Drop({ dataTransfer: dt, preventDefault(){}, stopPropagation(){} }, 'auto', -1, k);
    };
    // LOADING AN ORDER IS A DROP, the way a dispatcher does it. sp2NewLoad
    // stopped being that on 2026-12-21: a second load is a decision now, so
    // it opens the question and waits. Fill loops that still called it put
    // nothing in the tanks \u2014 they just reopened the dialog forty times and
    // left the rig at 0%. This drops, and says yes if asked.
    // IT ANSWERS THE LOAD QUESTION, SO IT HAS TO REPORT IT. This clicked the
    // dialog away and returned a bare yes/no, so a step that then looked for
    // "#sp2CfmScrim.on" found a dialog already closed and concluded the
    // planner had never asked — three steps whose whole subject is that it
    // DOES ask before cutting a second load, all failing on their own
    // helper's tidying up. What it was asked is left on putOn.lastAsk, which
    // is cleared at the start of every drop. (2026-12-22)
    const putOn = async (k, o) => {
      putOn.lastAsk = null;
      dragOnto([o.id], k);
      await settle(260);
      const sc = q('#sp2CfmScrim');
      if (sc && sc.classList.contains('on')) {
        const t = q('#sp2CfmT');
        putOn.lastAsk = (t ? t.textContent : '').replace(/\s+/g, ' ').trim() || 'asked';
        q('#sp2CfmOk').click(); await settle(300);
      }
      return o.driver === k;
    };

    // THE DEMO TRUCK IS THE ONE THE DEMO RUN IS CUT FOR, which is a fact
    // about the day and not a guess about the screen. sp2OpenRig answers
    // "the rig the planner would open on", and that answer moves with how
    // much room every other rig in the yard happens to have — so a step
    // asking it for "the first truck" could be handed a bare rig the eight
    // seeded stops were never cut for, drop none of them, and report that
    // the truck would not fill. (2026-12-23)
    const demoRig = () => {
      const o = SP2_ORDERS.filter(x => x.id === SP2_FIRST_RUN_IDS[0])[0] ||
                SP2_ORDERS.filter(x => x.id === SP2_LADDER_IDS[0])[0];
      return (o && o.fitRig) || sp2OpenRig();
    };

    // The suite is run more than once in a page — after a change, after a
    // mutation test — and a step that only passes on a fresh load is a step
    // that will lie. So it opens by putting back whatever the run before it
    // left: nothing open, the day as it was, the list in time order.
    sp2CfmClose && sp2CfmClose();
    sp2HosClose && sp2HosClose();
    sp2FltClose && sp2FltClose();
    await resetDay();
    sp2SetSort('time'); sp2VrPick('vAvail'); await settle(600);

    // THE DRAWING SAYS IT ONCE (Pavan, 2026-12-23: "the pop-up that is coming
    // should appear only when the truck is empty"). On a loaded rig the bays
    // are printed with their grade, their gallons and their percent, and the
    // table repeats all of it in full, so the hover card was a third telling
    // laid over the other two. On a bare truck none of it is there, and what
    // the bay is plumbed for is the one thing worth knowing. What the card
    // said about a loaded bay is asked for instead, by View details.
    await astep('the compartment card comes only to a bare truck', async () => {
      const open = async (want) => {
        const k = Object.keys(SP2_DRIVERS)
          .filter(x => sp2RigLoaded(x) === want)[0];
        must(k, 'the fleet has no ' + (want ? 'loaded' : 'bare') + ' rig');
        sp2LaneClick(k); await settle(700);
        return k;
      };
      const pop = () => {
        const hit = q('.sp2-sv-hit');
        must(hit, 'the drawing has no compartment to hover');
        sp2CompPop(new MouseEvent('mouseenter'), hit, sp2Driver, 'truck', 0);
        const on = Boolean(q('#sp2CompPop.on'));
        sp2CompPopHide();
        return on;
      };
      await open(false);
      must(pop(), 'a bare bay says nothing when the cursor is on it');
      await open(true);
      must(!pop(), 'the hover card still covers a loaded rig\'s own drawing');

      // AN i, AT THE DRAWING'S TOP RIGHT: out of the way until the cursor is
      // on the picture, never outside the card it belongs to, and carrying
      // its name where it can be read, since the glyph says nothing aloud.
      const cta = q('.sp2-rig-dt'), box = q('.sp2-rig-box');
      must(cta, 'the drawing offers no way to read the compartments');
      must(getComputedStyle(cta).opacity === '0',
        'the information icon sits on the drawing before anyone asks for it');
      const cb = cta.getBoundingClientRect(), bb = box.getBoundingClientRect();
      must(cb.right <= bb.right + 0.5 && cb.top >= bb.top - 0.5,
        'the information icon hangs outside the drawing\'s card');
      must(!cta.textContent.trim(),
        'the information icon still carries words beside it');
      must((cta.getAttribute('aria-label') || '').indexOf(
             SP2_DRIVERS[sp2Driver].truck) >= 0,
        'the icon does not say what it opens to anything that reads it aloud');

      // AND IT ANSWERS BAY BY BAY, grouped the way the rig is placarded \u2014
      // which is what makes the small bay's DEF row visible at all.
      sp2RigDetails(sp2Driver); await settle(600);
      must(q('#sp2HosSheet.on'), 'the information icon opened nothing');
      const d = SP2_DRIVERS[sp2Driver];
      const want = SP2_TRUCKS[d.truck].comps.length +
        (d.trailer ? SP2_TRAILERS[d.trailer].caps.length : 0);
      const bays = qa('#sp2HosBody .sp2-rd-c');
      must(bays.length === want,
        'the sheet shows ' + bays.length + ' bays of ' + want);
      must(qa('#sp2HosBody .sp2-rd-u').length === (d.trailer ? 2 : 1),
        'the trailer is not a block of its own');
      must(bays.every(b => b.querySelectorAll('.sp2-rd-f').length),
        'a bay does not say what it is plumbed for');
      must(bays.every(b => b.querySelector('.sp2-rd-ft').textContent.trim()),
        'a family of grades is listed with no name on it');
      // a bay with fuel standing in it takes that grade and no other today,
      // and says so rather than quietly showing a shorter list
      const held = bays.filter(b => b.querySelector('.sp2-rd-note'));
      must(held.length, 'no bay on a loaded rig names what is standing in it');
      must(held.every(b => b.querySelectorAll('.sp2-pq:not(.off)').length === 1),
        'a bay with a heel in it still reads as open to every grade');
      q('#sp2HosScrim').click(); await settle(400);
      await home();
    });

    // ── the day, and the two columns ──────────────────────────────
    // A BARE TRUCK IS WHERE PLANNING STARTS (Pavan, 2026-12-22). The planner
    // used to open on the rig the hour called for, which at half past six is
    // always one already out on the road with half a load in it and a trailer
    // behind it. Opening is tested through sp2OpenRig, not through whatever
    // rig this run happens to have left selected.
    await astep('the planner opens on a bare truck, no trailer behind it', async () => {
      await settle(400);
      must(sp2Driver, 'no rig is open');
      must(sp2RigRoom(sp2Driver).free > 0, sp2Driver + ' opened with no room to plan into');

      const k = sp2OpenRig();
      must(k, 'the planner would open on no rig at all');
      const d = SP2_DRIVERS[k], r = sp2RigRoom(k);
      must(!d.trailer, 'it opens on ' + d.truck + ', which is pulling ' + d.trailer);
      must(d.state !== 'off-duty', 'it opens on ' + d.truck + ', whose driver is off duty');
      must(r.used === 0 && r.free === r.cap,
        'it opens on ' + d.truck + ' with ' + r.used + ' of ' + r.cap + ' gal already racked');
      must(!SP2_ORDERS.some(o => o.driver === k),
        'it opens on ' + d.truck + ', which already has orders on it');
      must(sp2Cells(k).every(c => !c.l.p && !c.l.q),
        'it opens on ' + d.truck + ' with a compartment already holding something');
      must(sp2DriverKeys()[0] === k,
        'it opens on ' + d.truck + ', which is not the lane at the head of the column');
    });

    step('four saved views, each one a question about the day', () => {
      const names = sp2Views.map(v => v.name);
      must(names.length === 4, 'expected 4 views, got ' + names.length + ': ' + names);
      // "Outside the window" was taken off the row 2026-12-16
      ['Unassigned orders', 'Scheduled',
       'Morning 6 AM – 2 PM', 'Blends to place'].forEach(n =>
        must(names.indexOf(n) >= 0, 'the view "' + n + '" is gone'));
    });

    await astep('every view narrows the orders column', async () => {
      await home();
      const all = qa('.sp2-card').length;
      for (const v of sp2Views) {
        sp2VrPick(v.id); await settle(330);
        // A view may legitimately be empty — nothing is scheduled at the
        // start of a day — but it may never show MORE than the whole day.
        const n = qa('.sp2-card').length;
        must(n <= all, v.name + ' shows ' + n + ' orders, more than the day’s ' + all);
      }
      await home();
    });

    await astep('the morning view runs 6 AM to 2 PM, and gives the day back on the way out', async () => {
      sp2VrPick('vMorning'); await settle(450);
      const w = sp2Window();
      must(w.from === 360 && w.to === 840,
        'the morning view runs ' + w.from + '–' + w.to + ', not 360–840');
      await home();
      must(sp2Window().from !== 360, 'the morning hours followed us out of the view');
    });

    await astep('the morning view keeps its hours when you come back to it', async () => {
      sp2VrPick('vMorning'); await settle(380);
      await home();
      sp2VrPick('vMorning'); await settle(380);
      must(sp2Window().from === 360, 'the second visit lost the 6 AM start');
      await home();
    });

    await astep('unassigned means unassigned', async () => {
      sp2VrPick('vAvail'); await settle(420);
      const on = sp2Visible().filter(o => o.driver);
      must(!on.length, on.length + ' scheduled orders are in the unassigned view');
    });

    await astep('scheduled means every order has a rig', async () => {
      sp2VrPick('vPlanned'); await settle(450);
      const off = sp2Visible().filter(o => !o.driver);
      must(!off.length, off.length + ' unassigned orders are in the scheduled view');
      await home();
    });

    await astep('what is already the truck\'s is read as the truck\'s', async () => {
      // A STOP ON A RIG AND A STOP LOOKING FOR ONE WERE THE SAME CARD
      // (Pavan, 2026-12-23). Same rim, same handle, same hover, both
      // draggable \u2014 only a word in a pill told them apart, so the column read
      // as one long pile of things to do something with. What is on the rig
      // is one thing, not a list: a manifest block with rows in it.
      sp2VrPick('vPlanned'); await settle(520);
      const dg = qa('.sp2-dg[data-k]').filter(g => g.dataset.k)[0];
      must(dg, 'the scheduled view drew no run block');
      const fold = dg.querySelector('.sp2-dg-fold');
      if (dg.classList.contains('shut') && fold) { fold.click(); await settle(700); }
      const g = q('.sp2-dg[data-k="' + dg.dataset.k + '"]');
      const mf = g.querySelector('.sp2-mf');
      must(mf, 'the orders on ' + SP2_DRIVERS[dg.dataset.k].truck +
        ' are not gathered into a manifest');
      const rows = [...mf.querySelectorAll('.sp2-mf-r')];
      must(rows.length, 'the manifest has no rows');
      must(!g.querySelector('.sp2-card.scheduled'),
        'an order already on the rig is still drawn as a card beside the ones that are not');
      // NOTHING IN IT IS PRESSED (Pavan, 2026-12-23: "orders which are already
      // in the truck should not have interaction ... it should just be
      // static"). The action lives in one place, the panel beside this one
      // where the route is. Here the load is read.
      must(!rows.some(r => r.draggable),
        'a stop on the rig can still be dragged onto it');
      // the manifest's own fold head is the one thing here that is pressed:
      // the rule was about the ORDERS in it, which are read, not handled
      must(!mf.querySelector(
          'button:not(.sp2-mf-h), [role="button"], a, input, select'),
        'the manifest still holds something to press');
      must(!rows.some(r => r.getAttribute('onclick') || r.hasAttribute('tabindex')),
        'a manifest row still answers a click or takes a tab stop');
      must(rows.every(r => getComputedStyle(r).cursor !== 'pointer'),
        'a manifest row still wears the hand, which says it does something');
      must(!mf.querySelector('.sp2-pill, .sp2-fit'),
        'the manifest still wears the card\'s status pill or fit bar');

      // A STOP IS A YARD WITH TANKS IN IT (Pavan, 2026-12-23: "a simple table
      // per ship-to"). Asset, product, tank monitor, requested \u2014 the same
      // four facts, in that order, that the ship-to's own card draws.
      const ord = SP2_ORDERS.filter(x => x.id === rows[0].dataset.id)[0];
      const tb = rows[0].querySelector('.sp2-mt');
      must(tb, 'the stop does not say which tanks it is filling');
      must([...tb.querySelectorAll('.sp2-lt-head>span')].map(x => x.textContent)
             .join('|') === 'Asset|Product|Tank monitor|Requested',
        'the tank table does not read asset, product, tank monitor, requested');
      must(tb.querySelectorAll('.sp2-lt-row').length === sp2AssetLines(ord).length,
        'the table misses a drop on ' + ord.id);
      must([...tb.querySelectorAll('.sp2-sp-q')]
             .every(c => /[\d,]+\s*(gal|lb)/.test(c.textContent)),
        'a drop does not say how much was requested');
      // and no grade loses the tail of its name, which is which grade it is
      must(![...tb.querySelectorAll('.sp2-lt-p > span')]
             .some(e => e.scrollWidth > e.clientWidth + 1),
        'a product name is cut off in the tank table');
      // AND IT FOLDS TO ITS HEAD WHILE THE UNASSIGNED ORDERS SHOW (Pavan,
      // 2026-12-23: "I still don't see unassigned orders in scheduled saved
      // view. I see only two for BT-4"). Those two were these rows: a stop is
      // a tank table, so two stops filled the screen and the orders waiting
      // to be pulled began below the fold. The column shows one working list
      // at a time, and the folded head still carries the count.
      const wasPool = sp2PoolOff;
      try {
        // A MANIFEST OPENED BY HAND STAYS OPEN (sp2MfShut: a hand-set state
        // outranks the default). This step opened one a moment ago to read
        // its rows, so it has to put that back before asking what the
        // DEFAULT does when the unassigned orders show.
        if (typeof sp2MfOpen !== 'undefined') sp2MfOpen = {};
        // and the default is read off the rig in front of you — sp2MfShut
        // asks sp2PoolOn(), which asks about sp2Driver, so with no rig
        // chosen there is no pool for the manifest to stand aside for
        sp2Driver = dg.dataset.k;
        sp2PoolOff = false; sp2Render(); await settle(600);
        const mf2 = q('.sp2-dg.on .sp2-mf') || q('.sp2-mf');
        must(mf2 && mf2.classList.contains('shut'),
          'the manifest stays open while the unassigned orders are showing');
        must(!mf2.querySelector('.sp2-mf-r'),
          'a folded manifest still draws its stops');
        must(/\d+ order/.test(mf2.querySelector('.sp2-mf-n').textContent),
          'the folded head does not say how much is on the truck');
        // the orders it made room for start near the top of the run, not a
        // screen down
        const sec = q('#sp2PoolSec'), wrap = q('.sp2-tl-wrap');
        if (sec && wrap) {
          wrap.scrollTop = 0; await settle(300);
          const down = sec.getBoundingClientRect().top -
                       wrap.getBoundingClientRect().top;
          must(down < wrap.getBoundingClientRect().height / 2,
            'the unassigned orders start ' + Math.round(down) + 'px down a ' +
            Math.round(wrap.getBoundingClientRect().height) + 'px column');
        }
        // the head opens it again by hand, and that choice sticks
        mf2.querySelector('.sp2-mf-h').click(); await settle(500);
        const mf3 = q('.sp2-dg.on .sp2-mf') || q('.sp2-mf');
        must(mf3 && !mf3.classList.contains('shut'),
          'the manifest did not open when its head was pressed');
        must(mf3.querySelector('.sp2-mf-r'),
          'the manifest opened but drew no stops');
      } finally {
        sp2PoolOff = wasPool; sp2MfOpen = {}; sp2Render(); await settle(500);
      }

      // the run's rail does not cut across the block
      const mfNow = q('.sp2-dg.on .sp2-mf') || mf;
      const rail = mfNow.closest('.sp2-dg-body').querySelector('.sp2-dg-rail');
      if (rail)
        must(rail.getBoundingClientRect().right <= mfNow.getBoundingClientRect().left + 0.5,
          'the timeline rail runs through the manifest');
      await home();
    });

    // WHAT THE RIG CAN DO WITH EACH ORDER, SAID IN THE LIST (Pavan,
    // 2026-12-23: "show a lot more available orders. Compatible,
    // incompatible, partially incompatible, all of those"). The pool held
    // every unassigned order already, but as one flat run, so the two cases
    // the planner exists to catch \u2014 the order with one grade the rig is not
    // placarded for, and the order it cannot touch \u2014 were a needle in a
    // hundred. Three groups, and the same three in the column beside it,
    // because it is one fact and it gets one form.
    await astep('picking a truck shows what can go on it, with nothing pressed', async () => {
      // THE THIRD TIME OF ASKING (Pavan, 2026-12-23). The orders were there
      // and the groups were right, but the pool was off until a small grey
      // button at the foot of the column was found and pressed \u2014 and a shut
      // run builds no body, so even pressing it left the column listing the
      // other seven trucks. Picking a truck IS the question "what can I put
      // on this"; it is answered where it is asked.
      await home();
      sp2VrPick('vPlanned'); await settle(900);
      sp2PoolOff = false;
      for (const k of ['d0', 'd1', 'd9']) {
        sp2LaneClick(k); await settle(1100);
        const d = SP2_DRIVERS[k];
        must(sp2PoolOn(), 'the pool is off after picking ' + d.truck);
        must(!sp2DgIsShut(k), d.truck + '\u2019s run stayed shut when it was picked');
        const sec = q('#sp2PoolSec');
        must(sec, 'picking ' + d.truck + ' drew no unassigned orders');
        const drawn = document.querySelectorAll('#sp2Pool .sp2-card').length;
        const want = sp2PoolList().length;
        must(drawn === want,
          d.truck + ' drew ' + drawn + ' of ' + want + ' unassigned orders');
        must(drawn > 20, 'only ' + drawn + ' unassigned orders on ' + d.truck);
        // and they are near the top of the column, not a screen down
        const wrap = q('.sp2-tl-wrap');
        wrap.scrollTop = 0; await settle(300);
        const down = sec.getBoundingClientRect().top - wrap.getBoundingClientRect().top;
        must(down < 260, 'the orders start ' + Math.round(down) + 'px down on ' + d.truck);
        must(q('.sp2-card'), 'no card is on screen for ' + d.truck);
      }
      // hiding is the dispatcher's own choice, and it sticks across rigs
      const btn = () => document.querySelector('[onclick*="sp2PoolToggle"]');
      btn().click(); await settle(900);
      must(!document.querySelectorAll('#sp2Pool .sp2-card').length,
        'hiding the unassigned orders left them drawn');
      must(/^Show/.test(btn().textContent.trim()),
        'the button still says ' + btn().textContent.trim() + ' after hiding');
      sp2LaneClick('d16'); await settle(1100);
      must(!sp2PoolOn(), 'the pool came back on by itself on the next truck');
      btn().click(); await settle(1100);
      must(document.querySelectorAll('#sp2Pool .sp2-card').length > 20,
        'showing them again drew nothing');
      sp2PoolOff = false;
    });

    await astep('the pool says what can go on, what half can, and what cannot', async () => {
      sp2VerPick('v3'); await settle(500);
      sp2VrPick('vPlanned'); await settle(700);
      const k = allRigs().filter(x => SP2_DRIVERS[x].name &&
        SP2_ORDERS.some(o => !o.driver && sp2PoolKind(x, o) === 'part') &&
        SP2_ORDERS.some(o => !o.driver && sp2PoolKind(x, o) === 'none'))[0];
      must(k, 'no rig in the day sees all three kinds of order');
      sp2LaneClick(k); await settle(700);
      if (!sp2PoolOn()) { sp2PoolOff = false; sp2Render(); await settle(800); }
      const sec = q('#sp2PoolSec');
      must(sec, 'the pool did not open on ' + SP2_DRIVERS[k].truck);

      const pool = SP2_ORDERS.filter(o => !o.driver);
      const want = sp2PoolGroups(k, pool);
      const heads = qa('#sp2PoolSec .sp2-pg-h');
      must(heads.length === want.length,
        'the pool draws ' + heads.length + ' groups, not ' + want.length);
      want.forEach((g, i) => {
        const t = heads[i].textContent.replace(/\s+/g, ' ');
        must(t.indexOf(g.t) === 0, 'group ' + (i + 1) + ' is headed "' + t + '"');
        must(t.indexOf(g.list.length + ' \u00b7') > -1,
          g.t + ' does not count its orders: ' + t);
      });
      // compatible leads, because it is the only group that can be acted on
      must(want[0].k === 'all', 'the pool does not lead with what can go on');

      // EVERY ORDER IS STILL THERE: grouping sorts the pool, it does not
      // filter it. An order the rig cannot take is shown, not hidden, so the
      // dispatcher can see it exists and why it is stuck.
      const drawn = qa('#sp2PoolSec .sp2-card').length;
      must(drawn === pool.length,
        'the pool draws ' + drawn + ' of the day\'s ' + pool.length + ' unassigned orders');

      // and the groups are what they say they are
      want.forEach(g => {
        must(g.list.every(o => {
          const on = o.prods.filter(pr => sp2RigPlumbed(k, pr.p)).length;
          return g.k === 'all' ? on === o.prods.length
               : g.k === 'part' ? on > 0 && on < o.prods.length
               : on === 0;
        }), 'an order is filed under ' + g.t + ' that does not belong there');
      });

      // A DAY WORTH DEMONSTRATING: every class of rig meets all three, or
      // the two cases worth showing never come up on the truck being shown.
      const seen = {};
      allRigs().filter(x => SP2_DRIVERS[x].name).forEach(x => {
        const t = SP2_TRUCKS[SP2_DRIVERS[x].truck].type;
        if (seen[t]) return;
        seen[t] = sp2PoolGroups(x, pool).map(g => g.k).join(',');
      });
      Object.keys(seen).forEach(t => {
        must(seen[t] === 'all,part,none',
          'a ' + t + ' sees only ' + seen[t] + ' in the day\'s unassigned orders');
      });
      await home();
    });

    await astep('the pool bar stays out of an all-unassigned list', async () => {
      await home();
      const bar = q('.sp2-pool-bar, #sp2PoolWrap');
      must(!bar || !bar.offsetParent, 'the pool bar is showing on a list that is all unassigned');
    });

    // ── the run block head ────────────────────────────────────────
    await astep('a run block is headed by the rig, and the driver signs it', async () => {
      sp2VrPick('vPlanned'); await settle(500);
      const h = q('.sp2-dg-hd:not(.none)');
      must(h, 'no run block head on the scheduled view');
      const rig = h.querySelector('.sp2-dg-nm'), drv = h.querySelector('.sp2-dg-t');
      must(rig && rig.textContent.trim(), 'the head names no rig');
      must(drv, 'the head has no driver line');
      must(rig.getBoundingClientRect().top <= drv.getBoundingClientRect().top,
        'the driver is sitting above the rig');
    });

    step('the head is four columns, every one of them left-aligned', () => {
      const h = q('.sp2-dg-hd:not(.none)');
      const cols = getComputedStyle(h).gridTemplateColumns.split(' ').length;
      must(cols === 4, 'the head has ' + cols + ' columns, not 4');
      const kids = [].slice.call(h.children);
      must(kids.length === 4, 'the head holds ' + kids.length + ' things, not 4');
    });

    step('every head in the list lines its columns up with every other', () => {
      const heads = qa('.sp2-dg-hd:not(.none)');
      must(heads.length > 1, 'only one run block to compare');
      const read = h => [].slice.call(h.children)
        .map(c => Math.round(c.getBoundingClientRect().left - h.getBoundingClientRect().left));
      const first = read(heads[0]).join(',');
      heads.forEach((h, i) => must(read(h).join(',') === first,
        'head ' + i + ' sits at ' + read(h).join(',') + ', the first at ' + first));
    });

    step('nothing in the head is congested', () => {
      // Pavan's rule, 2026-12-16: 20px between the last three columns, and
      // never less anywhere in the head.
      const h = q('.sp2-dg-hd:not(.none)');
      const kids = [].slice.call(h.children).map(c => c.getBoundingClientRect());
      for (let i = 1; i < kids.length; i++) {
        const gapRun = Math.round(kids[i].left - kids[i - 1].right);
        must(gapRun >= 18, 'only ' + gapRun + 'px between columns ' + i + ' and ' + (i + 1));
      }
    });

    await astep('a rig planned with no driver says so', async () => {
      const k = sp2PlannedRigs()[0];
      const d = SP2_DRIVERS[k], was = d.name;
      d.name = ''; sp2Render(); await settle(420);
      const said = document.body.innerText;
      must(/No driver yet/.test(said), 'a driverless rig says nothing about it');
      must(said.indexOf(d.truck) >= 0, 'the rig lost its name along with its driver');
      d.name = was; sp2Render(); await settle(350);
    });

    await astep('a run block folds away and comes back', async () => {
      sp2VrPick('vPlanned'); await settle(550);   // the run blocks live here
      const h = q('.sp2-dg-fold');
      must(h, 'no fold control on a run block');
      // the scheduled list opens with its runs folded away, so the first
      // press OPENS one and the second puts it back
      // WHAT A RUN BLOCK HOLDS IS THE MANIFEST, not cards (the manifest
      // landed in 6aa1529). Counting cards, this read 0 either way and the
      // fold looked dead while it was working perfectly.
      const held = () => qa('.sp2-dg:not(.shut) .sp2-mf-r').length;
      const shut = () => q('.sp2-dg').classList.contains('shut');
      const before = held(), wasShut = shut();
      h.click(); await settle(500);
      must(shut() !== wasShut, 'the fold control changed nothing');
      must(held() !== before, 'the block opened without showing what is on the rig');
      q('.sp2-dg-fold').click(); await settle(500);
      must(shut() === wasShut, 'the block did not go back as it was');
      must(held() === before, 'the block did not go back as it was');
      await home();
    });

    // ── the rig, drawn ────────────────────────────────────────────
    await astep('the chosen rig is drawn and the rest are bars', async () => {
      await home();
      sp2LaneClick(sp2DriverKeys()[0]); await settle(650);
      must(qa('.sp2-rig-box').length === 1, qa('.sp2-rig-box').length + ' rigs are drawn out at once');
      must(qa('.sp2-rig-box svg').length, 'the open rig is not drawn');
      must(qa('.sp2-ln:not(.on)').length, 'every lane is drawn out at once');
    });

    step('the compartment table lists every compartment the rig has', () => {
      const k = sp2Driver;
      const want = sp2Cells(k).length;
      const rows = qa('.sp2-ct-row, .sp2-comp-row').length;
      must(rows >= want, 'the table lists ' + rows + ' of ' + want + ' compartments');
    });

    await astep('a trailer rig draws its trailer too', async () => {
      const k = sp2DriverKeys().filter(x => SP2_DRIVERS[x].trailer)[0];
      must(k, 'no rig in the yard pulls a trailer');
      sp2LaneClick(k); await settle(700);
      const names = sp2Cells(k).map(c => sp2CompName(c.u, c.i));
      must(names.some(n => /Trailer/.test(n)), 'the trailer has no compartments');
    });

    step('every driver has a face — a photograph, or the placeholder', () => {
      const faces = qa('.sp2-face');
      must(faces.length, 'nobody on the screen has a face');
      faces.forEach(f => {
        const ok = (f.tagName === 'IMG' && f.getAttribute('src')) || f.classList.contains('none');
        must(ok, 'a face that is neither a photograph nor the placeholder');
      });
      must(sp2DriverKeys().some(k => !sp2HasPhoto(SP2_DRIVERS[k].name)),
        'every driver has a photograph, so the placeholder is never seen');
    });

    // ── what this rig may take ────────────────────────────────────
    await astep('the column files what the rig cannot take under its own head', async () => {
      // THE THREE HEADS BELONG TO THE POOL — the "could go on this rig"
      // list under a chosen truck, which is the Scheduled preset. The
      // Unassigned column is the whole day, grouped by time, and files
      // nothing under a rig because no rig is being planned. This step asked
      // for the heads in the view that has no reason to draw them, and
      // sp2PoolOffFor said so all along.
      await resetDay(); await settle(400);
      sp2VrPick('vPlanned'); await settle(600);
      sp2PoolOff = false;
      const k = sp2DriverKeys()[0];
      sp2LaneClick(k); await settle(650);
      // and the column holds its OLD grouping while the rig card opens
      for (let w = 0; w < 30 && sp2HeldIds; w++) await settle(120);
      sp2Render(); await settle(400);
      must(sp2PoolOffFor(k) === false,
        'the pool is not showing for ' + SP2_DRIVERS[k].truck + ', so it files nothing');
      // A FILTER LEFT ON BY AN EARLIER STEP takes the incompatible orders out
      // of the column while sp2Visible() still counts them, and the head goes
      // missing for a reason that has nothing to do with the heading rule.
      if (typeof sp2RelClear === 'function') { sp2RelClear(); await settle(400); }
      const no = sp2PoolFor(k).filter(o => !o.driver && !sp2OrderFits(k, o));
      const filed = /INCOMPATIBLE PRODUCTS/i.test(document.body.innerText);
      // THE VIEW IS PUT BACK WHATEVER HAPPENS. Switching to Scheduled and
      // leaving it there handed the next steps a planner looking at another
      // list, and one of them read a rig as already loaded.
      await home();
      if (no.length) must(filed,
        no.length + ' orders this rig cannot take are not marked as such');
    });

    step('what is racked does NOT decide what the rig may take', () => {
      // THE INVERSE OF WHAT THIS STEP USED TO ASSERT (Pavan, 2026-12-22, a
      // rule). It used to hold that a rig whose every bay was full refused
      // the next product — and that is how the column came to file all
      // seventy-seven remaining orders of the day under Incompatible products
      // the moment three orders went onto BT-34. A full truck is not a truck
      // that cannot carry diesel; it is a truck that has to go back to the
      // rack first, which is what a second load is for.
      //
      // Two questions, kept apart: sp2RigPlumbed is the placard and never
      // changes all day; room is asked separately, of sp2RigRoom. sp2CompTakes
      // answers a third — what one compartment is plumbed for.
      must(typeof sp2RigTakes === 'undefined',
        'sp2RigTakes is back, and with it the conflation it caused');
      const k = sp2DriverKeys()[0];
      const cells = sp2Cells(k);
      const was = cells.map(c => ({ p: c.l.p, q: c.l.q }));
      const mine = SP2_PRODS.filter(p => sp2RigPlumbed(k, p))[0];
      must(mine, SP2_DRIVERS[k].truck + ' is placarded for nothing at all');
      const other = SP2_PRODS.filter(x =>
        sp2Fam(x) !== sp2Fam(mine) && sp2RigPlumbed(k, x))[0];
      must(other, 'this rig is placarded for one family only, so there is ' +
        'nothing to tell the two questions apart with');
      const never = SP2_PRODS.filter(x => !sp2RigPlumbed(k, x))[0];
      try {
        // fill every compartment to the brim with one product
        // full in the TANKS: sp2RigRoom reads the orders on the rig, which
        // is a different question again, and not the one being asked here
        cells.forEach(c => { c.l.p = mine; c.l.q = c.cap; c.l.by = []; });
        must(sp2Cells(k).every(c => c.l.q === c.cap), 'the tanks did not fill');
        must(sp2RigPlumbed(k, mine) && sp2RigPlumbed(k, other),
          'a full rig went un-placarded for what it is plumbed for');
        // and the column agrees: an order of either is still compatible
        const pick = pr => ({ id:'X', ship:'', addr:'', t:360, prods:[{ p:pr, q:10 }] });
        must(sp2OrderFits(k, pick(other)),
          'an order of ' + other + ' reads incompatible on a rig that is merely full');
        // what the rig is NOT placarded for is refused, full or empty
        if (never) must(!sp2OrderFits(k, pick(never)),
          never + ' is accepted by a rig that is not placarded for it');
        // empty again, and nothing about the placard has moved
        cells.forEach(c => { c.l.p = ''; c.l.q = 0; c.l.by = []; });
        must(sp2RigPlumbed(k, mine) && sp2RigPlumbed(k, other),
          'emptying the rig changed what it is placarded for');
        if (never) must(!sp2RigPlumbed(k, never),
          'emptying the rig placarded it for ' + never);
      } finally {
        cells.forEach((c, i) => { c.l.p = was[i].p; c.l.q = was[i].q; c.l.by = []; });
      }
    });

    step('a recommendation is never an order the column refuses', () => {
      sp2RecsCache = null;
      let bad = 0, seen = 0;
      (sp2FleetRecs() || []).forEach(r => (r.orders || []).forEach(id => {
        const o = sp2OrdById(id); if (!o) return;
        seen++; if (!sp2OrderFits(r.k, o)) bad++;
      }));
      must(seen, 'the fleet makes no recommendations at all');
      must(!bad, bad + ' of ' + seen + ' recommendations are orders the same screen calls incompatible');
    });

    // ── loading ───────────────────────────────────────────────────
    await astep('an order goes onto a rig', async () => {
      await resetDay(); await home();
      const k = emptyRig(); must(k, 'no empty rig to plan into');
      sp2LaneClick(k); await settle(600);
      const o = sp2Visible().filter(x => !x.driver && sp2OrderFits(k, x) &&
        gal(x) <= sp2RigRoom(k).free)[0];
      must(o, 'nothing in the day fits an empty ' + SP2_DRIVERS[k].truck);
      dragOnto([o.id], k);
      await settle(700);
      must(o.driver === k, o.id + ' did not land on the rig');
    });

    await astep('a full rig takes the next order as a NEW LOAD, not a refusal', async () => {
      // its own rig, not the one the step before was working on: that one has
      // fuel racked in it now, and a rig with every compartment holding
      // something takes no more orders until it is emptied
      await resetDay(); await home();
      const k = emptyRig(); must(k, 'no empty rig to fill');
      sp2LaneClick(k); await settle(600);
      // fill it to the brim, then offer it one more
      const takeable = () => SP2_ORDERS.filter(o => !o.driver && sp2OrderFits(k, o));
      // ROOM IS PER LOAD (2026-12-17), so "free is 0" is no longer the end of
      // filling: an order bigger than what is left simply starts the next
      // trip. Fill until the next order will not ride THIS load.
      let guard = 0, more = null;
      while (guard++ < 40) {
        const o = takeable()[0]; if (!o) break;
        if (sp2LoadNoFor(k, o) > 1) { more = o; break; }
        if (!await putOn(k, o)) break;
      }
      await settle(700);
      must(more, SP2_DRIVERS[k].truck + ' never met an order it could not ride, out of ' +
        SP2_ORDERS.filter(o => !o.driver).length + ' unassigned');
      const was = sp2Loads(k).n;
      await putOn(k, more); await settle(700);
      must(sp2Loads(k).n > was,
        'a full rig took another order without opening a second load');
      must(/load \d/i.test(document.body.innerText),
        'the screen never says which load an order rides');
    });

    step('a rig down for two trips is not an overloaded rig', () => {
      // Room is counted against the LOAD being built, not against the whole
      // day (Pavan, 2026-12-17): counting the day told the column a truck was
      // full while half its tanks still had air in them.
      allRigs().forEach(k => {
        const rr = sp2RigRoom(k), l = sp2Loads(k);
        if (l.n < 2) return;
        must(rr.over === 0,
          SP2_DRIVERS[k].truck + ' is down for ' + l.n + ' loads and reads as overloaded');
        must(rr.plan > rr.loadPlan,
          SP2_DRIVERS[k].truck + ' counts its whole day as one load');
        must(rr.free === Math.max(0, rr.cap - rr.loadPlan - rr.top),
          SP2_DRIVERS[k].truck + ' counts room against the day, not the load');
      });
    });

    step('the route marks where the run goes back for the next load', () => {
      must(/Back at the hub|reload|Back to the rack|Load \d/i.test(document.body.innerText),
        'the route does not say where the run reloads');
    });

    // ── THE RULE OF 2026-12-16 ────────────────────────────────────
    await astep('NOTHING SPLITS AN ORDER', async () => {
      await home();
      // not as a button
      must(!qa('button, .sp2-over-act').some(b => /split/i.test(b.textContent)),
        'a Split order button is still on the screen');
      // not as a word on any card or banner
      must(!/needs a split|Split it|Split 1|Split 2/.test(document.body.innerText),
        'the screen still offers to split an order');
      // and not as the answer to an order that will not fit
      // nothing of an earlier step's may be left on the screen, or this step
      // reads someone else's question as its own
      sp2CfmClose(); await settle(300);
      // and not as the answer to an order too big for the room left
      const k = sp2DriverKeys().filter(x => { const r = sp2RigRoom(x); return r.free > 0 && r.free < r.cap; })[0];
      if (k) {
        const o = SP2_ORDERS.filter(x => !x.driver && sp2OrderFits(k, x) &&
          gal(x) > sp2RigRoom(k).free)[0];
        if (o) {
          const whole = gal(o);
          sp2OfferSplit(k, o, sp2RigRoom(k).free, '', 0);
          await settle(700);
              must(!document.getElementById('sp2CfmScrim').classList.contains('on'),
            'an order that would not fit raised a split question');
          must(o.driver === k, o.id + ' was neither split nor given a load');
          must(gal(o) === whole, o.id + ' was cut from ' + whole + ' to ' + gal(o) + ' gal');
          must(!SP2_ORDERS.some(x => /-\d$/.test(x.id) && x.id.indexOf(o.id) === 0),
            o.id + ' grew a second half');
        }
      }
    });

    await astep('an order that only part fits rides the next load', async () => {
      // it reads the FIRST rig with part of a load on it, so it has to start
      // from the day as it opens like every other step — inheriting the rig
      // the step before it had been loading picked a different truck, and a
      // different truck has a different order too big for its room
      await resetDay(); await home();
      const k = sp2DriverKeys().filter(x => { const r = sp2RigRoom(x); return r.free > 0 && r.free < r.cap; })[0];
      if (!k) return;
      sp2LaneClick(k); await settle(500);
      sp2SetSort('fit'); sp2Render(); await settle(500);
      const bars = qa('.sp2-fitbar');
      must(bars.length, 'no fit bars to read');
      must(!bars.some(b => b.classList.contains('split')), 'a fit bar still wears the split state');
      must(!qa('.sp2-fitbar-i').length, 'the split tooltip is still on the fit bar');
      // one that only part fits reads the same as one that does not fit at all
      const part = SP2_ORDERS.filter(o => !o.driver && sp2OrderFits(k, o) &&
        gal(o) > sp2RigRoom(k).free)[0];
      // IT NAMES THE TRIP (Pavan, 2026-12-17): not "the next load", but which
      // one, and whether this order starts it or joins it.
      if (part) must(/(Starts|Rides) load \d+ on /.test(sp2FitBar(part)),
        'an order too big for the room left does not say which load it rides');
      if (part) must(sp2LoadNoFor(k, part) > 1,
        'an order that cannot ride what is racked was still put on load 1');
      sp2SetSort('time'); sp2Render(); await settle(350);
    });

    await astep('a truck marked ready hands the column to the next one', async () => {
      // (Pavan, 2026-12-17) Marking one ready opens the next truck, and the
      // orders column was left wherever the last truck's work had ended, in
      // the shape the last truck gave it.
      await resetDay(); await home();
      const hadSort = sp2Sort;
      try {
        sp2SetSort('time'); await settle(450);
      // moving off a worked-on rig asks first, and an earlier step can leave
      // that flag set: the dialog would swallow every click below
      Object.keys(sp2Worked).forEach(x => { sp2Worked[x] = false; });
        const from = allRigs().filter(k => sp2RigRoom(k).plan > 0)[0];
        must(from, 'no rig with anything on it to mark ready');
        const next = sp2NextEmpty(from);
        must(next, 'no empty rig for it to hand over to');
        sp2LaneClick(from); await settle(2200);
        must(sp2Driver === from, 'the rig to be marked ready did not open');

        const wrap = q('#sp2TlWrap');
        wrap.scrollTop = 900; await settle(400);
        must(wrap.scrollTop > 100, 'the orders column will not scroll, so this proves nothing');

        sp2ConfirmLoad(null, from); await hold(2600);   // it opens the next truck on its own beat
        must(sp2Driver === next,
          'the next truck did not open: on ' + sp2Driver + ', wanted ' + next);
        must(wrap.scrollTop === 0,
          'the new truck opened with the column still ' + Math.round(wrap.scrollTop) +
          'px down the last one\'s work');
      } finally {
        sp2SetSort(hadSort); await resetDay(); await home();
      }
    });

    await astep('the column follows the truck whatever it is sorted by', async () => {
      // The split into what the truck may carry and what it may not is a
      // property of the TRUCK, so it re-settles on every sort, not only on
      // best match.
      await resetDay(); await home();
      const hadSort = sp2Sort;
      const inc = () => qa('.sp2-incmp').map(e => e.textContent.trim()).join('|');
      try {
        sp2SetSort('time'); await settle(450);
      // moving off a worked-on rig asks first, and an earlier step can leave
      // that flag set: the dialog would swallow every click below
      Object.keys(sp2Worked).forEach(x => { sp2Worked[x] = false; });
        // two rigs of different classes take different products
        const seen = {};
        const pair = [];
        allRigs().forEach(k => {
          const cls = SP2_DRIVERS[k].truck.split('-')[0];
          if (!seen[cls]) { seen[cls] = 1; pair.push(k); }
        });
        must(pair.length > 1, 'the day has only one class of truck');
        let a = null, b = null;
        for (let i = 0; i < pair.length && !b; i++) {
          sp2LaneClick(pair[i]); await settle(2300);
          const got = inc();
          if (a === null) a = got;
          else if (got !== a) b = got;
        }
        must(b !== null,
          'no two trucks in the day carry a different set of products, so this ' +
          'proves nothing');
      } finally {
        sp2SetSort(hadSort); await resetDay(); await home();
      }
    });

    await astep('the truck leads, the driver signs', async () => {
      // (Pavan, 2026-12-17) The truck is what is being planned, so it is the
      // primary of the pair wherever both are named \u2014 the sticky strip that
      // stands in for the card had it the other way round.
      await resetDay(); await home();
      Object.keys(sp2Worked).forEach(x => { sp2Worked[x] = false; });
      const k = allRigs()[0];
      sp2LaneClick(k); await settle(2200);
      const d = SP2_DRIVERS[k];

      const f = q('#sp2Fold');
      const card = f && f.querySelector('.sp2-fold-card');
      must(card, 'the sticky strip was never built');
      const t = card.querySelector('.sp2-fold-t'), nm = card.querySelector('.sp2-fold-n');
      must(t && nm, 'the strip does not name both the truck and the driver');
      must(t.textContent.indexOf(d.truck) >= 0, 'the strip does not name the truck');
      must(nm.textContent.indexOf(d.name) >= 0, 'the strip does not name the driver');
      must((t.compareDocumentPosition(nm) & Node.DOCUMENT_POSITION_FOLLOWING) > 0,
        'the driver still comes before the truck on the strip');
      const px = e => parseFloat(getComputedStyle(e).fontSize);
      const wt = e => Number(getComputedStyle(e).fontWeight);
      must(px(t) >= px(nm) + 3 && wt(t) > wt(nm),
        'the truck does not read as the primary of the two: ' +
        px(t) + 'px/' + wt(t) + ' against ' + px(nm) + 'px/' + wt(nm));

      // the photo is the smallest thing on the strip, and the two stand apart
      // as groups rather than as four loose items (Pavan, 2026-12-17)
      f.classList.add('on'); f.style.marginBottom = '0px';
      f.getBoundingClientRect();
      const grp = card.querySelector('.sp2-fold-drv');
      const av = card.querySelector('.sp2-av-xs');
      must(grp && av, 'the driver is not held together as one group');
      const box = e => e.getBoundingClientRect();
      must(Math.round(box(av).width) <= 18,
        'the driver photo is ' + Math.round(box(av).width) + 'px, not smaller');
      const apart = box(grp).left - box(t).right;
      const inside = box(card.querySelector('.sp2-fold-n')).left - box(av).right;
      must(apart > inside * 2,
        'the truck and the driver do not read as two groups: ' +
        Math.round(apart) + 'px between them, ' + Math.round(inside) + 'px inside');
      f.classList.remove('on'); f.style.marginBottom = '';

      // the list of rigs an order can be moved to is led by the truck
      const o = SP2_ORDERS.filter(x => !x.driver)[0];
      sp2OrdMoveMenu(o.id); await settle(500);
      const row = q('#sp2TrlPop .sp2-pop-item:last-child');
      must(row, 'the move menu has no rigs in it');
      const lead = row.querySelector('.sp2-pop-item-id').textContent.trim();
      must(sp2DriverKeys().some(x => SP2_DRIVERS[x].truck === lead),
        'the move menu is led by "' + lead + '", which is not a truck');
      const pop = q('#sp2TrlPop');
      if (pop) pop.classList.remove('on');
      await resetDay(); await home();
    });

    await astep('the drawing keeps its own ink in both themes', async () => {
      // (Pavan, 2026-12-17) The tank keeps the design's pale shell in the dark
      // theme too, so ink that follows --fp-ink-1 turns white on a near-white
      // tank: C1, C2, C3 all but vanished.
      await resetDay(); await home();
      Object.keys(sp2Worked).forEach(x => { sp2Worked[x] = false; });
      const wasDark = document.documentElement.classList.contains('dark');
      try {
        sp2LaneClick(allRigs()[0]); await settle(2200);
        const lum = (c) => { const f = x => { x /= 255;
          return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
          return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
        const shell = [224, 224, 223];              // TK.shell, #E0E0DF
        const seen = {};
        for (const dark of [false, true]) {
          document.documentElement.classList.toggle('dark', dark);
          await settle(500);
          const t = q('.sp2-sv-c');
          must(t, 'the drawing has no compartment labels');
          const cs = getComputedStyle(t);
          const ink = cs.fill.match(/\d+/g).map(Number);
          const a = Number(cs.opacity);
          const eff = ink.map((c, i) => c * a + shell[i] * (1 - a));
          const L1 = lum(eff) + 0.05, L2 = lum(shell) + 0.05;
          const ratio = Math.max(L1, L2) / Math.min(L1, L2);
          seen[dark ? 'dark' : 'light'] = Math.round(ratio * 100) / 100;
          must(ratio >= 3,
            'C1 reads at ' + ratio.toFixed(2) + ':1 against the tank in the ' +
            (dark ? 'dark' : 'light') + ' theme');
        }
        must(Math.abs(seen.light - seen.dark) < 0.01,
          'the drawing reads differently by theme: ' + JSON.stringify(seen));
      } finally {
        document.documentElement.classList.toggle('dark', wasDark);
        await resetDay(); await home();
      }
    });

    await astep('the screen can be seen in the page it sits in', async () => {
      // (Pavan, 2026-12-17) The planner takes the slot the shift planner had
      // on the dispatch page, and that has to be reachable from the screen.
      await resetDay(); await home();
      const bx = (e) => e.getBoundingClientRect();
      const b = q('.sp2-vr-ctx');
      must(b, 'no way to the dispatch page from the saved-views row');
      const row = q('#sp2Vr'), flt = q('#sp2VrFltB');
      const rb = bx(b), rr = bx(row), rf = bx(flt);
      must(rb.left > rf.right, 'the dispatch icon is not past the filter switch');
      must(rr.right - rb.right < 16, 'the dispatch icon is not at the corner');
      must(Math.abs(rb.bottom - rf.bottom) <= 1,
        'the dispatch icon sits ' + Math.round(rb.bottom - rf.bottom) +
        'px off the switch beside it');
      try {
        sp2CtxOpen(); await settle(400);
        const scrim = q('#sp2CtxScrim');
        must(scrim.classList.contains('on'), 'the dispatch page did not open');
        const fix = q('.sp2-ctx-fix'), run = q('#sp2CtxRun');
        const img = run.querySelector('img');
        must(img && img.naturalWidth > 0, 'the dispatch picture did not load');
        must(bx(fix).height > 40, 'the page head is not held');
        const full = bx(scrim);
        must(full.width >= innerWidth - 1 && full.height >= innerHeight - 1,
          'the dispatch page is ' + Math.round(full.width) + 'x' +
          Math.round(full.height) + ', not the whole window');
        must(q('.sp2-ctx-x'), 'no way to close the dispatch page');
        // The picture is shot at twice the browser's 800px cap and shown at
        // about 1512, so it comes DOWN to size rather than being stretched.
        must(img.naturalWidth >= 1600,
          'the picture is only ' + img.naturalWidth + ' across: it will stretch');
        must(bx(img).width <= img.naturalWidth + 1,
          'the picture is being stretched past its own pixels');
        // The head stays put while the rest runs under it. On a tall window the
        // whole picture fits and there is nothing to scroll, so pin the run
        // area short enough to prove the behaviour either way.
        const was = run.style.height;
        run.style.height = '300px'; await settle(120);
        must(run.scrollHeight > run.clientHeight, 'the rest of the page does not scroll');
        run.scrollTop = 0; await settle(120);
        const at0 = bx(fix).top;
        run.scrollTop = run.scrollHeight; await settle(140);
        must(run.scrollTop > 0, 'the rest of the page did not move');
        must(Math.abs(bx(fix).top - at0) < 1,
          'the page head moved when the rest scrolled');
        run.style.height = was;
        sp2CtxClose(); await settle(250);
        must(!scrim.classList.contains('on'), 'the dispatch page did not close');
      } finally {
        const sc = q('#sp2CtxScrim');
        if (sc) sc.classList.remove('on');
        await resetDay(); await home();
      }
    });

    step('the match is how much of the order the COMPARTMENTS can take', () => {
      // (Pavan, 2026-12-17) One product cannot share a tank, so free gallons
      // are not placeable gallons. The match used to compare the order's size
      // with the rig's free gallons, which said 5% for an order that fitted
      // perfectly and 100% for one no compartment could hold.
      let whole = 0, none = 0, part = 0;
      allRigs().forEach(k => {
        SP2_ORDERS.filter(o => !o.driver).forEach(o => {
          const f = sp2FitFor(k, o);
          if (!f) return;
          if (f.fits === f.total) {
            whole++;
            must(f.match === 100,
              SP2_DRIVERS[k].truck + ' takes all ' + f.total + ' gal of ' + o.id +
              ' and still reads ' + f.match + '%');
            must(f.comps >= 1, o.id + ' goes on whole into no compartment at all');
          } else if (!f.fits) {
            none++;
            must(f.match === 0,
              SP2_DRIVERS[k].truck + ' can take none of ' + o.id + ' and reads ' + f.match + '%');
            must(f.comps === 0, o.id + ' takes compartments it cannot go in');
          } else {
            part++;
            must(f.match === Math.round(f.fits / f.total * 100),
              o.id + ' is part-filled and the match does not say which part');
            must(f.match > 0 && f.match < 100, o.id + ' is part-filled and reads ' + f.match + '%');
          }
        });
      });
      must(whole && none && part,
        'the day has no example of one of the three cases: ' +
        whole + ' whole, ' + none + ' none, ' + part + ' part');
    });

    await astep('a whole order says which compartments it rides in', async () => {
      // Pavan's case: five compartments, three full, two empty, and an order
      // that fills the two empties with two different products.
      await resetDay(); await home();
      const k = allRigs().filter(x => sp2Cells(x).length >= 5)[0];
      must(k, 'no rig with five compartments');
      const cells = sp2Cells(k);
      const was = cells.map(c => ({ p:c.l.p, q:c.l.q, by:c.l.by }));
      const held = SP2_ORDERS.filter(o => o.driver === k).map(o => o.id);
      const probe = { id:'D-SMOKE-FIT', ship:'Smoke Depot',
        addr:'1 Test Rd, Denver CO 80202', t:600, type:'Delivery', driver:null, prods:[] };
      try {
        cells.forEach((c, i) => {
          if (i < cells.length - 2) { c.l.p = 'UNL87'; c.l.q = c.cap; c.l.by = []; }
          else { c.l.p = ''; c.l.q = 0; c.l.by = []; }
        });
        SP2_ORDERS.forEach(o => { if (o.driver === k) o.driver = null; });
        const a = cells[cells.length - 2], b = cells[cells.length - 1];
        probe.prods = [{ p:'DYED DSL', q:a.cap }, { p:'RACE100', q:b.cap }];
        SP2_ORDERS.push(probe);
        sp2Driver = k; sp2Render(); await settle(500);

        const f = sp2FitFor(k, probe);
        must(f.match === 100, 'an order that exactly fills the two empty tanks reads ' +
          f.match + '%, not 100%');
        must(f.comps === 2, 'it reads ' + f.comps + ' compartments, not 2');
        must(f.fresh === 2, 'it does not read as taking two EMPTY tanks over');
        // AGAINST THE TRUCK (Pavan, 2026-12-24). The reading was a share of
        // the FREE space, which made people hold two numbers at once; it is
        // a share of the whole truck now, and says nothing else.
        const w = sp2FitWords(f);
        must(/^Fills \d+% of the empty compartments$/.test(w),
          'the fill reading does not read against the empty compartments: ' + w);
        must(!/match/.test(w),
          'the card still says match, which is 100% on every one of them');
        must(Number(w.match(/\d+/)[0]) === Math.max(1, Math.round(f.fits / f.room * 100)),
          'the fill reading is not the order against the room left: ' + w);

        // free gallons are not placeable gallons
        cells.forEach(c => { c.l.p = 'UNL87'; c.l.q = Math.round(c.cap / 2); c.l.by = []; });
        const other = { id:'D-SMOKE-X', ship:'Smoke Depot', addr:probe.addr, t:600,
          type:'Delivery', driver:null, prods:[{ p:'DYED DSL', q:1000 }] };
        const g = sp2FitFor(k, other);
        must(sp2RigRoom(k).free > 1000, 'the rig has no free gallons to be fooled by');
        must(g.match === 0 && g.comps === 0,
          'a product with no tank to go in reads ' + g.match + '% on ' +
          sp2RigRoom(k).free + ' free gallons');
      } finally {
        const i = SP2_ORDERS.indexOf(probe);
        if (i >= 0) SP2_ORDERS.splice(i, 1);
        cells.forEach((c, j) => { c.l.p = was[j].p; c.l.q = was[j].q; c.l.by = was[j].by; });
        SP2_ORDERS.forEach(o => { if (held.indexOf(o.id) >= 0) o.driver = k; });
        await resetDay();
      }
    });

    step('the bar says what the order does to the space left', () => {
      // (Pavan, 2026-12-17) Splitting is archived, so this bar only shows for
      // an order that goes on WHOLE: its own 100% is the same on every card
      // and tells the planner nothing. What differs is how much of the free
      // space it eats.
      let seen = 0;
      allRigs().forEach(k => {
        SP2_ORDERS.filter(o => !o.driver).forEach(o => {
          const f = sp2FitFor(k, o);
          if (!f || f.fits !== f.total || !f.fits) return;
          seen++;
          const t = sp2FitWords(f);
          must(!/match/.test(t), o.id + ' still reads a match: ' + t);
          must(t === 'Fills ' + Math.max(1, Math.round(f.fits / f.room * 100)) +
            '% of the empty compartments',
            o.id + ' puts ' + f.fits + ' gal into ' + f.room +
            ' gal of room and reads "' + t + '"');
          must(!/\b0%/.test(t),
            o.id + ' goes on and still reads as taking none of the room');
        });
      });
      must(seen > 50, 'too few whole-fitting orders to judge: ' + seen);
    });

    await astep('the fill reading answers only what asks for it', async () => {
      await resetDay(); await home();
      sp2LaneClick(emptyRig() || sp2DriverKeys()[0]); await settle(600);
      // read the ORDERS COLUMN, not the whole page: a sheet or a panel left
      // open elsewhere carries its own readings
      const col = () => (document.getElementById('sp2Tl') || document.body).innerText;
      // V3 settles the column's order itself, so the fill reading left the sort
      // and became a switch of its own (Pavan, 2026-12-22).
      const v3 = sp2Ver === 'v3';
      const set = async (want) => {
        if (v3) { if (sp2ShowFit !== want) q('#sp2FitTog').click(); }
        else sp2SetSort(want ? 'fit' : 'time');
        sp2Render(); await settle(450);
      };
      await set(false);
      must(!/% of the empty compartments/.test(col()),
        'the fill reading shows while nothing asked for it');
      await set(true);
      must(/% of the empty compartments/.test(col()),
        'the fill reading is missing where it was asked for');
      // ONE READING, NOTHING BESIDE IT (Pavan, 2026-12-24). A second number
      // on the right and a bar under it were both tried today and both came
      // off, so neither may creep back.
      must(!document.querySelectorAll('.sp2-fitbar-f, .sp2-fitbar-pb').length,
        'the fill strip has grown a second reading or a bar again');
      // the share of the ORDER is 100% on every one of these, so it is not said
      must(!/% match/.test(col()), 'the bar still carries a match number');
      await set(false);
    });

    // ── the load bar ──────────────────────────────────────────────
    await astep('the load bar always offers the way off the rig, and says which it is', async () => {
      await resetDay(); await home();
      const k = emptyRig(); must(k, 'no empty rig');
      sp2LaneClick(k); await settle(650);
      // the bar of the rig being worked on, not whichever one is first in the DOM
      const cta = () => {
        const b = q('.sp2-lanes-wrap .sp2-ready-cta') || q('.sp2-ready-cta');
        return b ? b.textContent : '';
      };
      const pct = () => { const r = sp2RigRoom(k); return r.cap ? Math.round((r.plan + r.top) / r.cap * 100) : 0; };
      must(pct() === 0, 'the rig is not empty after all');
      must(/partially ready/i.test(cta()), 'an empty rig offers "' + cta() + '"');
      // fill it past 95 and the words turn
      let guard = 0;
      while (sp2RigRoom(k).free > 0 && guard++ < 40) {
        const o = SP2_ORDERS.filter(x => !x.driver && sp2OrderFits(k, x))[0];
        if (!o) break; if (!await putOn(k, o)) break;
      }
      sp2TopOff(null, k); await settle(700);
      must(pct() >= 95, 'the rig would not fill past 95%, it reached ' + pct() + '%');
      must(/Mark as ready/.test(cta()) && !/partially/i.test(cta()),
        'at ' + pct() + '% the button still says "' + cta() + '"');
    });

    await astep('marking a load ready opens the next truck, if there is one', async () => {
      const was = sp2Driver;
      const next = sp2NextEmpty(was);
      const btn = q('.sp2-lanes-wrap .sp2-ready-cta') || q('.sp2-ready-cta');
      must(btn, 'no way off the rig');
      btn.click(); await settle(900);
      if (next) must(sp2Driver !== was, 'the screen stayed on the rig that was just finished');
      else must(/marked (partially )?ready/.test(document.getElementById('sp2Toast').textContent),
        'the last rig of the day was finished without a word');
    });

    await astep('a rig is only cleared on purpose', async () => {
      await home();
      // a rig with fuel actually in its tanks: an empty one has nothing to clear
      const k = sp2DriverKeys().filter(x => sp2Held(x, 'all') > 0)[0];
      must(k, 'no rig in the yard is holding fuel');
      const held = sp2Held(k, 'all');
      sp2ClearRig(k); await settle(650);
      // the scrim is fixed, so offsetParent is null even when it is up
      must(document.getElementById('sp2CfmScrim').classList.contains('on'),
        'the rig cleared without asking');
      must(sp2Held(k, 'all') === held, 'the fuel came out before the question was answered');
      sp2CfmClose(); await settle(450);
      must(sp2Held(k, 'all') === held, 'saying no cleared the rig anyway');
    });

    // ── the compartments sheet ────────────────────────────────────
    await astep('the compartments sheet reads colour, compartment, product, gallons, top off, fill', async () => {
      await home();
      const k = sp2DriverKeys().filter(x => sp2Cells(x).some(c => c.l.p && c.l.q > 0))[0] || sp2Driver;
      sp2CompEdit(null, k); await settle(800);
      const sheet = document.getElementById('sp2HosSheet');
      must(sheet.dataset.size === 'comps', 'the sheet is not at the compartments width');
      must(sheet.getBoundingClientRect().width > 820, 'the sheet is narrower than it was widened to');
      const row = sheet.querySelector('.sp2-ce-row');
      const order = [].slice.call(row.children).map(c => c.className);
      must(order[0] === 'sp2-ce-dot', 'the colour is not in front of the compartment');
      must(order[1] === 'sp2-ce-n', 'the compartment name is not second');
      must(order.indexOf('sp2-ce-top') === order.indexOf('sp2-ce-cap') + 1,
        'the top off column is not beside the gallons');
    });

    step('top off is a switch, dead only where neither way is a move', () => {
      // A SWITCH, NOT A PRESS (Pavan, 2026-12-16). So "full" is no longer
      // reason enough to be dead: a tank that is full BECAUSE of top-off has
      // to stay live, or there is no way back off it.
      const sheet = document.getElementById('sp2HosSheet');
      sheet.querySelectorAll('.sp2-ce-row').forEach(r => {
        const b = r.querySelector('.sp2-ce-top button');
        must(b.classList.contains('sp2-sw') && b.getAttribute('role') === 'switch',
          'the top off column is not wearing the switch');
        const on = b.getAttribute('aria-checked') === 'true';
        const qty = Number((r.querySelector('.sp2-ce-q').value || '0').replace(/,/g, ''));
        const cap = Number((r.querySelector('.sp2-ce-cap').textContent.match(/[\d,]+/) || ['0'])[0].replace(/,/g, ''));
        const live = qty > 0 && (on || qty < cap);
        must(b.disabled === !live,
          'a compartment at ' + qty + ' of ' + cap + ' offers the wrong top off');
      });
    });

    // The sheet is redrawn from a string on every change, so a button held
    // across a click is a detached node: ask for it again by its place.
    const sw = i => document.querySelectorAll('#sp2HosSheet .sp2-ce-top button')[i];
    const gals = () => [].slice.call(document.querySelectorAll('#sp2HosSheet .sp2-ce-q'))
      .map(i => Number((i.value || '0').replace(/,/g, '')));

    await astep('topping off fills that one compartment and no other', async () => {
      const at = [].slice.call(document.querySelectorAll('#sp2HosSheet .sp2-ce-top button'))
        .map(b => b.disabled || b.getAttribute('aria-checked') === 'true').indexOf(false);
      if (at < 0) return;
      const before = gals();
      sw(at).click(); await settle(800);
      const after = gals();
      const moved = before.filter((v, i) => v !== after[i]).length;
      must(moved === 1, moved + ' compartments changed when one was topped off');
      must(after[at] > before[at], 'topping off did not add gallons to that compartment');
      must(sw(at).getAttribute('aria-checked') === 'true', 'the switch did not read as on');
      must(!sw(at).disabled, 'a topped-off compartment has no way back off top off');
    });

    await astep('turning top off back off puts those gallons back', async () => {
      // The whole point of a switch: the way back. What the orders asked for
      // comes through untouched \u2014 only the top-off share moves.
      const at = [].slice.call(document.querySelectorAll('#sp2HosSheet .sp2-ce-top button'))
        .map(b => b.getAttribute('aria-checked')).indexOf('true');
      if (at < 0) return;
      const before = gals();
      sw(at).click(); await settle(800);
      const after = gals();
      const moved = before.filter((v, i) => v !== after[i]).length;
      must(moved === 1, moved + ' compartments changed when one came off top off');
      must(after[at] < before[at], 'the top-off gallons did not come back out');
      must(sw(at).getAttribute('aria-checked') === 'false', 'the switch still reads as on');
    });

    step('a head is never crossed by the timeline rail', () => {
      // A hairline drawn through words (Pavan, 2026-12-17). The rail runs the
      // height of the body these heads sit in, so the head has to stand above
      // it and carry a surface of its own, or the line goes through the text.
      qa('#sp2Tl .sp2-sub-h').forEach(h => {
        if (!h.offsetParent) return;
        const cs = getComputedStyle(h);
        must(cs.backgroundColor !== 'rgba(0, 0, 0, 0)',
          'a list head has nothing behind it, so the rail shows through: ' +
            h.textContent.trim().slice(0, 30));
        must(Number(cs.zIndex) >= 2,
          'a list head sits under the rail rather than over it');
      });
      must(!qa('.sp2-rank').length, 'the timeline still counts its rows');
    });

    step('the time keeps clear of the timeline rail', () => {
      const rail = qa('#sp2Tl .sp2-dg-rail, #sp2Tl .sp2-vt-rail').filter(r => r.offsetParent)[0];
      if (!rail) return;
      const x = rail.getBoundingClientRect().left;
      qa('#sp2Tl .sp2-vtime').slice(0, 12).forEach(t => {
        if (!t.offsetParent) return;
        const gap = x - t.getBoundingClientRect().right;
        must(gap >= 8, 'only ' + Math.round(gap) + 'px between the time and the rail');
      });
    });

    await astep('a truck is never in two places at one minute', async () => {
      // ONE TRUCK, ONE PLACE (Pavan, 2026-12-17). Two ship-tos at 06:00 is a
      // day nobody can drive. The same ship-to twice at 06:00 is one visit,
      // and must still go on.
      await resetDay(); await home();
      const k = emptyRig(); must(k, 'no empty rig to test with');
      sp2LaneClick(k); await settle(500);
      const at = SP2_ORDERS.filter(o => !o.driver && sp2OrderFits(k, o));
      // THE PAIR IS CHOSEN TOGETHER, not the first order and then whatever
      // follows it. The second drop has to go on for the step to say anything
      // about the clash rule, and going on needs gallons AND bays: a bay
      // holds one grade, so two drops of three to six grades apiece can
      // out-bay a rig that has room for both. It is refused for having
      // nowhere to put the fuel, not for the clash, and the step read that as
      // the stop rule failing. A second drop whose grades the first one
      // already brought opens no new bay — and fixing the first order before
      // looking for a partner found no such pair in the whole day.
      const cap = sp2RigCap(k);
      let a = null, b = null;
      at.some(x => {
        const mine = x.prods.map(pr => pr.p);
        const ok = at.filter(y => y !== x && y.ship !== x.ship &&
          sp2Gal(x) + sp2Gal(y) <= cap &&
          y.prods.every(pr => mine.indexOf(pr.p) >= 0));
        b = ok.filter(y => y.t === x.t)[0] || ok[0];
        if (b) { a = x; return true; }
        return false;
      });
      must(a, 'nothing this rig can carry');
      must(b, 'no second order that can ride beside the first');
      // This step rewrites an order's time and ship-to to make the case it is
      // about, and the day snapshot does not cover either, so it puts them
      // back itself whatever happens.
      const kept = { t:b.t, ship:b.ship, addr:b.addr };
      try {
        b.t = a.t;                                 // make them want the same minute
        dragOnto([a.id], k); await settle(400);
        must(a.driver === k, 'the first order did not go on');
        dragOnto([b.id], k); await settle(400);
        must(b.driver !== k,
          b.id + ' went on at ' + sp2Hhmm(b.t) + ' while the rig is due at ' + a.ship);
        must(sp2StopClash(k, b), 'the clash is not reported');
        // the same stop, same minute, is one visit
        b.ship = a.ship; b.addr = a.addr;
        must(!sp2StopClash(k, b), 'two orders for one ship-to read as a clash');
        dragOnto([b.id], k); await settle(400);
        must(b.driver === k, 'a second order for the same stop was refused');
      } finally {
        b.t = kept.t; b.ship = kept.ship; b.addr = kept.addr;
      }
    });

    await astep('a recommendation is near the hub and reads forward', async () => {
      await resetDay();
      // (Pavan, 2026-12-17) A suggestion is a stop this truck can make next:
      // close to the hub it works out of, after the one before it, and never
      // a minute another pick already holds somewhere else.
      let tested = 0;
      allRigs().forEach(k => {
        const sg = sp2Suggest(k, 5);
        if (!sg.picks || sg.picks.length < 2) return;
        tested++;
        sg.picks.forEach((o, i) => {
          const trip = sp2Trip(o, k);
          must(trip && trip.mi <= SP2_REC_MI,
            SP2_DRIVERS[k].truck + ' is offered ' + o.id + ' at ' +
              (trip ? trip.mi.toFixed(0) : '?') + ' mi from ' + SP2_DRIVERS[k].hub);
          if (!i) return;
          must(o.t >= sg.picks[i - 1].t,
            SP2_DRIVERS[k].truck + "'s suggestions run backwards through the day");
          must(!sg.picks.some((x, j) => j !== i && sp2SameSlot(x, o)),
            SP2_DRIVERS[k].truck + ' is offered two stops at ' + sp2Hhmm(o.t));
        });
      });
      must(tested > 0, 'no rig was offered enough to test the order of it');
    });


    step('a truck can go out twice in a day', () => {
      // (Pavan, 2026-12-17) The morning driver brings it back, it is racked
      // again, somebody else takes it out. Two lanes, one truck, shifts that
      // cannot overlap.
      const second = allRigs().filter(k => SP2_DRIVERS[k].after);
      must(second.length, 'no truck goes out a second time');
      second.forEach(k => {
        const d = SP2_DRIVERS[k], f = SP2_DRIVERS[d.after];
        must(f, d.name + ' takes over from a lane that is not there');
        must(f.truck === d.truck, 'a second trip is on a different truck');
        must(f.name !== d.name, 'a second trip has the same driver');
        must(SP2_SHIFTS[f.shift].to <= SP2_SHIFTS[d.shift].from,
          d.truck + ' is out on two shifts at once');
        must(sp2Cells(k).length === sp2Cells(d.after).length,
          d.truck + ' has a different number of compartments on its second trip');
      });
    });

    await astep('the orders column filters by what matters to the truck', async () => {
      // (Pavan, 2026-12-17) Its own trigger in the orders column: the head's
      // Filters ask what an order IS, this one asks what it would DO to the
      // truck being built. Every kind is multi-select, counted, and an order
      // already on the rig is never narrowed away from under it.
      await resetDay(); await home();
      const btn = q('#sp2RelBtn'), pop = q('#sp2RelPop');
      must(btn && pop, 'the orders column has no relevance filter');
      must(btn.closest('.sp2-col-orders'), 'the filter is not in the orders column');

      sp2Rel = {}; sp2Driver = null; sp2Render(); await settle(300);
      sp2RelDraw();
      must(/pick a truck/i.test(pop.textContent), 'with no truck chosen it does not say so');
      must(!btn.classList.contains('on'), 'the trigger reads as narrowing with no truck');

      const k = allRigs().filter(x => sp2Held(x, 'all') > 0)[0];
      must(k, 'no rig with work on it');
      sp2LaneClick(k); await settle(500);
      sp2RelDraw();
      const rows = qa('#sp2RelPop .sp2-fltrow');
      must(rows.length === SP2_REL.length,
        'the filter offers ' + rows.length + ' kinds, not ' + SP2_REL.length);
      rows.forEach((b, i) => must(/\d/.test(b.textContent),
        SP2_REL[i].w + ' is offered without a count'));
      const whole = sp2Visible().length;
      const own = sp2Visible().filter(o => o.driver === k).length;
      sp2RelPick('multi'); await settle(400);
      must(sp2RelOn().length === 1, 'picking a kind did not turn it on');
      must(btn.classList.contains('on') && q('#sp2RelN').textContent === '1',
        'the trigger does not carry what it is narrowing by');
      const cut = sp2Visible();
      must(cut.length <= whole, 'narrowing made the list longer');
      must(cut.filter(o => o.driver === k).length === own,
        'narrowing took the rig\u2019s own orders away from under it');
      cut.filter(o => !o.driver).forEach(o => must(sp2LoadNoFor(k, o) > 1,
        o.id + ' is shown under "multiple loads" and rides the first one'));

      // two kinds is either, not both
      sp2RelPick('match'); await settle(400);
      must(sp2RelOn().length === 2, 'a second kind replaced the first');
      sp2Visible().filter(o => !o.driver).forEach(o => {
        const f = sp2FitFor(k, o);
        must(sp2LoadNoFor(k, o) > 1 || (f && f.fits && !f.splits),
          o.id + ' passes neither kind that is on');
      });

      // one filter glyph on the screen, not two
      const glyph = el => el.innerHTML.replace(/\s+/g, ' ').trim();
      must(glyph(q('#sp2RelBtn svg')) === glyph(q('#sp2FpBtn svg')),
        'the column filter and the head\u2019s Filters draw different icons');
      must(!btn.textContent.trim().replace(/\d+/g, ''),
        'the column filter carries words as well as its icon');

      // sort sits beside it, in the column, not up in the head
      const sb = q('#sp2SortBtn');
      must(sb && sb.closest('.sp2-col-orders'), 'the sort trigger is not in the orders column');
      must(sb.closest('.sp2-tools-r') === btn.closest('.sp2-tools-r'),
        'the sort and the filter are not in the same tool row');
      must(!sb.textContent.trim(), 'the sort trigger carries words as well as its icon');

      sp2RelClear(); await settle(400);
      must(sp2Visible().length === whole, 'clearing did not give the whole list back');
      must(!btn.classList.contains('on'), 'the trigger still reads as narrowing');
    });

    await astep('a product you asked for never comes back as incompatible', async () => {
      // (Pavan, 2026-12-17) Naming a product in the head's filter is a REQUEST
      // for it. An order carrying it that the truck cannot take is not a
      // second-class answer — it is no answer, so it must not return under a
      // head saying so. And when the ask leaves nothing, the column says that
      // once, over itself, not as an empty line inside the list.
      await resetDay(); await home();

      // With NOTHING asked the day still reads whole, incompatible under its
      // own line — that is the dispatcher reading the day, not searching it.
      const k = Object.keys(SP2_DRIVERS).find(
        k => SP2_ORDERS.some(o => !o.driver && !sp2OrderFits(k, o)));
      must(k, 'no rig in the day has an order it cannot carry');
      sp2Driver = k; sp2Facet.oprod = []; sp2Facet.oblend = [];
      sp2Render(); await settle(350);
      must(q('.sp2-incmp'),
        'with no product asked the incompatible line is gone from the column');

      // Ask for one the rig CAN take: the line goes, and what it held goes
      // with it — the list is shorter than the one before the rule ran.
      const takes = SP2_PRODS.filter(p => sp2RigPlumbed(k, p));
      must(takes.length, SP2_DRIVERS[k].truck + ' can take no product at all');
      sp2Facet.oprod = [takes[0]]; sp2Render(); await settle(350);
      must(!q('.sp2-incmp'),
        'a product was asked for and the incompatible line came back anyway');
      must(sp2Visible().every(o => o.driver === k || sp2OrderFits(k, o)),
        'an order the truck cannot take is still in the list');

      // Ask for one it CANNOT take at all: nothing is left, so the banner
      // says so — and it is the ONLY thing that says so.
      const cant = SP2_PRODS.filter(p => !sp2RigPlumbed(k, p));
      must(cant.length, SP2_DRIVERS[k].truck + ' can take every product');
      sp2Facet.oprod = [cant[0]]; sp2Render(); await settle(350);
      const bn = q('#sp2Bn');
      must(bn && !bn.hidden, 'nothing matched and the column said nothing');
      must(/no orders match the requested combination/i.test(bn.textContent),
        'the banner does not say the combination went unmatched');
      must(bn.className.indexOf('info') >= 0,
        'nothing matched reads as a warning, not as news');
      must(!qa('.sp2-empty').length,
        'the banner and an empty line both say the list is empty');
      must(q('#sp2OrdCount').textContent.trim() === '0',
        'the count still counts orders the column is not showing');

      sp2Facet.oprod = []; sp2Render(); await settle(350);
      must(q('#sp2Bn').hidden, 'the banner stayed up after the ask was cleared');
    });

    await astep('V2 reads the orders as a list, beside the truck planning', async () => {
      // (Pavan, 2026-12-21) V2 is a table on BOTH sides now. The orders
      // become a list because comparing sixty cards is what a table is for,
      // and the rigs become one for the same reason: twenty trucks compared
      // down one set of columns. Opening a rig unfolds the view we already
      // have under its row, and that row stands in for the bar the view used
      // to carry.
      await resetDay(); await home();
      sp2Driver = null; sp2VerPick('v1'); await settle(350);
      must(!q('#sp2Tl table'), 'V1 is drawing the orders as a table');
      must(!q('#sp2V2 table.sp2-dt'), 'V1 is drawing the rigs as a table');

      sp2VerPick('v2'); await settle(500);
      must(q('#sp2Tl table'), 'V2 did not draw the orders as a table');
      must(q('#sp2V2 .sp2-v2-rigs table.sp2-dt'),
        'V2 did not draw truck planning as a table');
      const rigH = qa('#sp2V2 .sp2-v2-rigs thead th').map(x => x.textContent.trim());
      must(rigH[1] === 'Truck' && rigH[2] === 'Driver' && rigH[3] === 'Orders' &&
           rigH[4] === 'Scheduled' && rigH[5] === 'Free',
        'the rig table is not Truck \u00b7 Driver \u00b7 Orders \u00b7 Scheduled \u00b7 Free');
      must(qa('#sp2V2 .sp2-v2-rigs tbody tr.rec').length === sp2DriverKeys().length,
        'the rig table is not one row to a rig the column is showing');
      // EVERY COLUMN FITS WHAT IT RENDERS. The two readings stack for this
      // reason: on one line "100% \u00b7 10,500 gal" took the width the driver
      // needs, and the longest name was cut to make room.
      const tight = [];
      qa('#sp2V2 .sp2-v2-rigs tbody tr.rec>td, #sp2V2 .sp2-v2-rigs thead th')
        .forEach(td => {
          if (td.scrollWidth > td.clientWidth + 1)
            tight.push('"' + td.textContent.trim().slice(0, 20) + '"');
          [].slice.call(td.querySelectorAll('*')).forEach(e => {
            if (e.clientWidth && e.scrollWidth > e.clientWidth + 1)
              tight.push('"' + e.textContent.trim().slice(0, 20) + '"');
          });
        });
      must(!tight.length, 'the rig table cuts ' + tight.slice(0, 3).join(', '));

      // Four columns, in the order Pavan set them.
      const h = qa('#sp2Tl th').map(t => t.textContent.trim());
      must(h[1] === 'Order', 'the order number is not the first column');
      must(h[2] === 'Ship-to', 'the ship-to does not follow the order number');
      must(h[3] === 'Distance from hub', 'the distance is not the third column');
      must(h[4] === 'Assets', 'the tanks being filled are not the fourth column');
      must(h[5] === 'Tank monitor', 'the monitor does not follow the tanks');
      must(h[6] === 'Products', 'the products are not the last column');

      // EVERY ROW IS TWO LINES, and the first lines share a baseline \u2014 the
      // pair reads as one answer only if it does.
      const tr0 = q('#sp2Tl tbody tr');
      must(tr0.querySelector('.sp2-v2-ship') && tr0.querySelector('.sp2-v2-when'),
        'the ship-to and its delivery window are not one cell of two lines');
      const top = e => Math.round(e.getBoundingClientRect().top);
      const base = top(tr0.querySelector('.sp2-v2-ship'));
      [['.sp2-v2-id', 'the order number'], ['.sp2-v2-p-n', 'the first product']]
        .forEach(function (pair) {
          must(Math.abs(top(tr0.querySelector(pair[0])) - base) <= 1,
            pair[1] + ' does not sit on the same line as the ship-to');
        });

      // THE PRODUCTS RUN ACROSS, gallons under each \u2014 so a three-product
      // order is no taller than a one-product order.
      const many = qa('#sp2Tl tbody tr').filter(r =>
        r.querySelectorAll('.sp2-v2-p').length > 1)[0];
      must(many, 'no order in the list carries more than one product');
      const stacks = many.querySelectorAll('.sp2-v2-p');
      must(stacks.length === many.querySelectorAll('.sp2-v2-p-q').length,
        'a product is missing its gallons');
      must(Math.abs(top(stacks[0]) - top(stacks[1])) <= 1,
        'the products are stacked, not laid out next to each other');
      must(Math.abs(many.getBoundingClientRect().height -
                    tr0.getBoundingClientRect().height) <= 1,
        'an order carrying more products is taller than one carrying fewer');

      // THE TRUCK UNIT: top off is a column, and the edit button that used to
      // open a sheet for it is gone.
      const rig = Object.keys(SP2_DRIVERS).filter(function (x) {
        return SP2_DRIVERS[x].trailer && SP2_ORDERS.some(function (o) { return o.driver === x; });
      })[0];
      if (rig) {
        sp2Driver = rig; sp2FitTo = null; sp2Render(); await settle(900);

        // THE ROW IS THE OPEN VIEW'S TOP PANEL (Pavan, 2026-12-21). The view
        // unfolds in a cell of the same table, directly under the row that
        // opened it, and the bar that used to name the truck and the driver
        // over it is gone \u2014 the row says both already. The row keeps the two
        // pickers and takes on the rig's tools, and it holds under the head
        // while the view is open, or it would not be a panel at all.
        const orow = q('#sp2V2 .sp2-v2-rigs tbody tr.rec.on');
        must(orow, 'no row is marked as the open one');
        must(qa('#sp2V2 .sp2-v2-rigs tbody tr.rec.on').length === 1,
          'more than one rig row reads as open');
        const ocell = q('#sp2V2 .sp2-v2-rigs td.open');
        must(ocell, 'the open view is not in a cell of the rig table');
        must(ocell.querySelector('.sp2-ln.on'), 'the open cell holds no rig view');
        must(ocell.getBoundingClientRect().top >= orow.getBoundingClientRect().bottom - 1,
          'the open view is not under the row that opened it');
        must(!q('#sp2V2 .sp2-v2-bar'),
          'the open view still carries its own bar over the row that names it');
        must(orow.querySelector('.sp2-v2-tk') && orow.querySelector('.sp2-v2-rdrv'),
          'the row lost the truck or the driver picker');
        must(orow.querySelector('.sp2-v2-tools .sp2-rig-t'),
          'the rig\u2019s tools are not on the row that stands for its bar');
        // the three readings give their cells to the tools, because the unit
        // directly below says all three again in its own head
        must(orow.querySelectorAll(':scope>td').length === 4,
          'the open row still carries its readings beside the tools');
        must(q('#sp2V2 .sp2-ln.on .sp2-ln-truck .sp2-v2-room'),
          'the truck unit no longer reads free and scheduled');
        const ost = getComputedStyle(orow.querySelector('td'));
        must(ost.position === 'sticky', 'the open row does not hold as a panel');
        // and the pickers are controls, so they keep the arrow
        must(getComputedStyle(orow.querySelector('.sp2-v2-tk')).cursor === 'pointer',
          'the truck picker is not offering itself as a control');

        const ctab = q('#sp2V2 .sp2-ln.on .sp2-ct');
        must(ctab, 'the open truck has no compartments table');
        const ch = qa('#sp2V2 .sp2-ln.on .sp2-ct-head>span')
          .map(function (x) { return x.textContent.trim(); });
        must(ch[2] === 'TM', 'the tank monitor does not follow the product');
        must(ch[ch.length - 1] === 'Top up comp', 'top up is not the last column');
        must(ch[4] === '', 'the unit column still has a header over "gal"');
        must(qa('#sp2V2 .sp2-ln.on .sp2-ct-top .sp2-sw').length ===
             qa('#sp2V2 .sp2-ln.on .sp2-ct-row').length,
          'not every compartment row carries a top-up switch');

        // A MONITOR IS ON THE CUSTOMER'S TANK (Pavan, 2026-12-18), so topping
        // a compartment up fills it to capacity and the monitor does not move.
        const cRow = qa('#sp2V2 .sp2-ln.on .sp2-ct-row');
        const cells = sp2Cells(rig);
        const ri = cells.findIndex(function (c) {
          return c.l.p && c.l.q > 0 && c.l.q < c.cap;
        });
        if (ri >= 0) {
          const read = function () {
            const r = qa('#sp2V2 .sp2-ln.on .sp2-ct-row')[ri];
            return { q: r.querySelector('.sp2-cell').value,
                     tm: r.querySelector('.sp2-ct-pct').textContent };
          };
          const was = read();
          qa('#sp2V2 .sp2-ln.on .sp2-ct-row')[ri]
            .querySelector('.sp2-ct-top .sp2-sw').click();
          await settle(600);
          const now = read();
          must(Number(now.q.replace(/,/g, '')) === cells[ri].cap,
            'topping up did not fill the compartment to its capacity');
          must(now.tm === was.tm,
            'topping up a compartment moved the ship-to tank monitor: ' +
              was.tm + ' to ' + now.tm);
          qa('#sp2V2 .sp2-ln.on .sp2-ct-row')[ri]
            .querySelector('.sp2-ct-top .sp2-sw').click();
          await settle(600);
          must(read().q === was.q, 'the top-up would not come back out');
        }
        must(!q('#sp2V2 .sp2-ln.on .sp2-ct-btn.out'),
          'the undo button is still on the truck unit');
        // the gallons end where the unit begins, so the two read as one
        must(getComputedStyle(q('#sp2V2 .sp2-ln.on .sp2-ct-row .sp2-cell'))
               .textAlign === 'right',
          'the gallons are not read from the right');
        void cRow;
        must(!q('#sp2V2 .sp2-ln.on .sp2-rig-tools [title*="every compartment"]'),
          'the edit button is still on the truck unit');
        // Six columns in a quarter of the card is five columns falling off
        // the edge: the drawing goes under the table to pay for the new one.
        must(!qa('#sp2V2 .sp2-ln.on .sp2-ct-head>span,#sp2V2 .sp2-ln.on .sp2-ct-n,' +
                 '#sp2V2 .sp2-ln.on .sp2-ct-pn,#sp2V2 .sp2-ln.on .sp2-cell')
               .some(function (e) { return e.scrollWidth > e.clientWidth + 1; }),
          'the compartments table is cut off');
        // the arrow on "gal" waits for the mouse
        const u = q('#sp2V2 .sp2-ln.on .sp2-cell-u');
        must(getComputedStyle(u).backgroundImage === 'none',
          'the arrow beside gal is showing when nothing is hovered');

        // THE CARD IS RE-LAID (Pavan, 2026-12-18): which truck and which
        // driver reads over it \u2014 on the row, in V2 \u2014 and under that the rig
        // drawn, then the table with the run beside it; the route is on the
        // right.
        const card = q('#sp2V2 .sp2-ln.on');
        const box = e => e.getBoundingClientRect();
        must(box(orow).bottom <= box(q('#sp2V2 .sp2-ln.on .sp2-ln-row')).top + 1,
          'the panel is not above the rest of the view');

        const art = q('#sp2V2 .sp2-ln.on .sp2-v2-art');
        const tbl = q('#sp2V2 .sp2-ln.on .sp2-two-l');
        const map = q('#sp2V2 .sp2-ln.on .sp2-v2-map');
        const rt  = q('#sp2V2 .sp2-ln.on .sp2-ln-drv.v2');
        must(art && tbl && map && rt, 'the open truck is missing one of its four parts');
        must(box(art).bottom <= box(tbl).top + 1,
          'the truck drawing is not above the table');
        // THE THIRD COLUMN (Pavan, 2026-12-18): the map and the route are one
        // column on the right, map above route, and it takes 30% of the card.
        must(map.parentElement === rt || rt.contains(map),
          'the run map is not inside the third column');
        must(box(map).bottom <= box(q('#sp2V2 .sp2-ln.on .sp2-v2-rt')).top + 1,
          'the map is not above the route');
        must(box(map).left >= box(tbl).right - 1,
          'the third column is not to the right of the table');
        const share = box(rt).width / box(card).width;
        must(share > 0.26 && share < 0.34,
          'the third column is not about 30% of the card: ' + Math.round(share * 100) + '%');
        const mapShare = box(map).height / box(rt).height;
        must(mapShare > 0.27 && mapShare < 0.40,
          'the map is not 30-35% of its column: ' + Math.round(mapShare * 100) + '%');

        // small, and expandable
        const xb = q('#sp2V2 .sp2-ln.on .sp2-v2-map-x');
        must(xb, 'the map cannot be expanded');
        xb.click(); await settle(500);
        must(q('#sp2HosSheet.on'), 'expanding the map opened nothing');
        // the map is a REAL one now: Leaflet over OpenStreetMap tiles, with
        // the route following roads, so what proves it drew is a tile that
        // loaded and a pin for every stop \u2014 not an SVG of our own.
        // A RUN WITH NO STOPS HAS NO MAP TO DRAW, and says so instead \u2014 the
        // day this runs on may leave the rig empty. Only a rig with a route
        // is asked for tiles and pins.
        const hasRun = sp2Route(rig).length > 0;
        if (hasRun) {
          // the sheet animates in, and the map can only measure a box that
          // has settled, so this waits for the draw rather than guessing
          for (let i = 0; i < 20 && !q('#sp2HosSheet .leaflet-container'); i++) {
            sp2MapFit(); await settle(300);
          }
          must(q('#sp2HosSheet .sp2-map-live.leaflet-container'),
            'the expanded map did not draw');
          for (let i = 0; i < 20 &&
               !qa('#sp2HosSheet img.leaflet-tile-loaded').length; i++) await settle(300);
          must(qa('#sp2HosSheet .sp2-map-live img.leaflet-tile-loaded').length > 0,
            'the expanded map loaded no tiles');
        } else {
          must(q('#sp2HosSheet .sp2-v2-map-none'),
            'an empty run neither draws a map nor says there is nothing on it');
        }
        must(qa('#sp2HosSheet .sp2-mapx-row').length ===
               qa('#sp2V2 .sp2-ln.on .sp2-rt-row:not(.hub)').length,
          'the expanded map does not name every stop');
        q('#sp2HosScrim').click(); await settle(400);
        must(!q('#sp2HosSheet.on'), 'the expanded map would not close');
        if (hasRun) {
          for (let i = 0; i < 20 &&
               !qa('#sp2V2 .sp2-ln.on .sp2-v2-map .sp2-mpin').length; i++) {
            sp2MapFit(); await settle(300);
          }
          must(q('#sp2V2 .sp2-ln.on .sp2-v2-map .leaflet-container'),
            'the run map is not a map');
          must(qa('#sp2V2 .sp2-ln.on .sp2-v2-map .sp2-mpin').length ===
                 qa('#sp2V2 .sp2-ln.on .sp2-rt-row').length,
            'the run map does not pin every stop and the hub');
        }
        // the drawing is the BARE one here, as it is beside the table in V1:
        // the full one prints every compartment's gallons and percent, and at
        // this size that status line runs into the next compartment.
        const artTxt = qa('#sp2V2 .sp2-ln.on .sp2-v2-art .sp2-rig svg text')
          .map(function (x) { return x.textContent; }).join(' ');
        must(!/EMPTY|FULL/i.test(artTxt),
          'the full rig drawing is being used where the bare one belongs');

        // THE DRAWING: truck and trailer side by side, the colour alone
        // naming the product, and the compartment ids still readable.
        const svgs = qa('#sp2V2 .sp2-ln.on .sp2-v2-art .sp2-rig svg');
        if (svgs.length === 2)
          must(Math.abs(box(svgs[0]).top - box(svgs[1]).top) < 24 &&
               box(svgs[1]).left > box(svgs[0]).right - 2,
            'the trailer is not drawn beside the truck');
        // V2 IS NOT TOUCHED BY THE V3 WORK (Pavan, 2026-12-18): the order
        // ratio stays in the drawing's corner here, and both vehicles stay
        // in the one viewBox. Those two moved in V3 only.
        must(q('#sp2V2 .sp2-ln.on .sp2-rig-box>.sp2-pie-wrap'),
          'V2 has lost the order ratio from the drawing\u2019s corner');
        must(!q('#sp2V2 .sp2-ln.on .sp2-v2-bar .sp2-pie-wrap'),
          'the V3 order ratio has reached V2\u2019s bar');
        if (svgs.length === 2)
          must(svgs[0].getAttribute('viewBox') === svgs[1].getAttribute('viewBox'),
            'V2\u2019s two vehicles are no longer drawn into one box');
        must(!qa('#sp2V2 .sp2-ln.on .sp2-v2-art .sp2-sv-p').length,
          'the drawing still names the products its colours already give');
        const cid = q('#sp2V2 .sp2-ln.on .sp2-v2-art .sp2-sv-c');
        must(cid && box(cid).height >= 8,
          'the compartment ids in the drawing are too small to read: ' +
            (cid ? Math.round(box(cid).height) : 0) + 'px');

        // THE TANK MONITOR READS THE LEVEL, not the product: 80%+ green,
        // 30-80% amber, under 30% red \u2014 on the compartments and on the
        // ship-to's own tanks alike.
        must(sp2TmKind(92) === 'ok' && sp2TmKind(80) === 'ok' &&
             sp2TmKind(79) === 'warn' && sp2TmKind(30) === 'warn' &&
             sp2TmKind(29) === 'low', 'the monitor does not band the level 80/30');
        const lv = SP2_ORDERS.slice(0, 40)
          .reduce((a, o) => a.concat(sp2AssetsFor(o).map(x => x.pct)), [])
          .filter(x => x != null);
        must(lv.length && Math.min.apply(null, lv) >= 0 &&
             Math.max.apply(null, lv) <= 100,
          'a tank monitor reads outside 0-100%');
        const tmRow = q('#sp2Tl tbody tr .sp2-v2-tms');
        must(tmRow, 'the orders table has no tank monitor cell');
        must(qa('#sp2Tl tbody tr:first-child .sp2-v2-a').length ===
             qa('#sp2Tl tbody tr:first-child .sp2-v2-p').length,
          'an order names a different number of tanks than products');

        // THE OPEN VIEW FILLS WHAT THE COLUMN LEAVES under the head and the
        // row standing over it, and nothing but the table scrolls (Pavan,
        // 2026-12-18; re-measured for the row, 2026-12-21).
        const host = q('#sp2V2'), hb = box(host);
        const vTop = box(q('#sp2V2 .sp2-ln.on'));
        // re-read: everything above has re-rendered the column more than once
        const orow2 = q('#sp2V2 .sp2-v2-rigs tbody tr.rec.on');
        must(Math.abs(vTop.top - box(orow2).bottom) < 2,
          'the open view does not start where its row ends');
        must(vTop.bottom <= hb.bottom + 2,
          'the open view runs past the foot of the column');
        must(hb.bottom - vTop.bottom < 24,
          'the open view leaves ' + Math.round(hb.bottom - vTop.bottom) +
          'px of the column unused under it');
        const two = q('#sp2V2 .sp2-ln.on .sp2-two-l');
        must(getComputedStyle(two).overflowY === 'auto',
          'the compartments table is not the thing that scrolls');
        ['.sp2-v2-art', '.sp2-v2-map'].forEach(function (sel) {
          const e = q('#sp2V2 .sp2-ln.on ' + sel);
          must(e && e.scrollHeight <= e.clientHeight + 1,
            sel + ' scrolls, and only the table should');
        });

        // what can be DONE to the rig is on the row that names it, and in
        // one place only
        must(qa('#sp2V2 .sp2-v2-rigs tr.rec.on .sp2-v2-tools .sp2-rig-t').length >= 3,
          'what can be done to the rig is not on the row that names it');
        must(!qa('#sp2V2 .sp2-ln.on .sp2-rig-foot .sp2-rig-t').length,
          'the rig buttons are still under the table as well');

        // FREE AND SCHEDULED READ ON THE TRUCK UNIT'S OWN HEAD, at its right,
        // where "38% of 15,500 gal" used to make the reader subtract.
        const room = q('#sp2V2 .sp2-ln.on .sp2-ln-truck .sp2-v2-room');
        must(room, 'the truck unit does not say what is free and what is scheduled');
        must(!q('#sp2V2 .sp2-ln.on .sp2-ln-cap'),
          'the percent-of-capacity reading is still there as well');
        must(box(room).right > box(q('#sp2V2 .sp2-ln.on .sp2-ln-comps')).right + 40,
          'the readings are not at the right of the head');
        const qs = qa('#sp2V2 .sp2-ln.on .sp2-ln-truck .sp2-v2-room .sp2-bq');
        must(qs.length === 2 && /free|over/.test(qs[0].className) &&
             /plan/.test(qs[1].className),
          'free does not come before scheduled on the head');
      }

      // What was REQUESTED, not what the rack mixes it from.
      const blend = SP2_ORDERS.filter(o => o.prods.some(pr => SP2_BLENDS[pr.p]))[0];
      if (blend) {
        const br = qa('#sp2Tl tbody tr').filter(r =>
          (r.textContent || '').indexOf(blend.id) >= 0)[0];
        if (br) must(br.querySelectorAll('.sp2-v2-p').length === blend.prods.length,
          'a blend is being shown as the products the rack mixes it from');
      }

      // A TABLE FILLS ITS COLUMN AND NOTHING IS CUT (the DS's own rule), and
      // the splitter cannot squeeze it until something is.
      const host = q('#sp2Tl');
      must(q('#sp2Tl table').scrollWidth <= host.clientWidth + 1,
        'the orders table is wider than the column it sits in');
      qa('#sp2Tl th').forEach(function (th) {
        must(th.scrollWidth <= th.clientWidth,
          'the head "' + th.textContent.trim() + '" is cut off');
      });
      const col = q('.sp2-col-orders');
      const was = col.style.flexBasis;
      col.style.flexBasis = '20%'; await settle(250);
      must(col.getBoundingClientRect().width >= 744,
        'the column can be squeezed past what the list needs');
      col.style.flexBasis = was; await settle(200);

      // Picking a rig still works, and still opens the lane it always did.
      const k = Object.keys(SP2_DRIVERS).find(k =>
        SP2_ORDERS.some(o => o.driver === k));
      sp2Driver = k; sp2Render(); await settle(600);
      must(q('#sp2V2 .sp2-ln.on'), 'choosing a rig did not open its lane');

      sp2Driver = null; sp2VerPick('v1'); await settle(400);
      must(!q('#sp2Tl table'), 'V1 did not come back');
    });

    await astep('V3 reads the orders as cards led by product and gallons', async () => {
      // (Pavan, 2026-12-18) V3 is V1's orders column and V2's truck planning.
      // What a dispatcher matches against a compartment is the PRODUCT and the
      // GALLONS, so those lead as one pair of docked chips; where and when are
      // the line under them; the order number comes last.
      await resetDay(); await home();
      sp2Driver = null; sp2VerPick('v1'); await settle(300);
      sp2VerPick('v3'); await settle(600);

      must(q('#sp2Body').dataset.ver === 'v3', 'the body is not reading as V3');
      must(q('#sp2Body').dataset.rig === 'v2',
        'V3 is not planning the truck the way V2 does');
      must(!q('#sp2Tl table'), 'V3 still draws the orders as a table');
      const cards = qa('#sp2Tl .sp2-card');
      must(cards.length, 'V3 draws no order cards');
      must(qa('#sp2Tl .sp2-card.sp2-c3').length === cards.length,
        'some V3 cards are still the old card');

      // the pair: a product chip, and the gallons docked to its end
      const pq = q('#sp2Tl .sp2-pq');
      must(pq, 'no product-and-quantity chip on a V3 card');
      const pc = q('#sp2Tl .sp2-pq .sp2-pq-p').getBoundingClientRect();
      const qc = q('#sp2Tl .sp2-pq .sp2-pq-q').getBoundingClientRect();
      must(qc.left < pc.right, 'the gallons chip is not docked to the product chip');
      must(Math.round(qc.height) === Math.round(pc.height),
        'the two chips are not the same height');
      const mask = getComputedStyle(q('#sp2Tl .sp2-pq .sp2-pq-q'));
      must(/radial-gradient/.test(mask.maskImage + mask.webkitMaskImage),
        'the gallons chip is not tapered around the product chip\u2019s end');
      must(/\d/.test(q('#sp2Tl .sp2-pq .sp2-pq-q').textContent),
        'the docked chip does not say a quantity');

      // the ranking, read off the page: status over chips over where/when
      // over the order number
      const card = q('#sp2Tl .sp2-card.sp2-c3');
      const y = sel => card.querySelector(sel).getBoundingClientRect().top;
      const bx = e => e.getBoundingClientRect();
      // (Pavan, 2026-12-21) WHERE LEADS, and it leads loudly. The ship-to is
      // the card's heading, the window is under it, the total follows named,
      // the products under that, and whether it is spoken for sits with the
      // order number on one line at the foot. No tick on design 1.
      must(y('.sp2-c3-where') < y('.sp2-c3-time'),
        'the window is not under the ship-to');
      must(y('.sp2-c3-time') < y('.sp2-c3-tot'),
        'the window is not above the total gallons');
      const shipPx = parseFloat(getComputedStyle(card.querySelector('.sp2-c3-where')).fontSize);
      const timePx = parseFloat(getComputedStyle(card.querySelector('.sp2-c3-time')).fontSize);
      must(shipPx >= 16, 'the ship-to is only ' + shipPx + 'px, not the card\u2019s heading');
      must(parseInt(getComputedStyle(card.querySelector('.sp2-c3-where')).fontWeight, 10) >= 600,
        'the ship-to is not set bold');
      must(timePx < shipPx, 'the window is read as loudly as the ship-to');
      must(!card.querySelector('.sp2-cbx'), 'design 1 still carries a tick');
      must(!qa('#sp2Tl .sp2-cbx').length, 'a V3 card still carries a tick');
      must(y('.sp2-c3-tot') < y('.sp2-pq-row'),
        'the total gallons are not above the products');
      must(card.querySelector('.sp2-c3-tot-l').textContent.trim() === 'Total gallons',
        'the gallons are not named');
      must(/\d/.test(card.querySelector('.sp2-c3-tot-v').textContent),
        'the total says no number');
      must(y('.sp2-pq-row') < y('.sp2-c3-id'),
        'the order number is not last on the card');
      // the pill and the order number share that last line
      const pill = card.querySelector('.sp2-c3-foot .sp2-pill');
      must(pill, 'the assigned/unassigned pill is not on the foot line');
      must(Math.abs(bx(pill).top - bx(card.querySelector('.sp2-c3-id')).top) < 12,
        'the pill and the order number are not on one line');
      // and they hold the two ends of it (Pavan, 2026-12-18)
      const foot = card.querySelector('.sp2-c3-foot');
      must(bx(card.querySelector('.sp2-c3-id')).left - bx(foot).left < 16,
        'the order number does not hold the left end of the foot line');
      must(bx(foot).right - bx(pill).right < 16,
        'the pill does not hold the right end of the foot line');
      must(bx(card.querySelector('.sp2-c3-id')).right < bx(pill).left,
        'the order number is not to the left of the pill');
      must(!card.querySelector('.sp2-card-top .sp2-pill'),
        'the pill is still up in the head as well');
      // and the menu is at the far end of the ship-to's row
      const dots = card.querySelector('.sp2-card-top .sp2-dots');
      must(dots, 'no menu on the card');
      const where1 = card.querySelector('.sp2-c3-where');
      must(Math.abs(bx(dots).top - bx(where1).top) < 24,
        'the menu is not on the row the ship-to is on');
      must(bx(dots).left > bx(where1).right - 1, 'the menu is not after the ship-to');
      must(bx(card.querySelector('.sp2-card-top')).right - bx(dots).right < 14,
        'the menu is not at the right-hand end of that row');
      const totPx = parseFloat(getComputedStyle(card.querySelector('.sp2-c3-tot-v')).fontSize);
      const idPx = parseFloat(getComputedStyle(card.querySelector('.sp2-c3-id')).fontSize);
      must(idPx < totPx, 'the order number is not read smaller than the total');
      must(card.querySelector('.sp2-c3-where') && card.querySelector('.sp2-c3-time'),
        'the card is missing the ship-to or the window');

      // THE MENU IS THE DS'S DROPDOWN, not a stack of cards in a popover.
      dots.click(); await settle(400);
      const pop = q('#sp2TrlPop');
      must(pop.classList.contains('on'), 'the menu did not open');
      must(pop.classList.contains('menu'), 'the popover is not drawn as a menu');
      const tray = getComputedStyle(pop);
      must(parseFloat(tray.padding) <= 6,
        'the menu tray keeps ' + tray.padding + ' of padding, not the DS\u2019s 4px');
      const row = pop.querySelector('.sp2-pop-item');
      const rs = getComputedStyle(row);
      must(rs.borderTopWidth === '0px',
        'a menu row still has a border of its own \u2014 that is a card, not a row');
      must(parseFloat(rs.borderTopLeftRadius) <= 7,
        'a menu row is rounded like a card');
      must(parseFloat(rs.marginBottom) === 0, 'the menu rows are spaced apart like cards');
      must(parseFloat(getComputedStyle(row.querySelector('.sp2-pop-item-id')).fontSize) === 14,
        'the menu label is not the DS\u2019s 14px');
      must(parseFloat(getComputedStyle(row.querySelector('.sp2-pop-item-sub')).fontSize) === 12,
        'the menu detail is not the DS\u2019s 12px');
      const ttl = getComputedStyle(pop.querySelector('.sp2-pop-ttl'));
      must(ttl.textTransform === 'none',
        'the menu heading is still the 10px unit heading, not the DS menu label');
      pop.classList.remove('on'); await settle(150);

      // EVERY PRODUCT, HOWEVER MANY (Pavan, 2026-12-21). No "+2" anywhere on
      // the column: a long order is a taller card. Nothing on the card opens.
      must(!qa('#sp2Tl .sp2-pq-more').length,
        'a V3 card still counts the products it does not show');
      let longest = null;
      qa('#sp2Tl .sp2-card.sp2-c3').forEach(c2 => {
        const o2 = SP2_ORDERS.filter(x => x.id === c2.dataset.id)[0];
        if (o2 && (!longest || o2.prods.length > longest.n))
          longest = { c:c2, o:o2, n:o2.prods.length };
      });
      must(longest && longest.n >= 4,
        'no order on the column carries enough products to test the card growing');
      must(longest.c.querySelectorAll('.sp2-pq').length === longest.n,
        longest.o.id + ' draws ' + longest.c.querySelectorAll('.sp2-pq').length +
          ' chips for ' + longest.n + ' products');
      qa('#sp2Tl .sp2-card.sp2-c3').forEach(c2 => {
        const o2 = SP2_ORDERS.filter(x => x.id === c2.dataset.id)[0];
        if (o2) must(c2.querySelectorAll('.sp2-pq').length === o2.prods.length,
          o2.id + ' does not show all of its products');
        must(!c2.querySelector('.sp2-lt'), 'a V3 card is carrying a lines table');
      });
      must(!q('.sp2-c3 .sp2-lsum[onclick]'), 'the card foot still opens something');
      must(getComputedStyle(q('#sp2AllBtn')).display === 'none',
        'V3 still offers the expand-every-order tool');

      // and the truck column is V2's, not V1's
      const k = Object.keys(SP2_DRIVERS).find(x =>
        SP2_DRIVERS[x].trailer && SP2_ORDERS.some(o => o.driver === x));
      sp2Driver = k; sp2FitTo = null; sp2Render(); await settle(1800);
      must(q('#sp2V2 .sp2-v2-bar'), 'V3 has no truck bar over the rig');
      must(q('#sp2V2 .sp2-map-live.leaflet-container'), 'V3 has no run map');
      const heads = qa('#sp2V2 .sp2-ln.on .sp2-ct-head>span').map(x => x.textContent);
      must(heads[2] === 'TM' && heads[heads.length - 1] === 'Top up comp',
        'V3 is not drawing V2\u2019s compartment table');

      // THE ORDER RATIO IS A READING, SO IT RIDES THE READINGS' LINE
      // (Pavan, 2026-12-18): the bar that names the truck and the driver, at
      // its right-hand end with the rig's other tools \u2014 not hung off the
      // drawing's corner, where the drawing had to keep 48px clear of it.
      const bxr = e => e.getBoundingClientRect();
      const pie = q('#sp2V2 .sp2-v2-bar .sp2-pie-wrap');
      must(pie, 'the order ratio is not on the truck and driver line');
      must(!q('#sp2V2 .sp2-rig-box>.sp2-pie-wrap'),
        'the order ratio is still hanging off the drawing as well');
      must(/order ratio/i.test(pie.textContent), 'the ratio no longer names itself');
      const vbar = bxr(q('#sp2V2 .sp2-v2-bar'));
      must(bxr(pie).left > vbar.left + vbar.width / 2,
        'the order ratio is not at the right-hand end of the bar');
      // pressing it still opens the breakdown, in its new home
      pie.querySelector('.sp2-pie-btn').click(); await settle(300);
      const pcard = q('#sp2V2 .sp2-v2-bar .sp2-pie-pop');
      must(pcard && getComputedStyle(pcard).display === 'flex',
        'the ratio\u2019s breakdown does not open on the bar');
      must(bxr(pcard).top > vbar.top, 'the breakdown opens above the bar it hangs from');
      pie.querySelector('.sp2-pie-btn').click(); await settle(200);

      // 28PX ON ALL FOUR SIDES (Pavan, 2026-12-19), and the same on each.
      // It was 56 the day before; what matters either way is that the four
      // sides agree, which is what was wrong with it to begin with.
      // Measured to the DRAWINGS, not to the row they sit in: the row fills
      // the box whatever the picture does, so measuring it would have passed
      // a bobtail that was holding back a further 50px of its own at the
      // sides \u2014 which is exactly what it was doing.
      const airOf = () => {
        const bb = bxr(q('#sp2V2 .sp2-v2-art .sp2-rig-box'));
        const sv = qa('#sp2V2 .sp2-v2-art .sp2-rig svg.sp2-sv').map(bxr);
        must(sv.length, 'the open rig is not drawn at all');
        return { l: Math.min.apply(null, sv.map(x => x.left)) - bb.left,
                 r: bb.right - Math.max.apply(null, sv.map(x => x.right)),
                 t: Math.min.apply(null, sv.map(x => x.top)) - bb.top,
                 b: bb.bottom - Math.max.apply(null, sv.map(x => x.bottom)) };
      };
      const airIs = (what, air) => ['l', 'r', 't', 'b'].forEach(side => {
        must(Math.abs(air[side] - 28) < 2,
          'the ' + what + ' drawing has ' + Math.round(air[side]) +
          'px of air on its ' + side + ' side, not 28');
      });
      airIs('hitched', airOf());

      // NOSE TO TAIL, NOT A HOLE IN THE MIDDLE (Pavan, 2026-12-18). Both
      // vehicles were drawn into one viewBox, so the trailer's box opened
      // with 185 units of empty tractor. Each box is cut to its own vehicle
      // now; they still share a scale, or the trailer would come out looking
      // bigger than the truck pulling it.
      const svs = qa('#sp2V2 .sp2-v2-art .sp2-rig svg.sp2-sv');
      must(svs.length === 2, 'the hitched rig is not drawn as two vehicles');
      const vbs = svs.map(x => x.getAttribute('viewBox').split(/\s+/).map(Number));
      must(vbs[0][0] === 0, 'the truck is not drawn from its own nose');
      must(vbs[1][0] > 100,
        'the trailer\u2019s box still carries the empty tractor on its left');
      const sc = svs.map((x, i) => bxr(x).width / vbs[i][2]);
      must(Math.abs(sc[0] - sc[1]) < 0.01,
        'the truck and the trailer are drawn at different scales');
      const hole = bxr(svs[1]).left - bxr(svs[0]).right;
      must(hole >= 0 && hole <= 20,
        'the truck and the trailer are ' + Math.round(hole) + 'px apart');

      // and a bobtail, which is the case the air got wrong: one drawing,
      // narrower than the row it sits in, so the slack shows at the sides
      const kb = Object.keys(SP2_DRIVERS).find(x => !SP2_DRIVERS[x].trailer);
      if (kb) {
        sp2Driver = kb; sp2FitTo = null; sp2Render(); await settle(1400);
        must(qa('#sp2V2 .sp2-v2-art .sp2-rig svg.sp2-sv').length === 1,
          kb + ' is drawn as more than one vehicle');
        airIs('bobtail', airOf());
        sp2Driver = k; sp2FitTo = null; sp2Render(); await settle(1400);
      }

      sp2Driver = null; sp2VerPick('v1'); await settle(500);
      must(q('#sp2Body').dataset.rig === 'v1', 'V1 did not come back');
      must(!q('#sp2Tl .sp2-c3'), 'the V3 card is still on the V1 column');

      // AND V1'S CARD IS UNTOUCHED BY THE WORK ON V2 AND V3 (Pavan,
      // 2026-12-18). The map's numbered stop marker was called .sp2-pin,
      // which is what the card's ship-to icon has been called since before
      // there was a map, so every V1 card grew a 22px grey disc in front of
      // its ship-to. The icon is a 14px line drawing with no fill of its
      // own; anything else means a class name has been taken again.
      const v1pin = q('#sp2Tl .sp2-card .sp2-pin');
      must(v1pin, 'the V1 card has no ship-to pin');
      must(v1pin.tagName.toLowerCase() === 'svg', 'the V1 ship-to pin is not the icon');
      const pb = v1pin.getBoundingClientRect(), pcs = getComputedStyle(v1pin);
      must(Math.round(pb.width) === 14 && Math.round(pb.height) === 14,
        'the V1 ship-to pin is ' + Math.round(pb.width) + 'px, not the icon\u2019s 14');
      must(pcs.backgroundColor === 'rgba(0, 0, 0, 0)' && pcs.boxShadow === 'none',
        'the V1 ship-to pin has picked up a fill or a ring from another rule');
      must(parseFloat(pcs.borderTopLeftRadius) === 0,
        'the V1 ship-to pin has been rounded into a disc');
    });

    await astep('a tank wagon drop is three to six products', async () => {
      // (Pavan, 2026-12-18) This board is the tank wagon case: a wagon fills
      // the three to six tanks a ship-to has in the ground on one visit. One
      // product to one drop is the TRANSPORT case, which is a screen we have
      // not built. So every order on the day carries three to six.
      await resetDay(); await home();
      // ONE ORDER IS CUT TO BE REFUSED OUTRIGHT, and it can only carry what
      // the demo rig is not placarded for — two grades in the whole
      // catalogue. Three of them do not exist, so it is the one drop on the
      // day that cannot obey this rule, and it says so here rather than
      // being quietly skipped. (Pavan, 2026-12-22)
      const nowt = SP2_REFUSE_IDS[1];
      SP2_ORDERS.filter(o => o.id !== nowt).forEach(o => {
        must(o.prods.length >= 3 && o.prods.length <= 6,
          o.id + ' carries ' + o.prods.length + ' product' +
          (o.prods.length === 1 ? '' : 's') + ', not three to six');
        const names = o.prods.map(pr => pr.p);
        must(new Set(names).size === names.length,
          o.id + ' asks for the same product twice \u2014 that is one tank, not two');
        o.prods.forEach(pr => must(pr.q >= 50,
          o.id + ' has a line of ' + pr.q + ' gal, which nobody is sent out to deliver'));
      });
      // all four counts are used, rather than every order coming out the same
      const spread = new Set(SP2_ORDERS.filter(o => o.id !== nowt)
        .map(o => o.prods.length));
      must(spread.size === 4, 'the day only has ' + spread.size + ' of the four sizes');

      // A RUN CANNOT RACK MORE GRADES THAN IT HAS TANKS, and what the run
      // asks for has to be what is standing in the compartments.
      Object.keys(SP2_DRIVERS).forEach(k => {
        const d = SP2_DRIVERS[k], t = SP2_TRUCKS[d.truck];
        const mine = SP2_ORDERS.filter(o => o.driver === k);
        if (!t || !mine.length) return;
        const tanks = t.comps.length + (d.trailer ? SP2_TRAILERS[d.trailer].caps.length : 0);
        const grades = new Set(mine.flatMap(o => o.prods.map(pr => pr.p)));
        must(grades.size <= tanks,
          d.truck + ' is scheduled ' + grades.size + ' grades into ' + tanks + ' tanks');
      });

      // the colours are the market's, and every grade the day carries has one
      const carried = [...new Set(SP2_ORDERS.flatMap(o => o.prods.map(pr => pr.p)))];
      carried.forEach(nm => must(SP2_PROD_COLORS[nm],
        nm + ' is carried today and has no colour of its own'));
      must(SP2_PRODS.filter(x => x.length >= 25).length >= 6,
        'the catalogue has no long product names to test a column with');

      // V3 paints the chip in that colour rather than the plain chip wash
      sp2VerPick('v3'); await settle(700);
      const chip = q('#sp2Tl .sp2-pq-p');
      must(chip, 'no product chip on a V3 card');
      const bg = getComputedStyle(chip).backgroundColor;
      const plain = getComputedStyle(q('#sp2Tl .sp2-card')).backgroundColor;
      must(bg && bg !== plain && bg !== 'rgba(0, 0, 0, 0)',
        'the product chip is not wearing the product\u2019s colour');
      must(/rgb/.test(getComputedStyle(q('#sp2Tl .sp2-pq-p .sp2-dot')).backgroundColor),
        'the chip\u2019s dot has no colour');

      // V2 is a table, so its rows may not grow: the three paired columns
      // show the same number and say how many they could not
      // THE RULE LIVES IN THE DAY, not in a version's cards, and the cards
      // above have just shown it in the version being worked on. Walking on
      // to V2 threw a skipVer in a version-locked run, which threw the WHOLE
      // step away — the one step that guards the board's defining rule was
      // reported as skipped when it had already passed. (2026-12-22)
      if (window.__SMOKE_VER__) return;
      sp2VerPick('v2'); await settle(800);
      const hs = [...new Set(qa('#sp2Tl tbody tr').map(r => r.offsetHeight))];
      must(hs.length === 1, 'the rows are ' + hs.join('/') + ' tall \u2014 a table has one height');
      qa('#sp2Tl tbody tr').forEach(r => {
        const ps = r.querySelector('.sp2-v2-ps');
        const as = r.querySelector('.sp2-v2-as');
        const tm = r.querySelector('.sp2-v2-tms');
        [['products', ps], ['assets', as], ['monitors', tm]].forEach(([what, el]) => {
          must(el.scrollHeight <= el.clientHeight + 1 &&
               el.scrollWidth <= el.clientWidth + 1,
            'the ' + what + ' spill out of their cell');
        });
        must(ps.querySelectorAll('.sp2-v2-p').length ===
             as.querySelectorAll('.sp2-v2-a').length,
          'the products and the tanks beside them do not line up');
        must(ps.querySelectorAll('.sp2-v2-p').length ===
             tm.querySelectorAll('.sp2-v2-tm').length,
          'the products and the monitors beside them do not line up');
      });

      sp2VerPick('v1'); await settle(500);
    });

    await astep('the day can be narrowed to a time range, or to one time', async () => {
      // (Pavan, 2026-12-17) The four bands answer "show me the afternoon".
      // This answers "show me 06:15", which the morning rush makes you ask.
      await resetDay(); await home();
      const f = SP2_FACETS.filter(x => x.k === 'otime')[0];
      must(f && f.kind === 'range' && f.c === 'orders',
        'the orders column has no time range filter');

      // resetDay puts the LOADS back, not the filters, so this step clears
      // its own or every step after it reads a 06:15 day.
      let one = [];
      try {
      sp2FpToggle(null); await settle(350);
      sp2FpTabs('orders'); sp2FpPick('Delivery window'); await settle(300);
      sp2FpRange('otime', 'lo', 360); sp2FpRange('otime', 'hi', 540);
      must(q('#sp2Fp .sp2-rng-read').textContent.trim() === '06:00 \u2013 09:00',
        'a time range reads as numbers, not as a clock');
      sp2FpApply(); await settle(500);
      const band = sp2Visible();
      must(band.length, 'nothing is left between 06:00 and 09:00');
      band.forEach(o => must(o.t >= 360 && o.t <= 540,
        o.id + ' at ' + sp2Hhmm(o.t) + ' survived a 06:00\u201309:00 filter'));

      // both ends on one quarter is a single time, and says so
      sp2FpToggle(null); await settle(300);
      sp2FpRange('otime', 'hi', 375); sp2FpRange('otime', 'lo', 375);
      must(q('#sp2Fp .sp2-rng-read').textContent.trim() === 'At 06:15',
        'one time still reads as a range');
      sp2FpApply(); await settle(500);
      one = sp2Visible();
      must(one.length, 'nothing is left at 06:15');
      one.forEach(o => must(o.t === 375, o.id + ' is not at 06:15'));
      const chip = qa('#sp2ShelfO .sp2-chipf').map(c => c.textContent.trim());
      must(chip.some(c => /Time:\s*At 06:15/.test(c)),
        'the applied time does not read on a chip: ' + chip.join(' | '));

      } finally {
        delete sp2Facet.otime;
        if (sp2FpStage) delete sp2FpStage.otime;
        sp2FpClose(); sp2Render(); await settle(400);
      }
      must(sp2Visible().length > one.length, 'the day did not come back');
    });

    await astep('a time stays on screen for as long as its run of orders', async () => {
      // (Pavan, 2026-12-17) A dozen orders at 06:00 used to carry the label on
      // the first of them only, so scrolling into the run left every card
      // under it with no time at all.
      await resetDay(); await home();
      // A run of one time only exists in time order, and only in ONE list:
      // with a rig chosen the column splits into what it can carry and what
      // it cannot, which cuts every run in two. So this reads the day whole.
      const hadRig = sp2Driver, hadSort = sp2Sort;
      sp2Driver = null; sp2Sort = 'time'; sp2Render(); await settle(500);
      try {
      const wrap = q('#sp2TlWrap');
      const runs = qa('#sp2Tl .sp2-vclust')
        .sort((a, b) => b.querySelectorAll('.sp2-vrow').length -
                        a.querySelectorAll('.sp2-vrow').length);
      const run = runs.filter(c => c.querySelectorAll('.sp2-vrow').length >= 3)[0];
      must(run, 'no run of three orders at one time to read, out of ' + runs.length +
        ' runs on ' + qa('#sp2Tl .sp2-vrow').length + ' rows');
      const lab = run.querySelector(':scope > .sp2-vtime.vstick');
      must(lab, 'a run of one time has no label of its own');
      must(getComputedStyle(lab).position === 'sticky', 'the label does not stick');
      // no row inside the run carries a second copy of the time
      [].slice.call(run.querySelectorAll('.sp2-vrow .sp2-vtime')).forEach(t =>
        must(getComputedStyle(t).visibility === 'hidden',
          'a row inside the run shows its own time as well as the sticky one'));

      // at rest it sits exactly where the first row's time would. At rest
      // means nothing has scrolled past the top of the column yet.
      wrap.scrollTop = 0; await settle(350);
      const rest = lab.getBoundingClientRect();
      const slot = run.querySelector('.sp2-vrow .sp2-vtime').getBoundingClientRect();
      must(Math.abs(rest.top - slot.top) < 1 && Math.abs(rest.right - slot.right) < 1,
        'the sticky time does not sit in the time column');

      // mid-run the label holds while the run's own top has gone
      const rows = run.querySelectorAll('.sp2-vrow');
      rows[Math.floor(rows.length / 2)].scrollIntoView({ block:'center' });
      await settle(450);
      let wb = wrap.getBoundingClientRect(), lb = lab.getBoundingClientRect();
      must(run.getBoundingClientRect().top < wb.top, 'the run never scrolled past its own top');
      must(lb.top >= wb.top - 1 && lb.bottom <= wb.bottom + 1,
        'the time left the screen while its orders were still on it');

      // and it lets go at the end of the run, not after it
      const after = run.nextElementSibling || rows[rows.length - 1];
      after.scrollIntoView({ block:'start' });
      await settle(450);
      must(lab.getBoundingClientRect().bottom - run.getBoundingClientRect().bottom <= 1,
        'the time hangs on past the last order of its run');
      } finally {
        sp2Driver = hadRig; sp2Sort = hadSort; sp2Render(); await settle(400);
        await home();
      }
    });

    step('M-068 · every select keeps room for its own arrow', () => {
      // The clip check CANNOT see this: a native select arrow is painted
      // inside the control's own padding box, so nothing overflows. It has to
      // be asked for by name. (Pavan, 2026-12-16)
      qa('select').forEach(s => {
        if (!s.offsetParent) return;
        const cs = getComputedStyle(s);
        must(cs.appearance === 'none' || cs.webkitAppearance === 'none',
          'a select wearing the browser’s own arrow: .' + (s.className || s.id));
        must(parseFloat(cs.paddingRight) >= 20,
          'only ' + cs.paddingRight + ' kept clear for the chevron on .' + (s.className || s.id));
      });
    });

    await astep('the sheet closes on Apply', async () => {
      sp2CompDone(); await settle(600);
      must(!document.getElementById('sp2HosSheet').classList.contains('on'), 'the sheet stayed open');
    });

    // ── the rest of the screen ────────────────────────────────────
    step('the day bar carries no action of its own', () => {
      const bar = document.getElementById('sp2DayBar');
      must(bar, 'the day bar is gone');
      must(!/Loading source/.test(bar.textContent), 'the Loading source CTA is back on the day bar');
    });

    await astep('the day opens as a sheet, not as a squeeze', async () => {
      // (Pavan, 2026-12-17) It used to open to 46vh inside the foot and scroll
      // the rest, taking its height off the board. Now it rises OVER the
      // board, as far as it goes, stopping 60px short of the top.
      await home();
      const body = q('#sp2Body'), bar = q('#sp2DayBar'), more = q('#sp2DayMore');
      const boardWas = Math.round(body.getBoundingClientRect().height);
      sp2DayToggle(); await settle(600);
      must(bar.getAttribute('aria-expanded') === 'true', 'the day bar did not open');
      must(Math.round(body.getBoundingClientRect().height) === boardWas,
        'the sheet took its height off the board instead of rising over it');
      const b = more.getBoundingClientRect();
      must(Math.abs(b.bottom - bar.getBoundingClientRect().top) <= 1,
        'the sheet does not sit on the bar it opened from');
      must(b.top >= SP2_DAY_TOP - 1,
        'the sheet rose past the ' + SP2_DAY_TOP + 'px it must leave at the top');
      // it scrolls only where it cannot open whole
      const room = window.innerHeight - bar.offsetHeight - SP2_DAY_TOP;
      if (more.scrollHeight <= room)
        must(more.scrollHeight <= more.clientHeight + 1,
          'the sheet scrolls although it had the room to open whole');
      else
        must(Math.abs(b.top - SP2_DAY_TOP) <= 1,
          'the sheet scrolls without first using the room it had');
      sp2DayToggle(); await settle(450);
      must(more.hidden, 'the day bar did not shut');
    });

    await astep('an order opens its own sheet', async () => {
      await home();
      const o = sp2Visible()[0];
      sp2OrderOpen(null, o.id); await settle(850);
      const sheet = document.getElementById('sp2HosSheet');
      must(sheet.classList.contains('on'), 'the order sheet did not open');
      must(sheet.innerText.indexOf(o.id) >= 0, 'the sheet is not about ' + o.id);
      sp2HosClose(); await settle(500);
    });

    await astep('the recommendations open against the rig', async () => {
      await home();
      sp2LaneClick(emptyRig() || sp2DriverKeys()[0]); await settle(600);
      sp2RecOpen(null, sp2Driver); await settle(850);
      const sheet = document.getElementById('sp2HosSheet');
      must(sheet.classList.contains('on'), 'the recommendations did not open');
      sp2HosClose(); await settle(500);
    });

    await astep('the dark theme holds the screen together', async () => {
      sp2ThemeFlip(); await settle(700);
      must(document.documentElement.classList.contains('dark') ||
           document.body.classList.contains('dark'), 'the dark theme did not come on');
      const card = q('.sp2-card');
      const bg = getComputedStyle(card).backgroundColor;
      must(bg && bg !== 'rgba(0, 0, 0, 0)', 'a card has no ground in the dark');
      sp2ThemeFlip(); await settle(600);
    });

    // THE COMPARTMENT TABLE IS WORKED IN, NOT JUST READ (Pavan, 2026-12-21):
    // the unit is the screen's own menu rather than an operating-system box,
    // and an empty bay can be filled by hand \u2014 with a question first when
    // nothing on the truck has ordered that grade.
    await astep('a bay\u2019s unit and an empty bay\u2019s product are set from the table', async () => {
      sp2VerPick('v3'); await settle(650);
      let k = null;
      Object.keys(SP2_DRIVERS).some(x => {
        const cs = sp2Cells(x);
        if (cs.some(c => !c.l.p) && cs.some(c => c.l.p)) { k = x; return true; }
        return false;
      });
      must(k, 'no rig has both a full bay and an empty one');
      sp2Driver = k; sp2Render(); await settle(900);

      // \u2500\u2500 no native select anywhere in the table \u2500\u2500
      must(!qa('#sp2V2 .sp2-ct select').length,
        'the compartment table still uses an operating-system dropdown');
      const ub = q('#sp2V2 .sp2-u-btn');
      must(ub, 'the unit is not a button');
      must(/^(gal|L)$/.test(ub.textContent.trim()),
        'the unit reads "' + ub.textContent.trim() + '"');
      ub.click(); await settle(350);
      const pop = q('#sp2TrlPop');
      must(pop.classList.contains('on'), 'the unit menu did not open');
      const us = qa('#sp2TrlPop .sp2-pop-item');
      must(us.length === 2,
        'the unit menu offers ' + us.length + ' units, not the two a pumped bay has');
      must(!/each|case|drum|pail/i.test(pop.textContent),
        'a packaged-goods unit is offered on a fuel compartment');
      us[1].click(); await settle(500);
      must(q('#sp2V2 .sp2-u-btn').textContent.trim() === 'L', 'picking a unit did nothing');
      q('#sp2V2 .sp2-u-btn').click(); await settle(300);
      qa('#sp2TrlPop .sp2-pop-item')[0].click(); await settle(400);
      must(q('#sp2V2 .sp2-u-btn').textContent.trim() === 'gal', 'it will not go back');

      // \u2500\u2500 an empty bay offers what it may hold \u2500\u2500
      const add = q('#sp2V2 .sp2-ct-add');
      must(add, 'an empty bay offers no way to put something in it');
      add.click(); await settle(400);
      must(q('#sp2TrlPop').classList.contains('on'), 'the product menu did not open');
      const secs = qa('#sp2TrlPop .sp2-pop-sec').map(x => x.textContent);
      must(secs.length && /asks for/.test(secs[0]),
        'what the day asks for is not the first half of the list');
      const want = qa('#sp2TrlPop .sp2-pop-item')
        .filter(x => /On an order already/.test(x.textContent));
      const other = qa('#sp2TrlPop .sp2-pop-item')
        .filter(x => /Nobody has ordered/.test(x.textContent));
      must(want.length && other.length, 'the list does not come in two halves');
      must(want[0].getBoundingClientRect().top < other[0].getBoundingClientRect().top,
        'an unordered grade is listed above one the day asks for');
      const pb = q('#sp2TrlPop').getBoundingClientRect();
      must(pb.top >= 0 && pb.bottom <= window.innerHeight + 1,
        'the product menu runs off the screen \u2014 ' + Math.round(pb.height) + 'px');

      // \u2500\u2500 a grade nobody ordered is asked about \u2500\u2500
      other[0].click(); await settle(420);
      must(q('#sp2CfmScrim').classList.contains('on'),
        'an unordered grade went in without asking');
      must(/^No order asks for /.test(q('#sp2CfmT').textContent),
        'the question does not name what is wrong \u2014 "' + q('#sp2CfmT').textContent + '"');
      must(/rides out and comes back/.test(q('#sp2CfmP').textContent),
        'the question does not say what loading it costs');
      const cell = sp2Cells(k).filter(c => !c.l.p)[0];
      q('#sp2CfmNo').click(); await settle(400);
      must(!sp2Cells(k).filter(c => c.u === cell.u && c.i === cell.i)[0].l.p,
        'the bay was filled after "No"');

      // \u2500\u2500 and a grade the day asks for goes straight in \u2500\u2500
      q('#sp2V2 .sp2-ct-add').click(); await settle(350);
      const w2 = qa('#sp2TrlPop .sp2-pop-item')
        .filter(x => /On an order already/.test(x.textContent))[0];
      const nm = w2.querySelector('.sp2-pop-item-id').textContent;
      w2.click(); await settle(650);
      must(!q('#sp2CfmScrim').classList.contains('on'),
        'a grade the day asks for was asked about anyway');
      const filled = sp2Cells(k).filter(c => c.l.p === nm && c.l.q === c.cap);
      must(filled.length, nm + ' did not go into the bay');
      must((filled[0].l.by || []).some(x => x.id === SP2_TOPOFF),
        'fuel put in by hand is not carried as extra');
      must(q('#sp2Toast').classList.contains('t-ok'),
        'putting in a grade the day asks for is not reported as a plain success');
      await home();
    });

    // HOW THE TRUCK EMPTIES OVER THE RUN (Pavan, 2026-12-21): an icon on the
    // route and map unit, a sheet with the rig in it, and a rail the cursor
    // walks stop by stop.
    // Pavan, 2026-12-21: "pop up on clear truck and trailer is not working".
    // It opened upward, off the top of a lane that clips, and Leaflet's own
    // panes outranked what was left. Both are geometry, so this step presses
    // the thing rather than reading the markup.
    await astep('clearing the rig can actually be pressed', async () => {
      sp2VerPick('v3'); await settle(650);
      sp2CfmClose(); sp2RigCloseMenus();
      const k = Object.keys(SP2_DRIVERS).find(x =>
        SP2_DRIVERS[x].trailer && sp2Held(x, 'trailer') > 0 && sp2Held(x, 'truck') > 0);
      must(k, 'no rig has fuel in both its truck and its trailer');
      sp2Driver = k; sp2Render(); await settle(900);
      const open = q('.sp2-rig-t.clear');
      must(open, 'the rig has no way to be cleared');
      open.click(); await settle(450);
      const mis = qa('.sp2-rig-mi');
      must(mis.length === 3, mis.length + ' ways to clear the rig, not 3');
      const lane = mis[0].closest('.sp2-ln'), lr = lane.getBoundingClientRect();
      const menu = mis[0].parentNode, mr = menu.getBoundingClientRect();
      must(mr.top >= lr.top - 1 && mr.bottom <= lr.bottom + 1,
        'the menu hangs outside its own lane, which clips: ' +
        Math.round(mr.top) + '\u2013' + Math.round(mr.bottom) + ' against ' +
        Math.round(lr.top) + '\u2013' + Math.round(lr.bottom));
      mis.forEach(m => {
        const r = m.getBoundingClientRect();
        const t = document.elementFromPoint(Math.round(r.left + r.width / 2),
                                            Math.round(r.top + r.height / 2));
        must(t === m || m.contains(t),
          '"' + m.textContent.trim() + '" cannot be pressed \u2014 ' +
          String((t && t.className) || 'nothing') + ' takes the click');
      });
      // Leaflet must not be able to outrank the page again
      const mp = q('.sp2-map-live');
      if (mp) must(getComputedStyle(mp).isolation === 'isolate',
        'the map does not keep its own layer numbers to itself');
      // and the whole way through: trailer only, and the truck survives it
      const hadT = sp2Held(k, 'trailer'), hadK = sp2Held(k, 'truck');
      qa('.sp2-rig-mi').find(m => /trailer only/.test(m.textContent)).click();
      await settle(450);
      must(q('#sp2CfmScrim').classList.contains('on'), 'no dialog was asked for');
      must(/Clear /.test(q('#sp2CfmT').textContent), 'the dialog does not say what it clears');
      must(!q('.sp2-rig-menu.on'), 'the menu stayed open behind the dialog');
      q('#sp2CfmOk').click(); await settle(600);
      must(sp2Held(k, 'trailer') === 0,
        'the trailer still holds ' + sp2Held(k, 'trailer') + ' gal of ' + hadT);
      must(sp2Held(k, 'truck') === hadK,
        'clearing the trailer emptied the truck as well');
      must(!q('#sp2CfmScrim').classList.contains('on'), 'the dialog stayed open');
      // it emptied a real trailer: give the day back before the next step
      await resetDay(); await home();
    });

    await astep('the run drains the truck, stop by stop', async () => {
      sp2VerPick('v3'); await settle(650);
      // prefer a rig that reloads, so the split is exercised
      let k = Object.keys(SP2_DRIVERS).filter(x =>
        sp2DepSets(x).length > 1 && sp2Cells(x).some(c => c.l.q))[0] || null;
      if (!k) Object.keys(SP2_DRIVERS).some(x => {
        if (sp2Route(x).length >= 2 && sp2Cells(x).some(c => c.l.q)) { k = x; return true; }
        return false;
      });
      must(k, 'no rig has a loaded run to drain');
      sp2Driver = k; sp2Render(); await settle(900);

      // A SECTION HEAD, NOT A TABLE HEAD (Pavan, 2026-12-21): the map's head
      // and the Route head below it are the same head.
      const mh = q('.sp2-v2-map-h'), rh = q('.sp2-rt-hd');
      must(mh && rh, 'the route and map unit has lost one of its heads');
      const mc = getComputedStyle(mh), rc = getComputedStyle(rh);
      must(mc.fontSize === rc.fontSize && mc.fontWeight === rc.fontWeight &&
           mc.color === rc.color,
        'the map head is set differently from the Route head: ' +
        mc.fontSize + '/' + mc.fontWeight + '/' + mc.color + ' against ' +
        rc.fontSize + '/' + rc.fontWeight + '/' + rc.color);
      must(/^rgba\(0, 0, 0, 0\)$|^transparent$/.test(mc.backgroundColor),
        'the map head still wears a filled band: ' + mc.backgroundColor);
      must(parseFloat(mc.borderBottomWidth) === 0,
        'the map head still rules a line under itself');
      must(Math.abs(mh.querySelector('span').getBoundingClientRect().left -
                    rh.querySelector('span').getBoundingClientRect().left) < 1.5,
        'the two heads do not start on the same left edge');

      // it sits at the end of the run-time line now, named on hover
      const ico = qa('.sp2-rt-dep')
        .filter(b => /empties over the run/.test(b.title));
      must(ico.length === 1, 'the depletion icon is not on the route and map unit');
      must(/Depletion/.test(ico[0].textContent), 'the mark does not carry its name');
      ico[0].click(); await settle(800);
      must(q('#sp2HosSheet').classList.contains('on'), 'the sheet did not open');
      must(q('#sp2HosSheet').dataset.size === 'dep', 'the sheet is not the depletion size');
      must(/^Run depletion/.test(q('#sp2SheetTtl').textContent),
        'the sheet is not named for what it shows');
      must(q('#sp2DepArt svg'), 'the sheet holds no truck');

      // ONE TRUCK, ONE RUN, READ DOWN: the rig is drawn once, the stops run
      // down a route list, the load unit divides them, the map rides right.
      must(qa('.sp2-dep-art').length === 1 && qa('.sp2-dep-read').length === 1,
        'the sheet draws the truck or the read-out more than once');
      must(!q('.sp2-dep-rail'), 'the old horizontal rail is still here');
      const sets = sp2DepSets(k), flat = sp2DepFlat(k);
      const rows = qa('.sp2-dep-r,.sp2-dep-ld');
      const stops = sets.reduce((a2, st) => a2 + st.stops.length, 0);
      must(rows.length === stops + sets.length,
        rows.length + ' rows for ' + stops + ' stops and ' + sets.length + ' loads');
      must(rows[0].classList.contains('sp2-dep-ld') &&
           rows[0].classList.contains('first'),
        'the run does not open on the load it leaves the rack with');

      // down, not across: every row is under the one before it, and no
      // ship-to is cut off the way it was on the rail
      for (let i = 1; i < rows.length; i++)
        must(rows[i].getBoundingClientRect().top >=
             rows[i - 1].getBoundingClientRect().bottom - 2,
          'row ' + i + ' is not below the one before it');
      qa('.sp2-dep-r-ship').forEach(sh =>
        must(sh.scrollWidth <= sh.clientWidth + 1,
          'a ship-to is cut off the list: ' + sh.textContent));
      qa('.sp2-dep-r-dot').forEach((d2, i) =>
        must(d2.textContent.trim() === String(i + 1),
          'the stops are not numbered in the order they run'));

      // the load unit is the route list's own mark, and it divides the loads
      const lds = rows.filter(b2 => b2.classList.contains('sp2-dep-ld'));
      must(lds.length === sets.length,
        lds.length + ' load units for ' + sets.length + ' loads');
      lds.slice(1).forEach(m => {
        must(/Load order/.test(m.textContent),
          'a turn-back is not marked with the route list\u2019s load unit');
        must(/Load \d+/.test(m.querySelector('.sp2-dep-ld-n').textContent),
          'a load unit does not say which load it starts');
        must(m.querySelector('svg'), 'a load unit has lost its mark');
      });
      if (sets.length > 1) {
        const i1 = rows.indexOf(lds[1]);
        must(i1 > 0 && rows[i1 - 1].classList.contains('sp2-dep-r'),
          'the second load does not come after a stop');
      }

      // the map rides on the right, live, the same one the panel draws
      const mp = q('.sp2-dep-map .sp2-map-live');
      must(mp, 'the sheet has no map');
      must(mp.getBoundingClientRect().left >
           q('.sp2-dep-list').getBoundingClientRect().right - 2,
        'the map is not to the right of the stops');
      await settle(2600);
      must(mp.classList.contains('leaflet-container'),
        'the map never came up');
      must(mp.querySelectorAll('.leaflet-marker-icon').length >= 2,
        'the map drew no stops');

      // AND THE TRUCK STANDS ON IT, at the stop the cursor is on \u2014 a mark,
      // not the drawing: the rig in full took a third of the map
      const truck = q('.sp2-dep-mt');
      must(truck, 'the truck is not on the map');
      must(truck.querySelector('svg'), 'the truck on the map is not drawn');
      must(!truck.querySelector('.sp2-rig'),
        'the whole rig drawing is on the map again');
      const tb = truck.getBoundingClientRect();
      must(tb.width <= 40 && tb.height <= 40,
        'the mark on the map is ' + Math.round(tb.width) + 'px, not an icon');

      // the cursor walks the whole day, the one truck follows, and the tanks
      // fill again at each load unit instead of carrying on empty
      const seen = [];
      for (let j = 0; j < rows.length; j++) {
        rows[j].dispatchEvent(new MouseEvent('mouseenter', { bubbles:false }));
        await settle(220);
        must(rows[j].classList.contains('on'), 'row ' + j + ' did not take the cursor');
        must(q('.sp2-dep-art svg'), 'the truck went away at row ' + j);
        // the truck on the map follows, and stays inside the picture: a stop
        // at the frame's edge used to push it out of view
        const mt = q('.sp2-dep-mt');
        must(mt && mt.querySelector('svg'), 'the truck left the map at row ' + j);
        await settle(420);
        const mr = mt.getBoundingClientRect(), pr2 = mp.getBoundingClientRect();
        must(mr.left >= pr2.left - 1 && mr.right <= pr2.right + 1 &&
             mr.top >= pr2.top - 1 && mr.bottom <= pr2.bottom + 1,
          'the truck hangs off the map at row ' + j);
        // a stop marks where it is; a rack step stands at the terminal
        const here = qa('.sp2-dep-map .sp2-mpin.here').length;
        must(rows[j].classList.contains('sp2-dep-ld') ? here === 0 : here === 1,
          'row ' + j + ' marks ' + here + ' stops on the map');
        seen.push(sp2DepSum(k, flat[j].li, flat[j].n).q);
      }
      // everything behind the rig has gone quiet
      must(qa('.sp2-dep-map .sp2-mpin.past').length >= 1,
        'nothing on the map says what the rig has already been past');
      for (let j = 1; j < seen.length; j++) {
        if (rows[j].classList.contains('sp2-dep-ld'))
          must(seen[j] > seen[j - 1],
            'the rig came back to the rack and did not fill up');
        else
          must(seen[j] <= seen[j - 1], 'the truck gained fuel at row ' + j);
      }
      // the arithmetic closes inside each load, on what is ABOARD
      sets.forEach((st, li) => {
        const first = flat.findIndex(f => f.li === li && f.n === 0);
        const last = first + st.stops.length;
        const off = st.stops.reduce((a2, _, i) => a2 + sp2DepOff(k, li, i), 0);
        must(seen[first] - seen[last] === off,
          'load ' + st.n + ': ' + (seen[first] - seen[last]) + ' came off but ' +
          off + ' was aboard for its stops');
      });

      if (sets.length > 1) {
        must(/racked it yet|first load is racked/.test((q('.sp2-dep-note') || {}).textContent || ''),
          'a day with more than one load does not say whose racking the later ones are');
        must(/Load \d+/.test(q('.sp2-dep-r-l').textContent),
          'the read-out does not say which load the cursor is in');
      } else {
        must(!q('.sp2-dep-note'), 'a single-load run is being apologised for');
      }
      qa('.sp2-dep-r.short').forEach(b2 =>
        must(/ of /.test(b2.querySelector('.sp2-dep-r-sub').textContent),
          'a short stop does not say what it wanted'));

      // and the real load is never touched by the drawing
      const before = JSON.stringify(SP2_DRIVERS[k].load) +
        '|' + JSON.stringify(SP2_DRIVERS[k].tload);
      sp2DepTo(0); sp2DepTo(rows.length - 1); sp2DepTo(1);
      await settle(400);
      must(before === JSON.stringify(SP2_DRIVERS[k].load) +
        '|' + JSON.stringify(SP2_DRIVERS[k].tload),
        'walking the run changed what is actually on the truck');

      sp2HosClose(); await settle(400);
      await home();
    });

    // A COLUMN OPENS IN A TAB, NOT A POPUP (Pavan, 2026-12-21), carrying
    // the column and nothing that narrows the whole planner.
    await astep('each column opens in its own browser tab', async () => {
      sp2VerPick('v3'); await settle(650);
      const btns = qa('.sp2-pop-out');
      must(btns.length === 2, btns.length + ' pop-out icons, not one per column');
      btns.forEach(b => must(/browser tab/.test(b.title),
        'the icon still says "' + b.title + '"'));

      const opened = [];
      const real = window.open;
      window.open = function (u, n, f) {
        opened.push({ url:String(u), name:n, feat:f });
        return null;
      };
      try { btns.forEach(b => b.click()); } finally { window.open = real; }
      must(opened.length === 2, 'the icons opened ' + opened.length + ' things');
      opened.forEach(o => {
        must(o.feat === undefined,
          'a size was passed, so the browser makes a popup: "' + o.feat + '"');
        must(o.name && /^sp2-/.test(o.name),
          'the tab has no name, so clicking twice piles up copies');
        must(/[?&]v=v3(&|$)/.test(o.url),
          'the tab does not carry the version being worked on: ' + o.url);
      });
      must(/only=orders/.test(opened[0].url) && /only=drivers/.test(opened[1].url),
        'the two icons do not open the two columns');

      // and such a tab shows the column alone
      const css = [...document.styleSheets].flatMap(ss => {
        try { return [...ss.cssRules]; } catch (e) { return []; }
      }).filter(r => r.selectorText && /\.sp2-only/.test(r.selectorText));
      must(css.length, 'nothing is hidden in a column-only tab');
      const hides = css.map(r => r.selectorText).join(' ');
      ['.sp2-head', '.sp2-day', '.sp2-pop-out'].forEach(sel => {
        must(hides.indexOf(sel) >= 0,
          sel + ' is still shown in a column-only tab');
      });
      must(SP2_ONLY_T && SP2_ONLY_T.orders && SP2_ONLY_T.drivers,
        'the tab is not named for the column it holds');

      // THE SAME ICON, THE OTHER WAY ROUND (Pavan, 2026-12-21): a tab that
      // can only be closed by the browser's own X is a one-way door.
      const pins = qa('.sp2-pop-in');
      must(pins.length === 2, pins.length + ' return icons, not one per column');
      pins.forEach(b => {
        must(/back in the planner/.test(b.title),
          'the return icon does not say what it does: "' + b.title + '"');
        must(/sp2PopIn/.test(b.getAttribute('onclick') || ''),
          'the return icon does not put the column back');
        must(getComputedStyle(b).display === 'none',
          'the return icon shows in the planner itself, where there is nothing to return');
      });
      const pinCss = css.map(r => r.selectorText + '{' + r.style.cssText + '}').join(' ');
      must(/\.sp2-only \.sp2-pop-in/.test(pinCss),
        'the return icon never appears in a column-only tab');
      // it takes the pop-out's own seat, so the row does not shift
      must(/margin-left:\s*auto/.test(pinCss.split('.sp2-only .sp2-pop-in')[1] || ''),
        'the return icon does not sit where the pop-out sat');
      // and with no planner to go back to, the column returns in this window
      must(/searchParams\.delete\(.only.\)/.test(String(sp2PopInHere)),
        'there is no way back when the tab has no opener');
      must(/window\.close/.test(String(sp2PopIn)) && /opener/.test(String(sp2PopIn)),
        'the return does not close the tab it was opened as');
      await home();
    });

    // COMPARTMENT LEVEL, NOT TANK MONITOR (Pavan, 2026-12-21). The third
    // column used to carry the CUSTOMER'S tank reading under the head "TM".
    // It is how full the compartment is now, in the colour of what is in it,
    // and it needs no word over it.
    await astep('the third column reads the compartment, not the customer\u2019s tank', async () => {
      sp2VerPick('v3'); await settle(650);
      let k = null;
      Object.keys(SP2_DRIVERS).some(x => {
        if (sp2Cells(x).some(c => c.l.q)) { k = x; return true; }
        return false;
      });
      must(k, 'no rig has anything loaded');
      sp2Driver = k; sp2Render(); await settle(900);

      // THE ORDER NUMBERS ARE OUT OF IT (Pavan, 2026-12-21), V2 and V3 only
      must(!q('#sp2V2 .sp2-ct .sp2-ct-who'),
        'the order ids are still printed under the product names');
      must(!/D-\d/.test(q('#sp2V2 .sp2-ct').textContent),
        'an order number is still shown somewhere in the compartment table');
      must(/D-\d/.test(q('#sp2V2 .sp2-ct .sp2-ct-p').getAttribute('title') || ''),
        'the orders are not even a hover away');

      const head = qa('#sp2V2 .sp2-ct-head>span').map(x => x.textContent.trim());
      must(head.indexOf('TM') < 0, 'the table still says TM');
      must(!/\bTM\b|Tank monitor/.test(q('#sp2V2 .sp2-ct-head').textContent),
        'a tank-monitor word is still over the column');
      must(head[2] === '', 'the level column carries a header word: "' + head[2] + '"');
      must(q('#sp2V2 .sp2-ct-head>span:nth-child(3)').getAttribute('aria-label'),
        'the level column is nameless to a screen reader');
      must(!q('#sp2V2 .sp2-ct .sp2-v2-tm'),
        'a tank monitor is still drawn in the compartment table');

      // every bar matches its own row's gallons, and takes the fuel's colour
      const rows = qa('#sp2V2 .sp2-ct-row');
      const cells = sp2Cells(k);
      must(rows.length === cells.length,
        rows.length + ' rows for ' + cells.length + ' compartments');
      rows.forEach((r, i) => {
        const c = cells[i];
        const pctT = r.querySelector('.sp2-ct-pct').textContent.trim();
        const bar = r.querySelector('.sp2-ct-bar i');
        if (!c.l.q) {
          must(pctT === '\u2014', 'an empty bay reads "' + pctT + '"');
          return;
        }
        const want = Math.round(c.l.q / c.cap * 100);
        must(pctT === want + '%',
          sp2CompName(c.u, c.i) + ' reads ' + pctT + ' but holds ' +
          c.l.q + ' of ' + c.cap + ' gal');
        must(parseFloat(bar.style.width) === want, 'the bar does not match the figure');
        must(bar.style.background && bar.style.background !== 'transparent',
          'a filled bay draws no bar');
        must(r.querySelector('.sp2-ct-f').getAttribute('title').indexOf(c.l.p) >= 0,
          'the level does not say what is in the bay');
      });
      await home();
    });

    // THE CARD STAYS WHITE (Pavan, 2026-12-21): picking one used to wash it
    // over in the table-header grey.
    await astep('an order card never turns grey', async () => {
      sp2VerPick('v3'); await settle(650);
      const c = q('#sp2Tl .sp2-card');
      must(c, 'no cards on the column');
      const plain = getComputedStyle(c).backgroundColor;
      sp2SelOrder = c.dataset.id; sp2Render(); await settle(500);
      const sel = q('#sp2Tl .sp2-card.sel');
      must(sel, 'picking an order marks no card');
      must(getComputedStyle(sel).backgroundColor === plain,
        'the picked card changed colour to ' + getComputedStyle(sel).backgroundColor);
      must(getComputedStyle(sel).boxShadow.indexOf('inset') >= 0,
        'the picked card is not ringed');
      // and the hover does something a card can be seen to do
      const hov = [...document.styleSheets].some(ss => {
        try {
          return [...ss.cssRules].some(r => r.selectorText &&
            /\[data-ver="v3"\] \.sp2-card:hover/.test(r.selectorText) &&
            /transform|box-shadow/.test(r.style.cssText));
        } catch (e) { return false; }
      });
      must(hov, 'the card has no hover of its own in V3');
      sp2SelOrder = null; sp2Render(); await settle(400);
      await home();
    });

    // A SECOND LOAD IS ASKED FOR, NOT ANNOUNCED (Pavan, 2026-12-21). It sends
    // the truck back to the rack mid-day, so the dispatcher agrees to it
    // first \u2014 once per truck per day if they say so.
    await astep('a second load is asked for before it is made', async () => {
      sp2VerPick('v3'); await settle(650);
      const key = o => o.prods.map(pr => pr.p).sort().join('|');
      const by = {};
      SP2_ORDERS.filter(o => !o.driver).forEach(o => { (by[key(o)] = by[key(o)] || []).push(o); });
      let pick = null;
      // A RIG WITH A DAY ALREADY ON IT CANNOT SHOW THIS. The pair was sized
      // against any rig's free gallons, and the first rig in the yard arrives
      // with four orders and four loads on it — so the "first" order landed
      // in a load that already existed, the toast read "Load 2 created"
      // before the step had dropped anything, and no question was asked
      // because none was owed. The case is a BARE rig taking its first order
      // and then one more than it can hold. (2026-12-22)
      Object.keys(SP2_DRIVERS).filter(k => {
        const r = sp2RigRoom(k);
        return r.free === r.cap && !SP2_ORDERS.some(o => o.driver === k);
      }).some(k => {
        const cap = sp2RigCap(k);
        return Object.keys(by).some(g => {
          const os = by[g];
          if (os.length < 2) return false;
          if (!os[0].prods.every(pr => sp2RigPlumbed(k, pr.p))) return false;
          for (let i = 0; i < os.length; i++) for (let j = i + 1; j < os.length; j++)
            if (sp2Gal(os[i]) <= cap && sp2Gal(os[i]) + sp2Gal(os[j]) > cap) {
              pick = { k, a:os[i].id, b:os[j].id }; return true;
            }
          return false;
        });
      });
      must(pick, 'no rig and pair of orders would make a second load');
      // A DROP IS A DRAG THAT LANDED, and the ids ride on sp2Drag, not on the
      // event (sp2DragGo puts them there). Handing sp2Drop a shim whose
      // dataTransfer answers with an id dropped NOTHING: the rig was still
      // empty when the second order arrived, it fitted, and the planner was
      // right not to ask. The step was reading its own stale shim as a
      // missing question. (2026-12-22)
      delete sp2MultiOk[pick.k];
      sp2Driver = pick.k; sp2Render(); await settle(650);
      const first = SP2_ORDERS.filter(o => o.id === pick.a)[0];
      dragOnto([pick.a], pick.k); await settle(750);
      if (q('#sp2CfmScrim.on')) { q('#sp2CfmOk').click(); await settle(400); }
      must(first.driver === pick.k,
        pick.a + ' never went on, so nothing needs a second load');

      // \u2500\u2500 it asks \u2500\u2500
      dragOnto([pick.b], pick.k); await settle(420);
      must(q('#sp2CfmScrim').classList.contains('on'), 'it did not ask');
      must(q('#sp2CfmT').textContent === 'Second load order',
        'the head does not name the load \u2014 "' + q('#sp2CfmT').textContent + '"');
      const body = q('#sp2CfmP').textContent;
      must(body.indexOf(SP2_DRIVERS[pick.k].truck) >= 0 && body.indexOf(pick.b) >= 0,
        'the question does not say which truck and which order it is about');
      must(/back to the rack/.test(body),
        'the question does not say what a new load actually costs');
      const keys = qa('#sp2CfmParts dt').map(x => x.textContent);
      must(keys.join('|') === 'Rides|Ship-to|Gallons',
        'the facts are not Rides \u00b7 Ship-to \u00b7 Gallons \u2014 ' + keys.join('|'));
      must(q('#sp2CfmOk').textContent === 'Yes, create load',
        'the way through is not named for what it does');
      must(q('#sp2CfmNo').textContent === 'No', 'the way out is not "No"');
      must(q('#sp2CfmAsk').classList.contains('on'), 'the standing answer is not offered');
      must(/Accept additional loads for /.test(q('#sp2CfmAskT').textContent),
        'the tick does not say what it accepts');
      must(q('#sp2CfmAskBox').checked === false, 'the tick starts set');

      // \u2500\u2500 saying no leaves the order where it was \u2500\u2500
      q('#sp2CfmNo').click(); await settle(400);
      const ob = SP2_ORDERS.filter(x => x.id === pick.b)[0];
      must(!ob.driver, 'the order went on the truck after "No"');
      must(sp2Loads(pick.k).n === 1, 'a load was made after "No"');
      must(q('#sp2Toast').classList.contains('t-mute'),
        'saying no is reported as something other than a no-op');

      // \u2500\u2500 saying yes, with the tick \u2500\u2500
      await settle(700);
      dragOnto([pick.b], pick.k); await settle(420);
      q('#sp2CfmAskBox').checked = true;
      q('#sp2CfmOk').click(); await settle(1500);
      must(sp2Loads(pick.k).n === 2, 'yes did not make the load');
      must(sp2MultiOk[pick.k] === true, 'the tick was not taken');
      must(/^Load 2 created/.test(q('#sp2Toast').textContent),
        'the receipt does not say the load was made \u2014 "' + q('#sp2Toast').textContent + '"');

      // \u2500\u2500 and it does not ask that truck again today \u2500\u2500
      const spare = SP2_ORDERS.filter(x => !x.driver)[0];
      await putOn(pick.k, spare); await settle(450);
      must(!q('#sp2CfmScrim').classList.contains('on'),
        'it asked again after the tick was set');
      must(spare.driver === pick.k, 'the order did not go on once it was cleared');
      sp2MultiOk[pick.k] = false;
      await home();
    });

    // FIVE KINDS OF NEWS, FIVE COLOURS (Pavan, 2026-12-21): red refused,
    // yellow done-but-mind-this, green done, black a plain statement, grey
    // nothing happened. The status colours flip with the theme, and the
    // words on them flip too.
    await astep('a toast is coloured by what it says', async () => {
      const t = q('#sp2Toast');
      const lum = c => {
        const [r, g, b] = c.match(/\d+/g).map(Number).map(x => {
          const u = x / 255;
          return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const kinds = [[undefined, 'black'], ['bad', 'red'], ['warn', 'yellow'],
                     ['ok', 'green'], ['mute', 'grey']];
      for (const theme of ['light', 'dark']) {
        if (theme === 'dark') { sp2ThemeFlip(); await settle(600); }
        const seen = {};
        for (const [kind, name] of kinds) {
          sp2Toast('Sample ' + name, kind);
          await settle(160);
          const cs = getComputedStyle(t);
          must(cs.display !== 'none', theme + ': the ' + name + ' toast does not show');
          must(t.className === (kind ? 't-' + kind : ''),
            theme + ': the ' + name + ' toast carries "' + t.className + '"');
          const bg = cs.backgroundColor;
          must(!seen[bg], theme + ': ' + name + ' is the same colour as another kind');
          seen[bg] = name;
          const rgb = bg.match(/\d+/g).map(Number);
          if (name === 'red') must(rgb[0] > rgb[1] + 40 && rgb[0] > rgb[2] + 40,
            theme + ': red is ' + bg);
          if (name === 'green') must(rgb[1] > rgb[0] + 30 && rgb[1] > rgb[2] + 30,
            theme + ': green is ' + bg);
          if (name === 'yellow') must(rgb[0] > rgb[2] + 60 && rgb[1] > rgb[2] + 30,
            theme + ': yellow is ' + bg);
          if (name === 'grey') must(Math.max(rgb[0], rgb[1], rgb[2]) -
                                    Math.min(rgb[0], rgb[1], rgb[2]) < 40,
            theme + ': grey has a hue in it \u2014 ' + bg);
          // and the words can be read on it
          const lb = lum(bg), lf = lum(cs.color);
          const ratio = (Math.max(lb, lf) + 0.05) / (Math.min(lb, lf) + 0.05);
          must(ratio >= 4.5, theme + ': ' + name + ' reads at ' +
            ratio.toFixed(1) + ':1, under 4.5');
        }
      }
      sp2ThemeFlip(); await settle(600);

      // a two-line message gets two lines whatever colour it is
      sp2Toast('One\nTwo', 'ok'); await settle(160);
      must(t.classList.contains('multi'), 'a two-line toast is held on one line');
      sp2Toast('One line', 'ok'); await settle(160);
      must(!t.classList.contains('multi'), 'a one-line toast is set for two');
      t.style.display = 'none';
      await home();
    });

    // A SECOND LOAD, SAID IN TWO BEATS (Pavan, 2026-12-21). The unit rings
    // blue first; only once that is over does the mark where the run breaks
    // blink. V3 only \u2014 V1 and V2 are not being worked on.
    await astep('a new load rings the unit, then blinks its mark', async () => {
      sp2VerPick('v3'); await settle(700);

      // a rig and two orders of the same grades that together overflow it
      const key = o => o.prods.map(pr => pr.p).sort().join('|');
      const free = SP2_ORDERS.filter(o => !o.driver);
      const by = {};
      free.forEach(o => { (by[key(o)] = by[key(o)] || []).push(o); });
      let pick = null;
      // A RIG WITH A DAY ALREADY ON IT CANNOT SHOW THIS. The pair was sized
      // against any rig's free gallons, and the first rig in the yard arrives
      // with four orders and four loads on it — so the "first" order landed
      // in a load that already existed, the toast read "Load 2 created"
      // before the step had dropped anything, and no question was asked
      // because none was owed. The case is a BARE rig taking its first order
      // and then one more than it can hold. (2026-12-22)
      Object.keys(SP2_DRIVERS).filter(k => {
        const r = sp2RigRoom(k);
        return r.free === r.cap && !SP2_ORDERS.some(o => o.driver === k);
      }).some(k => {
        const cap = sp2RigCap(k);
        return Object.keys(by).some(g => {
          const os = by[g];
          if (os.length < 2) return false;
          if (!os[0].prods.every(pr => sp2RigPlumbed(k, pr.p))) return false;
          for (let i = 0; i < os.length; i++) for (let j = i + 1; j < os.length; j++)
            if (sp2Gal(os[i]) <= cap && sp2Gal(os[i]) + sp2Gal(os[j]) > cap) {
              pick = { k, a:os[i].id, b:os[j].id }; return true;
            }
          return false;
        });
      });
      must(pick, 'no rig and pair of orders in the day would make a second load');

      // A DROP IS A DRAG THAT LANDED, and the ids ride on sp2Drag, not on the
      // event (sp2DragGo puts them there). Handing sp2Drop a shim whose
      // dataTransfer answers with an id dropped NOTHING: the rig was still
      // empty when the second order arrived, it fitted, and the planner was
      // right not to ask. The step was reading its own stale shim as a
      // missing question. (2026-12-22)
      sp2Driver = pick.k; sp2Render(); await settle(700);
      dragOnto([pick.a], pick.k); await settle(900);
      if (q('#sp2CfmScrim.on')) { q('#sp2CfmOk').click(); await settle(400); }
      must(sp2Loads(pick.k).n === 1, 'the first order did not simply ride load 1');

      // It asks first now, so the beats only start once it is agreed to.
      sp2MultiOk[pick.k] = false;
      delete sp2MultiOk[pick.k];
      dragOnto([pick.b], pick.k);
      await settle(350);
      must(q('#sp2CfmScrim').classList.contains('on'),
        'a second load was made without asking');
      q('#sp2CfmOk').click();
      await hold(320);                     // beat one is on a timer, not a transition
      const ring = q('.sp2-ld-ring');
      must(ring, 'the unit did not ring when the second load was made');
      must(ring.classList.contains('sp2-ln-day'),
        'the ring is not on the unit, it is on .' + String(ring.className).split(' ')[0]);
      const col = getComputedStyle(ring).outlineColor;
      const rgb = col.match(/\d+/g).map(Number);
      must(rgb[2] > rgb[0] + 40 && rgb[2] > rgb[1] + 40,
        'the ring is not blue \u2014 ' + col);
      must(parseFloat(getComputedStyle(ring).outlineWidth) >= 1.5, 'the ring is too fine to see');
      must(!q('.sp2-ld-blink'), 'the mark is blinking while the unit is still ringing');

      // \u2500\u2500 and only then, beat two \u2500\u2500
      await hold(700);                     // the ring holds for 0.9s by design
      must(!q('.sp2-ld-ring'), 'the ring is still up after its 0.9s');
      must(sp2Loads(pick.k).n === 2, 'the second order did not make a second load');
      const mk = q('.sp2-ld-blink');
      must(mk, 'the mark did not blink once the ring was done');
      must(mk.classList.contains('sp2-rt-load'),
        'what blinked is not the load mark');
      must(mk.dataset.ld === '2', 'the mark that blinked is load ' + mk.dataset.ld + ', not load 2');
      const an = getComputedStyle(mk);
      must(parseFloat(an.animationIterationCount) >= 2 && parseFloat(an.animationIterationCount) <= 5,
        'the mark blinks ' + an.animationIterationCount + ' times, not a few');

      // and it ends: neither beat is left on the screen
      await hold(1500);                    // and the blink runs itself out
      must(!q('.sp2-ld-ring') && !q('.sp2-ld-blink'), 'a beat was left running');

      // the other versions are not given this
      // The beats fire where the load is actually CUT, which since the
      // dialog went in is sp2NewLoadGo — sp2NewLoad only asks the question.
      must(/sp2Ver === 'v3'/.test(String(sp2NewLoad)) ||
           /sp2Ver === 'v3'/.test(String(sp2NewLoadGo)),
        'the two beats are not held to V3');

      // AND THE VERSION STICKS (Pavan, 2026-12-21): reloading used to drop
      // whoever was on V3 back onto V1. In a file that holds ONE version
      // there is nothing to remember — it opens on that version whatever is
      // stored — so the question only arises where a switch exists.
      if (HAS.length > 1)
        must(sessionStorage.getItem('sp2Ver') === sp2Ver,
          'the version being worked on is not remembered — a reload would lose it');
      await home();
    });

    // TWO CARD DESIGNS INSIDE V3 (Pavan, 2026-12-21), to try against each
    // other. Design 2 leads with the order number and its state, then where
    // and when, then the whole delivery as a table with the gallons due into
    // each tank correctable in place.
    await astep('V3 offers a second order card, and it holds the tank table', async () => {
      sp2VerPick('v3'); await settle(700);
      // ONE ICON, TWO GROUPS (Pavan, 2026-12-24). The timeline's direction
      // and how much a card says were four loose buttons; they are one
      // question now, asked once, with a named pick-one group each.
      const sw = q('#sp2ViewPop');
      must(sw, 'there is no view menu');
      must(getComputedStyle(sw).display === 'none', 'the view menu is open before it is asked for');
      q('#sp2ViewBtn').click(); await settle(400);
      must(getComputedStyle(sw).display !== 'none', 'the view menu did not open');
      must(qa('#sp2ViewPop [data-v]').length === 2, 'the menu does not offer two timelines');
      must(qa('#sp2ViewPop [data-cd]').length === 2, 'the menu does not offer two card designs');
      const heads = qa('#sp2ViewPop .sp2-fltpop-h').map(e => e.textContent.trim());
      must(heads.length === 2, 'the menu has ' + heads.length + ' groups, not 2');
      must(/timeline/i.test(heads[0]) && /card/i.test(heads[1]),
        'the groups are not timeline then cards: ' + heads.join(' / '));
      must(qa('#sp2ViewPop .sp2-fltrow').every(b => b.querySelector('.sp2-tick')),
        'a row in the view menu has no tick');
      // A TICK IS A TICK, NOT ITS ESCAPE (2026-12-24). The menu shipped with
      // the four ticks written as the six characters \\u2713, which overflowed
      // the 14px tick box and ran under every label. The page says what it
      // means or it says nothing: no escape sequence survives to the screen,
      // here or anywhere else.
      const esc = (document.body.innerText.match(/\\u[0-9a-fA-F]{4}/g) || []);
      must(!esc.length, 'an escape sequence is being drawn as text: ' + esc.slice(0, 3).join(' '));
      qa('#sp2ViewPop .sp2-fltrow').forEach(b => {
        const t = b.querySelector('.sp2-tick').getBoundingClientRect();
        must(Math.round(t.width) <= 16,
          'the tick is ' + Math.round(t.width) + 'px wide and will run under the label');
      });
      // nothing in the menu overlaps or spills out of it
      const pr = q('#sp2ViewPop').getBoundingClientRect();
      const ks = [...q('#sp2ViewPop').children].map(e => e.getBoundingClientRect());
      must(!ks.filter((r, i) => i && r.top < ks[i - 1].bottom - 0.5).length,
        'two rows of the view menu overlap');
      must(!qa('#sp2ViewPop *').filter(e => {
        const r = e.getBoundingClientRect();
        return r.width && (r.right > pr.right + 0.5 || r.left < pr.left - 0.5);
      }).length, 'something in the view menu spills out of it');
      must(pr.left >= 0 && pr.top >= 0 && pr.right <= innerWidth && pr.bottom <= innerHeight,
        'the view menu hangs off the screen');
      // exactly one picked in each group
      must(qa('#sp2ViewPop [data-v].on').length === 1, 'the timeline group is not a pick-one');
      must(qa('#sp2ViewPop [data-cd].on').length === 1, 'the card group is not a pick-one');
      // and the four loose buttons are gone for good
      must(!qa('.sp2-vsw, .sp2-cdn, #sp2CardSw').length,
        'the old four-button view switch is still on the header');
      q('#sp2ViewBtn').click(); await settle(300);
      must(getComputedStyle(sw).display === 'none', 'the view menu did not close again');

      sp2SetCard('c2'); await settle(700);
      must(q('#sp2Body').dataset.card === 'c2', 'the body is not reading as design 2');
      const cards = qa('#sp2Tl .sp2-card');
      must(cards.length && qa('#sp2Tl .sp2-cd2').length === cards.length,
        'some cards are still design 1');
      const c = q('#sp2Tl .sp2-cd2');
      const o = SP2_ORDERS.filter(x => x.id === c.dataset.id)[0];
      const by = e => c.querySelector(e).getBoundingClientRect();

      // the order number holds the left end, the state the right, menu after
      must(by('.sp2-c3-id').left < by('.sp2-c3-state').left,
        'the order number is not to the left of its state');
      must(by('.sp2-c3-state').right < by('.sp2-cd2-head .sp2-dots').left + 1,
        'the menu is not after the state');
      must(by('.sp2-c3-id').top < by('.sp2-c3-where').top,
        'the order number is not above the ship-to');
      must(by('.sp2-c3-where').bottom <= by('.sp2-c3-time').top + 1,
        'the window is not under the ship-to');
      must(by('.sp2-c3-time').bottom <= by('.sp2-ot').top + 1,
        'the table is not under the window');
      // design 2 carries no chips and no total: the table says all of it
      must(!c.querySelector('.sp2-pq'), 'design 2 is still drawing product chips');
      must(!c.querySelector('.sp2-c3-tot'), 'design 2 is still drawing the total');

      const head = qa('#sp2Tl .sp2-cd2 .sp2-lt-head>span').slice(0, 4).map(x => x.textContent);
      must(head.join('|') === 'Asset|Product|Tank level|Requested',
        'the card table is not Asset \u00b7 Product \u00b7 Tank level \u00b7 Requested \u2014 ' +
          head.join('|'));
      const rows = c.querySelectorAll('.sp2-lt-row');
      must(rows.length === sp2AssetLines(o).length,
        'the card table does not draw a row a drop');
      must(c.querySelectorAll('.sp2-ot-q input').length === rows.length,
        'not every row\u2019s gallons can be corrected');
      must(c.querySelector('.sp2-ot-u'), 'the gallons cell does not carry its unit');

      // nothing in any of those tables is cut
      qa('#sp2Tl .sp2-cd2 .sp2-lt-c').forEach(x =>
        must(x.scrollWidth <= x.clientWidth + 1,
          'a card-table cell is cut \u2014 "' + x.textContent.trim().slice(0, 26) + '"'));
      qa('#sp2Tl .sp2-cd2 .sp2-lt-p').forEach(x =>
        must(x.getAttribute('title'), 'a cut product name does not carry its full name'));

      // AND THE EDIT STICKS, and the product it belongs to follows it
      const id = c.dataset.id;
      const before = sp2AssetLines(o).map(d => d.q);
      const pr0 = sp2AssetLines(o)[0].p;
      const want = before[0] + 300;
      const inp = c.querySelector('.sp2-ot-q input');
      inp.value = String(want);
      inp.dispatchEvent(new Event('change', { bubbles:true }));
      await settle(500);
      const after = sp2AssetLines(o);
      must(after[0].q === want,
        'the corrected gallons did not stick \u2014 ' + after[0].q + ', not ' + want);
      after.forEach((d, i) => { if (i) must(d.q === before[i],
        'correcting one tank moved another'); });
      let sum = 0;
      after.forEach(d => { if (d.p === pr0) sum += d.q; });
      must(o.prods.filter(x => x.p === pr0)[0].q === sum,
        pr0 + ' does not add up to its tanks after the correction');
      must(sp2Gal(o) === after.reduce((a, d) => a + d.q, 0),
        'the order no longer adds up to its drops');
      // put it back
      const inp2 = q('#sp2Tl .sp2-card[data-id="' + id + '"] .sp2-ot-q input');
      inp2.value = String(before[0]);
      inp2.dispatchEvent(new Event('change', { bubbles:true }));
      await settle(400);

      sp2SetCard('c1'); await settle(600);
      must(q('#sp2Body').dataset.card === 'c1', 'the switch does not go back to design 1');
      must(!qa('#sp2Tl .sp2-cd2').length, 'design 2 cards are still on the column');

      // picking from the menu closes it, the way every other pick-one does
      q('#sp2ViewBtn').click(); await settle(400);
      q('#sp2ViewPop [data-cd="c2"]').click(); await settle(600);
      must(getComputedStyle(q('#sp2ViewPop')).display === 'none',
        'the view menu stayed open after a card design was picked');
      must(q('#sp2Body').dataset.card === 'c2', 'picking from the menu did not change the card');
      must(q('#sp2ViewPop [data-cd="c2"]').classList.contains('on') &&
           !q('#sp2ViewPop [data-cd="c1"]').classList.contains('on'),
        'the tick did not move with the pick');
      q('#sp2ViewBtn').click(); await settle(400);
      q('#sp2ViewPop [data-cd="c1"]').click(); await settle(600);
      must(q('#sp2Body').dataset.card === 'c1', 'the menu does not go back to design 1');
    });

    // THE SHIP-TO CARRIES ITS TANKS (Pavan, 2026-12-21). The card says what
    // was ORDERED; the yard may hold that in more than one tank. Hovering the
    // ship-to opens the drops: which tank, which product, how much, and what
    // the monitor on it reads.
    await astep('the ship-to opens its tanks, drop by drop', async () => {
      sp2VerPick('v3'); await settle(700);
      const where = q('#sp2Tl .sp2-card.sp2-c3 .sp2-c3-where');
      must(where, 'no ship-to on a V3 card to hover');
      must(getComputedStyle(where).cursor === 'help',
        'the ship-to does not say it carries anything');

      // the data first: every drop adds back to what was ordered, and two
      // drops on one order never name the same tank
      let worst = null;
      SP2_ORDERS.forEach(o => {
        const as = sp2AssetLines(o);
        const sum = {}, seen = {};
        as.forEach(a => {
          sum[a.p] = (sum[a.p] || 0) + a.q;
          must(!seen[a.name], o.id + ': ' + a.name + ' takes two drops');
          seen[a.name] = 1;
        });
        o.prods.forEach(pr => must(sum[pr.p] === pr.q,
          o.id + ': ' + pr.p + ' breaks down to ' + sum[pr.p] + ', not ' + pr.q));
        if (!worst || as.length > worst.n) worst = { o:o, n:as.length };
      });
      must(worst.n > 1, 'no order on this day is delivered to more than one tank');

      // then the table it draws
      const pop = q('#sp2ShipPop');
      must(pop, 'there is no ship-to popover');
      sp2ShipPop(null, where, worst.o.id); await settle(250);
      must(pop.classList.contains('on'), 'the ship-to popover did not open');
      must(pop.querySelector('.sp2-pop-ttl').textContent === worst.o.ship,
        'the popover does not name the ship-to');
      const head = qa('#sp2ShipPop .sp2-lt-head>span').map(x => x.textContent);
      must(head.join('|') === 'Asset|Product|Requested|Tank monitor',
        'the breakdown is not Asset \u00b7 Product \u00b7 Requested \u00b7 Tank monitor \u2014 ' +
          head.join('|'));
      const rows = qa('#sp2ShipPop .sp2-lt-row');
      must(rows.length === worst.n,
        'the breakdown draws ' + rows.length + ' rows for ' + worst.n + ' drops');
      must(qa('#sp2ShipPop .sp2-v2-tm').length === worst.n,
        'not every drop says what its tank monitor reads');
      // a tank with no monitor says so rather than drawing an empty bar
      qa('#sp2ShipPop .sp2-v2-tm.none').forEach(m =>
        must(!m.querySelector('.sp2-v2-tm-b'),
          'a tank with no monitor still draws a level bar'));
      // nothing in it is cut, on any order
      SP2_ORDERS.forEach(o => {
        sp2ShipPop(null, where, o.id);
        qa('#sp2ShipPop .sp2-lt-c').forEach(c => {
          must(c.scrollWidth <= c.clientWidth + 1,
            o.id + ': a cell is cut \u2014 ' + c.textContent.trim().slice(0, 30));
          [].slice.call(c.children).forEach(k =>
            must(k.scrollWidth <= k.clientWidth + 1,
              o.id + ': ' + k.className + ' is cut \u2014 ' + k.textContent.trim().slice(0, 30)));
        });
        const b2 = q('#sp2ShipPop').getBoundingClientRect();
        must(b2.height <= innerHeight - 12,
          o.id + ': the breakdown is taller than the screen (' + Math.round(b2.height) + 'px)');
        must(b2.top >= 4 && b2.bottom <= innerHeight - 4,
          o.id + ': the breakdown hangs off the screen (top ' + Math.round(b2.top) +
            ', bottom ' + Math.round(b2.bottom) + ')');
      });
      sp2ShipPopHide(); await settle(150);
      must(!q('#sp2ShipPop').classList.contains('on'),
        'the ship-to popover stays open after the pointer leaves');
      sp2VerPick('v1'); await settle(600);
    });

    // A DROP THE RIG WILL NOT TAKE (Pavan, 2026-12-21). It used to leave the
    // order ON the truck with its tanks empty and say so in a toast — so the
    // screen showed a move that had not happened. Now the order stays in the
    // column, shakes there, and the toast says which of the two reasons it
    // was. Asked of all three versions, because all three drag the same way.
    await astep('a rig that cannot take an order sends it back, shaking', async () => {
      await resetDay();
      // A rig whose compartments are all spoken for, and an order for it.
      // It must also FIT the rig by gallons: an order past the room left is
      // not a refusal at all, it is the next load, and that is on purpose.
      let pair = null;
      allRigs().forEach(k => {
        if (pair) return;
        const room = sp2RigCap(k) - SP2_ORDERS
          .filter(o => o.driver === k)
          .reduce((a, o) => a + sp2Gal(o), 0);
        SP2_ORDERS.filter(o => !o.driver).forEach(o => {
          if (pair) return;
          if (sp2Gal(o) <= room &&
              o.prods.every(pr => !sp2RigPlumbed(k, pr.p)) && !sp2StopClash(k, o))
            pair = { id:o.id, k:k };
        });
      });
      must(pair, 'no rig on this day refuses an order, so the refusal is untested');

      for (const v of ['v1', 'v2', 'v3']) {
        sp2VerPick(v); await settle(600);
        sp2Driver = pair.k; sp2Render(); await settle(700);
        sp2Drag = [pair.id];
        sp2Drop({ preventDefault() {}, stopPropagation() {} }, 'auto', -1, pair.k);
        await settle(250);
        const o = SP2_ORDERS.filter(x => x.id === pair.id)[0];
        must(!o.driver, v + ': the refused order was left on the truck');
        must(!sp2OnRig(pair.k, pair.id), v + ': the refused order is in the tanks');
        const el = q('#sp2Tl [data-id="' + pair.id + '"]');
        must(el, v + ': the refused order is not back in the orders column');
        must(el.classList.contains('sp2-refused'), v + ': the refused order does not shake');
        // half a second of red outline, alongside the shake (Pavan, 2026-12-21)
        const cs = getComputedStyle(el);
        must(parseFloat(cs.outlineWidth) >= 1.5,
          v + ': the shaking order has no outline on it');
        must(/^rgb/.test(cs.outlineColor) && cs.outlineStyle === 'solid',
          v + ': the outline is not a solid colour');
        const rgb = cs.outlineColor.match(/\d+/g).map(Number);
        must(rgb[0] > 150 && rgb[0] > rgb[1] + 50 && rgb[0] > rgb[2] + 50,
          v + ': the outline is not red \u2014 ' + cs.outlineColor);
        must(/^0?\.5s$|^500ms$/.test(cs.animationDuration),
          v + ': the shake is not half a second \u2014 ' + cs.animationDuration);
        // WHAT WENT WRONG, THEN WHAT THAT MEANS (Pavan, 2026-12-21). A head
        // of a few words names the problem; one sentence under it says what
        // it means for this truck and this order, and the way out.
        const tz = q('#sp2Toast');
        const hd = tz.querySelector('.sp2-toast-h');
        must(hd, v + ': the refusal has no head line');
        must(hd.textContent.split(/\s+/).length <= 5,
          v + ': the head is a sentence, not a label — "' + hd.textContent + '"');
        must(getComputedStyle(hd).display === 'block',
          v + ': the head is not on a line of its own');
        must(parseInt(getComputedStyle(hd).fontWeight, 10) >
             parseInt(getComputedStyle(tz).fontWeight, 10),
          v + ': the head is not set apart from the sentence under it');
        const t = tz.textContent.slice(hd.textContent.length);
        must(/[.]$/.test(t.trim()), v + ': the sentence does not end as one');
        must(new RegExp(pair.id).test(t), v + ': the sentence does not name the order');
        must(t.indexOf(SP2_DRIVERS[pair.k].truck) >= 0,
          v + ': the sentence does not name the truck');
        must(t.indexOf('cannot go on') < 0,
          v + ': the toast still restates what the screen just showed');
        must(t.length <= 180, v + ': the sentence runs to ' + t.length + ' characters');
        // THE COLOUR SAYS WHAT KIND OF NEWS IT IS (Pavan, 2026-12-21)
        must(tz.classList.contains('t-bad'), v + ': a refusal is not drawn red');
        const trgb = getComputedStyle(tz).backgroundColor.match(/\d+/g).map(Number);
        must(trgb[0] > trgb[1] + 40 && trgb[0] > trgb[2] + 40,
          v + ': the refusal toast is not red — ' + getComputedStyle(tz).backgroundColor);
        must(t.length <= 90, v + ': the toast is ' + t.length + ' characters');
        must(t.indexOf('\n') < 0, v + ': a refusal runs to two lines');
        must(!/\\u[0-9a-fA-F]{4}/.test(t), v + ': the toast has a raw escape in it');
        await settle(650);
        must(!q('.sp2-refused'), v + ': the shake and its outline never end');
        must(!parseFloat(getComputedStyle(el).outlineWidth) ||
             getComputedStyle(el).outlineStyle === 'none',
          v + ': the red outline is still on the card after the shake');
      }

      // and a drop that DOES work still works
      sp2VerPick('v1'); await settle(600);
      await resetDay();
      let good = null;
      allRigs().forEach(k => {
        if (good) return;
        SP2_ORDERS.filter(o => !o.driver).forEach(o => {
          if (good) return;
          if (sp2OrderFits(k, o) && !sp2StopClash(k, o) && sp2Gal(o) <= sp2RigCap(k))
            good = { id:o.id, k:k };
        });
      });
      must(good, 'no order on this day goes onto any rig');
      sp2Driver = good.k; sp2Render(); await settle(700);
      sp2Drag = [good.id];
      sp2Drop({ preventDefault() {}, stopPropagation() {} }, 'auto', -1, good.k);
      await settle(400);
      must(SP2_ORDERS.filter(x => x.id === good.id)[0].driver === good.k,
        'an order the rig CAN take no longer goes on');
      must(sp2OnRig(good.k, good.id), 'the order went on the rig but not into its tanks');
      must(!q('.sp2-refused'), 'a drop that worked shook the card anyway');
      await resetDay();
    });

    // THE COLOUR IS THE PRODUCT, in every version (Pavan, 2026-12-21). The
    // names were drawn over the compartment walls and over each other.
    await astep('no version names the fuels on the drawing', async () => {
      for (const v of ['v1', 'v2', 'v3']) {
        sp2VerPick(v); await settle(600);
        const k = allRigs().filter(x => SP2_DRIVERS[x].trailer)[0];
        sp2Driver = k; sp2Render(); await settle(800);
        must(!qa('.sp2-sv-p').length, v + ': the drawing still names the fuels');
        const svg = q('#sp2V2 .sp2-ln.on .sp2-rig svg') || q('#sp2V2 .sp2-ln.on svg.sp2-sv');
        must(svg, v + ': no drawing to look at');
        const txt = [].slice.call(svg.querySelectorAll('text'))
          .map(t => t.textContent.trim());
        must(txt.length, v + ': the drawing lost its compartment ids as well');
        must(txt.every(t => /^C\d+/.test(t)),
          v + ': the drawing says more than the compartment id — ' + txt.slice(0, 4).join(' | '));
      }
      sp2VerPick('v1'); await settle(600);
    });

    // THE SHIFT IS PART OF CHOOSING A DRIVER, and what is live is only live
    // today (Pavan, 2026-12-22).
    await astep('the driver dropdown says the shift, and whether it reaches the drops', async () => {
      sp2VerPick('v3'); await settle(600);
      // THE BOARD PLANS TOMORROW (e8534ca), so this asserted the opposite of
      // what the planner is for. What the step is really about is the shift
      // on the row, which is a roster fact and holds on any day.
      must(!sp2OnToday(), 'the board opened on today, not on the day it plans');
      const k = allRigs().filter(x => SP2_ORDERS.some(o => o.driver === x))[0];
      must(k, 'no rig in the day carries an order');
      sp2Driver = k; sp2Render(); await settle(700);

      const btn = q('.sp2-ln.on .sp2-v2-drv') || q('.sp2-ln.on .sp2-ln-assign');
      must(btn, 'the open rig has no way to change the driver');
      btn.click(); await settle(320);
      const rows = qa('#sp2TrlPop .sp2-dsel');
      must(rows.length > 3, 'the driver dropdown has ' + rows.length + ' rows');

      // the shift reads on the name's own line, with its hours
      rows.forEach(r => {
        const sh = r.querySelector('.sp2-dsel-sh');
        must(sh, 'a driver row does not say its shift');
        must(/\d\d:\d\d.\d\d:\d\d/.test(sh.textContent),
          'the shift on a driver row has no hours: ' + sh.textContent);
        const top = r.querySelector('.sp2-dsel-top');
        must(top && top.contains(sh) && top.contains(r.querySelector('.sp2-pop-item-id')),
          'the shift is not on the same line as the name');
      });

      // and what that shift does to the drops already on this truck
      const fits = rows.map(r => r.querySelector('.sp2-dsel-fit')).filter(Boolean);
      must(fits.length === rows.length,
        fits.length + ' of ' + rows.length + ' rows say what the shift covers');
      fits.forEach(f => must(/^Covers \d+ of \d+$/.test(f.textContent.trim()),
        'a coverage pill reads "' + f.textContent.trim() + '"'));
      must(fits.some(f => f.classList.contains('sp2-pill-ok')),
        'no driver in the fleet is offered as covering the run');
      must(qa('#sp2TrlPop .sp2-pill-bad').length || qa('#sp2TrlPop .sp2-pill-warn').length,
        'no driver is marked as missing any of the drops');
      // the colour follows the numbers, not the other way round
      fits.forEach(f => {
        const m = f.textContent.match(/Covers (\d+) of (\d+)/);
        const want = m[1] === m[2] ? 'sp2-pill-ok' : m[1] === '0' ? 'sp2-pill-bad' : 'sp2-pill-warn';
        must(f.classList.contains(want),
          f.textContent.trim() + ' is drawn as ' + f.className);
      });

      // WHERE A DRIVER IS IN THEIR DAY IS A READING OF THIS MINUTE, and the
      // board plans tomorrow, so no row should carry one. What every row does
      // carry is the truck and the shift, which are roster facts.
      must(!rows.some(r => /left|starts in/.test(r.querySelector('.sp2-pop-item-sub').textContent)),
        'a driver row reads the clock on a day that is not today');
      rows.forEach(r => must(/[A-Z]{2}-\d+/.test(r.querySelector('.sp2-pop-item-sub').textContent),
        'a driver row does not say which truck they are on'));
      q('#sp2TrlPop').classList.remove('on');

      // ON ANY OTHER DAY none of that is knowable, so none of it is said
      sp2Shift(1); await settle(600);
      must(!sp2OnToday(), 'stepping a day on still reads as today');
      must(!q('.sp2-ln.on .sp2-ln-left'),
        'the lane still reads how much of the shift is left on another day');
      // THE CLOCKS ARE NOT A READING OF THIS MINUTE (Pavan, 2026-12-24:
      // "regardless of when the board plans, the HOS works differently").
      // The daily three reset off the ten hours off duty before the shift;
      // the cycle carries, less the day that rolls off the eight-day window.
      // So the unit stands on any day — what changes is what it says.
      must(q('.sp2-ln.on .sp2-hv-card .sp2-hos'),
        'the hours card lost its clocks on a day that is not today');
      {
        const at = sp2HosAt(sp2Driver), raw = SP2_DRIVERS[sp2Driver].hos;
        ['brk', 'drv', 'shf'].forEach(c => must(at[c] === SP2_HOS_MAX[c],
          'the ' + SP2_HOS_NAME[c] + ' clock does not reset overnight'));
        must(at.cyc === Math.min(SP2_HOS_MAX.cyc, raw.cyc + (raw.back || 0)),
          'the cycle does not carry, less the day that rolls off');
        must(at.cyc <= SP2_HOS_MAX.cyc, 'the cycle came back past the seventy');
      }
      must(!q('.sp2-ln.on .sp2-shift-now'),
        'the shift still draws a now marker on a day that has no now');
      // THE SHIFT MOVED ONTO THE DRIVER (3622669, Pavan: "on hover of the
      // driver, we will show the HOS unit with view details as an option").
      // sp2ShiftBlock is off the V3 rail; the shift strip rides the hours
      // card, where the driver is, so that is where it is read.
      must(q('.sp2-ln.on .sp2-hv-drv .sp2-shift'),
        'the driver stopped saying the shift as well');
      must(/\d{1,2}:\d\d\u2013\d{1,2}:\d\d/.test(
          q('.sp2-ln.on .sp2-hv-drv .sp2-shift').textContent),
        'the shift on the driver gives no hours');
      const b2 = q('.sp2-ln.on .sp2-v2-drv') || q('.sp2-ln.on .sp2-ln-assign');
      b2.click(); await settle(320);
      const subs = qa('#sp2TrlPop .sp2-dsel .sp2-pop-item-sub').map(e => e.textContent);
      must(subs.length, 'the driver dropdown emptied on another day');
      must(!subs.some(t => /left|starts in|Driving|On duty|Off duty/.test(t)),
        'a driver row still reads live on another day: ' + subs.filter(t => /left|starts in|Driving|On duty|Off duty/.test(t))[0]);
      must(qa('#sp2TrlPop .sp2-dsel-sh').length === subs.length,
        'the shift left the dropdown on another day');
      q('#sp2TrlPop').classList.remove('on');
      sp2Today(); await settle(600);
      // THE BUTTON GOES BACK TO THE DAY THE BOARD PLANS, and that day is
      // tomorrow (e8534ca). It is the way out of whatever date was stepped
      // to, not a way to look at this morning.
      must(document.getElementById('sp2Date').value === sp2Fmt(sp2Tomorrow()),
        'Today did not come back to the day the board plans');
      must(!sp2OnToday(), 'Today landed the board on today');
    });

    // A SHIFT THAT CANNOT REACH THE DROP IS ASKED ABOUT AT THE DROP (Pavan,
    // 2026-12-23: "it should happen at the order level. When I'm trying to
    // pull the order, that's when I should get this alert"). It used to be a
    // banner over the rig, said on every render about a decision already
    // taken — a complaint rather than a question, and one that could never
    // name which drop had caused it. The shift does not stop the delivery; it
    // says the promise will be missed, and whether that is acceptable is the
    // dispatcher's call. So it is asked once, at the one moment they can
    // still make it, and it takes yes for an answer.
    await astep('a drop outside the driver\'s shift is asked, not refused', async () => {
      sp2VerPick('v3'); await settle(600);
      // a bare rig, so nothing about bays or gallons can stand in for the
      // answer: whatever stops this drop is the shift and only the shift
      sp2VrPick('vAvail'); await settle(600);
      const k = sp2OpenRig(); sp2PickDriver(k); await settle(700);
      const d = SP2_DRIVERS[k];
      must(d.name, 'the rig the planner opened on carries no driver');
      const fits = o => !o.driver && o.prods.every(pr => sp2RigPlumbed(k, pr.p)) &&
        sp2Gal(o) <= sp2RigRoom(k).free && !sp2StopClash(k, o);
      const late = SP2_ORDERS.filter(o => fits(o) && sp2WinClash(o, k))[0];
      const ontime = SP2_ORDERS.filter(o => fits(o) && !sp2WinClash(o, k))[0];
      must(late, 'the day holds no order outside ' + d.name + '\u2019s shift to try');
      const drop = id => {
        sp2Drag = [id];
        sp2Drop({ preventDefault() {}, stopPropagation() {} }, 'auto', -1, k);
      };

      // THE RIG NO LONGER CARRIES THE COMPLAINT
      must(!q('.sp2-ln.on .sp2-bn.ln'),
        'the rig still cries shift clash after the fact');

      // ASKED, with the shift and the window both on the card, since the
      // question is exactly how the two fail to meet
      drop(late.id); await settle(500);
      must(q('#sp2CfmScrim.on'), late.id + ' went on without a word about the shift');
      const t = q('#sp2CfmT').textContent + ' ' + q('#sp2CfmP').textContent;
      must(t.indexOf(d.name.split(' ')[0]) > -1, 'the question does not name the driver');
      must(/not be delivered on time/.test(t), 'the question does not say what it costs');
      const rows = qa('#sp2CfmParts .sp2-cfm-pt').map(e => e.textContent.replace(/\s+/g, ' '));
      must(rows.length >= 2, 'the question shows neither the shift nor the drop');
      must(rows[0].indexOf(sp2ShiftLabel(d.shift)) > -1,
        'the question does not say the hours the driver works');
      must(rows.some(r => r.indexOf(late.id) > -1), 'the question does not name the order');

      // NO IS NO: the order stays where it was, untouched
      q('#sp2CfmNo').click(); await settle(500);
      must(!q('#sp2CfmScrim.on'), 'the question stayed open after it was answered');
      must(!late.driver, late.id + ' went on the rig although the answer was no');

      // AND YES IS YES: it goes on, and is not asked about a second time
      drop(late.id); await settle(500);
      must(q('#sp2CfmScrim.on'), 'the second attempt was not asked about');
      q('#sp2CfmOk').click(); await settle(800);
      must(late.driver === k, late.id + ' did not go on after the answer was yes');
      must(sp2OnRig(k, late.id), late.id + ' went on the rig but into no tank');
      drop(late.id); await settle(500);
      must(!q('#sp2CfmScrim.on'),
        'a drop already on the rig is asked about again, as if it were new');

      // an order the shift covers is never asked about at all
      if (ontime) {
        drop(ontime.id); await settle(600);
        if (q('#sp2CfmScrim.on')) {
          const why = q('#sp2CfmT').textContent;
          must(!/shift/i.test(why),
            'an order inside the shift was questioned about the shift: ' + why);
          q('#sp2CfmNo').click(); await settle(300);
        }
      }
      await home();
    });

    // THE FOUR VALIDATIONS (Pavan, 2026-12-22): time, the truck, the ground,
    // the gallons — in that order, and nothing else re-orders the column.
    await astep('the column is ordered by time, the truck, the ground and the gallons', async () => {
      // sp2PrevLeg measures from the last stop ON THE RIG, so a rig left
      // loaded by an earlier step is measured against one chain while the
      // column was ranked against another, and the two disagree over
      // distances neither got wrong.
      await resetDay(); await settle(400);
      sp2VerPick('v3'); await settle(600);
      // A BARE RIG, because that is what the four passes are about. On a rig
      // already carrying, "nearest to where the run has reached" is measured
      // from its last stop — and that stop moves as the column is read, so
      // the distances the step measures are not the distances the column was
      // ranked on. Eight restarts in one band was that, not a ranking fault.
      const k = allRigs().filter(x => SP2_DRIVERS[x].name &&
        !SP2_ORDERS.some(o => o.driver === x) && sp2RigRoom(x).used === 0)[0];
      must(k, 'no bare rig in the day to read the column against');
      sp2LaneClick(k); await settle(800);
      must(sp2Sort === 'time', 'V3 is in a sort of its own: ' + sp2Sort);

      // WHILE A RIG CARD OPENS, THE COLUMN HOLDS ITS OLD ORDER so the cards
      // have somewhere to move from (sp2HeldIds). Read during that hold and
      // the list is the order from BEFORE this rig was chosen, while
      // sp2PrevLeg answers for the rig chosen now: two true answers to two
      // different questions, reported as a column out of order.
      for (let w = 0; w < 30 && sp2HeldIds; w++) await settle(120);
      must(!sp2HeldIds, 'the column never let go of its previous order');
      sp2Render(); await settle(300);

      const list = sp2Visible().filter(o => !o.driver);
      must(list.length > 8, 'only ' + list.length + ' unassigned orders to read an order off');
      const free = sp2RigRoom(k).free;
      // VALIDATION 2 IS THE WHOLE TRUCK QUESTION, not the placard alone: an
      // order is good for this rig if the rig is plumbed for every grade on
      // it AND it fits one load. A 4,800 gal drop a bobtail is placarded for
      // still cannot ride a 2,800 gal bobtail, so it sinks with the ones the
      // truck may not carry. Splitting the column on the placard alone put
      // those drops in the near-first half and read every genuinely nearer
      // card under them as out of order. (2026-12-22)
      // WHERE THE SPLIT FALLS IS THE PLANNER'S CALL. This worked it out as
      // "plumbed for it, and it fits one whole load", which is right for a
      // bare rig — and wrong for one already carrying, where the planner
      // measures against the room that is LEFT. The step then drew the line
      // in a different place from the column and read one ascending run as
      // two out of order. So: the rule is that each time band holds at most
      // two runs, each nearest-first, with the ones this truck can take
      // leading. Where the second run starts is read off the column.
      const cap = sp2RigCap(k);
      const ranks = o => sp2OrderFits(k, o) && sp2Gal(o) <= cap;

      // 1 · time, and time never goes backwards
      for (let i = 1; i < list.length; i++)
        must(list[i].t >= list[i - 1].t,
          'the column runs ' + sp2Hhmm(list[i - 1].t) + ' then ' + sp2Hhmm(list[i].t));

      const runs = {};
      list.forEach(o => { (runs[o.t] = runs[o.t] || []).push(o); });
      must(Object.keys(runs).some(t => runs[t].length > 2),
        'no minute in the day carries a run worth ranking');
      Object.keys(runs).forEach(t => {
        const r = runs[t], when = 'at ' + sp2Hhmm(+t) + ': ';
        // 2 · what this truck may carry leads what it may not
        let bad = false;
        r.forEach(o => {
          if (!ranks(o)) bad = true;
          else must(!bad, when + 'an order this truck can run sits under one it cannot');
        });
        // A BAND HOLDS AS MANY RUNS AS THE COLUMN GIVES IT. This assumed
        // two, what the truck can take and what it cannot \u2014 but the column
        // files three since caafaab: fully compatible, partly incompatible,
        // and incompatible, each its own run, each nearest-first. Cutting at
        // the first restart called the second restart an error. So: cut at
        // EVERY restart, and ask of each run only that it climbs.
        const runsIn = [[]];
        r.forEach((o, i) => {
          if (i && sp2PrevLeg(k, o).mi < sp2PrevLeg(k, r[i - 1]).mi - 1e-9) runsIn.push([]);
          runsIn[runsIn.length - 1].push(o);
        });
        must(runsIn.length <= 3, when + 'the column restarts ' + (runsIn.length - 1) +
          ' times in one band, and it files three groups at most');
        // and the runs go in order: what the truck can take leads
        for (let i = 1; i < runsIn.length; i++)
          must(!(runsIn[i].every(o => ranks(o)) && runsIn[i - 1].some(o => !ranks(o))),
            when + 'a run this truck can take sits under one it cannot');
        runsIn.forEach(part => {
          for (let i = 1; i < part.length; i++) {
            const a = sp2PrevLeg(k, part[i - 1]).mi, b = sp2PrevLeg(k, part[i]).mi;
            // 3 · nearest to where the run has reached
            must(b >= a - 1e-9, when + part[i].ship + ' at ' + b.toFixed(1) +
              ' mi is listed under ' + part[i - 1].ship + ' at ' + a.toFixed(1) + ' mi');
            if (Math.abs(b - a) >= 1e-9) continue;
            // 4 · then the gallons: fullest first, and past the room last
            const oa = sp2Gal(part[i - 1]) > free, ob = sp2Gal(part[i]) > free;
            must(!(oa && !ob), when + 'an order past the room left leads one that fits');
            if (oa === ob) must(sp2Gal(part[i]) <= sp2Gal(part[i - 1]),
              when + 'two equally near orders are not fullest first');
          }
        });
      });
    });

    await astep('each time set opens its own band, and the incompatible ones start again', async () => {
      sp2VerPick('v3'); await settle(600);
      const box = e => e.getBoundingClientRect();
      const k = allRigs().filter(x => SP2_DRIVERS[x].name)[0];
      sp2LaneClick(k); await settle(800);

      const bands = qa('#sp2Tl .sp2-vseq');
      must(bands.length > 2, 'the column carries ' + bands.length + ' time bands');
      must(/^Order by time sequence$/i.test(bands[0].textContent.trim()),
        'the first band reads "' + bands[0].textContent.trim() + '"');
      must(bands.some(b => /Next set of orders by time sequence/i.test(b.textContent)),
        'no band says the next set of orders');

      // a timeline of their own for each way an order can stand to the rig
      // (Pavan, 2026-12-23: compatible, partially incompatible, incompatible)
      const groups = qa('#sp2Tl .sp2-vt-g');
      const wantG = sp2PoolGroups(sp2Driver,
        SP2_ORDERS.filter(o => !o.driver)).length;
      must(groups.length === wantG,
        'the column draws ' + groups.length + ' timelines, not ' + wantG);
      must(q('#sp2Tl .sp2-incmp'), 'the incompatible head is gone');
      must(!q('#sp2Tl .sp2-vt > .sp2-vt-rail'),
        'one rail still runs across both groups');
      groups.forEach((g, i) => {
        const ts = {};
        [].slice.call(g.querySelectorAll('.sp2-vrow .sp2-vtime'))
          .forEach(e => { ts[e.textContent.trim()] = 1; });
        const nb = g.querySelectorAll('.sp2-vseq').length;
        must(nb === Object.keys(ts).length,
          'group ' + (i + 1) + ' has ' + nb + ' bands for ' + Object.keys(ts).length + ' times');
        must(/Order by time sequence/i.test(g.querySelector('.sp2-vseq').textContent),
          'group ' + (i + 1) + ' does not open with the first band');
        must(g.querySelector('.sp2-vt-g-rail'), 'group ' + (i + 1) + ' has no rail of its own');
      });
      const r1 = box(groups[0].querySelector('.sp2-vt-g-rail'));
      const r2 = box(groups[1].querySelector('.sp2-vt-g-rail'));
      must(r2.top > r1.bottom, 'the two timelines run as one unbroken line');
      must(Math.abs(r1.left - r2.left) < 2, 'the two timelines are not in the same column');
      // the band breaks the rail where a new time starts
      const bb = box(bands[0]);
      must(bb.left < r1.left && bb.right > r1.left,
        'the time band does not cross the rail it is meant to break');
    });

    await astep('every card says the leg into it', async () => {
      sp2VerPick('v3'); await settle(600);
      const k = allRigs().filter(x => SP2_ORDERS.filter(o => o.driver === x).length > 1)[0];
      must(k, 'no rig in the day carries two orders');
      sp2LaneClick(k); await settle(800);

      const lines = qa('#sp2Tl .sp2-near'), cards = qa('#sp2Tl .sp2-vrow');
      must(cards.length, 'the column drew no cards');
      must(lines.length === cards.length,
        lines.length + ' of ' + cards.length + ' cards say how far the drop is');
      lines.forEach(e => must(/^[\d.]+ mi from .+/.test(e.textContent.replace(/\s+/g, ' ').trim()),
        'a leg reads "' + e.textContent.trim() + '"'));

      const rs = sp2Route(k);
      must(rs.length > 1, 'the open rig has too few stops to read a leg off');
      const term = sp2Terminal(SP2_DRIVERS[k].hub).name;
      must(sp2PrevLeg(k, rs[0].o).from === term,
        'the first stop is measured from ' + sp2PrevLeg(k, rs[0].o).from + ', not the rack');
      must(sp2PrevLeg(k, rs[1].o).from === rs[0].o.ship,
        'the second stop is not measured from the stop before it');
      const tail = rs[rs.length - 1].o.ship;
      const spare = SP2_ORDERS.filter(o => !o.driver && o.ship !== tail)[0];
      must(spare, 'nothing unassigned left to measure');
      must(sp2PrevLeg(k, spare).from === tail,
        'an order not on the run is measured from ' + sp2PrevLeg(k, spare).from +
        ', not from where the run ends');
      await home();
    });

    // SIX FILL LEVELS, TWO TRUCKS EACH (Pavan, 2026-12-22). The day is seeded
    // so that twelve free rigs can each be taken to exactly one number, and
    // the twelve lead the fleet column in that order. Rung one is cut into
    // THREE orders at three times — one per compartment — because the demo
    // opens on it and the first move it shows has to be a load being filled,
    // not an order asking for a second one. This walks the ladder: every rig
    // ends on its number, and the day goes back as it was found.
    await astep('twelve trucks stand at the six fill levels, and lead the column', async () => {
      sp2VerPick('v3'); await settle(600);
      // EVERY RUNG HAS TO STAND FREE for this to mean anything, and the steps
      // before this one leave orders on rigs. Without the reset it failed on
      // the leftovers, not on the ladder.
      await resetDay(); await settle(400);
      must(SP2_LADDER.join() === '100,100,95,95,80,80,70,70,20,20,10,10',
        'the ladder reads ' + SP2_LADDER.join());

      const byRig = {};
      SP2_LADDER_IDS.forEach(id => {
        const o = SP2_ORDERS.filter(x => x.id === id)[0];
        must(o, id + ' is not in the day');
        (byRig[o.fitRig] = byRig[o.fitRig] || []).push(id);
      });
      must(Object.keys(byRig).length === SP2_LADDER.length,
        'only ' + Object.keys(byRig).length + ' of ' + SP2_LADDER.length + ' rungs were cut');

      // the column leads with the twelve, in ladder order
      const lead = sp2DriverKeys().slice(0, SP2_LADDER.length);
      lead.forEach((k, i) => must(SP2_DRIVERS[k].demo === i,
        'lane ' + (i + 1) + ' is ' + SP2_DRIVERS[k].truck + ', which is not rung ' + (i + 1)));

      for (const k of Object.keys(byRig)) {
        const d = SP2_DRIVERS[k], want = SP2_LADDER[d.demo];
        const cap = sp2RigCap(k), rr = sp2RigRoom(k);
        must(rr.used === 0 && rr.free === cap,
          d.truck + ' does not stand free, so it cannot be taken to ' + want + '%');

        let gal = 0;
        for (const id of byRig[k]) {
          const o = SP2_ORDERS.filter(x => x.id === id)[0];
          must(!o.driver, id + ' is already on a rig');
          must(!sp2CanRun(k, o), d.truck + ' cannot run ' + id + ': ' + sp2CanRun(k, o));
          must(sp2OrderFits(k, o), id + ' carries something ' + d.truck + ' cannot');
          must(sp2LoadNoFor(k, o) === 1, id + ' asks ' + d.truck + ' for a second load');
          gal += sp2Gal(o);
          must(await putOn(k, o), id + ' would not go on ' + d.truck);
        }
        must(Math.round(gal / cap * 100) === want,
          d.truck + ' takes ' + gal + ' of ' + cap + ' gal, which is not ' + want + '%');
        const after = sp2RigRoom(k);
        must(!after.over, d.truck + ' came out over by ' + after.over + ' gal');
        must(Math.round((after.plan + after.top) / after.cap * 100) === want,
          d.truck + ' reads ' +
            Math.round((after.plan + after.top) / after.cap * 100) + '%, not ' + want + '%');
        await resetDay();
      }

      // V1 AND V2 KEEP THE COLUMN THEY HAVE ALWAYS HAD — but asking them is
      // a coda, not the step. Thrown from here, a locked run's skipVer took
      // the whole ladder with it and filed a passing step under "about v1".
      // The coda runs where those versions are reachable, and nowhere else.
      ['v1', 'v2'].forEach(v => {
        if (HAS.indexOf(v) < 0 || (ONLY && v !== ONLY)) return;
        sp2VerPick(v);
        const head = sp2DriverKeys().slice(0, SP2_LADDER.length);
        must(head.some(k => SP2_DRIVERS[k].demo === undefined),
          v.toUpperCase() + ' leads with the demo ladder, which belongs to V3');
      });
      sp2VerPick('v3'); await settle(500);
    });

    // THE FIRST MOVE OF THE DEMO (Pavan, 2026-12-22, said twice). The three
    // cards at the head of the column fill the truck the planner opens on,
    // and none of them asks for a second load. "First three" means the first
    // three rows, not the first row of three crowds — so they hold three
    // early slots of their own, ahead of the day's rush, and nothing can come
    // between them however the column re-ranks as the truck fills.
    await astep('the first three cards fill the first truck, with no second load', async () => {
      sp2VerPick('v3'); await settle(600);
      await resetDay(); await settle(400);
      const k = demoRig();
      sp2Driver = null; sp2Render(); await settle(300);
      sp2PickDriver(k); await settle(800);
      const d = SP2_DRIVERS[k];
      must(d.demo === 0, 'the planner opens on ' + d.truck + ', which is not rung one');

      const idOf = r => (r.textContent.match(/D-\d+/) || [''])[0];
      const top3 = () => qa('#sp2Tl .sp2-vrow').slice(0, 3).map(idOf);
      const mine = SP2_LADDER_IDS
        .filter(id => SP2_ORDERS.filter(o => o.id === id)[0].fitRig === k)
        .map(id => SP2_ORDERS.filter(o => o.id === id)[0])
        .sort((a, b) => a.t - b.t);
      must(mine.length === 3, d.truck + ' is cut for ' + mine.length + ' orders, not three');

      // three times of their own, each alone in its band, nothing earlier
      must(new Set(mine.map(o => o.t)).size === 3, 'the three share a time');
      mine.forEach(o => must(
        SP2_ORDERS.filter(x => !x.driver && x.t === o.t).length === 1,
        o.id + ' shares its time band with another order'));
      // NOTHING THIS TRUCK COULD TAKE COMES EARLIER. The day itself opens at
      // 05:15 on an aviation load \u2014 Jet A and Avgas, which a bobtail is not
      // placarded for \u2014 and that one is filed under incompatible, below the
      // three. Measuring against every unassigned order read a clash that a
      // dispatcher never sees.
      const could = SP2_ORDERS.filter(o => !o.driver && sp2OrderFits(k, o));
      const earliest = Math.min.apply(null, could.map(o => o.t));
      must(mine[0].t === earliest, 'the day opens at ' + sp2Hhmm(earliest) +
        ', before the first of the three ' + SP2_DRIVERS[k].truck + ' can take');

      // one bay each, and together exactly the truck
      const cap = sp2RigCap(k);
      must(mine.reduce((n, o) => n + sp2Gal(o), 0) === cap,
        'the three make ' + mine.reduce((n, o) => n + sp2Gal(o), 0) + ' gal, not ' + cap);
      // NOT ONE GRADE AN ORDER — ONE BAYFUL (Pavan, 2026-12-22). Cut as a
      // single product each, the three did fill the three bays, but every
      // card on the demo then read as one product, which is not what a tank
      // wagon does. They carry three grades apiece now and STILL come to
      // exactly one bayful each, because a bay takes the same grade from
      // every order that brings it. What has to hold is the sums.
      mine.forEach(o => must(o.prods.length >= 3 && o.prods.length <= 6,
        o.id + ' carries ' + o.prods.length + ' products, not three to six'));
      const bays = SP2_TRUCKS[d.truck].comps.map(c => c.cap).sort((a, b) => a - b);
      const byGrade = {};
      mine.forEach(o => o.prods.forEach(pr => {
        byGrade[pr.p] = (byGrade[pr.p] || 0) + pr.q;
      }));
      const got = Object.keys(byGrade).map(g => byGrade[g]).sort((a, b) => a - b);
      must(got.length === bays.length && got.every((g, i) => g === bays[i]),
        'the three orders come to ' + got.join('/') + ' by grade, which is not ' +
        d.truck + '\'s ' + bays.join('/'));

      // they ARE the first three cards, and none of them starts a load
      const head = top3();
      mine.forEach((o, i) => must(head[i] === o.id,
        'card ' + (i + 1) + ' is ' + head[i] + ', not ' + o.id));
      head.forEach(id => must(sp2LoadNoFor(k, SP2_ORDERS.filter(o => o.id === id)[0]) === 1,
        id + ' sits in the top three and asks ' + d.truck + ' for a second load'));

      // pull the top card three times running, and the truck comes out full
      const pct = () => { const r = sp2RigRoom(k);
        return Math.round((r.plan + r.top) / r.cap * 100); };
      must(pct() === 0, d.truck + ' does not start empty');
      for (let i = 0; i < 3; i++) {
        const id = top3()[0];
        must(id === mine[i].id, 'pull ' + (i + 1) + ' takes ' + id + ', not ' + mine[i].id);
        must(await putOn(k, SP2_ORDERS.filter(o => o.id === id)[0]),
          id + ' would not go on ' + d.truck);
        must(!q('#sp2CfmScrim.on'), id + ' opened the second-load question');
      }
      must(pct() === 100, d.truck + ' reads ' + pct() + '% after all three, not 100');
      sp2Cells(k).forEach((c, i) => must(c.l.q === c.cap,
        'bay ' + (i + 1) + ' holds ' + c.l.q + ' of ' + c.cap + ' gal'));
      must(sp2Route(k).length === 3,
        'the run has ' + sp2Route(k).length + ' stops, not three');
      await resetDay();
    });

    // BT-34'S DAY IS THREE LOADS DEEP (Pavan, 2026-12-22). One truck read top
    // to bottom: a load filled by three orders, a load filled by two, a load
    // filled by one — each pulled off the head of the column, each 2,800 gal
    // exactly. The question about sending the truck back to the rack is asked
    // when a load is created and not when an order merely joins one.
    await astep('the first truck fills three loads, three orders then two then one', async () => {
      sp2VerPick('v3'); await settle(600);
      const k = demoRig();
      sp2Driver = null; sp2Render(); await settle(300);
      sp2PickDriver(k); await settle(800);
      const d = SP2_DRIVERS[k], cap = sp2RigCap(k);

      const run = SP2_LADDER_IDS.concat(SP2_FIRST_RUN_IDS)
        .map(id => SP2_ORDERS.filter(o => o.id === id)[0])
        .filter(o => o && o.fitRig === k)
        .sort((a, b) => a.t - b.t);
      must(run.length === 8, d.truck + ' is cut for ' + run.length + ' orders, not eight');
      must(new Set(run.map(o => o.t)).size === 8,
        'two of the eight share a minute, which the truck cannot be in twice');

      const idOf = r => (r.textContent.match(/D-\d+/) || [''])[0];
      const asked = [];
      for (let i = 0; i < 6; i++) {
        const o = run[i];
        must(idOf(qa('#sp2Tl .sp2-vrow')[0]) === o.id,
          'pull ' + (i + 1) + ' does not find ' + o.id + ' at the head of the column');
        must(await putOn(k, o), o.id + ' would not go on ' + d.truck);
        if (putOn.lastAsk) asked.push((i + 1) + ': ' + putOn.lastAsk);
        await settle(420);
      }

      // the cut, read the way the planner makes it
      const on = SP2_ORDERS.filter(o => o.driver === k).sort(sp2RtCmp(k));
      const loads = [];
      let acc = 0;
      on.forEach(o => {
        const g = sp2Gal(o);
        if (acc && acc + g > cap) { loads.push(acc); acc = 0; }
        acc += g;
      });
      loads.push(acc);
      must(loads.length === 3, d.truck + ' makes ' + loads.length + ' loads, not three');
      // THE LAST LOAD IS WHAT IS LEFT, not a full one: six orders in, the
      // third trip is still being built and holds only the order that
      // started it. The two trips BEHIND it are the ones that had to come
      // out exactly full, and they are what this step is really about.
      loads.slice(0, -1).forEach((g, i) => must(g === cap,
        'load ' + (i + 1) + ' carries ' + g + ' gal, not ' + cap));
      must(loads[2] > 0 && loads[2] <= cap,
        'the third load carries ' + loads[2] + ' gal, which no trip can');

      // asked once per load created, never for an order that joins one
      must(asked.length === 2,
        'the rack question came up ' + asked.length + ' times, not twice: ' + asked.join(' | '));
      must(/Second/.test(asked[0]), 'the first question reads "' + asked[0] + '"');
      must(/Third/.test(asked[1]), 'the second question reads "' + asked[1] + '"');
      await resetDay();
    });

    // TWO TANKS, TWO TABLES, AND THE TABS ARE WORDS (Pavan, 2026-12-22).
    await astep('the trailer gets its own table, under the truck\'s headings', async () => {
      sp2VerPick('v3'); await settle(600);
      const k = demoRig();
      sp2PickDriver(k); await settle(700);
      const tables = () => qa('.sp2-two-l .sp2-ct');
      const cols = t => getComputedStyle(t).gridTemplateColumns;

      must(tables().length === 1, 'a bobtail is already drawn as two tables');
      const run = SP2_LADDER_IDS.concat(SP2_FIRST_RUN_IDS)
        .map(id => SP2_ORDERS.filter(o => o.id === id)[0])
        .filter(o => o && o.fitRig === k).sort((a, b) => a.t - b.t);
      for (const o of run.slice(0, 4)) {
        must(await putOn(k, o), o.id + ' would not go on');
        if (q('#sp2CfmScrim.on')) { q('#sp2CfmOk').click(); await settle(430); }
        await settle(330);
      }

      // the tabs are words under the truck, not a control
      const tb = qa('.sp2-ld-tabs .sp2-seg-btn');
      if (tb.length) {
        tb.forEach(b => {
          const cs = getComputedStyle(b);
          must(cs.backgroundColor === 'rgba(0, 0, 0, 0)' && cs.borderTopWidth === '0px',
            'a load tab is still drawn as a box');
          must(parseFloat(cs.fontSize) <= 12,
            'a load tab is ' + cs.fontSize + ', which is not small');
        });
        must(tb.filter(b => getComputedStyle(b).fontWeight >= '600').length === 1,
          'the load on show is not the one in ink');
      }

      sp2AddTrailer('TR-200', k); await settle(420);
      if (q('#sp2CfmScrim.on')) { q('#sp2CfmOk').click(); await settle(520); }
      const t = tables();
      must(t.length === 2, SP2_DRIVERS[k].trailer + ' did not get its own table');
      must(qa('.sp2-two-l .sp2-ct-head').length === 1, 'the headings are said twice');
      must(cols(t[0]) === cols(t[1]), 'the two tables do not line up');
      must(!qa('.sp2-ct-split').length, 'the old split row is still in the grid');

      // the right bays in the right table, and they read as two units
      const nT = SP2_TRUCKS[SP2_DRIVERS[k].truck].comps.length;
      const nR = SP2_TRAILERS[SP2_DRIVERS[k].trailer].caps.length;
      must(t[0].querySelectorAll('.sp2-ct-row').length === nT,
        'the truck table does not hold the truck\'s ' + nT + ' bays');
      must(t[1].querySelectorAll('.sp2-ct-row').length === nR,
        'the trailer table does not hold its ' + nR + ' bays');
      must(/Trailer/.test(t[1].textContent) && !/Trailer/.test(t[0].textContent),
        'the trailer bays are in the wrong table');
      must(t[1].getBoundingClientRect().top - t[0].getBoundingClientRect().bottom >= 10,
        'the two tables are not separated');

      SP2_DRIVERS[k].trailer = null; SP2_DRIVERS[k].tload = [];
      await resetDay();
    });

    // A LOAD IS NOT A STILL (Pavan, 2026-12-22). The tab says what the truck
    // leaves the rack with; the rail under it says what the day does with
    // that. A load carrying one order is the case that makes the point: the
    // truck leaves full and comes back empty, and the tab used only ever to
    // show the first half of it.
    await astep('the rail walks a load from the rack to empty', async () => {
      sp2VerPick('v3'); await settle(600);
      const k = demoRig();
      sp2PickDriver(k); await settle(700);
      must(!q('.sp2-ld-stops'), 'an empty truck is already showing a stop rail');

      const run = SP2_LADDER_IDS.concat(SP2_FIRST_RUN_IDS)
        .map(id => SP2_ORDERS.filter(o => o.id === id)[0])
        .filter(o => o && o.fitRig === k).sort((a, b) => a.t - b.t);
      for (const o of run.slice(0, 4)) {
        must(await putOn(k, o), o.id + ' would not go on');
        if (q('#sp2CfmScrim.on')) { q('#sp2CfmOk').click(); await settle(430); }
        await settle(330);
      }
      const gal = (n, i) => sp2AtStop(k, n, i, () =>
        sp2Cells(k).reduce((a, c) => a + c.l.q, 0));

      // every load falls by what each stop takes off it, and ends at nothing
      sp2LoadOrders(k).forEach((g, li) => {
        const n = li + 1, stops = sp2LoadStops(k, n);
        must(stops.length === g.length,
          'load ' + n + ' has ' + g.length + ' orders and ' + stops.length + ' stops');
        let was = gal(n, 0);
        must(was === g.reduce((a, o) => a + sp2Gal(o), 0),
          'load ' + n + ' does not leave the rack with its own gallons');
        stops.forEach((r, i) => {
          const now = gal(n, i + 1);
          must(now < was, 'stop ' + (i + 1) + ' of load ' + n + ' took nothing off');
          was = now;
        });
        must(was === 0, 'load ' + n + ' comes home with ' + was + ' gal still aboard');
      });

      // the one-order load: full, then empty, and nothing in between
      const one = sp2LoadOrders(k).map((g, i) => ({ g:g, n:i + 1 }))
        .filter(x => x.g.length === 1)[0];
      must(one, 'no load in this day carries a single order');
      must(gal(one.n, 0) === sp2Gal(one.g[0]) && gal(one.n, 1) === 0,
        'load ' + one.n + ' reads ' + gal(one.n, 0) + ' then ' + gal(one.n, 1));

      // and the drawing follows the rail, not just the table — it is painted
      // twice and the second pass used to put the fuel back
      const art = () => q('.sp2-v2-art .sp2-sv').innerHTML.length;
      sp2PickLoad({ stopPropagation() {} }, 1); await settle(500);
      const rack = art();
      sp2PickStop({ stopPropagation() {} }, sp2LoadStops(k, 1).length);
      await settle(650);
      must(art() < rack, 'the drawing did not empty with the rail');
      sp2PickLoad({ stopPropagation() {} }, 2); await settle(650);
      must(art() !== rack, 'both load tabs draw the same truck');

      // the tabs belong to the drawing, and nothing rules off an empty strip
      must(q('.sp2-v2-art .sp2-ld-tabs'), 'the tabs are still under the rule');
      must(q('.sp2-v2-art .sp2-ld-stops'), 'the rail is not with the tabs');
      must(!q('.sp2-two .sp2-rig-foot'), 'the empty foot still rules off the card');
      await resetDay();
    });

    // INCOMPATIBLE IS THE PLACARD, NOT THE TANKS (Pavan, 2026-12-22, a rule):
    // "If I need to add more orders, it's obvious that it cannot be
    // incompatible products." A truck with no room left is not a truck that
    // cannot carry diesel. Whatever the column does as the day fills up, the
    // Incompatible products section holds the same orders it held when the
    // truck was empty — the ones carrying a grade the rig is not placarded
    // for — and not one more.
    await astep('filling a truck makes nothing incompatible with it', async () => {
      sp2VerPick('v3'); await settle(600);
      const k = sp2OpenRig();
      sp2PickDriver(k); await settle(700);
      const unfit = () => SP2_ORDERS
        .filter(o => o.driver !== k && !sp2OrderFits(k, o))
        .map(o => o.id).sort().join();

      const atRest = unfit();
      must(atRest, 'nothing in the day is incompatible with ' + SP2_DRIVERS[k].truck);
      // and each one is genuinely a grade the rig may not carry
      SP2_ORDERS.filter(o => o.driver !== k && !sp2OrderFits(k, o)).forEach(o => {
        must(o.prods.some(pr => !sp2RigPlumbed(k, pr.p)),
          o.id + ' is called incompatible but every grade on it is placarded');
      });
      const n = atRest.split(',').length;
      must(n < SP2_ORDERS.filter(o => !o.driver).length / 4,
        n + ' of the day is incompatible with one bobtail, which is the whole day');

      // fill it to the brim, then to a second load, and ask again
      const run = SP2_LADDER_IDS.concat(SP2_FIRST_RUN_IDS)
        .map(id => SP2_ORDERS.filter(o => o.id === id)[0])
        .filter(o => o && o.fitRig === k).sort((a, b) => a.t - b.t);
      for (const o of run.slice(0, 3)) { await putOn(k, o); await settle(350); }
      must(sp2RigRoom(k).free === 0, 'the truck did not fill');
      must(unfit() === atRest, 'a full truck changed what is incompatible with it');

      // and the next order still goes on, as a second load
      const next = run[3];
      must(sp2OrderFits(k, next), next.id + ' went incompatible when the truck filled');
      must(await putOn(k, next), next.id + ' would not go on a full truck as load 2');
      if (q('#sp2CfmScrim.on')) { q('#sp2CfmOk').click(); await settle(450); }
      must(next.driver === k, next.id + ' did not make it onto the second load');
      must(sp2Loads(k).n === 2, 'the second load was never cut');
      must(unfit() === atRest, 'a second load changed what is incompatible');

      // what IS incompatible is still refused at the drop
      for (const id of SP2_REFUSE_IDS) {
        const o = SP2_ORDERS.filter(x => x.id === id)[0];
        await putOn(k, o); await settle(550);
        must(o.driver !== k, id + ' went onto a rig that is not placarded for it');
      }
      await resetDay();
    });

    // THE DAY IS SAID ON THE TRUCK (Pavan, 2026-12-22): one tab per load, the
    // trailer announcing what it did to the cut, the two orders the rig may
    // not carry, and how long the whole thing takes.
    await astep('a tab per load, and each one draws its own truck', async () => {
      sp2VerPick('v3'); await settle(600);
      const k = demoRig();
      sp2Driver = null; sp2Render(); await settle(300);
      sp2PickDriver(k); await settle(800);
      const d = SP2_DRIVERS[k];
      const run = SP2_LADDER_IDS.concat(SP2_FIRST_RUN_IDS)
        .map(id => SP2_ORDERS.filter(o => o.id === id)[0])
        .filter(o => o && o.fitRig === k).sort((a, b) => a.t - b.t);

      must(!qa('.sp2-ld-tabs').length, 'one load, and the tabs are already up');
      for (const o of run.slice(0, 6)) {
        must(await putOn(k, o), o.id + ' would not go on ' + d.truck);
        if (q('#sp2CfmScrim.on')) q('#sp2CfmOk').click();
        await settle(400);
      }
      const tabs = qa('.sp2-ld-tabs .sp2-seg-btn');
      must(tabs.length === sp2Loads(k).n,
        tabs.length + ' tabs for ' + sp2Loads(k).n + ' loads');
      must(!qa('.sp2-over-warn.loads').length,
        'the load strip is still under the table in V3');

      // every tab's gallons are that load's, and its bays hold them
      sp2LoadOrders(k).forEach((g, i) => {
        const want = g.reduce((a, o) => a + sp2Gal(o), 0);
        must(tabs[i].textContent.indexOf(want.toLocaleString()) >= 0,
          'tab ' + (i + 1) + ' reads "' + tabs[i].textContent + '", not ' + want + ' gal');
        const held = sp2LoadCells(k, i + 1).reduce((a, c) => a + c.l.q, 0);
        must(held === want,
          'load ' + (i + 1) + ' holds ' + held + ' of its ' + want + ' gal in the bays');
      });

      // load one IS the rack; a later load is shown and not worked on
      const rack = sp2Cells(k).reduce((a, c) => a + c.l.q, 0);
      must(rack === sp2LoadCells(k, 1).reduce((a, c) => a + c.l.q, 0),
        'the tanks hold ' + rack + ' gal, which is not load one');
      sp2PickLoad({ stopPropagation() {} }, 2); await settle(500);
      must(q('.sp2-two-l.plan'), 'load two can still be edited');
      sp2PickLoad({ stopPropagation() {} }, 1); await settle(400);
      must(!q('.sp2-two-l.plan'), 'load one cannot be edited');
      must(sp2Cells(k).reduce((a, c) => a + c.l.q, 0) === rack,
        'looking at load two changed the tanks');
      await resetDay();
    });

    await astep('the Scheduled view opens on two trucks that add up', async () => {
      await resetDay();
      // (Pavan, 2026-12-23) Scheduled is the half of the job where the truck
      // already has work on it. Two cases carry it, and both are arithmetic:
      // one truck two stops short of full, one that stops at 83% because a
      // bay holds one grade and the stop left over has nowhere to go.
      sp2VerPick('v3'); await settle(500);
      sp2VrPick('vPlanned'); await settle(700);
      const pct = k => {
        const c = sp2Cells(k);
        return Math.round(c.reduce((a, x) => a + x.l.q, 0) /
                          c.reduce((a, x) => a + x.cap, 0) * 100);
      };
      must(window.SP2_SCHED_IDS, 'the Scheduled pair was never cut');
      const cases = [
        { k:'d0', from:60, to:100, every:true },
        { k:'d1', from:40, to:83,  every:false }
      ];
      for (const c of cases) {
        const t = SP2_DRIVERS[c.k].truck;
        sp2LaneClick(c.k); await settle(800);
        must(pct(c.k) === c.from,
          t + ' opens at ' + pct(c.k) + '%, not ' + c.from + '%');
        must(sp2Loads(c.k).n === 1, t + ' opens on more than one load');
        const add = SP2_SCHED_IDS[c.k].add;
        must(add.length >= 2, t + ' was cut only ' + add.length + ' stops to add');
        let last = null;
        for (const id of add) {
          dragOnto([id], c.k); await settle(420);
          const sc = q('#sp2CfmScrim');
          if (sc && sc.classList.contains('on')) {
            last = (q('#sp2CfmT').textContent || '').trim();
            q('#sp2CfmNo').click(); await settle(380);
          }
        }
        must(pct(c.k) === c.to,
          t + ' tops out at ' + pct(c.k) + '%, not ' + c.to + '%');
        if (c.every) {
          must(!last, t + ' was asked to cut a load to reach ' + c.to + '%');
          must(sp2Cells(c.k).every(x => x.l.q === x.cap),
            t + ' reads ' + c.to + '% with a bay that is not full');
        } else {
          // the ceiling is honest: the stop left over cannot ride, and
          // nothing else in the whole day can join either
          must(last, t + ' took every stop, so ' + c.to + '% is not a ceiling');
          const room = {};
          sp2Cells(c.k).forEach(x => {
            if (x.l.p) room[x.l.p] = (room[x.l.p] || 0) + (x.cap - x.l.q);
          });
          must(sp2Cells(c.k).every(x => x.l.p && x.l.q),
            t + ' still has a bay nothing is poured into');
          const could = SP2_ORDERS.filter(o => !o.driver && sp2OrderFits(c.k, o) &&
            o.prods.every(pr => room[pr.p] !== undefined && pr.q <= room[pr.p]));
          must(!could.length, t + ' could still take ' +
            could.length + ' more stops, so ' + c.to + '% is not the ceiling');
        }
      }
      // and the case's own stops are never offered to anybody else
      const mine = SP2_SCHED_IDS.d0.add.concat(SP2_SCHED_IDS.d1.add);
      await resetDay();
      allRigs().filter(k => k !== 'd0' && k !== 'd1').forEach(k => {
        (sp2Suggest(k, 5).picks || []).forEach(o => {
          must(mine.indexOf(o.id) < 0, SP2_DRIVERS[k].truck +
            ' is offered ' + o.id + ', which is cut for another truck');
        });
      });
    });

    await astep('hitching a trailer says what it did to the day', async () => {
      sp2VerPick('v3'); await settle(600);
      const k = demoRig();
      sp2PickDriver(k); await settle(700);
      const run = SP2_LADDER_IDS.concat(SP2_FIRST_RUN_IDS)
        .map(id => SP2_ORDERS.filter(o => o.id === id)[0])
        .filter(o => o && o.fitRig === k).sort((a, b) => a.t - b.t);
      for (const o of run.slice(0, 7)) {
        must(await putOn(k, o), o.id + ' would not go on');
        if (q('#sp2CfmScrim.on')) q('#sp2CfmOk').click();
        await settle(380);
      }
      const was = sp2Loads(k).n;
      must(was >= 3, 'only ' + was + ' loads before the trailer');
      // A BAY HOLDS ONE GRADE, so a trailer buys room AND grade slots, and a
      // drop of three grades needs both (Pavan, 2026-12-22). Hitched to the
      // two-bay TR-200 a bobtail has five bays, and three of them are full of
      // load one's three grades before the trailer is reached — two bays left
      // for three grades, so the loads cannot merge however many gallons are
      // free. The three-bay trailers can, and do: four loads become two. This
      // is the rig the merge is demonstrated on.
      const trl = 'TR-410';
      must(SP2_TRAILERS[trl].caps.length >= 3,
        trl + ' has ' + SP2_TRAILERS[trl].caps.length + ' bays, too few to merge a three-grade load');
      sp2AddTrailer(trl, k); await settle(420);
      // HITCHING ASKS FIRST now (2026-12-23), so the step has to answer it.
      // Left unanswered the dialog stayed up, nothing was hitched, and every
      // step after this one ran against a screen with a scrim over it.
      must(q('#sp2CfmScrim.on'), 'hitching ' + trl + ' did not ask first');
      q('#sp2CfmOk').click(); await settle(620);
      const now = sp2Loads(k).n;
      must(now < was, was + ' loads are still ' + now + ' with ' +
        SP2_TRAILERS[trl].caps.reduce((a, c) => a + c, 0).toLocaleString() +
        ' gal and ' + SP2_TRAILERS[trl].caps.length + ' more bays behind the truck');
      const toast = (q('#sp2Toast') || { textContent:'' }).textContent;
      must(/loads become/.test(toast), 'the toast reads "' + toast + '"');
      // every load still fits its bays, and the tanks match load one
      sp2LoadOrders(k).forEach((g, i) => {
        const want = g.reduce((a, o) => a + sp2Gal(o), 0);
        must(sp2LoadCells(k, i + 1).reduce((a, c) => a + c.l.q, 0) === want,
          'load ' + (i + 1) + ' strands gallons after the merge');
      });
      must(sp2Cells(k).reduce((a, c) => a + c.l.q, 0) ===
           sp2LoadCells(k, 1).reduce((a, c) => a + c.l.q, 0),
        'the tanks were not re-racked when the loads merged');
      SP2_DRIVERS[k].trailer = null; SP2_DRIVERS[k].tload = [];
      await resetDay();
    });

    await astep('a grade the rig is not placarded for stops the whole order', async () => {
      sp2VerPick('v3'); await settle(600);
      const k = sp2OpenRig();
      sp2PickDriver(k); await settle(700);
      must(SP2_REFUSE_IDS.length === 2,
        SP2_REFUSE_IDS.length + ' orders cut for the refusals, not two');
      for (const id of SP2_REFUSE_IDS) {
        const o = SP2_ORDERS.filter(x => x.id === id)[0];
        const bad = o.prods.filter(pr => !sp2RigPlumbed(k, pr.p));
        must(bad.length, id + ' is something ' + SP2_DRIVERS[k].truck + ' can carry');
        await putOn(k, o); await settle(600);
        must(o.driver !== k, id + ' went on anyway');
        must(sp2Cells(k).every(c => !c.l.q), 'part of ' + id + ' reached the tanks');
        const toast = (q('#sp2Toast') || { textContent:'' }).textContent;
        must(/not placarded/.test(toast), id + ' said "' + toast + '"');
        bad.forEach(pr => must(toast.indexOf(pr.p) >= 0,
          'the refusal never names ' + pr.p));
      }
      // one of the two is the near miss: most of it would have been fine
      const near = SP2_ORDERS.filter(x => x.id === SP2_REFUSE_IDS[0])[0];
      must(near.prods.length === 3 &&
           near.prods.filter(pr => sp2RigPlumbed(k, pr.p)).length === 2,
        'the near miss is not two products right and one wrong');
      await resetDay();
    });

    await astep('the map says how long the run takes, and when it runs long', async () => {
      sp2VerPick('v3'); await settle(600);
      const k = demoRig();
      sp2PickDriver(k); await settle(700);
      must(!sp2RunTime(k), 'an empty truck is already being given a run time');
      const run = SP2_LADDER_IDS.concat(SP2_FIRST_RUN_IDS)
        .map(id => SP2_ORDERS.filter(o => o.id === id)[0])
        .filter(o => o && o.fitRig === k).sort((a, b) => a.t - b.t);
      const seen = [];
      for (const o of run.slice(0, 7)) {
        must(await putOn(k, o), o.id + ' would not go on');
        if (q('#sp2CfmScrim.on')) q('#sp2CfmOk').click();
        await settle(380);
        seen.push(sp2RunTime(k));
      }
      // it only ever grows, and a new load costs a round trip
      seen.forEach((r, i) => { if (i) must(r.mins > seen[i - 1].mins,
        'the run got shorter when order ' + (i + 1) + ' went on'); });
      const jump = seen.filter((r, i) => i && r.loads > seen[i - 1].loads);
      must(jump.length >= 2, 'the day never added a second and third load');

      const last = seen[seen.length - 1];
      must(last.loads >= 4, 'seven orders made only ' + last.loads + ' loads');
      must(last.mins >= 11 * 60 && last.mins <= 14 * 60,
        'four loads come to ' + sp2Dur(last.mins) + ', not something near twelve hours');
      must(last.over > 0, 'four loads fit the shift, which they should not');
      must(q('.sp2-rt-run.over'), 'the run time never says it runs long');
      must(/past the shift/.test(q('.sp2-rt-run').textContent),
        'the run time reads "' + q('.sp2-rt-run').textContent + '"');
      // one load is a day that fits
      await resetDay();
      sp2PickDriver(k); await settle(500);
      for (const o of run.slice(0, 3)) { await putOn(k, o); await settle(350); }
      const one = sp2RunTime(k);
      must(one.loads === 1 && !one.over,
        'one load already runs past the shift at ' + sp2Dur(one.mins));
      await resetDay();
    });

    // AN ORDER TOO BIG FOR THE ROOM IS NOT A CANDIDATE (Pavan, 2026-12-22).
    // It sinks with the fuel the rig cannot carry, before distance is read —
    // otherwise a 4,800 gal order two miles out outranks a 900 gal order two
    // and a half miles out on a truck that holds 2,800.
    await astep('what the open truck cannot take sinks below what it can', async () => {
      sp2VerPick('v3'); await settle(600);
      const k = sp2OpenRig();
      sp2PickDriver(k); await settle(700);
      const free = sp2RigRoom(k).free;
      const col = qa('#sp2Tl .sp2-vrow')
        .map(r => (r.textContent.match(/D-\d+/) || [''])[0])
        .map(id => SP2_ORDERS.filter(o => o.id === id)[0])
        .filter(Boolean);
      must(col.length > 10, 'only ' + col.length + ' cards to read');
      const fits = o => sp2OrderFits(k, o) && sp2Gal(o) <= free;
      // inside any one time band, everything that fits comes before anything
      // that does not
      let band = null, seenBad = null;
      col.forEach(o => {
        if (o.t !== band) { band = o.t; seenBad = null; }
        if (!fits(o)) { seenBad = o; return; }
        // the message is built ONLY when there is one to build: naming
        // seenBad.id in the argument read it on every passing card too, and
        // on a passing card it is null, so the step threw on the path where
        // nothing is wrong
        if (seenBad) must(false, o.id + ' (' + sp2Gal(o) + ' gal, fits) sits below ' +
          seenBad.id + ' (' + sp2Gal(seenBad) + ' gal, does not) at ' + sp2Hhmm(o.t));
      });
      await resetDay();
    });

    // THE UNIT IS THE COLUMN (Pavan, 2026-12-22). The open rig reads right only
    // when it sits exactly between the line under "Truck planning" and the one
    // under the day's banner — top on the first, foot on the second, whatever
    // the rig has in it and however far down the list its lane sits.
    await astep('the open unit fills its column, whatever the rig', async () => {
      sp2VerPick('v3'); await settle(600);
      const box = e => e.getBoundingClientRect();
      const wrap = q('#sp2V2');
      must(wrap, 'the truck column is not on the page');

      // one of each shape the fleet has, reached the way a dispatcher reaches
      // them — from wherever the list happens to be scrolled
      const seen = {};
      const rigs = allRigs().filter(k => {
        const n = sp2Cells(k).length;
        if (seen[n]) return false;
        seen[n] = 1; return true;
      });
      must(rigs.length > 2, 'the fleet has only ' + rigs.length + ' shapes of rig to try');

      for (const k of rigs) {
        sp2Driver = null; sp2Render(); await settle(300);
        wrap.scrollTop = wrap.scrollHeight;              // start from the far end
        await settle(200);
        sp2PickDriver(k); await settle(900);

        const ln = q('#sp2V2 .sp2-ln.on');
        must(ln, 'no lane opened for ' + SP2_DRIVERS[k].truck);
        const w = box(wrap), l = box(ln);
        const name = SP2_DRIVERS[k].truck + ' (' + sp2Cells(k).length + ' comps)';
        must(Math.abs(l.top - w.top) <= 2,
          name + ' opens ' + Math.round(l.top - w.top) + 'px off the top line');
        must(Math.abs(l.bottom - w.bottom) <= 2,
          name + ' ends ' + Math.round(l.bottom - w.bottom) + 'px off the bottom line');

        // the bar and the load bar are the two ends of the unit, and both
        // have to be inside those lines — not scrolled off either of them
        const bar = q('#sp2V2 .sp2-ln.on .sp2-v2-bar');
        const foot = q('#sp2V2 .sp2-ln.on .sp2-ln-ready');
        must(bar && box(bar).top >= w.top - 1, name + ': the truck name is above the line');
        must(foot, name + ': the load bar is not drawn');
        must(box(foot).bottom <= w.bottom + 1, name + ': the load bar is past the bottom line');

        // and the ONE thing that scrolls inside it is the compartments table
        const inside = [...ln.querySelectorAll('*')].filter(e =>
          e.scrollHeight > e.clientHeight + 2 &&
          getComputedStyle(e).overflowY === 'auto' &&
          !e.closest('.sp2-map-live'));
        inside.forEach(e => must(e.closest('.sp2-two-l') || e.closest('.sp2-v2-rt'),
          name + ': something other than the table scrolls inside the unit'));
      }
    });

    // AN EMPTY TRUCK IS NOT NOWHERE (Pavan, 2026-12-22): it is standing at its
    // hub, and that is where every run on it starts.
    await astep('an empty truck shows the hub it is standing at', async () => {
      sp2VerPick('v3'); await settle(500);
      const k = emptyRig();
      must(k, 'no empty rig in the day to open');
      sp2Driver = null; sp2Render(); await settle(300);
      sp2PickDriver(k); await settle(1600);

      must(!sp2Route(k).length, SP2_DRIVERS[k].truck + ' already has a run on it');
      must(!q('#sp2V2 .sp2-ln.on .sp2-v2-map-none'),
        'the map panel still says there is nothing on the truck');
      must(q('#sp2V2 .sp2-ln.on .sp2-v2-map.bare'),
        'the hub map does not take the rail it has to itself');
      must(q('#sp2V2 .sp2-ln.on .sp2-map-live'), 'no map is drawn for an empty truck');
      // THE FOOT IS GONE (Pavan, 2026-12-24: "at the bottom of the map
      // standing at Denver can be removed"). The hub says itself as the
      // first row of the route, where the run starts.
      must(!q('#sp2V2 .sp2-ln.on .sp2-v2-map-f'),
        'the map foot is back under the map');
      const hub = q('#sp2V2 .sp2-ln.on .sp2-rt-row.hub');
      must(hub && /Standing here/.test(hub.textContent),
        'the map does not say where the truck is standing');
      must(hub.textContent.indexOf(SP2_DRIVERS[k].hub) >= 0,
        'it says "' + hub.textContent.trim() + '", not ' + SP2_DRIVERS[k].hub);

      // and the run draws itself onto that same map as the stops go on
      const o = SP2_ORDERS.filter(x => !x.driver && !sp2CanRun(k, x) && sp2OrderFits(k, x))[0];
      must(o, 'nothing unassigned that ' + SP2_DRIVERS[k].truck + ' can run');
      must(await putOn(k, o), o.id + ' would not go on ' + SP2_DRIVERS[k].truck);
      await settle(1400);
      must(!q('#sp2V2 .sp2-ln.on .sp2-v2-map.bare'),
        'the map is still the bare hub once a stop is on the truck');
      must(q('#sp2V2 .sp2-ln.on .sp2-map-live'), 'the map went away when the run began');
      must(q('#sp2V2 .sp2-ln.on .sp2-v2-rt'), 'no stop list beside the run');
      await resetDay();
    });

    await astep('the run hands the screen back as it found it', async () => {
      await home();
      sp2SetSort('time'); sp2Render(); await settle(500);
    });
  }

  // Text that cannot be read on its own fill. Composite every alpha layer down
  // to an opaque colour first — ignoring alpha reports nearly everything as a
  // failure and buries the handful that are real.
  function contrastSweep() {
    // color-mix() computes to oklab(), and a colour this cannot read is a
    // layer the sweep silently skips \u2014 which is how a tinted chip gets
    // measured against the white page instead of its own fill.
    const okl = (L, A, B) => {
      const l = (L + 0.3963377774*A + 0.2158037573*B) ** 3;
      const m = (L - 0.1055613458*A - 0.0638541728*B) ** 3;
      const s2 = (L - 0.0894841775*A - 1.2914855480*B) ** 3;
      return [+4.0767416621*l - 3.3077115913*m + 0.2309699292*s2,
              -1.2684380046*l + 2.6097574011*m - 0.3413193965*s2,
              -0.0041960863*l - 0.7034186147*m + 1.7076147010*s2]
        .map(v => { const c = v <= 0.0031308 ? 12.92*v : 1.055*Math.pow(Math.max(v, 0), 1/2.4) - 0.055;
                    return Math.min(255, Math.max(0, c*255)); });
    };
    const px = c => {
      const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (m) return { r:+m[1], g:+m[2], b:+m[3], a: m[4] === undefined ? 1 : +m[4] };
      const o = c.match(/oklab\(([\d.-]+) ([\d.-]+) ([\d.-]+)(?: \/ ([\d.]+))?\)/);
      if (o) { const v = okl(+o[1], +o[2], +o[3]);
               return { r:v[0], g:v[1], b:v[2], a: o[4] === undefined ? 1 : +o[4] }; }
      return null;
    };
    const over = (f, b) => ({ r: f.r*f.a + b.r*(1-f.a), g: f.g*f.a + b.g*(1-f.a), b: f.b*f.a + b.b*(1-f.a), a: 1 });
    const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4); };
      return 0.2126*f(c.r) + 0.7152*f(c.g) + 0.0722*f(c.b); };
    const effBg = e => { let acc = { r:255, g:255, b:255, a:1 }, chain = [], n = e;
      while (n && n !== document.documentElement) { const c = px(getComputedStyle(n).backgroundColor);
        if (c && c.a > 0) chain.push(c); n = n.parentElement; }
      for (let i = chain.length - 1; i >= 0; i--) acc = over(chain[i], acc);
      return acc; };
    const root = document.querySelector('.screen.on') || document;
    root.querySelectorAll('*').forEach(e => {
      if (!e.textContent.trim() || e.children.length) return;
      const r = e.getBoundingClientRect();
      if (r.width < 8 || r.height < 6) return;
      const fg = px(getComputedStyle(e).color); if (!fg) return;
      const bg = effBg(e), fc = lum(over(fg, bg)), bc = lum(bg);
      const ratio = (Math.max(fc, bc) + 0.05) / (Math.min(fc, bc) + 0.05);
      if (ratio < 3) out.layout.push('low contrast: "' + e.textContent.trim().slice(0, 26) + '" ' + ratio.toFixed(2) + ':1');
    });
  }
  contrastSweep();

  // anything visually cut off, anywhere on the page
  document.querySelectorAll('td,th,select,option,button,.comp-prod,.const-name,.bb-mode-name,.sp2-hos-c-top,.sp2-prow-top').forEach(e => {
    if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0) {
      out.layout.push('clipped: "' + (e.value || e.textContent || '').trim().slice(0, 24) + '" ' + e.clientWidth + '<' + e.scrollWidth);
    }
  });
  // icons that forgot their size — an illustration is sized on purpose, so it
  // declares itself with a class rather than being caught by this
  // the donut on the readings line is an illustration too, and says so
  // .lb-sv is the lubes planner's own rig drawing, the same kind of thing
  document.querySelectorAll('svg:not(.sp2-sv):not(.sp2-pie):not(.lb-sv)').forEach(s => {
    const r = s.getBoundingClientRect();
    if (r.width > 40 || r.height > 40) out.layout.push('oversized svg: ' + Math.round(r.width) + 'x' + Math.round(r.height));
  });
  if (document.documentElement.scrollWidth > innerWidth + 2) out.layout.push('page scrolls horizontally');
  // An escape written into MARKUP is not an escape \u2014 it is six characters of
  // text, and it overflows whatever box was sized for the glyph. Catch it
  // anywhere on the page, menus and popups included.
  document.querySelectorAll('body *').forEach(e => {
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName)) return;   // source, not text
    [...e.childNodes].forEach(n => {
      if (n.nodeType === 3 && /\\u[0-9a-fA-F]{4}/.test(n.nodeValue))
        out.layout.push('raw escape in text: "' + n.nodeValue.trim().slice(0, 30) + '"');
    });
    ['title', 'aria-label', 'placeholder'].forEach(a2 => {
      const v = e.getAttribute && e.getAttribute(a2);
      if (v && /\\u[0-9a-fA-F]{4}/.test(v))
        out.layout.push('raw escape in @' + a2 + ': "' + v.slice(0, 30) + '"');
    });
  });

  out.ms = Date.now() - RUN0;
  return JSON.stringify(out, null, 1);
})();
