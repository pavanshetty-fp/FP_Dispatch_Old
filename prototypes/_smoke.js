// Drives each prototype through its real flow in the page and reports anything
// that errored, clipped or overflowed. Paste-run via the browser tool.
(async function () {
  const out = { page: window.__SMOKE_PAGE__ || location.pathname.split('/').pop(), width: innerWidth, steps: [], errors: [], layout: [] };
  window.onerror = (m, s, l) => out.errors.push(m + ' @' + l);

  const step = (name, fn) => {
    try { fn(); out.steps.push('ok   ' + name); }
    catch (e) { out.steps.push('FAIL ' + name + ': ' + e.message); }
  };
  // the same, for a step that has to let a scroll or a transition finish
  const astep = async (name, fn) => {
    try { await fn(); out.steps.push('ok   ' + name); }
    catch (e) { out.steps.push('FAIL ' + name + ': ' + e.message); }
  };
  const settle = (ms) => new Promise(r => setTimeout(r, ms || 700));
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

  if (out.page.startsWith('shift-planner')) {
    // V2 is the same planner with a different information model: a lane at rest
    // shows its hours only when one bites, the card leads with the order number
    // on its own row, and the products are chips in aligned rows. The checks
    // that read those three things branch; everything else is shared.
    const V2 = out.page.indexOf('ui2') >= 0;
    // One V2 lane is trying the side-by-side middle, where the drawing drops
    // its labels because the table beside it carries them. The checks that
    // read the drawing move to a lane that still draws them.
    // V2's open lane puts the compartments in a table and the truck beside it,
    // so the drawing no longer prints the product, the gallons or the fill —
    // the table does. Checks that read those read the table instead.
    const compNames = () =>
      [...document.querySelectorAll('.sp2-ln.on .sp2-ct-p')].map(e => e.innerText.trim());
    // V2 pins the rig being planned to the top of the column, so the ordering
    // underneath is only legible with nothing chosen. Checks that are about
    // the ordering read it through this; checks about the pinning do not.
    const laneKeys = () => [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k);
    const laneOrder = () => {
      if (!V2) return laneKeys();
      const was = sp2Driver;
      sp2Driver = null; sp2RenderUnit();
      const keys = laneKeys();
      sp2Driver = was; sp2RenderUnit();
      return keys;
    };
    // A hand-set column width is remembered and beats the per-view widths — which
    // is right in use and wrong for a test run, so start every run without one.
    // The column width a person dragged for themselves lives in this key. The
    // width tests have to start from a clean slate, so stash whatever is there
    // and hand it back when they are done — a test run must not cost someone
    // the layout they set.
    let sp2TheirWidth = null;
    try { sp2TheirWidth = localStorage.getItem('sp2ColWidth'); } catch (e) {}
    const sp2ResetWidth = () => {
      try { localStorage.removeItem('sp2ColWidth'); } catch (e) {}
      const c = document.querySelector('.sp2-col-orders');
      if (c) { c.style.flexBasis = ''; }
      if (typeof sp2FitRig === 'function') sp2FitRig();
    };
    const sp2GiveWidthBack = () => {
      try {
        if (sp2TheirWidth) localStorage.setItem('sp2ColWidth', sp2TheirWidth);
        else localStorage.removeItem('sp2ColWidth');
      } catch (e) {}
      const c = document.querySelector('.sp2-col-orders');
      if (c) c.style.flexBasis = sp2TheirWidth || '';
      if (typeof sp2FitRig === 'function') sp2FitRig();
    };
    sp2ResetWidth();

    if (V2) step('the screen opens on V2, and V1 is a switch away', () => {
      if (typeof sp2Ver === 'undefined') throw new Error('the screen has no version');
      if (sp2Ver !== 'v2') throw new Error('it opens on ' + sp2Ver + ', not V2');
      if (!document.querySelector('.sp2-vr-ver .sp2-seg-btn.on'))
        throw new Error('the version switch marks nothing');
      // the rest of the run reads V1, which is the fuller screen; the V2 step
      // switches for itself, and the last step hands V2 back
      sp2VerPick('v1');
      if (sp2Ver !== 'v1') throw new Error('the switch does not switch');
    });
    step('orders on the timeline', () => {
      if (document.querySelectorAll('.sp2-card').length < 3) throw new Error('too few order cards');
      // runs before anything touches the view, so this is the state it opened in
      if (sp2View !== 'v') throw new Error('the first column opened on "' + sp2View + '", not the vertical timeline');
      if (!document.querySelector('.sp2-vt-rail')) throw new Error('no vertical rail on load');
      if (document.querySelector('.sp2-ruler')) throw new Error('the top axis is drawn on load');
    });
    step('quick filter narrows', () => {
      sp2SetQuick('all');
      const all = document.querySelectorAll('.sp2-card').length;
      sp2SetQuick('unplanned');
      const un = document.querySelectorAll('.sp2-card').length;
      sp2SetQuick('planned');
      const pl = document.querySelectorAll('.sp2-card').length;
      sp2SetQuick('all');
      if (un + pl !== all) throw new Error('planned + unplanned does not equal all');
    });
    step('the shift filter narrows drivers, not orders', () => {
      if (document.getElementById('sp2Custom')) throw new Error('the custom range is still here');
      if (V2) {
        const f = SP2_FACETS.filter(x => x.k === 'shift')[0];
        if (!f || f.opts.join() !== 'AM,PM') throw new Error('shift is not a facet of AM and PM');
      } else if (document.querySelectorAll('[data-s]').length !== 3) {
        throw new Error('expected All, AM and PM');
      }
      sp2SetShift('all');
      const orders = document.querySelectorAll('.sp2-card').length;
      const all = document.querySelectorAll('.sp2-ln').length;
      sp2SetShift('am');
      const am = document.querySelectorAll('.sp2-ln').length;
      if (document.querySelectorAll('.sp2-card').length !== orders)
        throw new Error('the shift filter still cuts the orders column');
      if (am >= all || !am) throw new Error('AM did not narrow the drivers: ' + am + ' of ' + all);
      [...document.querySelectorAll('.sp2-ln')].forEach(l => {
        if (SP2_SHIFTS[SP2_DRIVERS[l.dataset.k].shift].name !== 'Early')
          throw new Error('a late-shift driver is showing under AM');
      });
      sp2SetShift('pm');
      const pm = document.querySelectorAll('.sp2-ln').length;
      if (am + pm !== all) throw new Error('AM + PM should be every driver: ' + am + ' + ' + pm + ' vs ' + all);
      sp2SetShift('all');
    });
    step('two views, and the column resizes with them', () => {
      const col = document.querySelector('.sp2-col-orders');
      // measure with the transition off — an animating property reads as the
      // value it is coming FROM, which makes every check a coin flip
      const keep = col.style.transition;
      col.style.transition = 'none';
      const seen = {};
      ['h', 'v'].forEach(v => {
        sp2SetView(v);
        void col.offsetWidth;
        seen[v] = getComputedStyle(col).flexBasis;
      });
      col.style.transition = keep;
      if (seen.h === seen.v) throw new Error('column did not resize: ' + JSON.stringify(seen));
      if (document.querySelectorAll('[data-v]').length !== 2)
        throw new Error('the view switch is not down to two');
      sp2SetView('v');
      if (!document.querySelector('.sp2-vt-rail,.sp2-dg-rail'))
        throw new Error('vertical rail missing');
      if (document.querySelector('.sp2-ruler')) throw new Error('vertical view still draws the top axis');
      sp2SetView('h');
      if (!document.querySelector('.sp2-ruler')) throw new Error('horizontal lost its axis');
      sp2SetView('v');
    });
    step('the horizontal timeline scrolls', () => {
      // only that view draws a scale wide enough to run off the column
      sp2SetView('h');
      const w = document.getElementById('sp2TlWrap');
      if (w.scrollWidth <= w.clientWidth) throw new Error('nothing to scroll');
      sp2SetView('v');
      if (w.scrollWidth > w.clientWidth + 2) throw new Error('the vertical view scrolls sideways too');
    });
    step('a driver\u2019s orders are one block, named once', () => {
      // Sorting by driver already put a driver's orders together; grouping is
      // what makes that readable — one card names the driver and the rig, and
      // the cards under it stop repeating either.
      const keepF = JSON.parse(JSON.stringify(sp2Facet)), keepS = sp2Sort, keepQ = sp2Quick;
      try {
        sp2SetQuick('all');
        sp2SetSort('driver');
        if (sp2View === 'h') throw new Error('the driver sort left the time axis in place');
        const blocks = [...document.querySelectorAll('.sp2-dg')];
        if (blocks.length < 3) throw new Error('only ' + blocks.length + ' blocks in the whole day');
        if (document.querySelectorAll('.sp2-dg .sp2-ord-drv').length)
          throw new Error('a card inside a block still carries its own driver line');
        if (document.querySelector('.sp2-vt-rail'))
          throw new Error('the grouped list still draws the ungrouped rail');
        let planned = 0;
        blocks.forEach(g => {
          const head = g.querySelector('.sp2-dg-hd');
          if (!head) throw new Error('a block with no head card');
          const name = head.querySelector('.sp2-dg-n').textContent;
          const ids = [...g.querySelectorAll('.sp2-card')].map(c => c.dataset.id);
          if (!ids.length) throw new Error('an empty block: ' + name);
          // every card in a block is that driver's, and nobody else's
          const whose = [...new Set(ids.map(id => {
            const o = SP2_ORDERS.find(x => x.id === id);
            return o.driver ? SP2_DRIVERS[o.driver].name : 'Not planned yet';
          }))];
          if (whose.length !== 1 || whose[0] !== name)
            throw new Error('the block headed "' + name + '" holds ' + whose.join(' + '));
          if (name !== 'Not planned yet') {
            planned++;
            // the head card carries the rig, so the cards below do not have to
            if (!head.querySelector('.sp2-dg-t').textContent.trim())
              throw new Error('the head card for ' + name + ' names no truck');
          }
          // and it counts what is under it
          const said = Number((head.querySelector('.sp2-dg-m').textContent.match(/^(\d+)/) || [])[1]);
          if (said !== ids.length)
            throw new Error('"' + name + '" says ' + said + ' orders and holds ' + ids.length);
        });
        if (planned < 2) throw new Error('only ' + planned + ' blocks have a driver');
        if (!document.querySelector('.sp2-dg.none'))
          throw new Error('the orders nobody has taken are not a block of their own');
        // inside a block the cards sit 12px apart, with nothing between them
        if (document.querySelector('.sp2-dg .sp2-vgap'))
          throw new Error('a gap label came back inside a block');
        const twoRows = [...blocks.find(g => g.querySelectorAll('.sp2-vrow').length > 1)
          .querySelectorAll('.sp2-vrow')].slice(0, 2).map(r => r.getBoundingClientRect());
        const apart = Math.round(twoRows[1].top - twoRows[0].bottom);
        if (apart !== 12) throw new Error('the cards in a block sit ' + apart + 'px apart, not 12');
        // the head card is the only thing marking the block: no tray around it
        const tray = getComputedStyle(blocks[0]);
        if (parseFloat(tray.borderTopWidth) >= 1 || tray.backgroundColor !== 'rgba(0, 0, 0, 0)')
          throw new Error('a box came back around the block');
        const hcs = getComputedStyle(blocks[0].querySelector('.sp2-dg-hd'));
        if (parseFloat(hcs.borderTopWidth) < 1) throw new Error('the head card has no edge of its own');
        // and it stays named while its own orders scroll past
        if (hcs.position !== 'sticky')
          throw new Error('the head card scrolls away with the cards: ' + hcs.position);
      } finally {
        sp2Quick = keepQ;
        sp2Facet = keepF;
        sp2SetSort(keepS);
      }
      // back in time order the column is still runs - every driver a block,
      // the rig being worked on leading - because that is what the vertical
      // list is now, whatever it is sorted by
      const heads = [...document.querySelectorAll('.sp2-dg-hd')];
      const his2 = sp2Visible().filter(o => o.driver === sp2Driver).length;
      if (his2 && heads.length &&
          heads[0].textContent.indexOf(SP2_DRIVERS[sp2Driver].name) < 0)
        throw new Error('the block leading is not the rig being worked on');
      if (!document.querySelector('.sp2-vt-rail,.sp2-dg-rail'))
        throw new Error('the rail did not come back');
    });
    step('one box searches the whole filter menu', () => {
      sp2FpClear();
      const fp = document.getElementById('sp2Fp');
      if (getComputedStyle(fp).display === 'none') sp2FpToggle();
      sp2FpTabs('orders');
      const box = () => document.getElementById('sp2FpSAll');
      if (!box()) throw new Error('the filter panel has no search box');
      if (!document.querySelector('#sp2Fp .sp2-fp-menu'))
        throw new Error('the menu is away before anything has been typed');
      // typing keeps the caret: the panel redraws itself on every keystroke
      box().focus();
      box().value = 'morris';
      box().dispatchEvent(new Event('input', { bubbles:true }));
      if (document.activeElement !== box())
        throw new Error('the box lost focus on the first letter');
      if (box().selectionStart !== 'morris'.length)
        throw new Error('the caret jumped to ' + box().selectionStart);
      // the box is what the menu is for, so the menu stands down
      if (document.querySelector('#sp2Fp .sp2-fp-menu'))
        throw new Error('the menu is still taking the width while searching');
      // and the results say which group and which dimension each came from
      const secs = [...document.querySelectorAll('#sp2Fp .sp2-fp-sec')].map(e => e.textContent);
      if (!secs.length) throw new Error('a word on the board matched nothing');
      if (secs.some(t => t.indexOf(' \u00b7 ') < 0))
        throw new Error('a result does not say where it came from: ' + secs.join(' | '));
      if (new Set(secs.map(t => t.split(' \u00b7 ')[0])).size < 2)
        throw new Error('the search only reached one group: ' + secs.join(' | '));
      // it is the DS search field, not a box of its own making
      const wrap = document.getElementById('sp2FpSrchWrap');
      if (!wrap || !wrap.classList.contains('sp2-srch'))
        throw new Error('the search is not the design system field');
      if (box().type !== 'search') throw new Error('the input is not type="search"');
      if (Math.round(wrap.getBoundingClientRect().width) !== 320)
        throw new Error('the field is ' + Math.round(wrap.getBoundingClientRect().width) +
                        'px, not the 320 every list search is');
      const x = wrap.querySelector('.sp2-srch-x');
      if (!x || getComputedStyle(x).display === 'none')
        throw new Error('the clear button is missing with a value in the box');
      // a dimension answers to its own name too, range or not
      sp2FpTabs('drivers');
      sp2FpAllSearch('room left');
      if (!document.querySelector('#sp2Fp .sp2-fp-sec'))
        throw new Error('naming a dimension finds nothing');
      if (!document.querySelector('#sp2Fp .sp2-rng'))
        throw new Error('a range dimension found by name draws no slider');
      // ticking a result stages it, exactly as it would inside the group
      sp2FpTabs('orders');
      sp2FpAllSearch('morris');
      const first = document.querySelector('#sp2Fp .sp2-fp-o');
      first.click();
      if (!Object.keys(sp2FpStage).some(k => (sp2FpStage[k] || []).length))
        throw new Error('ticking a result staged nothing');
      // nothing found says so, in the reader's own words
      sp2FpAllSearch('qqzz');
      const none = document.querySelector('#sp2Fp .sp2-fp-none');
      if (!none || none.textContent.indexOf('qqzz') < 0)
        throw new Error('an empty search does not say what was looked for');
      // and clearing it brings the menu back
      sp2FpAllClear();
      if (!document.querySelector('#sp2Fp .sp2-fp-menu'))
        throw new Error('the menu did not come back when the search was cleared');
      const wrap2 = document.getElementById('sp2FpSrchWrap');
      if (getComputedStyle(wrap2.querySelector('.sp2-srch-x')).display !== 'none')
        throw new Error('the clear button is still showing with an empty box');
      sp2FpClear();
      sp2FpClose();
    });
    if (V2) step('the board recommends what should go where', () => {
      const keepDrv = SP2_ORDERS.map(o => o.driver);
      const keepLoad = {};
      Object.keys(SP2_DRIVERS).forEach(k => {
        keepLoad[k] = { l: JSON.parse(JSON.stringify(SP2_DRIVERS[k].load)),
                        t: JSON.parse(JSON.stringify(SP2_DRIVERS[k].tload)) };
      });
      try {
        const btn = document.getElementById('sp2RecsBtn');
        if (!btn) throw new Error('the driver column has no recommendations entry');
        // the board's entry is the Unified View's button: the sparkle, the
        // violet outline, the count in a wash of the same violet
        if (!btn.querySelector('.sp2-recs-spark'))
          throw new Error('the recommendations button has no sparkle');
        const bs = getComputedStyle(btn);
        if (bs.borderTopStyle === 'none' || Number(bs.borderTopWidth.replace('px', '')) < 1)
          throw new Error('the recommendations button is not outlined');
        if (bs.borderTopColor === bs.color)
          throw new Error('the outline is not the sparkle\u2019s violet');
        const rule = document.querySelector('.sp2-col-unit .sp2-tools-rule');
        if (!rule) throw new Error('nothing divides it from the column\u2019s icons');
        if (rule.getBoundingClientRect().left < document.querySelector('.sp2-col-unit .sp2-pop-out')
              .getBoundingClientRect().right)
          throw new Error('the rule is not after the two icons');
        const recs = sp2FleetRecs();
        const open = recs.filter(r => !sp2RecsDone(r)).length;
        if (document.getElementById('sp2RecsN').textContent !== String(open))
          throw new Error('the count says ' + document.getElementById('sp2RecsN').textContent +
                          ', there are ' + open);

        // every recommendation is whole orders onto a rig that can run them,
        // and a rig may be given more than one
        recs.forEach(r => {
          if (!r.orders.length) throw new Error('a recommendation with no orders');
          if (r.k === r.from) throw new Error('an order is recommended onto the rig it is on');
          let gal = 0;
          r.orders.forEach(id => {
            const o = SP2_ORDERS.filter(x => x.id === id)[0];
            if (!o) throw new Error(id + ' is not an order');
            if (sp2CanRun(r.k, o))
              throw new Error(o.id + ' cannot be run by ' + SP2_DRIVERS[r.k].truck +
                              ': ' + sp2CanRun(r.k, o));
            gal += sp2Gal(o);
          });
          if (gal !== r.gal) throw new Error('the gallons do not add up on ' + r.k);
          if (gal > sp2RigRoom(r.k).free + 1)
            throw new Error(SP2_DRIVERS[r.k].truck + ' is offered more than it has room for');
          if (r.match > 100) throw new Error('a match over 100%');
          if (r.after > 100) throw new Error(SP2_DRIVERS[r.k].truck + ' ends at ' + r.after + '%');
        });
        // no rig and no order is spoken for twice
        const ks = recs.map(r => r.k), ids = recs.reduce((a, r) => a.concat(r.orders), []);
        if (new Set(ks).size !== ks.length) throw new Error('a rig is recommended two orders');
        if (new Set(ids).size !== ids.length) throw new Error('an order is recommended twice');
        // and they run best first
        for (let i = 1; i < recs.length; i++)
          if (recs[i].match > recs[i - 1].match + 0.01)
            throw new Error('the recommendations climb: ' +
                            recs.map(r => r.match).join(' then '));

        btn.click();
        const sh = document.getElementById('sp2HosSheet');
        if (!sh.classList.contains('on')) throw new Error('the sheet did not open');
        if (sh.dataset.size !== 'match') throw new Error('the sheet is not the match width');
        if (sh.querySelectorAll('.sp2-mt').length !== recs.length)
          throw new Error('the sheet shows ' + sh.querySelectorAll('.sp2-mt').length +
                          ' of ' + recs.length);

        // the tabs at the head: the whole day, then each kind of pairing
        const tabs = [...sh.querySelectorAll('.sp2-rec-tabs .sp2-seg-btn')];
        // they sit on the sheet's own padding, not an extra line below it
        const bodyTop = document.getElementById('sp2HosBody').getBoundingClientRect().top;
        const air = Math.round(sh.querySelector('.sp2-rec-tabs').getBoundingClientRect().top
                               - bodyTop);
        if (air > 20) throw new Error('there is ' + air + 'px of air above the tabs');
        // and the day has enough drops of several grades to show what they
        // look like — a one-product order is the easy case
        const several = recs.filter(r => r.orders.some(id => {
          const o = SP2_ORDERS.filter(x => x.id === id)[0];
          return o && sp2Lines(o).length > 1;
        }));
        if (several.length < 4)
          throw new Error('only ' + several.length +
                          ' recommendations carry an order of several grades');
        if (tabs.length !== 4)
          throw new Error('the sheet has ' + tabs.length + ' tabs');
        if (!tabs[0].classList.contains('on')) throw new Error('the sheet did not open on All');
        if (tabs[0].querySelector('.sp2-seg-n').textContent !== String(open))
          throw new Error('All says ' + tabs[0].querySelector('.sp2-seg-n').textContent +
                          ', the header says ' + open);
        ['all', 'empty', 'top', 'move'].forEach((kind, i) => {
          tabs[i].click();
          const want = recs.filter(r => kind === 'all' || r.kind === kind);
          const shown = [...sh.querySelectorAll('.sp2-mt')];
          if (shown.length !== want.length)
            throw new Error(kind + ' shows ' + shown.length + ' of ' + want.length);
          if (!want.length && !sh.querySelector('.sp2-rec-none'))
            throw new Error(kind + ' is empty and says nothing');
          const n = want.filter(r => !sp2RecsDone(r)).length;
          if (sh.querySelectorAll('.sp2-rec-tabs .sp2-seg-btn')[i]
                .querySelector('.sp2-seg-n').textContent !== String(n))
            throw new Error('the ' + kind + ' tab miscounts');
        });
        // every recommendation is one of the three kinds, and only one
        recs.forEach(r => {
          if (['empty', 'top', 'move'].indexOf(r.kind) < 0)
            throw new Error('a recommendation of no kind: ' + r.kind);
          if ((r.kind === 'move') !== !!r.from)
            throw new Error('a move that moves nothing off a rig');
        });
        sh.querySelectorAll('.sp2-rec-tabs .sp2-seg-btn')[0].click();

        // a match is drawn: the order one side, the rig the other, the match
        // between them, and one act under it
        if (recs.length) {
          const row = () => [...document.querySelectorAll('#sp2HosSheet .sp2-mt')]
            .find(x => x.querySelector('.sp2-sg-id').textContent === recs[0].orders[0]);
          // a card per order on one side, the rig on the other
          const orderCards = row().querySelectorAll('.sp2-mt-orders .sp2-mt-card');
          if (orderCards.length !== recs[0].orders.length)
            throw new Error('the match shows ' + orderCards.length + ' of ' +
                            recs[0].orders.length + ' orders');
          if (!row().querySelector('.sp2-mt-card.rig')) throw new Error('the rig is not drawn');
          // and an order card reads as the one in the column does: ship-to,
          // window and products, each behind its own mark
          const oc = orderCards[0];
          const marks = oc.querySelectorAll('.sp2-mt-row > svg');
          if (marks.length !== oc.querySelectorAll('.sp2-mt-row').length || marks.length < 3)
            throw new Error('the order card has ' + marks.length + ' marks on ' +
                            oc.querySelectorAll('.sp2-mt-row').length + ' lines');
          if (!oc.querySelector('.sp2-mt-ship').textContent.trim())
            throw new Error('the order card does not say where it goes');
          if (!/\d.*(AM|PM).*\u2013.*(AM|PM)/.test(oc.querySelectorAll('.sp2-mt-row')[1].textContent))
            throw new Error('the order card does not say when: ' +
                            oc.querySelectorAll('.sp2-mt-row')[1].textContent);
          // one mark on the products line, and every product with its gallons
          const prow = oc.querySelector('.sp2-mt-row.prods');
          if (!prow) throw new Error('the order card does not say what is on it');
          if (prow.querySelectorAll('svg').length !== 1)
            throw new Error('the products line carries ' +
                            prow.querySelectorAll('svg').length + ' marks');
          const prods = [...prow.querySelectorAll('.sp2-mt-prod')];
          const gals = [...prow.querySelectorAll('.sp2-mt-prods > b')];
          const first = SP2_ORDERS.filter(x => x.id === recs[0].orders[0])[0];
          if (prods.length !== sp2Lines(first).length)
            throw new Error('the card lists ' + prods.length + ' of ' +
                            sp2Lines(first).length + ' products');
          if (gals.length !== prods.length)
            throw new Error('a product without its gallons');
          gals.forEach(e => {
            if (!/^[\d,]+ gal$/.test(e.textContent.trim()))
              throw new Error('gallons that do not read as gallons: ' + e.textContent);
          });
          if (gals.reduce((a, e) => a + Number(e.textContent.replace(/[^\d]/g, '')), 0)
              !== sp2Gal(first))
            throw new Error('the products do not add up to the order');
          // several products stack, one to a line, with their gallons lined up
          const many = [...document.querySelectorAll('#sp2HosSheet .sp2-mt-row.prods')]
            .find(x => x.querySelectorAll('.sp2-mt-prod').length > 1);
          if (many) {
            const tops = [...many.querySelectorAll('.sp2-mt-prod')]
              .map(e => Math.round(e.getBoundingClientRect().top));
            if (new Set(tops).size !== tops.length)
              throw new Error('two products share a line: ' + tops.join(', '));
            const xs = [...many.querySelectorAll('.sp2-mt-prods > b')]
              .map(e => Math.round(e.getBoundingClientRect().left));
            if (new Set(xs).size !== 1)
              throw new Error('the gallons are not in one column: ' + xs.join(', '));
          }
          if (!oc.querySelector('.sp2-pill')) throw new Error('the order card has no state');
          // the sheet leads with the tabs, not with a paragraph
          if (document.querySelector('#sp2HosSheet .sp2-rec-lead'))
            throw new Error('the lead paragraph is back');
          // the reading shares the act's line, as one line, not between the cards
          const pct = row().querySelector('.sp2-mt-foot .sp2-mt-pct');
          if (!pct) throw new Error('the match is not on the act\u2019s line');
          if (row().querySelector('.sp2-mt-link .sp2-mt-pct'))
            throw new Error('the match is back between the cards');
          if (pct.textContent.replace(/\s+/g, ' ') !== recs[0].match + '% match')
            throw new Error('the match does not read as one line: ' + pct.textContent);
          const act = row().querySelector('.sp2-mt-foot .sp2-btn');
          if (Math.abs(pct.getBoundingClientRect().top - act.getBoundingClientRect().top) > 10)
            throw new Error('the match and the act are not on the same line');
          if (row().querySelector('.sp2-mt-link'))
            throw new Error('the connector is back between the cards');
          if (row().querySelectorAll('.sp2-mt-foot .sp2-btn').length !== 1)
            throw new Error('a match offers more than one act');

          // the rig is drawn, not barred: who is driving, what they drive, and
          // the vehicles themselves — a trailer too, when one is hitched
          if (document.querySelector('#sp2HosSheet .sp2-mt-bar'))
            throw new Error('the progress bar is back on the rig');
          [...document.querySelectorAll('#sp2HosSheet .sp2-mt')].forEach(x => {
            const rg = x.querySelector('.sp2-mt-card.rig');
            const r2 = recs.filter(y => x.textContent.indexOf(y.orders[0]) >= 0)[0];
            if (!r2) return;
            const dd = SP2_DRIVERS[r2.k];
            if (!rg.querySelector('.sp2-mt-who .sp2-face'))
              throw new Error(dd.name + ' has no photo on the rig card');
            if (rg.querySelector('.sp2-mt-drv').textContent.trim() !== dd.name)
              throw new Error('the rig card names the wrong driver');
            if (rg.querySelector('.sp2-mt-rig .sp2-sg-id').textContent.indexOf(dd.truck) < 0)
              throw new Error('the rig card does not name the truck');
            const svgs = rg.querySelectorAll('.sp2-mt-art .sp2-sv');
            if (svgs.length !== (dd.trailer ? 2 : 1))
              throw new Error(dd.truck + ' is drawn as ' + svgs.length + ' vehicle(s)');
            if ([...svgs].some(v => v.getBoundingClientRect().width >
                                    rg.getBoundingClientRect().width))
              throw new Error('the drawing is wider than the card it is in');
            // held between a floor and a ceiling, and never stretched to the card
            const aw = svgs[0].getBoundingClientRect().width;
            if (aw < SP2_MT_MIN - 1 || aw > SP2_MT_MAX + 1)
              throw new Error(dd.truck + ' is drawn ' + Math.round(aw) + 'px wide');
            // the reading holds the left of the card, the rig the right
            const rd = rg.querySelector('.sp2-mt-read').getBoundingClientRect();
            const av = rg.querySelector('.sp2-mt-art').getBoundingClientRect();
            if (av.left < rd.right - 1)
              throw new Error('the rig is not to the right of the reading');
            if (Math.abs(av.right - (rg.getBoundingClientRect().right -
                parseFloat(getComputedStyle(rg).paddingRight))) > 2)
              throw new Error('the rig does not reach the card\u2019s right edge');
            // and the reading says its two facts on a line each
            if (rg.querySelector('.sp2-mt-to').getBoundingClientRect().height > 20)
              throw new Error('the would-be line wraps: ' +
                              rg.querySelector('.sp2-mt-to').textContent);
            // the compartments are drawn to the levels the rig is actually at
            if (!rg.querySelector('.sp2-mt-art .sp2-tank, .sp2-mt-art rect'))
              throw new Error('the drawing has no tanks');
            // and the kind of truck closes the card, without a compartment count
            const kind = rg.querySelector('.sp2-mt-kind');
            if (!kind || kind.textContent.indexOf(SP2_TRUCKS[dd.truck].type) < 0)
              throw new Error('the rig card does not say what kind of truck it is');
            if (/compartment/i.test(rg.textContent))
              throw new Error('the rig card still counts its compartments');
          });
          // a rig with fewer tanks is drawn shorter, not blown up to the column
          const byComps = {};
          [...document.querySelectorAll('#sp2HosSheet .sp2-mt')].forEach(x => {
            const r3 = recs.filter(y => x.textContent.indexOf(y.orders[0]) >= 0)[0];
            if (!r3) return;
            const n = SP2_TRUCKS[SP2_DRIVERS[r3.k].truck].comps.length;
            const v = x.querySelector('.sp2-mt-art .sp2-sv');
            if (v) byComps[n] = Math.round(v.getBoundingClientRect().width);
          });
          const ns = Object.keys(byComps).map(Number).sort((a, b) => a - b);
          for (let i = 1; i < ns.length; i++)
            if (byComps[ns[i]] <= byComps[ns[i - 1]])
              throw new Error('a longer rig is not drawn longer: ' +
                              ns.map(n => n + ' tanks ' + byComps[n] + 'px').join(', '));
          // and the rig gets the wider half of the pair
          const cols = getComputedStyle(row().querySelector('.sp2-mt-pair'))
            .gridTemplateColumns.split(' ').map(parseFloat);
          if (!(cols[1] > cols[0] + 10))
            throw new Error('the two sides are ' + cols.join(' and '));

          // applying it holds the row, marks it, says what it did, and counts down
          const id = recs[0].orders[0], onto = recs[0].k;
          row().querySelector('.sp2-mt-foot .sp2-btn').click();
          if (!row()) throw new Error('the row left the sheet when it was applied');
          if (!row().classList.contains('done')) throw new Error('the row is not marked');
          if (!/Added/.test(row().textContent)) throw new Error('it does not say it is added');
          if (row().querySelector('.sp2-mt-row.where'))
            throw new Error('the compartment sentence is back on the card');
          if (!/^now /.test(row().querySelector('.sp2-mt-to').textContent))
            throw new Error('the rig does not say where it ended up');
          if (SP2_ORDERS.filter(x => x.id === id)[0].driver !== onto)
            throw new Error(id + ' did not land on the rig it was recommended to');
          if (document.getElementById('sp2RecsN').textContent !== String(open - 1))
            throw new Error('the count did not come down');

          // and it is reversible from the same row
          const undo = row().querySelector('.sp2-btn.out');
          if (!undo || !/Remove/.test(undo.textContent))
            throw new Error('an applied match cannot be taken back');
          undo.click();
          if (row().classList.contains('done')) throw new Error('it still reads as added');
          if (SP2_ORDERS.filter(x => x.id === id)[0].driver === onto)
            throw new Error(id + ' is still on the rig after Remove');
          if (document.getElementById('sp2RecsN').textContent !== String(open))
            throw new Error('the count did not come back');
        }
      } finally {
        sp2FleetClose();
        SP2_ORDERS.forEach((o, i) => { o.driver = keepDrv[i]; });
        Object.keys(keepLoad).forEach(k => {
          SP2_DRIVERS[k].load = keepLoad[k].l; SP2_DRIVERS[k].tload = keepLoad[k].t;
        });
        sp2Render();
      }
    });

    if (V2) step('V2 puts the offers in a sheet and the breakdown on the reading', () => {
      // The head reads what is ON the rig, so this wants a rig that has been
      // planned into and still has room - the column itself opens on the first
      // rig with room, which may be an empty one.
      sp2PickDriver([...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k)
        .find(x => { const r = sp2RigRoom(x); return r.free > 0 && r.plan > 0; })
        || sp2Driver);
      const k = sp2Driver;
      const d = SP2_DRIVERS[k];
      const keepLoad = JSON.parse(JSON.stringify(d.load));
      const keepT = JSON.parse(JSON.stringify(d.tload));
      const keepDrv = SP2_ORDERS.map(o => o.driver);
      try {
        sp2VerPick('v2');
        // V1's two units are gone
        if (document.querySelector('.sp2-ln.on .sp2-ln-stops'))
          throw new Error('V2 still draws the chips unit');
        if (document.querySelector('.sp2-ln.on .sp2-sg'))
          throw new Error('V2 still draws the fill section');
        // the head says the share and the tanks it is a share of, once
        const cap = document.querySelector('.sp2-ln.on .sp2-ln-cap').textContent.trim();
        if (!/^\d+% of [\d,]+ gal$/.test(cap))
          throw new Error('the head reads "' + cap + '"');
        // and the breakdown hangs off it: a row per order, with a total
        // the mark on the readings line opens the same breakdown with the
        // donut beside it, hovering or pinned, and the donut says the share
        const pieWrap = document.querySelector('.sp2-ln.on .sp2-pie-wrap');
        if (!pieWrap) throw new Error('the readings line has no breakdown mark');
        if (typeof sp2PieOn !== 'undefined' && sp2PieOn) sp2PieToggle(null, sp2PieOn);
        const pop = document.querySelector('.sp2-ln.on .sp2-pie-pop');
        if (!pop) throw new Error('the mark opens nothing');
        // shut until the mark is pressed, whatever the pointer is doing
        if (pop.classList.contains('pinned'))
          throw new Error('the breakdown is pinned before it is asked for');
        if (getComputedStyle(pop).display !== 'none')
          throw new Error('the breakdown is open before it is asked for');
        const opensOnHover = [...document.styleSheets].flatMap(sh => {
          try { return [...sh.cssRules]; } catch (x) { return []; }
        }).some(r2 => r2.selectorText && /sp2-pie(-wrap)?[^,]*:hover/.test(r2.selectorText) &&
                      /sp2-pie-pop/.test(r2.selectorText) && r2.style.display === 'flex');
        if (opensOnHover) throw new Error('the breakdown still opens on hover');
        const rr = sp2RigRoom(k);
        document.querySelector('.sp2-ln.on .sp2-pie-btn').click();
        const shown = document.querySelector('.sp2-ln.on .sp2-pie-pop');
        if (!shown.classList.contains('pinned'))
          throw new Error('pressing the mark did not open the breakdown');
        if (!shown.querySelector('.sp2-pie')) throw new Error('the breakdown has no donut');
        const mid = shown.querySelector('.sp2-pie-c');
        if (!mid || mid.textContent !== rr.usedPct + '%')
          throw new Error('the donut does not say the share: ' + (mid && mid.textContent));
        if (!shown.querySelectorAll('.sp2-stopw').length)
          throw new Error('the breakdown has no chips');
        // and every line of it sits inside the card, clear of the padding
        const pb = shown.getBoundingClientRect();
        const pad = parseFloat(getComputedStyle(shown).paddingRight);
        [...shown.querySelectorAll('.sp2-stopw')].forEach(c => {
          const cb = c.getBoundingClientRect();
          if (cb.right > pb.right - pad + 0.5 || cb.left < pb.left + pad - 0.5)
            throw new Error('a line of the breakdown runs into the card: ' +
                            Math.round(cb.right) + ' against ' + Math.round(pb.right - pad));
        });
        document.querySelector('.sp2-ln.on .sp2-pie-btn').click();   // put it back

        // the breakdown is the chips the unit used to carry: one per order,
        // each saying how much of the truck it takes
        const broke = document.querySelector('.sp2-ln.on .sp2-cap-hv .sp2-util-chips');
        if (!broke) throw new Error('hovering the share shows no breakdown');
        const chips = [...broke.querySelectorAll('.sp2-stopw')];
        const mine = SP2_ORDERS.filter(o => o.driver === k);
        if (chips.length !== mine.length)
          throw new Error('the breakdown has ' + chips.length + ' chips for ' +
                          mine.length + ' orders');
        if (!chips.every(c => /% of truck/.test(c.textContent)))
          throw new Error('a chip does not say its share of the truck');
        if (getComputedStyle(document.querySelector('.sp2-ln.on .sp2-cap-hv .sp2-hv-card'))
              .visibility !== 'hidden')
          throw new Error('the breakdown is showing before it is hovered');

        // the offers are behind a button beside the drawing
        const btn = document.querySelector('.sp2-ln.on .sp2-rig-foot .sp2-rig-t.rec');
        if (!btn) throw new Error('V2 has no Recommendation mark on the rig\u2019s line');
        // it is a mark now, so it says what it is in its title rather than
        // in words beside the drawing (Pavan, 2026-12-03)
        if (!/fill the room left/i.test(btn.title))
          throw new Error('the mark does not say what it offers: ' + btn.title);
        if (!btn.querySelector('svg')) throw new Error('the offer has no mark');

        // it leads the marks at the far end of the readings' line, and each
        // one is boxed rather than a bare glyph
        const row = document.querySelector('.sp2-ln.on .sp2-rig-foot .sp2-rig-tools');
        if (!row) throw new Error('the readings\u2019 line carries no marks');
        const marks = [...row.querySelectorAll('.sp2-rig-t')];
        if (marks[0] !== btn) throw new Error('the offer does not lead the marks');
        if (marks.length !== 4)
          throw new Error(marks.length + ' marks on the line, not four');
        if (!row.querySelector('.sp2-rig-t-div'))
          throw new Error('nothing divides the offer from the three that change the rig');
        marks.forEach((m2, n) => {
          if (parseFloat(getComputedStyle(m2).borderTopWidth) < 1)
            throw new Error('mark ' + (n + 1) + ' has no box around it');
        });
        // the ratio took the drawing's own corner, and the drawing keeps at
        // least 20px clear of it, truck or trailer
        const box = document.querySelector('.sp2-ln.on .sp2-rig-box').getBoundingClientRect();
        const ratioBtn = document.querySelector('.sp2-ln.on .sp2-rig-box .sp2-pie-btn');
        if (!ratioBtn) throw new Error('the ratio is not in the drawing\u2019s corner');
        const rb2 = ratioBtn.getBoundingClientRect();
        if (box.right - rb2.right > 14 || rb2.top - box.top > 14)
          throw new Error('the ratio is ' + Math.round(box.right - rb2.right) +
                          'px in and ' + Math.round(rb2.top - box.top) + 'px down');
        [...document.querySelectorAll('.sp2-ln.on .sp2-sv')].forEach((a, n) => {
          const gap = a.getBoundingClientRect().top - rb2.bottom;
          if (gap < 20)
            throw new Error('vehicle ' + (n + 1) + ' comes within ' + Math.round(gap) +
                            'px of the ratio');
        });
        btn.click();
        const sh = document.getElementById('sp2HosSheet');
        if (!sh.classList.contains('on')) throw new Error('the sheet did not open');
        if (sh.dataset.size !== 'rec') throw new Error('the sheet is not the recommendation size');
        if (!sh.querySelector('.sp2-rec-art .sp2-sv'))
          throw new Error('the sheet does not draw the rig');
        const offers = [...sh.querySelectorAll('.sp2-rec-row')];
        if (!offers.length) throw new Error('the sheet offers nothing on a rig with room');
        if (!offers[0].querySelector('.sp2-rec-match'))
          throw new Error('an offer does not carry its match');
        if (!/\d+% match/.test(offers[0].querySelector('.sp2-rec-match').textContent))
          throw new Error('the match is not said in the words the cards use');

        // adding fills the rig IN the sheet, and leaves it open
        const readBefore = sh.querySelector('.sp2-rec-read').textContent;
        const firstId = offers[0].querySelector('.sp2-sg-id').textContent;
        const cardsBefore = offers.length;
        offers[0].querySelector('.sp2-sg-add').click();
        if (!document.getElementById('sp2HosSheet').classList.contains('on'))
          throw new Error('adding closed the sheet');
        const readAfter = document.querySelector('#sp2HosSheet .sp2-rec-read').textContent;
        if (readAfter === readBefore)
          throw new Error('the rig in the sheet did not fill: ' + readAfter);

        // the card stays, says it is added, and offers the way back off
        const card = () => [...document.querySelectorAll('#sp2HosSheet .sp2-rec-row')]
          .find(c => c.querySelector('.sp2-sg-id').textContent === firstId);
        if (!card()) throw new Error('the card left the sheet when it was added');
        if (document.querySelectorAll('#sp2HosSheet .sp2-rec-row').length < cardsBefore)
          throw new Error('the sheet lost cards on an add');
        // a tick says it is on the rig — the card itself does not change colour
        const mark = card().querySelector('.sp2-rec-added');
        if (!mark) throw new Error('the added card carries no mark');
        if (!mark.querySelector('svg')) throw new Error('the mark has no tick');
        if (!/Added/.test(mark.textContent)) throw new Error('it does not say it is added');
        const plainBg = getComputedStyle([...document.querySelectorAll('#sp2HosSheet .sp2-rec-row')]
          .find(c => !c.classList.contains('on')) || card()).backgroundColor;
        if (getComputedStyle(card()).backgroundColor !== plainBg)
          throw new Error('the added card changed colour');
        const off = card().querySelector('.sp2-btn.out');
        if (!off || !/Remove/.test(off.textContent))
          throw new Error('an added card offers no way to take it off');
        if (card().querySelector('.sp2-sg-add'))
          throw new Error('an added card still offers Add');

        // and taking it off puts the card, and the rig, back as they were
        off.click();
        if (!card()) throw new Error('the card left the sheet when it was removed');
        if (card().querySelector('.sp2-rec-added')) throw new Error('it still reads as added');
        if (!card().querySelector('.sp2-sg-add')) throw new Error('it cannot be added again');
        if (document.querySelector('#sp2HosSheet .sp2-rec-read').textContent !== readBefore)
          throw new Error('the rig did not come back to where it was');
        // put it back on, so Apply has something to land
        card().querySelector('.sp2-sg-add').click();

        // Apply closes it, and the board behind says the same thing
        document.querySelector('#sp2HosFoot .sp2-btn').click();
        if (document.getElementById('sp2HosSheet').classList.contains('on'))
          throw new Error('Apply did not close the sheet');
        const now = document.querySelector('.sp2-ln.on .sp2-ln-cap').textContent.trim();
        const r2 = sp2RigRoom(k);
        if (now.indexOf(r2.usedPct + '%') < 0)
          throw new Error('the board reads "' + now + '", the tanks are ' + r2.usedPct + '% full');
      } finally {
        sp2VerPick('v1');
        SP2_ORDERS.forEach((o, i) => { o.driver = keepDrv[i]; });
        d.load = keepLoad; d.tload = keepT;
        sp2Render();
      }
      // and V1 has its units back
      if (!document.querySelector('.sp2-ln.on .sp2-ln-stops'))
        throw new Error('V1 lost the chips unit');
      if (document.querySelector('.sp2-ln.on .sp2-rig-t.rec'))
        throw new Error('V1 carries V2\u2019s button');
    });

    step('a whole block goes onto a rig in one drag', () => {
      // The point of the block: a driver's orders are planned onto their rig
      // together, not one card at a time, and corrected on the rig afterwards.
      const key = Object.keys(SP2_DRIVERS)
        .find(k => SP2_ORDERS.filter(o => o.driver === k).length >= 2);
      if (!key) throw new Error('no driver is carrying two orders');
      const d = SP2_DRIVERS[key];
      const keepF = JSON.parse(JSON.stringify(sp2Facet)), keepS = sp2Sort, keepQ = sp2Quick;
      const keepL = JSON.parse(JSON.stringify(d.load)), keepT = JSON.parse(JSON.stringify(d.tload));
      try {
        sp2PickDriver(key);
        sp2SetQuick('all'); sp2SetSort('driver');
        sp2ClearGo(key, 'all');
        const block = [...document.querySelectorAll('.sp2-dg')].find(g => {
          const n = g.querySelector('.sp2-dg-n');
          return n && n.textContent === d.name;
        });
        if (!block) throw new Error('no block for ' + d.name);
        const ids = [...block.querySelectorAll('.sp2-card')].map(c => c.dataset.id);
        const head = block.querySelector('.sp2-dg-hd');
        if (head.getAttribute('draggable') !== 'true')
          throw new Error('the head card cannot be dragged');
        const dt = new DataTransfer();
        const fire = (el, type) => { const e = new DragEvent(type, { bubbles:true, cancelable:true, dataTransfer:dt });
          el.dispatchEvent(e); return e; };
        fire(head, 'dragstart');
        if (!document.getElementById('sp2Body').classList.contains('dragging'))
          throw new Error('dragging the block never started');
        if ((sp2Drag || []).join(',') !== ids.join(','))
          throw new Error('the drag carries ' + (sp2Drag || []).length + ' of ' + ids.length + ' orders');
        const rig = document.querySelector('.sp2-ln.on .sp2-rig') || document.querySelector('.sp2-rig');
        if (!fire(rig, 'dragover').defaultPrevented) throw new Error('the rig refuses the block');
        fire(rig, 'drop');
        // every order in the block is on that rig, and its gallons are placed
        const want = ids.reduce((a, id) => a + sp2Gal(SP2_ORDERS.find(o => o.id === id)), 0);
        const cap = sp2RigRoom(key).cap;
        const held = sp2Held(key, 'all');
        if (!held) throw new Error('the block dropped and nothing was planned');
        if (want <= cap && held !== want)
          throw new Error('the rig holds ' + held + ' gal of the block\u2019s ' + want);
        if (ids.some(id => SP2_ORDERS.find(o => o.id === id).driver !== key))
          throw new Error('an order in the block did not land on the rig');
        if (document.getElementById('sp2Body').classList.contains('dragging'))
          throw new Error('drag state left hanging');
      } finally {
        sp2ClearGo(key, 'all');
        d.load = keepL; d.tload = keepT;
        sp2Quick = keepQ; sp2Facet = keepF;
        sp2SetSort(keepS);
      }
    });
    step('an order follows to its driver', () => {
      openTruck();
      const card = [...document.querySelectorAll('.sp2-card.planned')][0];
      if (!card) throw new Error('no planned order to click');
      card.click();
      if (!document.querySelector('.sp2-card.sel')) throw new Error('selection not shown');
      const lane = document.querySelector('.sp2-ln.on .sp2-ln-name');
      if (!lane || !lane.textContent.trim()) throw new Error('the order did not select its driver');
    });
    step('ten drivers in each state', () => {
      const keys = Object.keys(SP2_DRIVERS);
      ['driving', 'on-duty', 'off-duty'].forEach(s => {
        const n = keys.filter(k => SP2_DRIVERS[k].state === s).length;
        if (n < 10) throw new Error(s + ' has only ' + n + ' drivers');
      });
      // a planned order carries a driver, an unplanned one does not
      SP2_ORDERS.forEach(o => {
        const planned = !!o.driver;
        if (planned && !SP2_DRIVERS[o.driver]) throw new Error(o.id + ' points at no driver');
      });
      if (!SP2_ORDERS.some(o => !o.driver)) throw new Error('no unplanned orders left');
    });
    step('available crosses the duty states', () => {
      sp2SetDrvFilter('all');
      const all = Object.keys(SP2_DRIVERS);
      const avail = all.filter(k => sp2Avail(SP2_DRIVERS[k]));
      if (!avail.length) throw new Error('nobody is available');
      if (avail.length === all.length) throw new Error('everybody is available — the filter says nothing');
      if (avail.some(k => SP2_DRIVERS[k].state === 'off-duty'))
        throw new Error('an off-duty driver counts as available');
      // a rig with no room is not available, whatever the duty state
      const k = avail[0], d = SP2_DRIVERS[k];
      const caps = SP2_TRUCKS[d.truck].comps.map(c => c.cap);
      const keep = JSON.parse(JSON.stringify(d.load)), hadTrl = d.trailer;
      d.trailer = null; d.tload = [];
      d.load = caps.map(c => ({ p:'UNL87', q:c }));
      if (sp2Avail(d)) throw new Error('a full truck still counts as available');
      d.load = keep; if (hadTrl) sp2AddTrailer(hadTrl, k);
      sp2SetDrvFilter('available');
      if (V2 && +document.getElementById('sp2DrvCount').textContent !== avail.length)
        throw new Error('the count does not match what Available leaves');
      if (!V2 && document.getElementById('sp2dAv').textContent !== String(avail.length))
        throw new Error('the Available count does not match');
      if (document.querySelectorAll('.sp2-ln').length !== avail.length)
        throw new Error('the Available tab shows ' + document.querySelectorAll('.sp2-ln').length +
                        ' drivers, not ' + avail.length);
      sp2SetDrvFilter('all');
    });
    step('the roster filters and searches', () => {
      sp2SetDrvFilter('all');
      const all = document.querySelectorAll('.sp2-ln').length;
      sp2SetDrvFilter('off-duty');
      const off = document.querySelectorAll('.sp2-ln').length;
      if (off >= all || !off) throw new Error('state filter did nothing: ' + off + '/' + all);
      // and what it leaves really is off duty — leave is its own word now
      [...document.querySelectorAll('.sp2-ln')].forEach(l => {
        const d = SP2_DRIVERS[l.dataset.k];
        if (d.state !== 'off-duty' || (V2 && d.leave))
          throw new Error(d.name + ' is showing under Off duty');
      });
      sp2SetDrvFilter('all');
      const box = document.getElementById('sp2DrvSearch');
      box.value = SP2_DRIVERS.d0.name.split(' ')[0];
      sp2RenderUnit();
      if (document.querySelectorAll('.sp2-ln').length !== 1) throw new Error('search did not narrow to one');
      box.value = ''; sp2RenderUnit();
    });
    step('dragging an order loads the truck', () => {
      sp2SetQuick('all'); sp2PickDriver('d20'); unloadRig();
      const un = SP2_ORDERS.filter(o => !o.driver)[0];
      if (!un) throw new Error('no unplanned order to drag');
      const card = [...document.querySelectorAll('.sp2-card')]
        .find(c => c.querySelector('.sp2-ord').textContent === un.id);
      if (!card) throw new Error(un.id + ' is not on the timeline');
      const dt = new DataTransfer();
      const fire = (el, type) => { const e = new DragEvent(type, { bubbles:true, cancelable:true, dataTransfer:dt });
        el.dispatchEvent(e); return e; };
      fire(card, 'dragstart');
      if (!document.getElementById('sp2Body').classList.contains('dragging'))
        throw new Error('drag never started');
      const wrap = document.querySelector('.sp2-ln.on .sp2-rig') || document.querySelector('.sp2-rig');
      if (!fire(wrap, 'dragover').defaultPrevented) throw new Error('the rig refuses the drop');
      fire(wrap, 'drop');
      if (un.driver !== 'd20') throw new Error('drop did not plan the order onto the driver');
      const load = SP2_DRIVERS.d20.load.filter(l => l.q > 0);
      if (!load.length) throw new Error('nothing went into the compartments');
      if (load.some(l => !l.p)) throw new Error('a compartment holds gallons but no product');
      if (document.getElementById('sp2Body').classList.contains('dragging'))
        throw new Error('drag state left hanging');
      unloadRig(); un.driver = '';
    });
    step('one product per compartment, blends aside', () => {
      sp2PickDriver('d20'); unloadRig();
      const o = SP2_ORDERS.filter(x => !x.driver)[0];
      const keep = JSON.parse(JSON.stringify(o.prods));
      o.prods = [{ p:'UNL87', q:600 }, { p:'CLR DSL', q:600 }];
      sp2Drag = o.id;
      sp2Drop({ preventDefault(){}, stopPropagation(){}, dataTransfer:{ getData: () => o.id } }, 'auto', -1);
      const used = SP2_DRIVERS.d20.load.filter(l => l.q > 0).map(l => l.p);
      if (new Set(used).size !== used.length) throw new Error('two products share a compartment');
      o.prods = keep; o.driver = ''; unloadRig();
    });
    step('every driver maps to a truck', () => {
      Object.keys(SP2_DRIVERS).forEach(k => {
        sp2PickDriver(k);
        const lane = document.querySelector('.sp2-ln.on');
        if (!lane || !lane.querySelector('.sp2-ln-truck-id').textContent.trim())
          throw new Error(k + ' has no truck');
        if (!lane.querySelector('.sp2-sv')) throw new Error(k + ' has no rig drawn');
      });
      sp2PickDriver('d0');
    });
    step('the selected lane is drawn, the rest are bars', () => {
      openLanes();
      const lanes = [...document.querySelectorAll('.sp2-ln')];
      // tankers ON THE LANES: V2's recommendation sheet draws one of its own,
      // which stays in the closed sheet's body
      const svgs = document.querySelectorAll('.sp2-ln .sp2-sv');
      if (svgs.length !== 1)
        throw new Error('expected one tanker on the lanes, got ' + svgs.length);
      const sel = lanes.find(l => l.classList.contains('on'));
      if (!sel) throw new Error('no lane is selected');
      if (!sel.querySelector('.sp2-sv')) throw new Error('the tanker is not on the selected lane');
      if (sel.querySelector('.sp2-bars')) throw new Error('the selected lane also has bars');
      lanes.filter(l => l !== sel).forEach(l => {
        // V2 shows the compartments only where there is something in them; a
        // lane with nothing planned says so in a line instead
        const planned = SP2_ORDERS.some(o => o.driver === l.dataset.k);
        if (V2 && !planned) {
          if (l.querySelector('.sp2-bars')) throw new Error(l.dataset.k + ' draws empty boxes');
          if (!l.querySelector('.sp2-ln-none'))
            throw new Error(l.dataset.k + ' has nothing planned and does not say so');
        } else if (!l.querySelector('.sp2-bars')) {
          throw new Error(l.dataset.k + ' has no bars');
        }
        if (l.querySelector('.sp2-sv')) throw new Error(l.dataset.k + ' is drawn but not selected');
      });
    });
    step('the tanker is a tanker', () => {
      const svg = document.querySelector('.sp2-sv');
      // tank, fuel, domes, wheels, chassis and a tractor — the parts that make
      // it read as a truck rather than a bar chart
      // four bogie wheels, three concentric circles each, as the design draws them
      if (svg.querySelectorAll('circle').length < 12) throw new Error('fewer than four wheels');
      if (!svg.querySelector('clipPath')) throw new Error('the tank does not clip its fuel');
      // the tractor is the design's own artwork, not something redrawn by hand
      const art = [...svg.querySelectorAll('image')];
      if (art.length < 8) throw new Error('only ' + art.length + ' pieces of the design artwork are used');
      if (art.some(i => !/^data:image\/svg\+xml;base64,/.test(i.getAttribute('href'))))
        throw new Error('an asset is not inlined — it would break the single file');
      // Beside the table the drawing carries no name: the head row above it
      // already says which rig it is and what kind. (Pavan, 2026-12-03)
      if (svg.querySelector('.sp2-sv-tag'))
        throw new Error('the drawing names the rig the head row already named');
      if (document.querySelector('.sp2-ln.on .sp2-ln-truck-id').textContent
            .indexOf(SP2_DRIVERS[sp2Driver].truck) < 0)
        throw new Error('nothing above the drawing names the rig');
      // centred in the lane: equal air either side, or flush when it runs long
      const box = svg.closest('.sp2-rig');
      const left = svg.getBoundingClientRect().left - box.getBoundingClientRect().left;
      const slack = box.clientWidth - svg.getBoundingClientRect().width;
      if (slack > 2 && Math.abs(left - slack / 2) > 2)
        throw new Error('the rig sits ' + Math.round(left) + 'px in, not centred in ' + Math.round(slack) + 'px of slack');
      const k = document.querySelector('.sp2-ln.on').dataset.k;
      const n = SP2_TRUCKS[SP2_DRIVERS[k].truck].comps.length +
                (SP2_DRIVERS[k].trailer ? SP2_TRAILERS[SP2_DRIVERS[k].trailer].caps.length : 0);
      // V2's drawing names the compartment and nothing else — the table beside
      // it carries the product, so count the compartment labels
      const drawn = svg.querySelectorAll(V2 ? '.sp2-sv-c' : '.sp2-sv-p').length;
      if (drawn !== n) throw new Error('compartments drawn do not match the rig');
      // a wave, not a flat lid — the design's surface is a cubic
      const liq = [...svg.querySelectorAll('.sp2-sv-liq')];
      if (liq.length && !/[CcQq]/.test(liq[0].getAttribute('d')))
        throw new Error('the fuel surface is flat');
    });
    step('the fuel stands at the level it says', () => {
      const svg = document.querySelector('.sp2-sv');
      const k = document.querySelector('.sp2-ln.on').dataset.k, d = SP2_DRIVERS[k];
      let caps = SP2_TRUCKS[d.truck].comps.map(c => c.cap), load = d.load.slice();
      if (d.trailer) { caps = caps.concat(SP2_TRAILERS[d.trailer].caps); load = load.concat(d.tload); }
      const liq = [...svg.querySelectorAll('.sp2-sv-liq')];
      const filled = caps.filter((c, i) => (load[i].q || 0) > 0).length;
      if (liq.length !== filled) throw new Error('fuel drawn in ' + liq.length + ' of ' + filled + ' loaded compartments');
      // read the surface back off the path and check it against the gallons
      let seen = 0;
      caps.forEach((cap, i) => {
        if (!(load[i].q > 0)) return;
        const pct = Math.min(100, Math.round(load[i].q / cap * 100));
        const want = TK.y + TK.h * (1 - pct / 100);
        const got = parseFloat(liq[seen++].dataset.top);
        if (Math.abs(got - want) > 0.6)
          throw new Error('C' + (i + 1) + ' stands at ' + got + ' but ' + pct + '% is ' + want.toFixed(1));
      });
      // and every compartment still states its own facts — in V2 that is the
      // table beside the drawing, one row per compartment
      if (V2) {
        const names = compNames();
        if (names.length !== caps.length)
          throw new Error('the table lists ' + names.length + ' of ' + caps.length + ' compartments');
        const qty = document.querySelectorAll('.sp2-ln.on .sp2-ct input.sp2-cell');
        if (qty.length !== caps.length) throw new Error('a compartment has no quantity');
        caps.forEach((cap, i) => {
          const want = load[i].q > 0 ? load[i].p : 'Empty';
          if (names[i].indexOf(want) < 0)
            throw new Error('row ' + (i + 1) + ' reads ' + names[i] + ', not ' + want);
          if (qty[i].value !== load[i].q.toLocaleString())
            throw new Error('row ' + (i + 1) + ' reads ' + qty[i].value + ', not ' + load[i].q.toLocaleString());
        });
        // the drawing names the product \u2014 a coloured compartment with no word in
        // it is a colour nobody can read \u2014 but leaves the numbers to the table
        if (svg.querySelectorAll('.sp2-sv-q, .sp2-sv-s').length)
          throw new Error('the drawing repeats the numbers the table already carries');
        const drawn = [...svg.querySelectorAll('.sp2-sv-p')].map(e => e.textContent);
        const holding = load.filter(l => l.q > 0).map(l => l.p);
        if (drawn.length !== holding.length)
          throw new Error('the drawing names ' + drawn.length + ' products for ' +
                          holding.length + ' loaded compartments');
        holding.forEach((pn, i) => {
          if (drawn[i] !== pn) throw new Error('the drawing says ' + drawn[i] + ', the tank holds ' + pn);
        });
        // and every one of them is drawn in a fill of its own, never as nothing
        [...svg.querySelectorAll('.sp2-sv-liq')].forEach(e => {
          const f = e.getAttribute('fill');
          if (!f || f === 'transparent' || f === 'none')
            throw new Error('fuel in a tank is drawn as nothing');
        });
        return;
      }
      if (svg.querySelectorAll('.sp2-sv-p').length !== caps.length)
        throw new Error('a compartment has no product label');
      if (svg.querySelectorAll('.sp2-sv-q').length !== caps.length)
        throw new Error('a compartment has no quantity label');
    });
    step('the drawing survives a trailer', () => {
      const k = document.querySelector('.sp2-ln.on').dataset.k;
      const had = SP2_DRIVERS[k].trailer;
      const sel = V2 ? '.sp2-sv-c' : '.sp2-sv-p';
      // V2 draws a vehicle per SVG, so the rig is however many of them there are
      const drawn = q => [...document.querySelectorAll('.sp2-ln.on .sp2-sv, .sp2-sv')]
        .reduce((n, s2) => n + s2.querySelectorAll(q).length, 0);
      const before = drawn(sel);
      const rowsBefore = V2 ? compNames().length : 0;
      sp2AddTrailer('TR-660', k);
      const svg = document.querySelector('.sp2-sv');
      if (!svg) throw new Error('the tanker vanished when a trailer was hitched');
      if (drawn(sel) !== before + SP2_TRAILERS['TR-660'].caps.length)
        throw new Error('the trailer compartments were not drawn');
      // the table beside it grows with the rig
      if (V2 && compNames().length !== rowsBefore + SP2_TRAILERS['TR-660'].caps.length)
        throw new Error('the trailer compartments are not in the table');
      if (drawn('clipPath') < 2) throw new Error('the two tanks share one clip');
      if (V2) {
        // The trailer is drawn UNDER the truck, each at the width it would have
        // had alone: one SVG per vehicle, so the box can space them. Nose to
        // tail they shared one line and both came out half the size, in a box
        // with air above and below to spare.
        const rig = document.querySelector('.sp2-ln.on .sp2-rig');
        const arts = [...rig.querySelectorAll('.sp2-sv')];
        if (arts.length !== 2)
          throw new Error('a hitched rig is drawn as ' + arts.length + ' thing(s), not two');
        // one scale for both, or the shorter trailer comes out looking bigger
        // than the truck pulling it
        if (arts[0].getAttribute('viewBox') !== arts[1].getAttribute('viewBox'))
          throw new Error('the two vehicles are drawn at different scales');
        const tanks = arts.map(a => +a.querySelector('clipPath rect').getAttribute('x'));
        if (Math.abs(tanks[0] - tanks[1]) > 1)
          throw new Error('the two units do not share a left edge');
        // air above the truck, between the two, and below the trailer, equal
        const rb = rig.getBoundingClientRect();
        const b = arts.map(a => a.getBoundingClientRect());
        const air = [b[0].top - rb.top, b[1].top - b[0].bottom, rb.bottom - b[1].bottom];
        if (Math.max.apply(null, air) - Math.min.apply(null, air) > 2)
          throw new Error('the air above, between and below is ' +
                          air.map(x => x.toFixed(1)).join(' / '));
        if (air[1] < 8) throw new Error('the two vehicles are drawn ' + air[1].toFixed(1) + 'px apart');
        // neither vehicle is named inside the drawing: the head row names the
        // truck and the trailer together
        arts.forEach((a, n) => {
          if (a.querySelector('.sp2-sv-tag'))
            throw new Error('vehicle ' + (n + 1) + ' is named inside the drawing');
        });
        // and the table beside it breaks where the truck's tank ends
        const ct = document.querySelector('.sp2-ln.on .sp2-ct');
        const kids = [...ct.children];
        const at = kids.findIndex(e => e.classList.contains('sp2-ct-split'));
        if (at < 0) throw new Error('the table runs the two tanks together');
        if (kids.filter(e => e.classList.contains('sp2-ct-split')).length !== 1)
          throw new Error('the table breaks more than once');
        const nTruck = SP2_TRUCKS[SP2_DRIVERS[k].truck].comps.length;
        const rowsBefore2 = kids.slice(0, at).filter(e => e.classList.contains('sp2-ct-row')).length;
        if (rowsBefore2 !== nTruck)
          throw new Error('the break falls after ' + rowsBefore2 + ' rows, the truck has ' + nTruck);
        if (!parseFloat(getComputedStyle(kids[at]).height))
          throw new Error('the break has no air in it');

        // hitching is one of the marks over the drawing, never in the head
        const lane = document.querySelector('.sp2-ln.on');
        const cta = lane.querySelector('.sp2-rig-tools .sp2-rig-t.hitch');
        if (!cta) throw new Error('hitching is not among the rig\u2019s own marks');
        if (lane.querySelector('.sp2-ln-truck .sp2-trl-btn, .sp2-ln-truck .sp2-link'))
          throw new Error('the hitch control is still up in the lane head');
        if (!/Remove/.test(cta.title))
          throw new Error('a hitched rig does not offer to drop it: ' + cta.title);
      }
      if (!had) sp2DropTrailer(k); else sp2AddTrailer(had, k);
      // and with no trailer on it, the same place offers to hitch one
      if (!SP2_DRIVERS[k].trailer && V2) {
        const cta2 = document.querySelector('.sp2-ln.on .sp2-rig-tools .sp2-rig-t.hitch');
        if (!cta2 || !/Add a trailer/.test(cta2.title))
          throw new Error('a rig with no trailer is not offered one');
      }
    });
    step('bars show the level without the truck', () => {
      openLanes();
      const lane = [...document.querySelectorAll('.sp2-ln')].find(l => !l.classList.contains('on'));
      const k = lane.dataset.k, d = SP2_DRIVERS[k];
      let caps = SP2_TRUCKS[d.truck].comps.map(c => c.cap), load = d.load.slice();
      if (d.trailer) { caps = caps.concat(SP2_TRAILERS[d.trailer].caps); load = load.concat(d.tload); }
      const bars = [...lane.querySelectorAll('.sp2-bar2')];
      if (bars.length !== caps.length) throw new Error(k + ': bars do not match the rig');
      bars.forEach((b, i) => {
        const want = Math.min(100, Math.round((load[i].q || 0) / caps[i] * 100));
        const got = parseFloat(b.querySelector('.sp2-bar2-fill').style.height);
        if (Math.abs(got - want) > 1) throw new Error(k + ' C' + (i + 1) + ': bar at ' + got + '%, holds ' + want + '%');
      });
    });
    if (!V2) step('compact fits more drivers, and keeps the one you are on', () => {
      const h = () => [...document.querySelectorAll('.sp2-ln')].map(l => l.getBoundingClientRect().height);
      sp2SetDense('full');
      const full = h();
      sp2SetDense('compact');
      const comp = h();
      const sel = [...document.querySelectorAll('.sp2-ln')].findIndex(l => l.classList.contains('on'));
      if (sel < 0) throw new Error('no lane is chosen');
      if (comp[sel] !== full[sel]) throw new Error('the chosen lane shrank in compact');
      const other = sel === 0 ? 1 : 0;
      if (comp[other] >= full[other] - 40)
        throw new Error('compact saved only ' + Math.round(full[other] - comp[other]) + 'px');
      if (!document.querySelector('.sp2-ln.on .sp2-sv')) throw new Error('compact took the tanker away');
      [...document.querySelectorAll('.sp2-ln')].forEach((l, i) => {
        if (i === sel) return;
        if (!l.querySelector('.sp2-bars')) throw new Error('compact dropped the bars');
        if (!l.querySelector('.sp2-bar2-fill')) throw new Error('compact dropped the fuel');
        if (getComputedStyle(l.querySelector('.sp2-bar2-p')).display !== 'none')
          throw new Error('compact still writes the product on every bar');
      });
    });

    if (V2) step('one head narrows both columns', () => {
      sp2ResetWidth();
      // the presets and the filters sit ABOVE the columns, once
      const head = document.querySelector('.sp2-head');
      if (!head) throw new Error('there is no head above the columns');
      const body = document.getElementById('sp2Body');
      if (head.getBoundingClientRect().bottom > body.getBoundingClientRect().top + 1)
        throw new Error('the head is not above the columns');
      if (!head.querySelector('.sp2-vr')) throw new Error('the presets are not in the head');
      if (!head.querySelector('#sp2DrvSearch')) throw new Error('the search is not in the head');
      if (!head.querySelector('#sp2FpBtn')) throw new Error('Filters is not in the head');

      // and no column keeps a filter unit of its own
      ['.sp2-col-orders', '.sp2-col-unit'].forEach(sel => {
        const hdr = document.querySelector(sel + ' .sp2-col-hdr');
        if (hdr.querySelector('.sp2-vr, #sp2DrvSearch, #sp2FpBtn, [data-q], [data-d], [data-s]'))
          throw new Error(sel + ' still carries a filter of its own');
        // it keeps its name, its count and how it shows itself
        const id = hdr.querySelector('.sp2-col-id');
        const name = id.querySelector('.sp2-col-title').getBoundingClientRect();
        const n = id.querySelector('.sp2-count').getBoundingClientRect();
        if (n.left - name.right > 10)
          throw new Error(sel + ': the count sits off the name');
        if (!hdr.querySelector('.sp2-tools-r')) throw new Error(sel + ' lost its display tools');
        if (!hdr.querySelector('.sp2-shelf')) throw new Error(sel + ' has no chip shelf');
      });

      // every icon tool carries its own outline, and the timeline switch is
      // one bordered pill of two segments with the live view filled
      const sw = document.querySelector('.sp2-col-orders .sp2-vsw');
      if (!sw) throw new Error('the timeline icons are not in one box');
      if (parseFloat(getComputedStyle(sw).borderTopWidth) < 1)
        throw new Error('the timeline switch has no outline');
      if (sw.querySelectorAll('[data-v]').length !== 2)
        throw new Error('the switch does not hold both views');
      if (!sw.querySelector('[data-v].on')) throw new Error('neither view reads as the live one');
      const all = document.getElementById('sp2AllBtn');
      if (parseFloat(getComputedStyle(all).borderTopWidth) < 1)
        throw new Error('expand-all has no outline');

      // the orders column keeps only how it DRAWS itself: the timeline switch,
      // the expand-all and the way out to its own window. Sort orders a list,
      // so it went up with Filters.
      const o = document.querySelector('.sp2-col-orders .sp2-col-hdr');
      if (o.querySelector('#sp2SortBtn')) throw new Error('sort is still on the orders column');
      if (!head.querySelector('#sp2SortBtn')) throw new Error('sort is not in the head');
      const kept = [...o.querySelectorAll('.sp2-tools-r button')]
        .map(b => b.id || b.getAttribute('data-v') || (/sp2PopOut/.test(b.getAttribute('onclick') || '') ? 'pop' : '?'));
      if (kept.join() !== 'h,v,sp2AllBtn,pop')
        throw new Error('the orders column carries ' + kept.join(' ') +
                        ', not the switch, expand-all and pop-out');
      // and the band over the lanes is gone: the column already names itself
      if (document.querySelector('.sp2-ln-hdr'))
        throw new Error('the lanes still carry a header band');
      if (document.querySelector('.sp2-col-unit [data-v]'))
        throw new Error('the rigs column grew a view switch');
    });

    if (V2) step('a preset speaks for itself, and chips speak for you', () => {
      // back on the preset, unchanged
      sp2VrPick('vAvail');
      if (sp2ViewDirty()) throw new Error('the preset reads as changed the moment it is picked');
      const so = document.getElementById('sp2ShelfO'), sd = document.getElementById('sp2ShelfD');
      if (getComputedStyle(so).display !== 'none' || getComputedStyle(sd).display !== 'none')
        throw new Error('a preset showing unchanged still puts chips up');
      // the narrowing is real even though nothing is on the shelf
      if (!(sp2Facet.ostatus || []).length || !(sp2Facet.room || []).length)
        throw new Error('the preset applied nothing');

      // add one of your own and they come back, the whole set of them
      sp2FpToggle();
      sp2FpPick('Hubs');
      sp2FpTick('hub', SP2_DRIVERS[Object.keys(SP2_DRIVERS)[0]].hub);
      sp2FpApply();
      if (!sp2ViewDirty()) throw new Error('a filter on top of a preset did not change it');
      if (getComputedStyle(sd).display === 'none')
        throw new Error('a filter you applied yourself shows no chip');
      if (sd.textContent.indexOf('Hub') < 0) throw new Error('the chip does not name what you added');
      if (sd.textContent.indexOf('Available') < 0)
        throw new Error('the chips show only the change, not the whole narrowing');

      // and putting the preset back takes them away again
      sp2VrPick('vAvail');
      if (getComputedStyle(sd).display !== 'none') throw new Error('the chips stayed after the reset');
    });

    if (V2) step('each column wears its own chips', () => {
      // off the presets, so the chips answer only to what is applied — a
      // preset showing unchanged speaks for itself and puts none up
      sp2VrAll();
      sp2FpClear();
      sp2SetQuick('unplanned');                    // an order narrowing
      const shelfO = document.getElementById('sp2ShelfO');
      const shelfD = document.getElementById('sp2ShelfD');
      if (getComputedStyle(shelfO).display === 'none')
        throw new Error('the orders column shows no chip for its own filter');
      if (getComputedStyle(shelfD).display !== 'none')
        throw new Error('an order filter put a chip on the rigs column');
      if (shelfO.textContent.indexOf('Unplanned') < 0)
        throw new Error('the chip does not name the value');

      sp2SetDrvFilter('available');                // a rig narrowing
      if (getComputedStyle(shelfD).display === 'none')
        throw new Error('the rigs column shows no chip for its own filter');
      if (shelfD.textContent.indexOf('Available') < 0)
        throw new Error('the rig chip does not name the value');

      // and each shelf's Clear all clears only its own column
      shelfO.querySelector('.sp2-shelf-clr').click();
      if ((sp2Facet.ostatus || []).length) throw new Error('the orders chips did not clear');
      if (!(sp2Facet.room || []).length) throw new Error('clearing orders cleared the rigs too');
      sp2FpClear();
    });

    if (V2) step('sort and the rest of the filters live behind their own icons', () => {
      // the order narrowings are facets in the common panel now
      const st = SP2_FACETS.filter(f => f.k === 'ostatus')[0];
      if (!st || st.c !== 'orders') throw new Error('status is not an order facet');
      ['Unplanned', 'Planned', 'Outside'].forEach(v => {
        if (st.opts.indexOf(v) < 0) throw new Error(v + ' is not a status');
      });
      if (!SP2_FACETS.some(f => f.k === 'oblend' && f.c === 'orders'))
        throw new Error('Blend is not an order facet');
      if (document.getElementById('sp2Quick')) throw new Error('the quick filters are still here');

      // sorting is its own icon, and the two never stand open together
      const spop = document.getElementById('sp2SortPop');
      if (!spop) throw new Error('there is no sort icon');
      ['time', 'fit', 'driver'].forEach(o => {
        if (!spop.querySelector('[data-o="' + o + '"]')) throw new Error(o + ' is not a sort');
      });
      sp2SortToggle();
      if (getComputedStyle(spop).display === 'none') throw new Error('the sort does not open');
      sp2FpToggle();                              // the head's Filters
      if (getComputedStyle(spop).display !== 'none') throw new Error('both menus stand open');
      sp2FltClose();

      // picking a sort is one choice, so the menu closes behind it and the
      // button says what the list is now in
      sp2SortToggle();
      spop.querySelector('[data-o="driver"]').click();
      if (getComputedStyle(spop).display !== 'none')
        throw new Error('the sort menu stays open over the list it just re-ordered');
      if (document.getElementById('sp2SortN').textContent !== 'Driver')
        throw new Error('the Sort button does not say what the list is in');
      sp2SetSort('time');
      if (document.getElementById('sp2SortBtn').classList.contains('on'))
        throw new Error('the natural order still reads as sorted');

      // fit needs a rig; without one it is offered but not usable
      const keep = sp2Driver;
      sp2Worked = {};                            // not what this step is about
      // A click inside the open rig no longer lets go of it — you leave a rig
      // by going to another one — so the no-rig state is set here directly.
      sp2LaneClick(keep);
      if (sp2Driver !== keep)
        throw new Error('clicking inside the rig being worked on let go of it');
      sp2Driver = null; sp2Render();
      if (!spop.querySelector('[data-o="fit"]').disabled)
        throw new Error('fit is offered with no rig to fit');
      if (sp2Sort !== 'time') throw new Error('the list is still ranked against nothing');
      sp2PickDriver(keep);
      if (spop.querySelector('[data-o="fit"]').disabled)
        throw new Error('fit is still locked with a rig chosen');
    });

    if (V2) step('sorting by driver puts each run together', () => {
      sp2SetQuick('all');
      sp2SetSort('driver');
      const seen = {};
      let last = '';
      sp2Visible().forEach(o => {
        const who = o.driver ? SP2_DRIVERS[o.driver].name : '';
        if (who !== last) {
          if (seen[who]) throw new Error(who + "'s orders are split up the list");
          seen[who] = true;
          if (!who && last === '') throw new Error('unplanned work leads a driver sort');
          last = who;
        }
      });
      // and the unplanned fall to the bottom, since this is a planned reading
      const list = sp2Visible();
      const firstBare = list.findIndex(o => !o.driver);
      if (firstBare >= 0 && list.slice(firstBare).some(o => o.driver))
        throw new Error('an unplanned order is above a planned one');
      // a time axis cannot carry it
      if (!document.querySelector('[data-v="h"]').disabled)
        throw new Error('the horizontal view is still offered under a driver sort');
      sp2SetSort('time');
      sp2SetQuick('unplanned');
    });

    if (V2) step('Outside is the orders a run does not reach in time', () => {
      sp2SetQuick('outside');
      const shown = sp2Visible();
      const late = {};
      Object.keys(SP2_DRIVERS).forEach(k => sp2Route(k).forEach(r => {
        if (r.kind === 'late') late[r.o.id] = true;
      }));
      if (!Object.keys(late).length) throw new Error('nothing in the day misses its window');
      shown.forEach(o => {
        if (!late[o.id]) throw new Error(o.id + ' is shown as outside and makes its window');
      });
      Object.keys(late).forEach(id => {
        if (!shown.some(o => o.id === id)) throw new Error(id + ' misses its window and is not shown');
      });
      const stf = SP2_FACETS.filter(f => f.k === 'ostatus')[0];
      if (sp2OrderCountFor(stf, 'Outside') !== Object.keys(late).length)
        throw new Error('the count does not match the list');
      sp2SetQuick('unplanned');
    });

    step('a lane takes the drop, whoever is selected', () => {
      if (V2) sp2SetQuick('all');        // the head opens narrowed to unplanned
      sp2SetDrvFilter('all');
      const lanes = [...document.querySelectorAll('.sp2-ln')];
      const target = lanes.find(l => l.dataset.k !== sp2Driver);
      const k = target.dataset.k;
      unloadRig(k);
      const un = SP2_ORDERS.filter(o => !o.driver)[0];
      if (!un) throw new Error('no unplanned order to drag');
      const card = [...document.querySelectorAll('.sp2-card')]
        .find(c => c.querySelector('.sp2-ord').textContent === un.id);
      if (!card) throw new Error(un.id + ' is not on the timeline');
      const dt = new DataTransfer();
      const fire = (el, type) => { const e = new DragEvent(type, { bubbles:true, cancelable:true, dataTransfer:dt });
        el.dispatchEvent(e); return e; };
      fire(card, 'dragstart');
      const lane = [...document.querySelectorAll('.sp2-ln')].find(l => l.dataset.k === k);
      if (!fire(lane, 'dragover').defaultPrevented) throw new Error('the lane refuses the drop');
      fire(lane, 'drop');
      if (un.driver !== k) throw new Error('order went to ' + un.driver + ', not the lane it was dropped on');
      if (!SP2_DRIVERS[k].load.some(l => l.q > 0)) throw new Error('nothing went into that truck');
      unloadRig(k); un.driver = ''; sp2RenderUnit();
    });
    step('a lane hitches its own trailer', () => {
      const k = [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k).find(x => !SP2_DRIVERS[x].trailer);
      sp2AddTrailer('TR-200', k);
      if (SP2_DRIVERS[k].trailer !== 'TR-200') throw new Error('trailer not hitched to that lane');
      const lane = [...document.querySelectorAll('.sp2-ln')].find(l => l.dataset.k === k);
      if (lane.querySelector('.sp2-ln-truck-id').textContent.indexOf('TR-200') < 0)
        throw new Error('the lane does not name its trailer');
      sp2DropTrailer(k);
      if (SP2_DRIVERS[k].trailer) throw new Error('trailer would not come off');
    });
    step('the rig faces left and leaves air either side', () => {
      sp2ResetWidth();
      sp2PickDriver('d0');
      const box = document.querySelector('.sp2-rig'), svg = box.querySelector('.sp2-sv');
      const slack = box.clientWidth - svg.getBoundingClientRect().width;
      if (V2) {
        // the split scales the drawing to the column it is given, so what has
        // to hold is that it fits — the fixed side padding is V1's rule
        const col = box.closest('.sp2-two-r');
        if (!col) throw new Error('the drawing is not beside the table');
        if (svg.getBoundingClientRect().width > col.getBoundingClientRect().width + 1)
          throw new Error('the rig spills past its column');
        // the drawing has a card of its own, built like the table's, and it
        // takes the band's height \u2014 whichever of the two is taller
        const card = col.querySelector('.sp2-rig-box');
        if (!card) throw new Error('the drawing has no box');
        // One box around the pair, and the table's own ending edge divides it
        // from the drawing \u2014 the drawing's half carries no rim of its own.
        const band2 = col.closest('.sp2-two');
        const bs = getComputedStyle(band2);
        if (parseFloat(bs.borderTopWidth) < 1) throw new Error('the band has no rim');
        if (parseFloat(bs.borderRadius) <= 0) throw new Error('the band has square corners');
        if (parseFloat(getComputedStyle(card).borderTopWidth) > 0)
          throw new Error('the drawing is boxed inside the box');
        const tblCard = document.querySelector('.sp2-ln.on .sp2-two-l');
        if (parseFloat(getComputedStyle(tblCard).borderRightWidth) < 1)
          throw new Error('nothing divides the table from the drawing');
        const tbl = document.querySelector('.sp2-ln.on .sp2-two-l .sp2-ct');
        if (!tbl) throw new Error('there is no compartment card to measure against');
        const mid = card.querySelector('.sp2-rig-mid') || card;
        // the drawing centres in the room BELOW the marks, not in the whole
        // box: 20px of that room is the floor it keeps under them
        const mcs = getComputedStyle(mid), mr = mid.getBoundingClientRect();
        const cb = { top: mr.top + parseFloat(mcs.paddingTop),
                     bottom: mr.bottom - parseFloat(mcs.paddingBottom),
                     left: mr.left + parseFloat(mcs.paddingLeft),
                     right: mr.right - parseFloat(mcs.paddingRight) };
        const tb = tbl.getBoundingClientRect();
        const outer = card.getBoundingClientRect();
        if (outer.height < Math.max(tb.height, svg.getBoundingClientRect().height) - 2)
          throw new Error('the box is ' + Math.round(outer.height) + 'px against a ' +
                          Math.round(tb.height) + 'px table');
        // and the truck sits in the middle of it, both ways
        const sb = svg.getBoundingClientRect();
        if (Math.abs((sb.top - cb.top) - (cb.bottom - sb.bottom)) > 2)
          throw new Error('the truck is not centred down the box');
        if (Math.abs((sb.left - cb.left) - (cb.right - sb.right)) > 2)
          throw new Error('the truck is not centred across the box');
      } else {
        // when the compartments are already at their floor the rig cannot give
        // back the full padding; it just must not spill past the lane
        const atFloor = svg.getBoundingClientRect().width >= box.clientWidth - 2 * TK_SIDE_PAD - 2;
        if (!atFloor && Math.abs(slack - 2 * TK_SIDE_PAD) > 6)
          throw new Error('leaves ' + Math.round(slack / 2) + 'px a side, not ' + TK_SIDE_PAD);
        if (slack < -2) throw new Error('the rig spills past the lane by ' + Math.round(-slack) + 'px');
      }
      // the tractor is flipped about its own middle, and drawn first
      const flipped = [...svg.querySelectorAll('g')].some(g => /scale\(-1,1\)/.test(g.getAttribute('transform') || ''));
      if (!flipped) throw new Error('the tractor is not mirrored');
      const cab = svg.querySelector('image[href^="data:"]').getBoundingClientRect();
      const tank = svg.querySelector('.sp2-sv-liq, .sp2-sv-p, .sp2-sv-c').getBoundingClientRect();
      if (cab.left > tank.left) throw new Error('the cab is still behind the tank');
    });
    step('an unselected lane is one box, divided', () => {
      openLanes();
      const lane = [...document.querySelectorAll('.sp2-ln')].find(l => !l.classList.contains('on'));
      const boxes = lane.querySelectorAll('.sp2-barbox');
      if (!boxes.length) throw new Error('no box');
      const k = lane.dataset.k, d = SP2_DRIVERS[k];
      if (boxes.length !== (d.trailer ? 2 : 1)) throw new Error('one box per vehicle, got ' + boxes.length);
      const cells = [...boxes[0].querySelectorAll('.sp2-bar2')];
      if (cells.length < 2) throw new Error('the box is not divided');
      // divided, not a row of separate tiles: no gaps between the compartments
      const gap = cells[1].getBoundingClientRect().left - cells[0].getBoundingClientRect().right;
      if (gap > 2) throw new Error('the compartments are still separate boxes (' + Math.round(gap) + 'px apart)');
    });
    step('the chosen lane wears the DS\u2019s selected card', () => {
      const on = document.querySelector('.sp2-ln.on');
      // V2 made the lane two cards standing on a white column, so the lift
      // belongs to the cards; the lane itself is only the row that holds them
      const lifts = V2 ? [...on.querySelectorAll(':scope > .sp2-ln-drv, :scope > .sp2-ln-day')]
                       : [on];
      if (V2 && lifts.length !== 2) throw new Error('the lane is not two cards');
      // A card you have chosen is the grey the DS board card wears when it is
      // open, with the rim that beats a card's own rim - NOT the brand wash,
      // which belongs to a ticked row or a chosen preset.
      // In the merged bundle the tokens are declared on the screen's own root,
      // not on the document's, so they are read from the element being measured.
      const tok = (n, from) => getComputedStyle(from || document.documentElement)
        .getPropertyValue(n).trim();
      const hex = c => '#' + c.match(/\d+/g).slice(0, 3)
        .map(n => (+n).toString(16).padStart(2, '0')).join('');
      lifts.forEach(el => {
        const cs = getComputedStyle(el);
        if (cs.boxShadow === 'none') throw new Error('no shadow on the chosen lane');
        // the card you are working IN stays white - a grey card is a card at
        // rest - so what marks it is the rim and the lift, not a fill
        if (hex(cs.backgroundColor) !== tok('--fp-surface-1b', el).toLowerCase())
          throw new Error('the chosen lane is ' + cs.backgroundColor + ', not white');
        if (hex(cs.borderTopColor) !== tok('--fp-outline-2', el).toLowerCase())
          throw new Error('the chosen lane\u2019s rim is ' + cs.borderTopColor +
                          ', not the rim that beats a card\u2019s own');
        if (hex(cs.backgroundColor) === tok('--fp-selected', el).toLowerCase())
          throw new Error('the chosen lane wears the brand wash');
      });
      if (V2) {
        // and the column they stand on is white, not a band
        const col = getComputedStyle(document.querySelector('.sp2-col-unit')).backgroundColor;
        const c = col.match(/\d+/g).map(Number);
        if (Math.min(c[0], c[1], c[2]) < 255) throw new Error('the lane column is not white: ' + col);
      }
    });
    step('the shift says where the driver has got to', () => {
      sp2PickDriver('d0');
      const strip = document.querySelector('.sp2-ln.on .sp2-shift');
      if (!strip) throw new Error('no shift standing on the chosen lane');
      const st = sp2ShiftState(SP2_DRIVERS.d0);
      if (!/left|starts in|ended/.test(strip.textContent)) throw new Error('it does not say how long is left');
      if (!strip.querySelector('.sp2-shift-bar')) throw new Error('no progress through the shift');
      // the three standings all have to be reachable
      const kinds = new Set(Object.keys(SP2_DRIVERS).map(k => sp2ShiftState(SP2_DRIVERS[k]).kind));
      if (kinds.size < 2)
        throw new Error('every driver reads the same at ' + sp2Hhmm(SP2_NOW) + ': ' + [...kinds]);
      if (st.kind === 'running' && !strip.querySelector('.sp2-shift-now'))
        throw new Error('mid-shift but no now marker');
    });
    step('the truck and the driver can both be changed', () => {
      sp2PickDriver('d0');
      const lane = document.querySelector('.sp2-ln.on');
      const tbtn = lane.querySelector('.sp2-ln-truck-id');
      if (tbtn.tagName !== 'BUTTON') throw new Error('the truck is not changeable');
      const was = SP2_DRIVERS.d0.truck, other = SP2_DRIVERS.d1.truck, otherDrv = SP2_DRIVERS.d1.name;
      sp2PickTruck('d0', other);
      if (SP2_DRIVERS.d0.truck !== other) throw new Error('the truck did not change');
      if (SP2_DRIVERS.d1.truck !== was) throw new Error('the other driver did not take the old one');
      sp2PickTruck('d0', was);
      // handing it over takes the orders with it
      const mine = SP2_ORDERS.filter(o => o.driver === 'd0').length;
      sp2PickDriverFor('d0', 'd2');
      if (SP2_ORDERS.filter(o => o.driver === 'd2').length !== mine)
        throw new Error('the orders did not go with the driver');
      sp2PickDriverFor('d2', 'd0');
      if (SP2_DRIVERS.d0.truck !== was) throw new Error('handing back did not restore the rig');
    });
    step('an order card says how much of it would fit', () => {
      sp2SetQuick('unplanned');
      sp2PickDriver('d0');
      const cards = [...document.querySelectorAll('.sp2-card')];
      if (!cards.length) throw new Error('no cards to measure');
      cards.forEach(c => {
        // the reading lives in the card's head now, as a pill beside the order
        // number, and it is there whatever the list is sorted by — except for
        // an order that would have to be split, which carries the sentence
        // under the window instead, since splitting is a choice, not a verdict
        const o2 = V2 ? SP2_ORDERS.filter(x => x.id === c.dataset.id)[0] : null;
        const sp2 = o2 && !o2.driver && sp2Driver ? sp2FitFor(sp2Driver, o2) : null;
        if (sp2 && sp2.splits && !c.querySelector('.sp2-fitbar-i'))
          throw new Error(c.dataset.id + ' can be split and the card offers nothing to ask');
        if (V2 && !c.querySelector('.sp2-fitbar'))
          throw new Error('an unplanned card carries no reading against the rig');
        if (!V2 && !c.querySelector('.sp2-fit'))
          throw new Error('an unplanned card has no fit on it');
      });
      // a planned order is already on a truck; fit means nothing for it
      sp2SetQuick('planned');
      if (document.querySelector('.sp2-card .sp2-fitbar'))
        throw new Error('a planned order still carries a fit');
      sp2SetQuick('unplanned');
    });
    step('the fit is the number a drop would really give', () => {
      // a rig with room for it, since a rig at its tanks now refuses the drop
      const planned = x => SP2_ORDERS.filter(y => y.driver === x).reduce((a, y) => a + sp2Gal(y), 0);
      const k = [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k)
        .find(x => SP2_ORDERS.some(y => !y.driver && sp2Gal(y) <= sp2RigCap(x) - planned(x)));
      if (!k) throw new Error('no rig in the day has room for an unplanned order');
      sp2PickDriver(k);
      const room0 = sp2RigCap(k) - planned(k);
      const o = SP2_ORDERS.filter(x => !x.driver && sp2Gal(x) <= room0)[0];
      const said = sp2FitFor(k, o);
      const before = sp2Cells(k).reduce((s, c) => s + c.l.q, 0);
      sp2Drag = o.id;
      sp2Drop({ preventDefault(){}, stopPropagation(){}, dataTransfer:{ getData: () => o.id } }, 'auto', -1, k);
      const loaded = sp2Cells(k).reduce((s, c) => s + c.l.q, 0) - before;
      if (loaded !== said.fits)
        throw new Error('said ' + said.fits + ' gal would fit, ' + loaded + ' actually went on');
      sp2UnplanOrder({ stopPropagation(){} }, k, o.id);
    });
    if (V2) step('every product the catalogue carries can be drawn', () => {
      // a compartment whose product has no colour was drawn empty, which is
      // how a truck holding 7,750 gal of REC90 looked bare
      const missing = SP2_PRODS.concat(Object.keys(SP2_BLENDS))
        .filter(p => !SP2_PROD_COLORS[p]);
      if (missing.length)
        throw new Error(missing.length + ' products have no fill: ' + missing.slice(0, 4).join(', '));
      if (typeof sp2ProdCol !== 'function') throw new Error('there is no fallback fill');
      if (sp2ProdCol('nothing like a product') === 'transparent')
        throw new Error('an unknown product still draws as nothing');
    });

    step('every grade of fit is reachable', () => {
      const seen = {};
      Object.keys(SP2_DRIVERS).forEach(k => {
        SP2_ORDERS.filter(o => !o.driver).forEach(o => {
          const f = sp2FitFor(k, o);
          const kind = f.pct >= 100 && f.rigPct >= 100 ? 'perfect'
                     : f.pct >= 100 ? 'full' : f.pct > 0 ? 'part' : 'none';
          seen[kind] = (seen[kind] || 0) + 1;
        });
      });
      ['perfect', 'full', 'part', 'none'].forEach(kind => {
        if (!seen[kind]) throw new Error('no order anywhere reads "' + kind + '"');
      });
      // a full tank can take nothing
      const k = 'd0';
      unloadRig(k);
      SP2_TRUCKS[SP2_DRIVERS[k].truck].comps.forEach((c, i) => {
        SP2_DRIVERS[k].load[i].p = 'UNL87'; SP2_DRIVERS[k].load[i].q = c.cap;
      });
      const o = SP2_ORDERS.filter(x => !x.driver)[0];
      if (sp2FitFor(k, o).fits !== 0) throw new Error('a full rig still claims room');
      unloadRig(k);
    });
    step('the fit follows the rig it is measured against', () => {
      sp2SetQuick('unplanned');
      sp2PickDriver('d0');
      // V2 reads the fit from the model, not the card — the card no longer
      // carries it, and the figure still has to answer to the chosen rig
      if (V2) {
        const o = SP2_ORDERS.filter(x => !x.driver)[0];
        const a2 = sp2FitFor('d0', o), b2 = sp2FitFor('d2', o);
        if (!a2 || !b2) throw new Error('the fit cannot be measured');
        if (a2.rigPct === b2.rigPct && a2.pct === b2.pct)
          throw new Error('the fit did not change with the driver');
        return;
      }
      const first = () => document.querySelector('.sp2-card .sp2-fitbar').textContent;
      const a = first();
      sp2PickDriver('d2');                       // a bigger truck
      if (first() === a) throw new Error('the fit did not change with the driver');
      sp2PickDriver('d0');
      if (first() !== a) throw new Error('coming back gave a different answer');
    });
    step('an empty transport has a list of orders that fill it', () => {
      // Order sizes are cut from the fleet's own compartments, so a planner
      // looking at an empty rig sees work that fills it: the top of the fit
      // sort reads 85–100%, and the band is a per-class promise — a 9,000-gal
      // order is a bobtail's problem, not its load.
      const unp = SP2_ORDERS.filter(o => !o.driver);
      if (unp.length < 12) throw new Error('only ' + unp.length + ' unplanned orders to choose from');
      ['HV', 'LT'].forEach(pre => {
        const k = Object.keys(SP2_DRIVERS).filter(x =>
          SP2_DRIVERS[x].truck.split('-')[0] === pre && !SP2_DRIVERS[x].trailer &&
          sp2Cells(x).every(c => c.l.q === 0))[0];
        if (!k) throw new Error('no empty ' + pre + ' to measure against');
        const was = sp2Driver;
        sp2Driver = k;
        const top = unp.slice().sort((a, b) => sp2FitScore(b) - sp2FitScore(a)).slice(0, 8);
        const read = top.map(o => { const f = sp2FitFor(k, o); return f.pct < 100 ? 'over' : f.rigPct; });
        sp2Driver = was;
        const band = read.filter(v => v !== 'over' && v >= 85).length;
        if (band < 8)
          throw new Error(pre + ' tops out at ' + band + ' of 8 in the 85–100% band: [' + read.join(' ') + ']');
      });
      // and every class has work of its own size, or its list is all overflow
      ['BT', 'TW', 'PB'].forEach(pre => {
        const caps = SP2_SPECS.filter(s => s.pre === pre)[0].caps;
        const cap = caps.reduce((a, b) => a + b, 0);
        const own = unp.filter(o => { const g = sp2Gal(o); return g <= cap && g >= cap * 0.85; }).length;
        if (own < 2) throw new Error(pre + ' has ' + own + ' orders cut to its size');
      });
    });
    step(V2 ? 'a lane gives the shift, and the hours one hover away'
            : 'every lane carries the four Samsara clocks', () => {
      openLanes();
      const lanes = [...document.querySelectorAll('.sp2-ln')];
      if (!lanes.length) throw new Error('no lanes on screen');
      if (V2) {
        lanes.forEach(l => {
          const k = l.dataset.k, d = SP2_DRIVERS[k];
          // at rest the lane says who, when, and what is left — nothing else
          const shift = l.querySelector('.sp2-ln-shift');
          if (!shift) throw new Error(d.name + ' does not say when the shift runs');
          if (shift.textContent.trim() !== sp2ShiftLabel(d.shift))
            throw new Error(d.name + ' reads ' + shift.textContent.trim() + ' for a shift');
          const left = l.querySelector('.sp2-ln-left');
          if (!left) throw new Error(d.name + ' does not say how much shift is left');
          const st = sp2ShiftState(d);
          const want = d.state === 'off-duty' ? 'Off duty' : st.note;
          if (left.textContent.trim() !== want)
            throw new Error(d.name + ' reads ' + left.textContent.trim() + ', not ' + want);
          // the clocks are in the card behind the shift, and shut until hovered
          const card = l.querySelector('.sp2-hv-card');
          if (!card) throw new Error(d.name + ' has no card behind the shift');
          if (getComputedStyle(card).visibility !== 'hidden')
            throw new Error(d.name + ' shows the card before it is hovered');
          // and it can be reached: a bridge across the gap under the trigger,
          // and a held-open window on the way out
          if (!getComputedStyle(card, '::before').height.startsWith('10'))
            throw new Error(d.name + '\u2019s card has a dead gap under the trigger');
          if (!/visibility 0s/.test(getComputedStyle(card).transition))
            throw new Error(d.name + '\u2019s card snaps shut rather than holding');
          const hos = card.querySelector('.sp2-hos');
          if (!hos) throw new Error(d.name + ' has no clocks behind the shift');
          if (hos.querySelectorAll('.sp2-hos-c').length !== 4)
            throw new Error(d.name + ' shows ' + hos.querySelectorAll('.sp2-hos-c').length + ' clocks, not 4');
          if (hos.textContent.indexOf('Samsara') < 0)
            throw new Error('the clocks do not say where the numbers come from');
          // and the card carries the way into the record
          const cta = card.querySelector('.sp2-hv-cta');
          if (!cta) throw new Error(d.name + ' has no way into the detail page');
          // nothing about the hours is on the lane itself
          if (l.querySelector(':scope > .sp2-ln-drv > .sp2-hos'))
            throw new Error(d.name + ' still carries a strip on the lane');
        });
        // the numbers shown are the numbers in the pull
        const k = lanes[0].dataset.k, h = SP2_DRIVERS[k].hos;
        const shown = [...lanes[0].querySelectorAll('.sp2-hos-c-v')].map(e => e.textContent);
        ['brk','drv','shf','cyc'].forEach((c, n) => {
          if (shown[n] !== sp2Hm(h[c]))
            throw new Error(SP2_HOS_NAME[c] + ' reads ' + shown[n] + ', the pull says ' + sp2Hm(h[c]));
        });
        return;
      }
      lanes.forEach(l => {
        const hos = l.querySelector('.sp2-hos');
        if (!hos) throw new Error(l.querySelector('.sp2-ln-name').textContent + ' has no HOS');
        if (hos.querySelectorAll('.sp2-hos-c').length !== 4)
          throw new Error('a lane shows ' + hos.querySelectorAll('.sp2-hos-c').length + ' clocks, not 4');
        if (hos.textContent.indexOf('Samsara') < 0)
          throw new Error('the HOS strip does not say where the numbers come from');
        if (!hos.querySelector('.sp2-hos-go')) throw new Error('a lane has no way into the detail');
      });
      const k = lanes[0].dataset.k, h = SP2_DRIVERS[k].hos;
      const shown = [...lanes[0].querySelectorAll('.sp2-hos-c-v')].map(e => e.textContent);
      ['brk','drv','shf','cyc'].forEach((c, n) => {
        if (shown[n] !== sp2Hm(h[c]))
          throw new Error(SP2_HOS_NAME[c] + ' reads ' + shown[n] + ', the pull says ' + sp2Hm(h[c]));
      });
    });
    step('a driver out of hours is flagged where it matters', () => {
      openLanes();
      // the warning is only worth anything on a driver you could still pick
      const tight = Object.keys(SP2_DRIVERS)
        .filter(k => sp2HosWorst(SP2_DRIVERS[k].hos) !== 'ok' && sp2Avail(SP2_DRIVERS[k]));
      if (!tight.length) throw new Error('no available driver is near a limit, so the strip warns no one');
      tight.forEach(k => {
        const bind = sp2HosBind(SP2_DRIVERS[k].hos);
        const lane = [...document.querySelectorAll('.sp2-ln')].find(l => l.dataset.k === k);
        if (!lane) return;
        if (V2) {
          // the binding clock is marked inside the card behind the shift
          const cell = lane.querySelectorAll('.sp2-hv-card .sp2-hos-c')[['brk','drv','shf','cyc'].indexOf(bind)];
          if (!cell) throw new Error(SP2_DRIVERS[k].name + ' has no clocks to mark');
          if (!cell.classList.contains('bind'))
            throw new Error(SP2_DRIVERS[k].name + ' is ' + bind + '-limited and the clock is not marked');
          return;
        }
        const cell = lane.querySelectorAll('.sp2-hos-c')[['brk','drv','shf','cyc'].indexOf(bind)];
        if (!cell.classList.contains('bind'))
          throw new Error(SP2_DRIVERS[k].name + ' is ' + bind + '-limited and the clock is not marked');
      });
      // and a rested driver has nothing underlined
      const rested = Object.keys(SP2_DRIVERS).filter(k => sp2HosWorst(SP2_DRIVERS[k].hos) === 'ok')[0];
      const rl = [...document.querySelectorAll('.sp2-ln')].find(l => l.dataset.k === rested);
      if (rl && rl.querySelector('.sp2-hos-c.bind'))
        throw new Error(SP2_DRIVERS[rested].name + ' is clear of every limit but a clock is marked');
    });
    step(V2 ? 'the card behind the shift opens the driver record'
            : 'view detail opens the HOS side sheet', () => {
      const mid = Object.keys(SP2_DRIVERS).find(k => SP2_DRIVERS[k].state === 'driving' &&
        SP2_SHIFTS[SP2_DRIVERS[k].shift].from < SP2_NOW);
      const lane = [...document.querySelectorAll('.sp2-ln')].find(l => l.dataset.k === mid);
      // V2 moved the way in: the strip itself is a read-out inside the hover
      // card, and the record opens from that card's CTA or the lane's chevron
      if (V2) lane.querySelector('.sp2-hv-cta').click();
      else lane.querySelector('.sp2-hos').click();
      const sheet = document.getElementById('sp2HosSheet');
      if (!sheet.classList.contains('on')) throw new Error('the sheet did not open');
      if (!document.getElementById('sp2HosScrim').classList.contains('on'))
        throw new Error('the sheet opened without a scrim behind it');
      const body = document.getElementById('sp2HosBody');
      if (body.querySelectorAll('.sp2-dial').length !== 4)
        throw new Error('the sheet shows ' + body.querySelectorAll('.sp2-dial').length + ' dials, not 4');
      if (!body.querySelector('.sp2-g')) throw new Error('the day graph is missing');
      if (!body.querySelectorAll('.sp2-ro tbody tr').length)
        throw new Error('a driver mid-shift has an empty duty log');
      if (body.textContent.indexOf('Samsara') < 0)
        throw new Error('the sheet does not say the numbers come from Samsara');
      if (!/Break|Drive|Shift|Cycle/.test(body.querySelector('.sp2-hos-bind').textContent))
        throw new Error('the sheet does not name the binding limit');
      // the four dials read the pull, in order
      const h = SP2_DRIVERS[mid].hos;
      const vals = [...body.querySelectorAll('.sp2-dial-v')].map(e => e.textContent);
      ['brk','drv','shf','cyc'].forEach((c, n) => {
        if (vals[n] !== sp2Hm(h[c])) throw new Error('the ' + SP2_HOS_NAME[c] + ' dial does not match the pull');
      });
      // a rig still in the yard has nothing logged, and says so
      sp2HosOpen(null, SP2_YARD[0]);
      if (!body.querySelector('.sp2-ro td.empty') && !body.querySelectorAll('.sp2-ro tbody tr').length)
        throw new Error('an unstarted shift shows an empty log with no explanation');
      sp2HosClose();
      if (sheet.classList.contains('on')) throw new Error('the sheet did not close');
    });
    step('the order sheet is the DS\u2019s body and rail, nothing between them', () => {
      const o = sp2Visible()[0];
      sp2OrderOpen(null, o.id);
      const g = document.querySelector('#sp2HosBody .sp2-sh-grid');
      if (!g) throw new Error('the order sheet is not two columns');
      const main = g.querySelector('.sp2-sh-main'), rail = g.querySelector('.sp2-rail');
      const R = e => e.getBoundingClientRect();
      /* NO RULE BETWEEN THE COLUMNS (Pavan, 2026-12-03). The DS body/rail grid
         is `grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]` \u2014 the
         24px gap is the separation and nothing is drawn in it. */
      if (g.querySelector('.sp2-sh-rule'))
        throw new Error('there is still a rule drawn between the columns');
      const gs = getComputedStyle(g);
      if (gs.columnGap !== '24px')
        throw new Error('the columns are ' + gs.columnGap + ' apart, not the DS\u2019s 24px');
      if (gs.gridTemplateColumns.split(' ').length !== 2)
        throw new Error('the grid has a third track: ' + gs.gridTemplateColumns);
      if (Math.abs(R(rail).width - 340) > 1)
        throw new Error('the rail is ' + Math.round(R(rail).width) + 'px, not 340');
      /* THE RAIL IS PINNED AND CAPPED (SheetRail): sticky at the top of the
         scroller, never taller than what the scroller shows, and what does not
         fit scrolls inside the column rather than carrying into the form. */
      const rs = getComputedStyle(rail);
      if (rs.position !== 'sticky') throw new Error('the rail is not pinned');
      if (rs.overflowY !== 'auto') throw new Error('the rail does not scroll inside itself');
      if (rs.overscrollBehaviorY !== 'contain')
        throw new Error('scrolling past the rail\u2019s end carries into the form');
      const port = document.getElementById('sp2HosBody');
      const pad = parseFloat(getComputedStyle(port).paddingTop) || 0;
      const cap = parseFloat(rs.maxHeight);
      if (!(cap > 0)) throw new Error('the rail has no cap');
      if (cap > port.clientHeight - pad * 2 + 1)
        throw new Error('the rail is capped past what the scroller shows');
      if (cap > R(main).height + 1)
        throw new Error('the rail is capped past the form beside it');
      /* BOTH COLUMNS OPEN ON THE SAME LINE. The record's name lives in the
         sheet's own header, so the main column opens on the stage track and
         that is what the rail's first card is level with. */
      const trk = g.querySelector('.sp2-stg');
      if (!trk) throw new Error('the main column does not open on the stage track');
      const sum = g.querySelector('.sp2-sum');
      if (Math.abs(R(trk).top - R(sum).top) > 1)
        throw new Error('the track and the summary card start ' +
                        Math.abs(R(trk).top - R(sum).top).toFixed(1) + 'px apart');
      if (Math.abs(R(main).top - R(rail).top) > 1)
        throw new Error('the columns do not start on the same line');
      sp2HosClose();
    });
    step('the rail\u2019s two cards are the DS\u2019s summary and activity', () => {
      sp2OrderOpen(null, sp2Visible()[0].id);
      const body = document.getElementById('sp2HosBody');
      const rail = body.querySelector('.sp2-rail');
      if (getComputedStyle(rail).rowGap !== '24px')
        throw new Error('the rail\u2019s cards are not 24px apart');
      /* SummaryCard: `rounded-xl bg-fp-highlight p-1`, a 16/600 title on the
         wash, and ONE inner card holding the statement rows (gap-3, p-3). */
      const sum = body.querySelector('.sp2-sum');
      if (!sum) throw new Error('the rail has no summary card');
      const ss = getComputedStyle(sum);
      if (ss.borderTopLeftRadius !== '14px') throw new Error('the summary card is not rounded-xl');
      if (ss.paddingTop !== '4px') throw new Error('the summary card\u2019s frame is not 4px');
      if (!ss.backgroundImage.includes('gradient'))
        throw new Error('the summary card does not carry the highlight wash');
      const st = getComputedStyle(body.querySelector('.sp2-sum-t'));
      if (st.fontSize !== '16px' || st.fontWeight !== '600')
        throw new Error('the summary title is ' + st.fontSize + '/' + st.fontWeight + ', not 16/600');
      const inr = getComputedStyle(body.querySelector('.sp2-sum-in'));
      if (inr.padding !== '12px' || inr.rowGap !== '12px')
        throw new Error('the summary\u2019s inner card is not p-3 gap-3');
      if (body.querySelectorAll('.sp2-sum-in dl').length !== 2)
        throw new Error('the statement rows and the total are not two groups');
      if (!body.querySelector('.sp2-rr-rule'))
        throw new Error('nothing separates the total from the rows above it');
      /* RailRow `line`: 14px either side, the label at full ink and the figure
         muted \u2014 and the total 16px, medium over semibold. */
      const dt = getComputedStyle(body.querySelector('.sp2-rr dt'));
      const dd = getComputedStyle(body.querySelector('.sp2-rr dd'));
      if (dt.fontSize !== '14px' || dd.fontSize !== '14px')
        throw new Error('a summary row is ' + dt.fontSize + ', not the DS\u2019s 14px');
      const tot = getComputedStyle(body.querySelector('.sp2-rr.tot dd'));
      if (tot.fontSize !== '16px' || tot.fontWeight !== '600')
        throw new Error('the total is not 16/600');
      /* RailCard: `shrink-0 rounded-lg border border-border`, a quiet header
         band at px-4 py-2.5 in 14/500 muted with its 14px icon. */
      const card = body.querySelector('.sp2-railcard');
      if (!card) throw new Error('the rail has no activity card');
      const cs = getComputedStyle(card);
      if (cs.borderTopLeftRadius !== '10px') throw new Error('the activity card is not rounded-lg');
      if (cs.borderTopColor !== getComputedStyle(body.querySelector('.sp2-u-box')).borderTopColor)
        throw new Error('the rail card\u2019s rim is not the hairline the DS gives it');
      const hd = card.querySelector('.sp2-railcard-h');
      if (getComputedStyle(hd).padding !== '10px 16px')
        throw new Error('the activity band is ' + getComputedStyle(hd).padding + ', not 10px 16px');
      const h3 = getComputedStyle(hd.querySelector('h3'));
      if (h3.fontSize !== '14px' || h3.fontWeight !== '500')
        throw new Error('the activity title is not 14/500');
      if (!hd.querySelector('svg')) throw new Error('the activity card has no icon');
      /* The timeline: a line down the marks, each mark a 28px ring with what
         kind of change it was inside it. */
      const acts = [...card.querySelectorAll('.sp2-act')];
      if (acts.length < 2) throw new Error('the activity card lists nothing');
      const mark = acts[0].querySelector('.sp2-act-m');
      if (Math.round(mark.getBoundingClientRect().width) !== 28)
        throw new Error('the activity mark is not the DS\u2019s 28px ring');
      if (!mark.querySelector('svg')) throw new Error('an activity mark carries no icon');
      if (getComputedStyle(acts[0], '::before').content === 'none')
        throw new Error('the entries are not joined by a line');
      if (getComputedStyle(acts[acts.length - 1], '::before').content !== 'none')
        throw new Error('the line runs off the end of the list');
      if (getComputedStyle(acts[0].querySelector('.sp2-act-w')).fontSize !== '14px')
        throw new Error('an activity line is not 14px');
      sp2HosClose();
    });
    step('the driver record is a record sheet, like the order', () => {
      const k = Object.keys(SP2_DRIVERS).find(x => SP2_DRIVERS[x].trailer) ||
                Object.keys(SP2_DRIVERS)[0];
      sp2CrewOpen(null, k);
      const sheet = document.getElementById('sp2HosSheet');
      const body = document.getElementById('sp2HosBody');
      /* AN EXISTING RECORD IS DATA-INTENSIVE \u2014 the DS's own ruling (Pavan,
         2026-10-15, \u201ccramped\u201d): 1200 at least, clamped to the viewport less
         the 56px gap. The driver sheet read at 460 before. */
      const want = Math.min(1200, innerWidth - 56);
      if (Math.abs(sheet.getBoundingClientRect().width - want) > 1)
        throw new Error('the driver sheet is ' + Math.round(sheet.getBoundingClientRect().width) +
                        'px, not the data width (' + want + ')');
      const g = body.querySelector('.sp2-sh-grid');
      if (!g) throw new Error('the driver sheet is not the DS body and rail');
      if (g.querySelector('.sp2-sh-rule')) throw new Error('a rule is drawn between the columns');
      if (getComputedStyle(g).columnGap !== '24px')
        throw new Error('the columns are not 24px apart');
      /* Every block is a read unit \u2014 a 14/500 muted heading over its box, or
         a banded card where the block is a table. */
      const units = [...body.querySelectorAll('.sp2-sh-main .sp2-u')];
      if (units.length < 8) throw new Error('the record is ' + units.length + ' units, not the day in full');
      const names = units.map(u => (u.querySelector('.sp2-u-h') || u.querySelector('.sp2-c-h')).textContent.trim());
      ['Driver', 'Hours of service', 'Weekly cycle', 'Today', 'Duty log'].forEach((n) => {
        if (!names.includes(n)) throw new Error('the record has no \u201c' + n + '\u201d unit');
      });
      if (!names.some(n => n.startsWith('Truck')))
        throw new Error('the record does not name the truck');
      if (!names.includes('Truck compartments'))
        throw new Error('the compartments are not a table of their own');
      if (!names.some(n => n.startsWith('Trailer')))
        throw new Error('the record does not say what is hitched');
      if (!names.includes('Today\u2019s route'))
        throw new Error('the record does not carry the day\u2019s route');
      const hd = getComputedStyle(units.find(u => u.querySelector('.sp2-u-h')).querySelector('.sp2-u-h'));
      if (hd.fontSize !== '14px' || hd.fontWeight !== '500' || hd.textTransform !== 'none')
        throw new Error('a unit heading is ' + hd.fontSize + '/' + hd.fontWeight + ' ' + hd.textTransform);
      /* The compartments, the duty log and the route are read-only tables with
         a column heading each and a total where a total means something. */
      const comp = [...body.querySelectorAll('.sp2-c')]
        .find(c => c.querySelector('.sp2-c-h').textContent.trim() === 'Truck compartments');
      const cols = [...comp.querySelectorAll('thead th')].map(t => t.textContent.trim());
      if (cols.join('|') !== 'Compartment|Product|Loaded|Capacity')
        throw new Error('the compartments table reads ' + cols.join(' / '));
      const tot = comp.querySelector('tfoot .fig');
      if (!tot) throw new Error('the compartments do not total');
      const want2 = SP2_TRUCKS[SP2_DRIVERS[k].truck].comps
        .reduce((a, c, i) => a + ((SP2_DRIVERS[k].load[i] || {}).q || 0), 0);
      if (tot.textContent.trim() !== want2.toLocaleString() + ' gal')
        throw new Error('the loaded total says ' + tot.textContent.trim() + ', not ' + want2);
      /* ACTIVITY ALONE FILLS THE COLUMN (SheetRail `fill`) \u2014 a driver record
         computes no money, so the rail is one card and it runs the full height. */
      const rail = body.querySelector('.sp2-rail');
      if (!rail.classList.contains('fill')) throw new Error('the rail does not fill with Activity');
      if (rail.querySelectorAll('.sp2-railcard').length !== 1 || rail.querySelector('.sp2-sum'))
        throw new Error('the driver rail carries more than Activity');
      const cap = parseFloat(getComputedStyle(rail).height);
      const card = rail.querySelector('.sp2-railcard').getBoundingClientRect().height;
      if (Math.abs(card - cap) > 1)
        throw new Error('the activity card is ' + Math.round(card) + 'px in a ' + Math.round(cap) + 'px rail');
      const list = rail.querySelector('.sp2-railcard-b');
      if (getComputedStyle(list).overflowY !== 'auto')
        throw new Error('the activity list does not scroll inside its card');
      if (!rail.querySelectorAll('.sp2-act').length)
        throw new Error('the driver record has no activity');
      sp2HosClose();
    });
    step('a sheet\u2019s act is a bar at its foot, not a button in the scroll', () => {
      const sheet = document.getElementById('sp2HosSheet');
      const body = document.getElementById('sp2HosBody');
      const foot = document.getElementById('sp2HosFoot');
      const R = e => e.getBoundingClientRect();
      /* THE FOOTER IS THE DS'S (RecordSheet): outside the scroller, a hairline
         above it, 16px all round, the aside left and the acts right. */
      const check = (name, open) => {
        open();
        if (!foot.classList.contains('on'))
          throw new Error('the ' + name + ' sheet has no act bar');
        if (body.contains(foot)) throw new Error('the ' + name + ' act bar is inside the scroll');
        if (Math.abs(R(foot).bottom - R(sheet).bottom) > 1)
          throw new Error('the ' + name + ' act bar is not at the foot of the sheet');
        if (R(foot).top < R(body).bottom - 1)
          throw new Error('the ' + name + ' act bar overlaps the body');
        const cs = getComputedStyle(foot);
        if (cs.padding !== '16px')
          throw new Error('the ' + name + ' act bar is padded ' + cs.padding + ', not 16px');
        if (parseFloat(cs.borderTopWidth) < 1)
          throw new Error('the ' + name + ' act bar has no rule above it');
        const btn = foot.querySelector('.sp2-btn.pri');
        if (!btn) throw new Error('the ' + name + ' act bar has no act');
        /* ONE ACT, ONE WORD (Pavan, 2026-12-03). The three sheets do the same
           thing \u2014 take what you picked back to the day \u2014 so they say it the
           same way. Two of them said \u201cDone\u201d, which read as a third act. */
        if (btn.textContent.trim() !== 'Apply')
          throw new Error('the ' + name + ' sheet says \u201c' + btn.textContent.trim() +
                          '\u201d where the others say \u201cApply\u201d');
        if (R(btn).right > R(foot).right - 15 || R(btn).right < R(foot).right - 17)
          throw new Error('the ' + name + ' act is not against the bar\u2019s right edge');
        /* and it is on screen whatever the body is scrolled to */
        body.scrollTop = body.scrollHeight;
        if (R(foot).bottom > innerHeight + 1 || R(btn).top < 0)
          throw new Error('the ' + name + ' act scrolls out of reach');
        body.scrollTop = 0;
      };
      check('recommendations', () => {
        const k = Object.keys(SP2_DRIVERS).find(x => sp2RigRoom(x).free > 1000) || 'd0';
        sp2RecFor = k; sp2RecSeen = []; sp2RecMatch = {}; sp2Driver = k; sp2RecDraw();
      });
      check('compartments', () => {
        sp2CompFor = 'd0';
        (window.sp2CompDraw || window.sp2CompOpen)(null, 'd0');
      });
      check('fleet recommendations', () => {
        sp2FleetOn = true;
        (window.sp2FleetDraw || window.sp2RecsDraw)();
      });
      /* AND A SHEET WITH NOTHING TO COMMIT DRAWS NO BAR (DS `noFooter`): the
         order and the driver sheets save as you go, so a footer there would
         be a second close button. */
      sp2HosClose();
      sp2OrderOpen(null, sp2Visible()[0].id);
      if (foot.classList.contains('on'))
        throw new Error('the order sheet draws an act bar with nothing to commit');
      sp2CrewOpen(null, 'd0');
      if (foot.classList.contains('on'))
        throw new Error('the driver sheet draws an act bar with nothing to commit');
      sp2HosClose();
    });
    step('every sheet is a DS width, and nothing in one is in capitals', () => {
      const sheet = document.getElementById('sp2HosSheet');
      const W = () => Math.round(sheet.getBoundingClientRect().width);
      const clamp = n => Math.min(n, innerWidth - 56);
      /* The DS ladder (RecordSheet, Pavan 2026-10-15 \u2014 it "replaces the fixed
         560 / 864 / 1120 tiers"): form 600, compact 510, data 1200, or a fit. */
      const want = { order: clamp(1200), crew: clamp(1200), rec: clamp(600), match: clamp(860) };
      const open = {
        order: () => sp2OrderOpen(null, sp2Visible()[0].id),
        crew: () => sp2CrewOpen(null, 'd0'),
        rec: () => { sp2CompFor = 'd0'; (window.sp2CompDraw || window.sp2CompOpen)(null, 'd0'); },
        match: () => { sp2FleetOn = true; (window.sp2FleetDraw || window.sp2RecsDraw)(); },
      };
      Object.keys(open).forEach((size) => {
        open[size]();
        if (sheet.dataset.size !== size)
          throw new Error('expected the ' + size + ' sheet, got ' + sheet.dataset.size);
        if (Math.abs(W() - want[size]) > 1)
          throw new Error('the ' + size + ' sheet is ' + W() + 'px, not ' + want[size]);
        /* NOTHING IN A SHEET IS IN CAPITALS (M-062). The small-caps overline
           is for a menu group or a board lane's title; a heading, a label or a
           column name inside a sheet is sentence case. */
        const up = [...document.getElementById('sp2HosBody').querySelectorAll('*')]
          .filter(e => e.namespaceURI !== 'http://www.w3.org/2000/svg' &&
                       getComputedStyle(e).textTransform === 'uppercase' &&
                       (e.textContent || '').trim());
        if (up.length)
          throw new Error('the ' + size + ' sheet shouts: \u201c' +
            up[0].textContent.trim().slice(0, 28) + '\u201d');
        sp2HosClose();
      });
      /* the sheet chrome is the DS's: header hairline, 16px, a 16/600 title */
      sp2OrderOpen(null, sp2Visible()[0].id);
      const hd = getComputedStyle(document.querySelector('.sp2-hos-hd'));
      if (hd.padding !== '16px') throw new Error('the sheet header is padded ' + hd.padding);
      const ttl = getComputedStyle(document.getElementById('sp2SheetTtl'));
      if (ttl.fontSize !== '16px' || ttl.fontWeight !== '600')
        throw new Error('the sheet title is ' + ttl.fontSize + '/' + ttl.fontWeight + ', not 16/600');
      if (getComputedStyle(document.getElementById('sp2HosBody')).padding !== '16px')
        throw new Error('the sheet body is not padded 16px');
      sp2HosClose();
    });
    step('the order sheet is the 3PL order detail, step for step', () => {
      const id = 'D-5157060';
      sp2OrderOpen(null, id);
      const body = document.getElementById('sp2HosBody');
      const sheet = document.getElementById('sp2HosSheet');
      /* THE DATA WIDTH (UV RecordSheet: `data` is 1200 at least, clamped to
         the viewport less the 56px gap). A record this dense read as a column
         of wrapped facts at 880. */
      const w = sheet.getBoundingClientRect().width;
      const want = Math.min(1200, innerWidth - 56);
      if (Math.abs(w - want) > 1)
        throw new Error('the order sheet is ' + Math.round(w) + 'px, not the DS data width ' + want);
      /* THE SAME UNITS, IN THE SAME ORDER, as the 3PL order detail: the
         record, when it happens, what is on it, what the terminal racks, what
         it comes to. Load order only where a blend splits. */
      const units = [...body.querySelectorAll('.sp2-u-h,.sp2-c-h')].map((e) => e.textContent);
      if (units.join(' · ') !== 'Order · Schedule · Delivery order · Pricing')
        throw new Error('the sheet reads ' + units.join(' · '));
      const blend = SP2_ORDERS.filter((o) => sp2Lines(o).length !== o.prods.length)[0];
      if (!blend) throw new Error('no order carries a blend');
      sp2OrderOpen(null, blend.id);
      if ([...body.querySelectorAll('.sp2-u-h,.sp2-c-h')].map((e) => e.textContent).indexOf('Load order') < 0)
        throw new Error('a blend order has no load order');
      sp2OrderOpen(null, id);
      /* A unit of FACTS is a plain heading over an outlined box; a unit that
         IS a table is a card with its name in a tinted band (SheetSection
         `card` + `flush`). Two shapes, and the sheet uses both. */
      if (!body.querySelector('.sp2-u-h + .sp2-u-box'))
        throw new Error('the fact units are not a heading over a box');
      const band = body.querySelector('.sp2-c-h');
      if (getComputedStyle(band).backgroundColor === 'rgba(0, 0, 0, 0)')
        throw new Error('a table card’s name is not in a band');
      /* NOTHING IN THE UNIFIED VIEW IS UPPERCASE. A read unit's heading is
         14px medium muted, sentence case (UV READ_HEAD) - this was 11px
         letterspaced caps, which the DS has never used. */
      [body.querySelector('.sp2-u-h'), band].forEach((h) => {
        const cs = getComputedStyle(h);
        if (cs.textTransform !== 'none')
          throw new Error('a unit heading is ' + cs.textTransform + ', and the DS has no such heading');
        if (cs.fontSize !== '14px' || cs.fontWeight !== '500')
          throw new Error('a unit heading is ' + cs.fontSize + '/' + cs.fontWeight + ', not the DS’s 14/500');
      });
      /* A fact is a 12px muted label over its value. */
      if (getComputedStyle(body.querySelector('.sp2-ft dt')).fontSize !== '12px')
        throw new Error('a fact’s label is not the DS’s 12px');
      /* The Order unit is three groups side by side, ruled top to bottom. */
      const groups = [...body.querySelectorAll('.sp2-u-split > dl')];
      if (groups.length !== 3) throw new Error('the Order unit has ' + groups.length + ' groups, not 3');
      if (getComputedStyle(groups[1]).borderLeftWidth === '0px')
        throw new Error('the Order unit’s groups are not ruled apart');
      /* Schedule is the facts four across. */
      if (getComputedStyle(body.querySelector('.sp2-fg')).gridTemplateColumns.split(' ').length !== 4)
        throw new Error('the schedule facts are not four across');
      ['Order number', 'BOL number', 'PO number', 'Ticket ID'].forEach((l) => {
        if (!body.textContent.includes(l)) throw new Error('the Order unit has no ' + l);
      });
      ['Planned start', 'Arrived at', 'Completed at', 'Geo in', 'Trailer', 'Common carrier'].forEach((l) => {
        if (!body.textContent.includes(l)) throw new Error('the Schedule unit has no ' + l);
      });
      sp2HosClose();
    });
    step('the order says where it has got to, in three steps', () => {
      const body = document.getElementById('sp2HosBody');
      const read = () => [...body.querySelectorAll('.sp2-stg-s')].map((e) => ({
        state: e.classList.contains('done') ? 'done' : e.classList.contains('here') ? 'here' : 'ahead',
        label: e.textContent.trim(),
      }));
      /* CREATED - nobody has taken it. */
      const made = SP2_ORDERS.filter((o) => !o.driver)[0];
      sp2OrderOpen(null, made.id);
      const a = read();
      if (a.length !== 3) throw new Error('the track has ' + a.length + ' steps, not 3');
      if (a.map((x) => x.state).join() !== 'here,ahead,ahead')
        throw new Error('an order nobody has taken is not standing at Created');
      if (a[0].label !== 'Created' || a[1].label !== 'Driver assigned')
        throw new Error('the steps are ' + a.map((x) => x.label).join(' · '));
      /* ASSIGNED - a driver has it, and the rig is still in the yard. */
      const held = SP2_ORDERS.filter((o) => o.driver && !o.done &&
        SP2_DRIVERS[o.driver].state !== 'driving')[0];
      if (!held) throw new Error('no order is with a driver who has not left');
      sp2OrderOpen(null, held.id);
      if (read().map((x) => x.state).join() !== 'done,here,ahead')
        throw new Error('an order with a driver still in the yard is not standing at Driver assigned');
      /* OUT - the truck has gone, and the steps behind it carry their ticks. */
      const out = SP2_ORDERS.filter((o) => o.done)[0];
      sp2OrderOpen(null, out.id);
      const c = read();
      if (c.map((x) => x.state).join() !== 'done,done,here')
        throw new Error('a stop that has been made is not standing at the last step');
      if (!body.querySelector('.sp2-stg-s.done svg'))
        throw new Error('a step behind carries no tick');
      /* The last step is named for the work: a delivery goes out, a transfer
         is a job the driver is on. */
      const job = SP2_ORDERS.filter((o) => o.driver && o.type !== 'Delivery')[0];
      if (job) {
        sp2OrderOpen(null, job.id);
        if (read()[2].label !== 'On job')
          throw new Error('a ' + job.type + ' still reads ' + read()[2].label);
      }
      /* AND IT IS PINNED, as the 3PL detail pins it: the record scrolls under
         the track, not past it. */
      sp2OrderOpen(null, out.id);
      const top = () => body.querySelector('.sp2-stg-wrap').getBoundingClientRect().top;
      const before = top();
      body.scrollTop = 420;
      if (Math.abs(top() - before) > 1)
        throw new Error('the track scrolled away with the record');
      body.scrollTop = 0;
      sp2HosClose();
    });
    step('the order’s tanks can be added to, and read ordered against delivered', () => {
      const id = 'D-5157060';
      const o = SP2_ORDERS.filter((x) => x.id === id)[0];
      const was = o.prods.map((p) => p.q).join('+');
      sp2OrderOpen(null, id);
      const body = document.getElementById('sp2HosBody');
      const tbl = () => body.querySelector('.sp2-dt');
      const head = [...tbl().querySelectorAll('thead th')].map((e) => e.textContent.trim());
      ['Asset', 'Product', 'Ordered', 'Delivered', 'Status'].forEach((h, i) => {
        if (head[i] !== h) throw new Error('the delivery order reads ' + head[i] + ' where ' + h + ' belongs');
      });
      const rows = () => tbl().querySelectorAll('tbody tr').length;
      const n0 = rows();
      /* THE ADD HANGS OFF THE CARD (DS ui §10f) - not a band inside it. */
      const add = body.querySelector('.sp2-hadd');
      if (!add) throw new Error('the delivery order has no add');
      const card = body.querySelector('.sp2-c.hang').getBoundingClientRect();
      const tab = add.getBoundingClientRect();
      if (Math.abs(tab.top - card.bottom) > 1)
        throw new Error('the add is not hanging off the card’s bottom edge');
      if (Math.abs(tab.left - card.left) > 1)
        throw new Error('the add is not at the card’s left corner');
      add.click();
      if (rows() !== n0 + 1) throw new Error('the add made ' + (rows() - n0) + ' rows');
      /* The gallons are the cell's own control, and the table's total follows. */
      const inp = [...tbl().querySelectorAll('tbody .sp2-dt-u input')].pop();
      inp.value = '400';
      inp.dispatchEvent(new Event('change'));
      const total = o.prods.reduce((n, p) => n + p.q, 0);
      if (tbl().querySelector('tfoot td.num').textContent.replace(/\D/g, '') !== String(total))
        throw new Error('the table’s total does not match the order');
      /* The last tank cannot be taken off - an order with no line has no meaning. */
      const bins = [...tbl().querySelectorAll('tbody .sp2-dt-x')];
      bins[bins.length - 1].click();
      if (rows() !== n0) throw new Error('the bin did not take the row back off');
      if (!tbl().querySelector('tbody .sp2-dt-x').disabled && rows() === 1)
        throw new Error('the last tank can be removed');
      /* ORDERED AGAINST DELIVERED. A stop the truck has made reads both. */
      const done = SP2_ORDERS.filter((x) => x.done)[0];
      if (!done) throw new Error('no stop in the day has been made, so delivered can never be read');
      sp2OrderOpen(null, done.id);
      const cells = [...body.querySelector('.sp2-dt').querySelectorAll('tbody tr')]
        .map((r) => r.children[3].textContent.trim());
      if (cells.some((c) => c === '—'))
        throw new Error('a delivered stop still reads no gallons delivered');
      if (!body.textContent.includes('Delivered'))
        throw new Error('a delivered stop does not say so');
      /* and Pricing prices what was delivered, not what was asked for */
      const ch = [...body.querySelectorAll('.sp2-ro')].find((t) =>
        [...t.querySelectorAll('thead th')].some((h) => h.textContent.trim() === 'Rate'));
      if (!ch) throw new Error('the sheet has no pricing table');
      if (ch.querySelectorAll('thead th')[1].textContent.trim() !== 'Delivered')
        throw new Error('pricing prices the order, not the delivery');
      sp2HosClose();
      if (o.prods.map((p) => p.q).join('+') !== was)
        throw new Error('the order did not come back as it was');
    });
    step('sorting by fit puts the best first', () => {
      sp2SetQuick('unplanned');
      sp2PickDriver('d2');
      sp2SetSort('time');
      const byTime = [...document.querySelectorAll('.sp2-card .sp2-ord')].map(e => e.textContent);
      if (byTime.length < 3) throw new Error('not enough orders to rank');
      sp2SetSort('fit');
      const byFit = [...document.querySelectorAll('.sp2-card .sp2-ord')].map(e => e.textContent);
      if (byFit.length !== byTime.length) throw new Error('sorting lost or gained orders');
      if (byFit.join() === byTime.join()) throw new Error('sorting by fit changed nothing');
      // the order on screen matches the score, best first
      const score = id => sp2FitScore(SP2_ORDERS.filter(o => o.id === id)[0]);
      for (let i = 1; i < byFit.length; i++)
        if (score(byFit[i - 1]) < score(byFit[i]))
          throw new Error(byFit[i] + ' outranks ' + byFit[i - 1] + ' but sits below it');
      if (!document.querySelector('.sp2-rank')) throw new Error('the ranking is not numbered');
      if (document.querySelector('.sp2-vt-rail')) throw new Error('a ranking still draws the time rail');
      // the horizontal view is a time axis and cannot be re-ordered
      if (!document.querySelector('[data-v="h"]').disabled)
        throw new Error('the horizontal view is still offered while ranking');
      sp2SetSort('time');
      if (document.querySelector('[data-v="h"]').disabled) throw new Error('it stayed disabled');
      if (!document.querySelector('.sp2-vt-rail')) throw new Error('the rail did not come back');
      sp2PickDriver('d0');
    });
    step('the ranking follows the rig', () => {
      sp2SetQuick('unplanned');
      sp2SetSort('fit');
      sp2PickDriver('d0');
      const a = document.querySelector('.sp2-card .sp2-ord').textContent;
      sp2PickDriver('d2');
      const b = document.querySelector('.sp2-card .sp2-ord').textContent;
      if (a === b) {
        // not wrong on its own, but the whole order must not be identical
        const f = [...document.querySelectorAll('.sp2-card .sp2-ord')].map(e => e.textContent).join();
        sp2PickDriver('d0');
        if (f === [...document.querySelectorAll('.sp2-card .sp2-ord')].map(e => e.textContent).join())
          throw new Error('two different rigs rank the orders identically');
      }
      sp2SetSort('time');
      sp2PickDriver('d0');
    });
    step('an order carrying a blend says so', () => {
      sp2SetQuick('all');
      if (sp2BlendOnly) sp2ToggleBlend();
      const blend = SP2_ORDERS.filter(sp2HasBlend);
      if (blend.length < 15) throw new Error('only ' + blend.length + ' orders carry a blend');
      const mixed = blend.filter(o => o.prods.some(pr => !sp2IsBlend(pr.p)));
      if (mixed.length < 3) throw new Error('only ' + mixed.length + ' mix a blend with a straight product');
      // every card that has one is labelled, and no card that has not
      [...document.querySelectorAll('.sp2-card')].forEach(c => {
        const id = c.querySelector('.sp2-ord').textContent;
        const o = SP2_ORDERS.filter(x => x.id === id)[0];
        // V2 says it in the load band's foot ("3 products · 2 in a blend")
        // rather than as a sixth pill in the head; the round-3 card says it
        // on the line itself, because its table lists what was ordered
        // the round-3 card says it on the line itself when its table is open,
        // and on the summary line when it is shut — either way, every place an
        // order's products are listed says when one of them is a blend
        const badged = !V2 ? !!c.querySelector('.sp2-pill-blend')
          : c.classList.contains('sp2-v3')
            ? !!(c.querySelector('.sp2-lt.blended') || c.querySelector('.sp2-lsum .sp2-pill-blend'))
          : /in a blend/.test(c.querySelector('.sp2-load-n').textContent);
        if (sp2HasBlend(o) !== badged)
          throw new Error(id + (badged ? ' is labelled a blend and is not' : ' carries a blend and is not labelled'));
      });
      // the blend itself is a product with constituents, not a name on a list
      Object.keys(SP2_BLENDS).forEach(b => {
        const sum = SP2_BLENDS[b].parts.reduce((s, p) => s + p.pct, 0);
        if (sum !== 100) throw new Error(b + ' ratio adds to ' + sum + '%');
        if (SP2_BLENDS[b].seq.length !== SP2_BLENDS[b].parts.length)
          throw new Error(b + ' has no loading sequence');
      });
    });
    step('the blend filter narrows to them', () => {
      sp2SetQuick('all');
      if (sp2BlendOnly) sp2ToggleBlend();
      const all = document.querySelectorAll('.sp2-card').length;
      sp2ToggleBlend();
      const only = [...document.querySelectorAll('.sp2-card .sp2-ord')].map(e => e.textContent);
      if (!only.length || only.length >= all) throw new Error('the blend filter did not narrow: ' + only.length + ' of ' + all);
      only.forEach(id => {
        if (!sp2HasBlend(SP2_ORDERS.filter(o => o.id === id)[0]))
          throw new Error(id + ' has no blend but survived the filter');
      });
      sp2ToggleBlend();
      if (document.querySelectorAll('.sp2-card').length !== all) throw new Error('turning it off did not restore the list');
    });
    step('the card leads with the kind, and drops the repeated time', () => {
      sp2SetQuick('all');
      const card = document.querySelector('.sp2-card');
      const kind = card.querySelector('.sp2-kind');
      if (!kind) throw new Error('no order-kind mark');
      const id = card.querySelector('.sp2-ord').textContent;
      const o = SP2_ORDERS.filter(x => x.id === id)[0];
      if (kind.textContent !== o.type.charAt(0))
        throw new Error('the mark says ' + kind.textContent + ' for a ' + o.type);
      const cs = getComputedStyle(kind);
      if (parseFloat(cs.borderRadius) * 2 < parseFloat(cs.height) - 1) throw new Error('the mark is not a circle');
      if (card.querySelector('.sp2-time-lbl')) throw new Error('the card still repeats the time');
      // the status sits up with the order number now
      const top = card.querySelector('.sp2-card-top');
      if (!top.querySelector('.sp2-pill')) throw new Error('the status is not beside the order number');
      if (card.querySelector('.sp2-card-foot')) throw new Error('the old footer is still there');
      // the time is still on the rail beside it
      if (!document.querySelector('.sp2-vtime')) throw new Error('the time left the rail too');
    });
    step('the yard has rigs that have not started and are empty', () => {
      const yard = Object.keys(SP2_DRIVERS).filter(k => {
        const d = SP2_DRIVERS[k];
        return d.state !== 'off-duty' &&
               sp2ShiftState(d).kind === 'before' &&
               sp2RigFill(k).pct === 0;
      });
      if (yard.length < 6)
        throw new Error('only ' + yard.length + ' rigs are waiting on an unstarted shift with nothing in them');
      // a rig in the yard with orders already on it would be a contradiction
      yard.forEach(k => {
        if (SP2_ORDERS.some(o => o.driver === k))
          throw new Error(SP2_DRIVERS[k].name + ' has not started but already has orders');
        if (SP2_DRIVERS[k].trailer && SP2_DRIVERS[k].tload.some(l => l.q))
          throw new Error(SP2_DRIVERS[k].name + ' has fuel in a trailer but has not started');
        if (!sp2Avail(SP2_DRIVERS[k])) throw new Error(SP2_DRIVERS[k].name + ' is empty but does not count as available');
      });
      // and Available offers them: a yard rig has its whole tank to plan into,
      // so nothing with LESS room may be listed above one
      sp2SetDrvFilter('available');
      const order = laneOrder();
      yard.forEach(k => {
        if (order.indexOf(k) < 0)
          throw new Error(SP2_DRIVERS[k].name + ' has not started and is not in Available');
        const above = order.slice(0, order.indexOf(k));
        const under = above.find(x => sp2RoomRank(x).free < sp2RoomRank(k).free - 0.01);
        if (under)
          throw new Error(SP2_DRIVERS[under].name + ' has less room and is above a yard rig');
      });
      sp2SetDrvFilter('all');
    });
    step('Available holds its order while you work in it', () => {
      sp2SetDrvFilter('available');
      const before = laneOrder();
      if (before.length < 4) throw new Error('too few available drivers');
      const k = before[0];
      sp2PickDriver(k);
      const was = sp2RigFill(k).pct;
      // load it up, the way a dispatcher would
      SP2_ORDERS.filter(o => !o.driver).slice(0, 3).forEach(o => {
        sp2Drag = o.id;
        sp2Drop({ preventDefault(){}, stopPropagation(){}, dataTransfer:{ getData: () => o.id } }, 'auto', -1, k);
      });
      if (sp2RigFill(k).pct <= was) throw new Error('nothing actually loaded');
      const after = laneOrder();
      if (laneKeys()[0] !== k) throw new Error('the card you were working on slid down the list');
      if (after.join() !== before.join()) throw new Error('the list re-sorted under you');
      // fill it right up: it still must not vanish mid-job
      SP2_ORDERS.filter(o => !o.driver).forEach(o => {
        if (sp2RigFill(k).pct >= 100) return;
        sp2Drag = o.id;
        sp2Drop({ preventDefault(){}, stopPropagation(){}, dataTransfer:{ getData: () => o.id } }, 'auto', -1, k);
      });
      if (![...document.querySelectorAll('.sp2-ln')].some(l => l.dataset.k === k))
        throw new Error('a rig you filled disappeared from under you');
      // leaving and coming back is the ask for a fresh order, and only then
      sp2SetDrvFilter('all');
      sp2SetDrvFilter('available');
      const fresh = laneOrder();
      if (sp2RigFill(k).pct >= 100 && fresh.indexOf(k) >= 0)
        throw new Error('a full rig is still offered as available after a fresh ask');
      unloadRig(k);
      SP2_ORDERS.filter(o => o.driver === k).forEach(o => { o.driver = ''; });
      sp2SetDrvFilter('available');
    });
    step('a card moves only when asked', () => {
      sp2SetDrvFilter('available');
      const lanes = laneOrder();
      const k = lanes[0];
      sp2PickDriver(k);
      // V2 swapped the Move link for six dots beside the driver — the shape a
      // row that can be moved has everywhere else
      if (V2) {
        const grip = document.querySelector('.sp2-ln.on .sp2-grip');
        if (!grip) throw new Error('no way to move the card by hand');
        if (document.querySelector('.sp2-ln.on .sp2-ln-truck').textContent.match(/Move/))
          throw new Error('the Move link is still there beside the grip');
      } else if (!document.querySelector('.sp2-ln.on .sp2-ln-truck').textContent.match(/Move/)) {
        throw new Error('no way to move the card by hand');
      }
      // give it a load so its place by space is no longer the top
      SP2_ORDERS.filter(o => !o.driver).slice(0, 2).forEach(o => {
        sp2Drag = o.id;
        sp2Drop({ preventDefault(){}, stopPropagation(){}, dataTransfer:{ getData: () => o.id } }, 'auto', -1, k);
      });
      if (laneOrder()[0] !== k)
        throw new Error('it moved before being asked');
      sp2MoveLane({ stopPropagation(){} }, k);
      const moved = laneOrder();
      if (moved[0] === k) throw new Error('asking it to move did nothing');
      // and where it landed is where its space puts it
      const at = moved.indexOf(k);
      if (at > 0 && sp2RoomRank(moved[at - 1]).free < sp2RoomRank(k).free - 0.01)
        throw new Error('it landed above a rig with more room');
      unloadRig(k);
      SP2_ORDERS.filter(o => o.driver === k).forEach(o => { o.driver = ''; });
      sp2SetDrvFilter('all');
    });
    step('Available leads with the rig that has most room to plan into', () => {
      sp2SetDrvFilter('available');
      const lanes = laneOrder();
      if (lanes.length < 3) throw new Error('too few available drivers to order');
      // room to PLAN into, not air in the tanks: a rig with a whole day
      // already planned onto it has nowhere for another order to go
      const room = lanes.map(k => sp2RoomRank(k).free);
      for (let i = 1; i < room.length; i++)
        if (room[i] > room[i - 1] + 0.01)
          throw new Error('a rig with more room is listed under one with less: ' +
                          room.join(' \u2192 '));
      if (room[0] <= room[room.length - 1]) throw new Error('the ordering did nothing');
      // and the other tabs are left in their own order
      sp2SetDrvFilter('all');
      const byKey = laneOrder();
      if (byKey.join() !== Object.keys(SP2_DRIVERS).filter(k => byKey.indexOf(k) >= 0).join())
        throw new Error('All is no longer in roster order');
    });
;
    if (V2) step('the day has work small enough to try on most of the fleet', () => {
      // The orders are cut to fill whole rigs, so without re-cutting a few of
      // them "Fill the rest" would only ever fire on an empty truck. The pool
      // has to carry work that fits a part-loaded one, on most of the fleet.
      const on = Object.keys(SP2_DRIVERS).filter(k => SP2_DRIVERS[k].state !== 'off-duty');
      const able = on.filter(k => sp2Suggest(k, 1).picks.length);
      if (able.length < 15)
        throw new Error('only ' + able.length + ' drivers can be offered anything, not 15');
      // and it is not all empty rigs — a part-loaded one has to be offered something
      const part = able.filter(k => {
        const f = sp2RigFill(k);
        return f.pct > 10 && f.pct < 95;
      });
      if (part.length < 4)
        throw new Error('only ' + part.length + ' part-loaded rigs are offered anything');
      // nothing was invented to make this true: every suggestion is a real
      // unplanned order out of the day's own pool
      able.forEach(k => {
        sp2Suggest(k, 3).picks.forEach(o => {
          if (SP2_ORDERS.indexOf(o) < 0) throw new Error(o.id + ' is not one of the day\u2019s orders');
          if (o.driver) throw new Error(o.id + ' is offered and already planned');
        });
      });
    });

    if (V2) step('the open lane offers what would fill the rest of the rig', () => {
      sp2SetDrvFilter('all');
      const k = Object.keys(SP2_DRIVERS).find(x => SP2_DRIVERS[x].truck === 'HV-13');
      if (!k) throw new Error('no transport to plan onto');
      const keep = JSON.parse(JSON.stringify(SP2_DRIVERS[k].load));
      const kept = SP2_ORDERS.filter(o => o.driver === k).map(o => o.id);
      unloadRig(k);
      sp2PickDriver(k);

      // the strip belongs to the lane you are working in, and sits under the rig
      const lanes = [...document.querySelectorAll('.sp2-ln')];
      const open = lanes.find(l => l.classList.contains('on'));
      if (!open) throw new Error('no lane is open');
      lanes.forEach(l => {
        if (l !== open && l.querySelector('.sp2-sg'))
          throw new Error('a shut lane carries suggestions');
      });
      const sg = open.querySelector('.sp2-sg');
      if (!sg) throw new Error('the open lane offers nothing');
      const art = open.querySelector('.sp2-sv');
      if (art && sg.getBoundingClientRect().top < art.getBoundingClientRect().bottom - 2)
        throw new Error('the suggestions are not under the drawing');
      // and under the chips: what is already on the rig, and how much of it
      // each order takes, is read before deciding to put more on
      const stops = open.querySelector('.sp2-ln-stops');
      if (stops && sg.getBoundingClientRect().top < stops.getBoundingClientRect().bottom - 2)
        throw new Error('the fill section is above the order chips again');

      // the table and the drawing split the band in half, whatever the width
      const band = open.querySelector('.sp2-two');
      const lw = band.querySelector('.sp2-two-l').getBoundingClientRect().width;
      const rw = band.querySelector('.sp2-two-r').getBoundingClientRect().width;
      if (Math.abs(lw - rw) > 2)
        throw new Error('the band is ' + Math.round(lw) + ' / ' + Math.round(rw) + ', not half each');

      // one heading, whatever the rig is carrying — "the rest" named no part
      // of the truck, and a rig's mix of empty and part-filled is not the
      // reader's problem
      const ttl = sg.querySelector('.sp2-sg-ttl').textContent;
      if (/the rest/i.test(ttl)) throw new Error('the heading still says "the rest"');
      if (ttl !== 'Fill the compartments with room left')
        throw new Error('the heading is not the standard statement: ' + ttl);

      const picks = [...sg.querySelectorAll('.sp2-sg-item')];
      if (!picks.length) throw new Error('an emptied transport is offered nothing');
      // each one says where the fuel lands before it is added
      // the miles are measured from the RACK, not the yard, and the minutes are
      // everything driven to get there — both show their working on hover
      picks.forEach(it => {
        const why = it.querySelector('.sp2-why');
        if (!why) throw new Error('a suggestion gives no distance or time');
        if (!/mi from the rack/.test(why.textContent))
          throw new Error('the distance is not measured from the rack: ' + why.textContent);
        if (!/driving/.test(why.textContent)) throw new Error('it does not say the time is driving');
        if (!why.querySelector('.sp2-info')) throw new Error('there is no info icon');
        const card = why.querySelector('.sp2-why-card');
        if (!card) throw new Error('the info icon explains nothing');
        if (getComputedStyle(card).visibility !== 'hidden')
          throw new Error('the explanation is open before it is asked for');
        if (getComputedStyle(card, '::before').height === 'auto')
          throw new Error('the explanation has a dead gap under the icon');
        const legs = [...card.querySelectorAll('.sp2-why-row:not(.tot)')];
        if (legs.length < 2) throw new Error('the working does not show the legs');
        if (!/rack/.test(legs[0].textContent))
          throw new Error('the first leg is not the hub to the rack: ' + legs[0].textContent);
        const o2 = SP2_ORDERS.filter(x => x.id === it.querySelector('.sp2-sg-id').textContent)[0];
        if (legs[legs.length - 1].textContent.indexOf(o2.ship) < 0)
          throw new Error('the last leg does not reach this ship-to');
        // the legs add up to the total the card states
        const sum = legs.reduce((a, r) => a + parseFloat(r.querySelector('b').textContent), 0);
        const tot = parseFloat(card.querySelector('.sp2-why-row.tot').textContent);
        if (Math.abs(sum - tot) > 0.15)
          throw new Error('the legs make ' + sum.toFixed(1) + ', the total says ' + tot);
      });

      picks.forEach(it => {
        const to = it.querySelector('.sp2-sg-to');
        if (!to) throw new Error('a suggestion does not say where it goes');
        // the same word the cards use, against the room this section states
        if (!/\d+% match/.test(to.textContent))
          throw new Error('a suggestion speaks its own language: ' + to.textContent);
        const oM = SP2_ORDERS.filter(x => x.id === it.querySelector('.sp2-sg-id').textContent)[0];
        const roomNow = sp2Suggest(k, 3).room;
        const wantM = Math.round(Math.min(sp2Gal(oM), roomNow) /
                                 Math.max(sp2Gal(oM), roomNow) * 100);
        if (to.textContent.indexOf(wantM + '% match') < 0)
          throw new Error(oM.id + ' says "' + to.textContent.trim() + '", it is a ' +
                          wantM + '% match against the ' + roomNow + ' gal of room');
        if (!/rig ends at \d+% full/i.test(to.title))
          throw new Error('the hover no longer says where the rig lands');
        // the product as well as the compartment: a product only goes in beside
        // its own or into an empty tank, so which product it is decides this
        if (!/ into /.test(to.textContent))
          throw new Error('it does not name the product and the compartment: ' + to.textContent);
        const o3 = SP2_ORDERS.filter(x => x.id === it.querySelector('.sp2-sg-id').textContent)[0];
        const named = to.querySelector('.sp2-sg-to-c').textContent.split(' \u00b7 ')
          .map(x => x.split(' into ')[0]);
        named.forEach(pn => {
          if (!sp2Lines(o3).some(l => l.p === pn) && !o3.prods.some(pr => pr.p === pn))
            throw new Error(o3.id + ' does not carry ' + pn);
        });
        if (!/compartment/i.test(to.title)) throw new Error('the hover does not spell it out');
      });
      // best match first: the list is read top down, so the hierarchy has to be
      // the one the reader sees
      const saidM = picks.map(it =>
        parseFloat(it.querySelector('.sp2-sg-to-p').textContent));
      for (let i = 1; i < saidM.length; i++)
        if (saidM[i] > saidM[i - 1] + 0.01)
          throw new Error('the suggestions climb: ' + saidM.join(' then '));

      // a suggestion is an act, not a label — each one carries its own Add
      picks.forEach(it => {
        const add = it.querySelector('.sp2-sg-add');
        if (!add) throw new Error('a suggestion has no way to add it');
        if (add.tagName !== 'BUTTON') throw new Error('Add is not a button');
        if (add.textContent.trim() !== 'Add') throw new Error('the act is not named "Add"');
      });

      // every suggestion has to be a WHOLE order that this driver can run
      const cells = sp2Cells(k).map(c => ({ cap: c.cap, p: c.l.p, q: c.l.q }));
      picks.forEach(btn => {
        const id = btn.querySelector('.sp2-sg-id').textContent;
        const o = SP2_ORDERS.filter(x => x.id === id)[0];
        if (!o) throw new Error(id + ' is not an order');
        if (o.driver) throw new Error(id + ' is already planned on somebody');
        const trial = cells.map(c => ({ cap: c.cap, p: c.p, q: c.q }));
        if (sp2PackSim(trial, o) < sp2Gal(o))
          throw new Error(id + ' would have to be split to go on');
        const why = sp2CanRun(k, o);
        if (why) throw new Error(id + ' cannot be run: ' + why);
        if (sp2WinClash(o, k))
          throw new Error(id + ' clashes with the shift and is still offered');
      });

      // and taking one actually loads it, into the compartments it named
      const firstId = picks[0].querySelector('.sp2-sg-id').textContent;
      // "UNL87 into C2 \u00b7 UNL89 into C3" \u2014 every compartment it names, once
      const saidRaw = picks[0].querySelector('.sp2-sg-to-c').textContent;
      if (!/ into /.test(saidRaw))
        throw new Error('the preview does not say which product goes where: ' + saidRaw);
      const saidNames = saidRaw.split(' \u00b7 ').map(x => x.split(' into ')[1]);
      const said = saidNames.length === 1 ? saidNames[0] : saidNames.join(', ');
      const was = sp2Cells(k).map(c => c.l.q);
      const before = sp2RigFill(k).pct;
      picks[0].querySelector('.sp2-sg-add').click();
      const grew = sp2Cells(k)
        .map((c, i) => (c.l.q > was[i] ? sp2CompName(c.u, c.i) : null)).filter(Boolean);
      // what it named has to be what grew, however the names were grouped
      const flat = x => x.replace(/ and /g, ', ').split(/,\s*/).filter(Boolean).sort().join(',');
      if (!/\d+ compartments/.test(said) && flat(said) !== flat(sp2CompList(grew)))
        throw new Error('it said ' + said + ' and filled ' + sp2CompList(grew));
      const o1 = SP2_ORDERS.filter(x => x.id === firstId)[0];
      if (o1.driver !== k) throw new Error(firstId + ' was offered but not planned');
      if (sp2RigFill(k).pct <= before) throw new Error('taking a suggestion did not load the rig');

      // a full rig is offered nothing, and says so rather than going blank
      sp2Render();
      const sg2 = document.querySelector('.sp2-ln.on .sp2-sg');
      if (!sg2) throw new Error('the strip disappeared once the rig filled');
      if (!sg2.querySelectorAll('.sp2-sg-item').length && !sg2.querySelector('.sp2-sg-none'))
        throw new Error('nothing is offered and nothing says why');

      // put the lane back as it was
      SP2_ORDERS.forEach(o => { if (o.driver === k && kept.indexOf(o.id) < 0) o.driver = ''; });
      SP2_ORDERS.forEach(o => { if (kept.indexOf(o.id) >= 0) o.driver = k; });
      SP2_DRIVERS[k].load = keep;
      sp2Render();
    });

    if (V2) step('a planned rig runs four or five ship-tos, in its own region', () => {
      // the docs: "typical 3–4 deliveries per shift", and the consolidated
      // Corpus Christi day runs 4.0 stops per load
      const planned = Object.keys(SP2_DRIVERS)
        .filter(k => SP2_ORDERS.some(o => o.driver === k));
      if (planned.length < 8) throw new Error('only ' + planned.length + ' rigs have a day planned');
      const overfilled = [];
      planned.forEach(k => {
        const d = SP2_DRIVERS[k];
        const mine = SP2_ORDERS.filter(o => o.driver === k);
        const stops = new Set(mine.map(o => o.ship));
        if (stops.size < 4 || stops.size > 5)
          throw new Error(d.name + ' runs ' + stops.size + ' ship-tos, not four or five');

        // a driver owns a region; a Denver rig does not deliver in Tampa
        mine.forEach(o => {
          if (!sp2InRegion(d.hub, o.addr))
            throw new Error(d.name + ' out of ' + d.hub + ' is sent to ' + o.ship);
        });

        // and the run has to fit the rig it is on \u2014 bar the one rig the day
        // deliberately plans past its tanks, so the banner and the split are
        // on screen without a dispatcher having to break something first
        const gal = mine.reduce((a, o) => a + sp2Gal(o), 0);
        if (gal > sp2RigCap(k)) overfilled.push(k);
      });
      // exactly one, on purpose \u2014 two would be a packing bug, none would hide
      // the banner, its readings and the split
      if (overfilled.length !== 1)
        throw new Error(overfilled.length + ' rigs are planned past their tanks, not one');
      if (!sp2Overload(overfilled[0]))
        throw new Error('the overfilled rig does not read as overloaded');

      // the day carries all three readings, or the timeline proves nothing
      const kinds = {};
      planned.forEach(k => sp2Route(k).forEach(r => { kinds[r.kind] = (kinds[r.kind] || 0) + 1; }));
      ['ok', 'early', 'late'].forEach(x => {
        if (!kinds[x]) throw new Error('no stop in the day reads "' + x + '"');
      });
    });

    if (V2) step('an order card states its load and opens for the detail', () => {
      sp2SetQuick('all');
      sp2SetSort('time');
      sp2CardOpen = {};
      sp2RenderTimeline();

      // at rest every card is shut, and says what it is carrying in one line
      const cards = [...document.querySelectorAll('.sp2-card')];
      if (!cards.length) throw new Error('no order cards');
      if (document.querySelector('.sp2-card .sp2-lt'))
        throw new Error('a card opens with its table showing');
      const card = cards[0];
      const id = card.dataset.id;
      const o = SP2_ORDERS.filter(x => x.id === id)[0];
      const sum = card.querySelector('.sp2-lsum');
      if (!sum) throw new Error('a shut card does not state its load');
      const n = sp2Lines(o).length;
      if (sum.querySelector('.sp2-lsum-n').textContent.trim() !== n + ' product' + (n === 1 ? '' : 's'))
        throw new Error('the summary miscounts the products');
      if (sum.querySelector('.sp2-lsum-q').textContent.trim() !== sp2Totals(o).join(' \u00b7 '))
        throw new Error('the summary and the table disagree on the total');

      // the line carries no chevron \u2014 the line itself is the control
      if (sum.querySelector('svg'))
        throw new Error('the summary line still wears an icon');

      // shut, the line is the card's last band, so its wash turns the corner
      // with the card instead of ending square inside it
      const rad = getComputedStyle(sum);
      ['borderBottomLeftRadius', 'borderBottomRightRadius'].forEach(k => {
        if (parseFloat(rad[k]) < 4)
          throw new Error('the shut line\u2019s wash has a square ' + k.replace('border', '').replace('Radius', '') + ' corner');
      });
      ['borderTopLeftRadius', 'borderTopRightRadius'].forEach(k => {
        if (parseFloat(rad[k]) > 0)
          throw new Error('the line is rounded at the top, where the card is not');
      });

      // opening it keeps the line exactly where it was, at the same size, and
      // hangs the table off it
      const shutH = card.getBoundingClientRect().height;
      const cb0 = card.getBoundingClientRect(), sb0 = sum.getBoundingClientRect();
      const was = { t: sb0.top - cb0.top, l: sb0.left - cb0.left, w: sb0.width, h: sb0.height };
      sum.click();
      const open = document.querySelector('.sp2-card[data-id="' + id + '"]');
      const tbl = open.querySelector('.sp2-lt');
      if (!tbl) throw new Error('opening a card does not show the table');
      const sum2 = open.querySelector('.sp2-lsum');
      if (!sum2) throw new Error('the line left with the chevron');
      if (sum2.querySelector('svg'))
        throw new Error('the open line grew an icon');
      // open, the table carries the card's bottom edge, so the line is square
      if (parseFloat(getComputedStyle(sum2).borderBottomLeftRadius) > 0)
        throw new Error('the open line keeps a rounded corner mid-card');
      const cb1 = open.getBoundingClientRect(), sb1 = sum2.getBoundingClientRect();
      const now2 = { t: sb1.top - cb1.top, l: sb1.left - cb1.left, w: sb1.width, h: sb1.height };
      Object.keys(was).forEach(k => {
        if (Math.abs(was[k] - now2[k]) > 1)
          throw new Error('the clickable line moved or resized on opening (' + k + ': ' +
                          Math.round(was[k]) + ' \u2192 ' + Math.round(now2[k]) + ')');
      });
      if (sum2.querySelector('.sp2-lsum-q').textContent.trim() !== sp2Totals(o).join(' \u00b7 '))
        throw new Error('the open line drops the total');
      if (tbl.querySelectorAll('.sp2-lt-row').length !== n)
        throw new Error('the table does not draw every line');
      if (open.getBoundingClientRect().height <= shutH)
        throw new Error('an open card is no taller than a shut one');
      // the same line shuts it again
      sum2.click();
      if (document.querySelector('.sp2-card[data-id="' + id + '"] .sp2-lt'))
        throw new Error('it did not shut again');

      // and one act does the lot, the icon saying which way it will go
      const all = document.getElementById('sp2AllBtn');
      if (!all) throw new Error('there is no expand-all');
      if (!/Expand/.test(all.title)) throw new Error('with all shut it does not offer to expand');
      // the column tool wears the same pair as the cards it acts on
      if (all.querySelectorAll('circle').length !== 3)
        throw new Error('expand-all is not the three-line icon');
      all.click();
      if ([...document.querySelectorAll('.sp2-card')].some(c => !c.querySelector('.sp2-lt')))
        throw new Error('expand all left a card shut');
      if (!/Collapse/.test(all.title)) throw new Error('with all open it does not offer to collapse');
      if (all.querySelectorAll('circle').length !== 1)
        throw new Error('collapse-all is not the one-line icon');
      all.click();
      if (document.querySelector('.sp2-card .sp2-lt'))
        throw new Error('collapse all left a card open');

      // the horizontal view has to give a shut card room too
      sp2SetView('h');
      [...document.querySelectorAll('.sp2-card')].forEach(c => {
        const lane = c.closest('.sp2-lane');
        if (lane && c.getBoundingClientRect().bottom > lane.getBoundingClientRect().bottom + 2)
          throw new Error('a shut card hangs out of its lane');
      });
      sp2SetView('v');
      sp2SetQuick('unplanned');
    });

    if (V2) step('a view says what it is for, and the row shows what it narrows', () => {
      // every preset carries words of its own, and the tab wears them
      sp2Views.forEach(v => {
        if (!v.desc || v.desc.length < 20)
          throw new Error('the preset "' + v.name + '" says nothing about itself');
        if (/^[a-z]/.test(v.desc)) throw new Error(v.name + '\u2019s description is not a sentence');
      });
      const tab = [...document.querySelectorAll('.sp2-vr-tab')]
        .find(b => b.textContent.trim() === sp2Views[0].name);
      if (!tab) throw new Error('the first view has no tab');
      // the description reads on hover, in the design system's own tooltip -
      // not the browser's title, which arrives late and in the OS's type
      if (tab.getAttribute('title'))
        throw new Error('the tab is back on the browser\u2019s own tooltip');
      const tip = tab.parentElement.querySelector('.sp2-vr-tip');
      if (!tip || tip.textContent !== sp2Views[0].desc)
        throw new Error('the tab does not carry its own description');
      if (getComputedStyle(tip).display !== 'none')
        throw new Error('the description is showing before the tab is hovered');
      // and a rule shows it on hover of the tab, since :hover cannot be fired
      const shows = [...document.styleSheets].flatMap(sh => {
        try { return [...sh.cssRules]; } catch (x) { return []; }
      }).some(r => r.selectorText && /:hover\s+\.sp2-vr-tip$/.test(r.selectorText) &&
                   r.style.display === 'block');
      if (!shows) throw new Error('nothing shows the description on hover');

      // ONE switch, at the end of the row — not one per view
      const vr = document.getElementById('sp2Vr');
      const b = document.getElementById('sp2VrFltB');
      if (!b) throw new Error('the row has no way to show the applied filters');
      if (vr.querySelectorAll('.sp2-vr-flt-b').length !== 1)
        throw new Error('there is more than one filter switch on the row');
      if (vr.querySelector('.sp2-vr-wrap .sp2-vr-flt-b'))
        throw new Error('a view still carries its own filter button');
      const add = vr.querySelector('.sp2-vr-add');
      if (b.getBoundingClientRect().left < add.getBoundingClientRect().right)
        throw new Error('the switch is not at the end of the row');
      // the row ends with the version switch now, and the filter switch sits
      // just inside it
      const ver = vr.querySelector('.sp2-vr-ver');
      if (!ver) throw new Error('the row carries no version switch');
      if (ver.getBoundingClientRect().left < b.getBoundingClientRect().right)
        throw new Error('the version switch is not after the filter switch');
      if (vr.getBoundingClientRect().right - ver.getBoundingClientRect().right > 16)
        throw new Error('the version switch is not against the end of the row');
      const vb = [...ver.querySelectorAll('.sp2-seg-btn')].map(x => x.textContent.trim());
      if (vb.join('|') !== 'V1|V2') throw new Error('the versions are not V1 and V2: ' + vb);
      if (!ver.querySelector('.sp2-seg-btn.on')) throw new Error('no version is chosen');
      if (!/Show applied filters/.test(b.textContent))
        throw new Error('the switch does not say what it does');
      // it shows a narrowing, it does not make one: its mark cannot be the
      // mark Filters already wears, or the row says the same thing twice
      const fpSvg = document.getElementById('sp2FpBtn').querySelector('svg');
      const bSvg = b.querySelector('svg');
      if (!bSvg) throw new Error('the switch has no mark at all');
      if (bSvg.innerHTML.replace(/\s+/g, '') === fpSvg.innerHTML.replace(/\s+/g, ''))
        throw new Error('the switch wears the Filters mark');
      // but it does carry both halves: the narrowing lines, and an eye
      if (bSvg.querySelectorAll('line').length < 3)
        throw new Error('the mark does not carry the narrowing lines');
      if (!bSvg.querySelector('circle') || !bSvg.querySelector('path'))
        throw new Error('the mark does not carry an eye');

      // off, a preset showing unchanged keeps the shelves clear.
      // Every press redraws the row, so the switch is read fresh each time.
      const btn = () => document.getElementById('sp2VrFltB');
      sp2VrPick('vAvail');
      if (sp2ShowFilters) btn().click();
      const so = () => document.getElementById('sp2ShelfO');
      const sd = () => document.getElementById('sp2ShelfD');
      if (getComputedStyle(so()).display !== 'none' || getComputedStyle(sd()).display !== 'none')
        throw new Error('the shelves are up before the switch is turned on');
      if (Math.round(btn().getBoundingClientRect().width) > 32)
        throw new Error('the switch does not start shut to its icon');
      if (getComputedStyle(btn().querySelector('span')).display !== 'none')
        throw new Error('the words are laid out before it is hovered or on');

      // on, the SELECTION puts its narrowing up as pills, on both columns
      btn().click();
      const on = document.getElementById('sp2VrFltB');
      if (!on.classList.contains('on') || on.getAttribute('aria-pressed') !== 'true')
        throw new Error('the switch does not read as on');
      if (getComputedStyle(on.querySelector('span')).display === 'none')
        throw new Error('a switch that is on still hides its words');
      if (getComputedStyle(so()).display === 'none' || getComputedStyle(sd()).display === 'none')
        throw new Error('the switch is on and the shelves are still empty');
      // the pills are the DS's own chip shelf, under the search and filters
      const tb = document.querySelector('.sp2-tools');
      if (so().getBoundingClientRect().top < tb.getBoundingClientRect().bottom - 1)
        throw new Error('the pills are not under the search and filters');
      const view = sp2Views.filter(v => v.id === sp2ViewOn)[0];
      Object.keys(view.state.facet).forEach(key => {
        const f = SP2_FACETS.filter(x => x.k === key)[0];
        const el = f.c === 'orders' ? so() : sd();
        view.state.facet[key].forEach(val => {
          if (el.textContent.indexOf(f.label) < 0 || el.textContent.indexOf(val) < 0)
            throw new Error('no pill says ' + f.label + ': ' + val);
        });
      });
      if (!so().querySelector('.sp2-chipf') || !sd().querySelector('.sp2-chipf'))
        throw new Error('the narrowing is not shown as pills');

      // it follows the selection, whichever view that is
      sp2VrPick('vPlanned');
      if (so().textContent.indexOf('Planned') < 0)
        throw new Error('the pills did not follow the selection');
      if (sd().textContent.indexOf('Available') >= 0)
        throw new Error('the pills still show the view before it');
      sp2VrPick('vAvail');

      // and off again puts them away
      document.getElementById('sp2VrFltB').click();
      if (getComputedStyle(so()).display !== 'none' || getComputedStyle(sd()).display !== 'none')
        throw new Error('turning it off left the pills up');

      // saving a view takes a description, and keeps it
      const n0 = sp2Views.length;
      sp2VrNew();
      document.getElementById('sp2DlgI').value = 'Smoke view';
      document.getElementById('sp2DlgD').value = 'Everything this run narrowed to.';
      sp2DlgSave();
      if (sp2Views.length !== n0 + 1) throw new Error('the view was not saved');
      const mineV = sp2Views[sp2Views.length - 1];
      if (mineV.desc !== 'Everything this run narrowed to.')
        throw new Error('the description was not kept');
      const myTab = [...document.querySelectorAll('.sp2-vr-tab')]
        .find(x => x.textContent.trim() === 'Smoke view');
      const myTip = myTab && myTab.parentElement.querySelector('.sp2-vr-tip');
      if (!myTip || myTip.textContent !== mineV.desc)
        throw new Error('a saved view does not carry its own description');
      // and renaming can change both
      sp2VrRename(mineV.id);
      if (document.getElementById('sp2DlgD').value !== mineV.desc)
        throw new Error('renaming does not open with the description it has');
      document.getElementById('sp2DlgD').value = 'Changed.';
      sp2DlgSave();
      if (mineV.desc !== 'Changed.') throw new Error('the description cannot be changed');
      // the description is optional: a name on its own still saves
      sp2VrNew();
      document.getElementById('sp2DlgI').value = 'Smoke view 2';
      sp2DlgSave();
      const bare = sp2Views[sp2Views.length - 1];
      if (bare.name !== 'Smoke view 2') throw new Error('a view without a description did not save');
      const bareTab = [...document.querySelectorAll('.sp2-vr-tab')]
        .find(x => x.textContent.trim() === 'Smoke view 2');
      if (bareTab && bareTab.parentElement.querySelector('.sp2-vr-tip'))
        throw new Error('a view with no description still hangs an empty tooltip');
      // hand the row back as it was found
      sp2VrDelete(bare.id);
      sp2VrDelete(mineV.id);
      if (sp2Views.length !== n0) throw new Error('the run left its own views behind');
      sp2VrPick('vAvail');
    });

    if (V2) step('the presets each ask a question of both columns', () => {
      // a preset narrows the orders and the rigs together; an order list means
      // nothing without the rigs it could go on
      if (sp2Views.length < 5)
        throw new Error('only ' + sp2Views.length + ' presets to open the planner with');
      const was = sp2ViewOn;
      const seen = {};
      sp2Views.forEach(v => {
        if (seen[v.name]) throw new Error('two presets are called ' + v.name);
        seen[v.name] = 1;
        sp2VrPick(v.id);
        const os = sp2Visible(), ds = sp2DriverKeys();
        if (!os.length) throw new Error(v.name + ' shows no orders at all');
        if (!ds.length) throw new Error(v.name + ' shows no drivers at all');
        // every facet the preset sets has to be one the panel actually has
        Object.keys(v.state.facet).forEach(key => {
          const f = SP2_FACETS.filter(x => x.k === key)[0];
          if (!f) throw new Error(v.name + ' sets a facet nobody has: ' + key);
          if (f.opts) v.state.facet[key].forEach(val => {
            if (f.opts.indexOf(val) < 0)
              throw new Error(v.name + ' asks ' + key + ' for "' + val + '", which is not an option');
          });
        });
      });

      // Planned is the orders somebody has taken, and only those
      const planned = sp2Views.filter(v => v.name === 'Planned')[0];
      if (!planned) throw new Error('there is no Planned preset');
      sp2VrPick(planned.id);
      const shown = sp2Visible();
      if (!shown.length) throw new Error('Planned shows nothing');
      shown.forEach(o => {
        if (!o.driver) throw new Error(o.id + ' has no driver and is in Planned');
      });
      const missing = SP2_ORDERS.filter(o => o.driver && shown.indexOf(o) < 0);
      if (missing.length)
        throw new Error(missing.length + ' orders have a driver and are not in Planned');

      sp2VrPick(was);
    });

    if (V2) step('a planned order says whose it is, and the rig\u2019s own come first', () => {
      const wasDrv = sp2Driver, wasView = sp2ViewOn;
      sp2VrPick('vPlanned');
      openTruck();
      // a preset narrows both columns, so both have to be drawn again
      if (document.querySelectorAll('.sp2-card').length !== sp2Visible().length)
        throw new Error('picking a preset left the orders column showing the list before it');
      const k = [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k)
        .find(x => SP2_ORDERS.filter(o => o.driver === x).length >= 2);
      if (!k) throw new Error('no driver has two orders to float');
      sp2PickDriver(k);
      const seq = sp2Visible();
      const his = SP2_ORDERS.filter(o => o.driver === k).length;
      if (seq.length <= his) throw new Error('nothing else is in the list to rank against');
      seq.slice(0, his).forEach(o => {
        if (o.driver !== k)
          throw new Error(o.id + ' is not on ' + k + ' and is above the orders that are');
      });
      seq.slice(his).forEach(o => {
        if (o.driver === k) throw new Error(o.id + ' is on the selected rig and sits below the rest');
      });

      // The chosen rig's own orders lead the list as a block, and a block says
      // the driver once on its head card. So the line belongs to the planned
      // cards BELOW it — somebody else's orders.
      const lead = document.querySelector('.sp2-dg.on');
      if (!lead) throw new Error('the chosen rig\u2019s orders are not a block');
      if (lead.querySelector('.sp2-ord-drv'))
        throw new Error('a card inside the block repeats what its head card says');
      if (lead.querySelector('.sp2-dg-hd').textContent.indexOf(SP2_DRIVERS[k].name) < 0)
        throw new Error('the block is not headed by the chosen driver');
      // it leads the column, and it holds exactly that driver's orders
      const vt = document.querySelector('#sp2Tl .sp2-vt');
      if (vt.firstElementChild !== lead)
        throw new Error('the block does not lead the column');
      const inIds = [...lead.querySelectorAll('.sp2-card')].map(c => c.dataset.id).sort();
      const hisIds = seq.filter(o => o.driver === k).map(o => o.id).sort();
      if (inIds.join() !== hisIds.join())
        throw new Error('the block holds ' + inIds.length + ' of the rig\u2019s ' +
                        hisIds.length + ' visible orders');
      if (lead.querySelector('.sp2-dg-hd').getAttribute('draggable') !== 'true')
        throw new Error('the block cannot be dragged onto a rig like any other');
      // and the same holds in the Planned view, where every card has a driver
      sp2SetQuick('planned');
      const pLead = document.querySelector('#sp2Tl .sp2-vt').firstElementChild;
      if (!pLead || !pLead.classList.contains('sp2-dg'))
        throw new Error('Planned does not lead with the chosen rig\u2019s block');
      if (pLead.querySelector('.sp2-ord-drv'))
        throw new Error('a card in the Planned block repeats its head card');
      if (pLead.querySelector('.sp2-vgap'))
        throw new Error('a wait label came back inside the block');
      sp2SetQuick('all');
      const other = seq.slice(his)[0];
      // In the list every driver is a block, so the cards leave the driver to
      // their head card. The timeline has no blocks, so there the card says it.
      if (document.querySelector('.sp2-vt .sp2-card .sp2-ord-drv'))
        throw new Error('a grouped card still names its own driver');
      sp2SetView('h');
      const card = document.querySelector('.sp2-card[data-id="' + other.id + '"]');
      const row = card.querySelector('.sp2-ord-drv');
      if (!row) throw new Error('a planned card on the timeline does not say whose order it is');
      const d = SP2_DRIVERS[other.driver];
      if (row.textContent.indexOf(d.name) < 0) throw new Error('it does not name the driver');
      if (row.textContent.indexOf(d.truck) < 0) throw new Error('it does not name the rig');
      const av = row.querySelector('.sp2-av');
      if (!av) throw new Error('the driver has no avatar on the card');
      if (!av.querySelector('.sp2-face')) throw new Error('the avatar carries no face');
      // every driver has one, and two drivers do not share it
      const faces = Object.keys(SP2_DRIVERS).map(x => sp2Face(SP2_DRIVERS[x].name));
      if (faces.some(f => !/^<svg/.test(f))) throw new Error('a driver has no face drawn');
      if (new Set(faces).size < Math.min(6, faces.length))
        throw new Error('the faces barely differ: ' + new Set(faces).size + ' of ' + faces.length);
      if (sp2Face('Same Name') !== sp2Face('Same Name'))
        throw new Error('a driver\u2019s face changes between renders');
      const win = card.querySelector('.sp2-win').getBoundingClientRect();
      const prod = card.querySelector('.sp2-lsum,.sp2-lt').getBoundingClientRect();
      const rb = row.getBoundingClientRect();
      if (rb.top < win.bottom - 1) throw new Error('the driver sits above the window');
      if (rb.bottom > prod.top + 1) throw new Error('the driver sits below the products');
      // an unplanned order has nobody, so it says nobody
      sp2VrPick('vAvail');
      if (document.querySelector('.sp2-card .sp2-ord-drv'))
        throw new Error('an unplanned card carries a driver');
      sp2SetView('v');

      // and the block holds whatever the column is sorted by: ranking the
      // rest of the list against the rig does not break its own run apart
      sp2VrPick('vPlanned');
      sp2PickDriver(k);
      const idsIn = g => [...g.querySelectorAll('.sp2-card[data-id]')]
                           .map(c => c.dataset.id).sort().join();
      const timeIds = idsIn(document.querySelector('.sp2-dg.on'));
      sp2SetSort('fit');
      const ranked = document.querySelector('.sp2-dg.on');
      if (!ranked) throw new Error('the block is gone once the column ranks by match');
      if (idsIn(ranked) !== timeIds)
        throw new Error('the block holds different orders once the column ranks by match');
      if (ranked.querySelector('.sp2-dg-hd').textContent.indexOf(SP2_DRIVERS[k].name) < 0)
        throw new Error('the ranked block is not headed by the driver');
      const grab = ranked.querySelector('.sp2-dg-hd[draggable="true"]');
      if (!grab) throw new Error('the ranked block cannot be dragged as one');
      if (ranked.querySelector('.sp2-card .sp2-ord-drv'))
        throw new Error('a card inside the ranked block repeats its head card');

      // EVERY driver is a group here, not only the rig in hand, and the groups
      // are ordered by the best match in each - the rig being planned leading
      // whatever its own match.
      const drivers = {};
      sp2Visible().forEach(o => { if (o.driver && SP2_DRIVERS[o.driver])
                                    drivers[o.driver] = 1; });
      const heads = [...document.querySelectorAll('.sp2-dg:not(.none) .sp2-dg-hd')];
      if (heads.length !== Object.keys(drivers).length)
        throw new Error(heads.length + ' groups for ' +
                        Object.keys(drivers).length + ' drivers in the list');
      if (document.querySelectorAll('.sp2-dg .sp2-card .sp2-ord-drv').length)
        throw new Error('a grouped card still names its own driver');
      // and the orders nobody has taken are the last run, not scattered
      const runs = [...document.querySelectorAll('.sp2-dg')];
      const loose = document.getElementById('sp2Unplanned');
      if (loose && runs[runs.length - 1] !== loose)
        throw new Error('the unplanned run is not at the foot of the list');
      const best = [...document.querySelectorAll('.sp2-dg:not(.none)')].map(g =>
        [...g.querySelectorAll('.sp2-card[data-id]')]
          .reduce((m, c) => Math.max(m, sp2FitScore(
            SP2_ORDERS.filter(o => o.id === c.dataset.id)[0])), -1));
      for (let i = 2; i < best.length; i++)     // [0] is the rig in hand
        if (best[i] > best[i - 1])
          throw new Error('group ' + (i + 1) + ' matches better than the one above it');
      sp2SetSort('time');

      sp2VrPick(wasView);
      sp2PickDriver(wasDrv);
    });

    if (V2) step('the compartments can be set by hand, and the run answers', () => {
      // a rig whose tanks actually hold something: an empty rig has nothing to
      // run out of, which is a reading of its own
      const k = [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k)
        .find(x => SP2_ORDERS.filter(o => o.driver === x).length >= 2 &&
                   !sp2RigRoom(x).over &&
                   sp2Cells(x).some(c => c.l.q > 0) &&
                   !sp2RunDraw(x).some(z => z.short > 0));
      if (!k) throw new Error('no fully loaded rig to set by hand');
      const keep = JSON.parse(JSON.stringify(SP2_DRIVERS[k].load));
      const keepT = JSON.parse(JSON.stringify(SP2_DRIVERS[k].tload || []));
      const keepView = sp2ViewOn;
      try {
        sp2VrPick('vPlanned');
        sp2PickDriver(k);
        // the unit opens its own editor
        const btn = document.querySelector('.sp2-ln.on .sp2-rig-t.edit');
        if (!btn) throw new Error('the rig offers no way to set its compartments');
        btn.click();
        const rows = [...document.querySelectorAll('.sp2-ce-row')];
        if (rows.length !== sp2Cells(k).length)
          throw new Error(rows.length + ' rows for ' + sp2Cells(k).length + ' compartments');
        rows.forEach((r, i) => {
          if (!r.querySelector('select')) throw new Error('row ' + (i + 1) + ' cannot change its product');
          if (!r.querySelector('input')) throw new Error('row ' + (i + 1) + ' cannot change its gallons');
        });
        // nothing is short until something is changed
        if (document.querySelector('.sp2-ce-foot.short'))
          throw new Error('the run reads short before anything was set');
        // take a compartment down and the orders answer
        const full = sp2Cells(k).find(c => c.l.q > 0);
        if (!full) throw new Error('the rig is empty; nothing to take down');
        sp2CompSet(k, full.u, full.i, 'q', '0');
        openTruck();
        const foot = document.querySelector('.sp2-ce-foot.short');
        if (!foot) throw new Error('emptying a compartment left every order covered');
        const short = sp2RunDraw(k).filter(x => x.short > 0);
        if (!short.length) throw new Error('the model says nothing is short');
        if (foot.textContent.indexOf(short[0].o.id) < 0)
          throw new Error('the sheet does not name the orders it just broke');
        // and the card in the run says it too
        const card = document.querySelector('.sp2-card[data-id="' + short[0].o.id + '"]');
        if (!card || !card.querySelector('.sp2-short'))
          throw new Error('the order card does not say it is short');
        // a compartment never takes more than it holds
        sp2CompSet(k, full.u, full.i, 'q', String(full.cap + 5000));
        if (sp2Cell(k, full.u, full.i).l.q !== full.cap)
          throw new Error('a compartment took more than it holds');
      } finally {
        SP2_DRIVERS[k].load = keep;
        if (SP2_DRIVERS[k].tload) SP2_DRIVERS[k].tload = keepT;
        sp2CompDone();
        sp2VrPick(keepView);
      }
    });

    if (V2) step('Planned states the day, and its bands are the way in', () => {
      const keepView = sp2ViewOn, keepBand = sp2Band;
      try {
        sp2Band = null;
        sp2VrPick('vPlanned');
        const bn = document.getElementById('sp2Bn');
        if (!bn || bn.hidden) throw new Error('Planned opens without its banner');
        // what it says, against the model
        const rigs = sp2PlannedRigs();
        const n = SP2_ORDERS.filter(o => o.driver).length;
        const read = bn.querySelector('.sp2-bn-t').textContent;
        if (read.indexOf(String(n)) < 0 || read.indexOf(String(rigs.length)) < 0)
          throw new Error('the banner reads "' + read + '" for ' + n + ' orders on ' +
                          rigs.length + ' drivers');
        // three bands, each counting the rigs that fall in it
        const bands = [...bn.querySelectorAll('.sp2-band')];
        if (bands.length !== 3) throw new Error(bands.length + ' bands, not three');
        const want = { low:0, mid:0, high:0 };
        rigs.forEach(k => { want[sp2BandOf(k)]++; });
        ['low', 'mid', 'high'].forEach((b, i) => {
          const got = +bands[i].querySelector('b').textContent;
          if (got !== want[b])
            throw new Error(b + ' reads ' + got + ' rigs, the day has ' + want[b]);
          if (!want[b] !== bands[i].disabled)
            throw new Error(b + ' is offered with nothing in it, or held back with something');
        });
        // the thresholds themselves
        rigs.forEach(k => {
          const pct = sp2RigFill(k).pct, b = sp2BandOf(k);
          if (pct <= 50 && b !== 'low') throw new Error(k + ' at ' + pct + '% is not low');
          if (pct > 50 && pct < 90 && b !== 'mid') throw new Error(k + ' at ' + pct + '% is not moderate');
          if (pct >= 90 && b !== 'high') throw new Error(k + ' at ' + pct + '% is not great');
        });
        // every run says its own band on its head card, in the same words
        const runs = [...document.querySelectorAll('.sp2-dg[data-k]')];
        if (!runs.length) throw new Error('Planned draws no runs to label');
        runs.forEach(g => {
          const pill = g.querySelector('.sp2-dg-hd .sp2-band-pill');
          if (!pill) throw new Error(SP2_DRIVERS[g.dataset.k].truck +
            '\u2019s head card does not say how full it is');
          const b = sp2BandOf(g.dataset.k);
          const word = SP2_BANDS.filter(x => x.k === b)[0].t;
          if (pill.textContent.trim() !== word)
            throw new Error(SP2_DRIVERS[g.dataset.k].truck + ' reads "' +
              pill.textContent.trim() + '", not "' + word + '"');
          if (!pill.classList.contains(b))
            throw new Error('the pill is not coloured for its band');
        });
        // the orders nobody has taken are not a rig, so they carry no band
        if (document.querySelector('.sp2-dg.none .sp2-band-pill'))
          throw new Error('the unplanned run carries a fill band');

        // and a band is a way in: pressing it holds both columns to those rigs
        const pick = ['low', 'mid', 'high'].find(b => want[b] > 0 && want[b] < rigs.length);
        if (!pick) throw new Error('every planned rig is in one band; nothing to narrow to');
        bands[['low', 'mid', 'high'].indexOf(pick)].click();
        const lanes = [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k);
        if (lanes.length !== want[pick])
          throw new Error(lanes.length + ' lanes for ' + want[pick] + ' rigs in ' + pick);
        if (lanes.some(k => sp2BandOf(k) !== pick))
          throw new Error('a rig outside the band is still in the column');
        if (sp2Visible().some(o => !o.driver || sp2BandOf(o.driver) !== pick))
          throw new Error('an order outside the band is still in the list');
        // pressing it again puts the day back
        bands[['low', 'mid', 'high'].indexOf(pick)].click();
        if (document.querySelectorAll('.sp2-ln').length !== sp2DriverKeys().length ||
            sp2Band)
          throw new Error('the band would not let go');
        // and it belongs to Planned alone
        sp2BandPick(pick);
        sp2VrPick('vAvail');
        if (sp2Band) throw new Error('the band followed the reader out of Planned');
      } finally { sp2Band = keepBand; sp2VrPick(keepView); }
    });

    if (V2) step('a run splits into what is on the truck and what is not', () => {
      const keepView = sp2ViewOn, keepOpen = sp2SubOpen;
      try {
        sp2SetView('v');
        sp2SubOpen = {};                 // every fold shut, as the column opens
        sp2VrPick('vPlanned');
        const k = [...document.querySelectorAll('.sp2-dg[data-k]')].map(g => g.dataset.k)
          .find(x => sp2Cells(x).some(c => c.l.q > 0));
        if (!k) throw new Error('no run has anything in its tanks');
        const g = () => document.querySelector('.sp2-dg[data-k="' + k + '"]');
        const on = sp2OnTruck(k);
        const loaded = SP2_ORDERS.filter(o => o.driver === k && on[o.id]);
        if (!loaded.length) throw new Error('nothing in the tanks is credited to an order');
        // the orders already in the tanks are folded away behind their count
        const fold = g().querySelector('.sp2-sub-h[aria-expanded]');
        if (!fold) throw new Error('what is on the truck is not folded away');
        if (fold.textContent.indexOf('Show orders') < 0)
          throw new Error('the fold does not offer to show them');
        if (fold.textContent.indexOf(String(loaded.length)) < 0)
          throw new Error('the fold does not say how many it holds');
        const shown = [...g().querySelectorAll('.sp2-card[data-id]')].map(c => c.dataset.id);
        if (loaded.some(o => shown.indexOf(o.id) >= 0))
          throw new Error('an order on the truck is drawn before the fold is opened');
        // and opening it shows exactly those
        fold.click();
        const now = [...g().querySelectorAll('.sp2-card[data-id]')].map(c => c.dataset.id);
        if (loaded.some(o => now.indexOf(o.id) < 0))
          throw new Error('opening the fold did not show what is on the truck');
        // what is planned but not loaded stands apart, said in words
        const waiting = SP2_ORDERS.filter(o => o.driver === k && !on[o.id]);
        const heads = [...g().querySelectorAll('.sp2-sub-t')].map(h => h.textContent);
        if (waiting.length && heads.indexOf('Not added to the truck') < 0)
          throw new Error('what is not on the truck is not named');
        g().querySelector('.sp2-sub-h[aria-expanded]').click();
      } finally { sp2SubOpen = keepOpen; sp2VrPick(keepView); }
    });

    if (V2) step('the unplanned orders can be brought in against the rig', () => {
      const keepView = sp2ViewOn, keepPool = sp2ShowPool;
      const keepF = JSON.parse(JSON.stringify(sp2Facet));
      try {
        sp2SetView('v');                 // a time axis cannot carry a pool
        // the pool is the orders the list is NOT showing, so narrow it to the
        // planned ones rather than trusting whatever preset is on
        sp2Facet = { ostatus: ['Planned'] };
        sp2Render();
        if (sp2Visible().some(o => !o.driver))
          throw new Error('the list still holds unplanned orders');
        const k = [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k)
          .find(x => sp2RigRoom(x).free > 2000 && !sp2RigRoom(x).over);
        if (!k) throw new Error('no rig has room to offer the pool against');
        sp2PickDriver(k);
        if (document.getElementById('sp2Pool'))
          throw new Error('the pool is in the list before it was asked for');
        const btn = document.getElementById('sp2PoolBtn');
        if (!btn) throw new Error('the orders column does not offer the unplanned pool');
        btn.click();
        const pool = document.getElementById('sp2Pool');
        if (!pool) throw new Error('asking for the pool brought nothing in');
        if (pool.querySelector('.sp2-dg-hd').textContent.indexOf(SP2_DRIVERS[k].truck) < 0)
          throw new Error('the pool does not say which rig it is read against');
        const ids = [...pool.querySelectorAll('.sp2-card[data-id]')].map(c => c.dataset.id);
        if (ids.some(id => SP2_ORDERS.filter(o => o.id === id)[0].driver))
          throw new Error('a planned order is in the unplanned pool');
        // fullest fit first, then nearest to a stop the run already makes
        const rank = ids.map(id => {
          const o = SP2_ORDERS.filter(x => x.id === id)[0];
          const f = sp2FitFor(k, o);
          const whole = f.fits > 0 && !f.splits && sp2Gal(o) <= sp2RigRoom(k).free;
          return { band: whole ? 2 : f.fits > 0 ? 1 : 0, mi: sp2NearMap[id].mi };
        });
        for (let i = 1; i < rank.length; i++) {
          if (rank[i].band > rank[i - 1].band)
            throw new Error('an order that fits whole sits under one that does not');
          if (rank[i].band === rank[i - 1].band && rank[i].mi < rank[i - 1].mi - 0.001)
            throw new Error('a nearer order sits under a further one');
        }
        // and each card says how far off the way it is
        const near = pool.querySelector('.sp2-card[data-id] .sp2-near');
        if (!near) throw new Error('a pool card does not say how far it is from the run');
        if (!/mi from /.test(near.textContent))
          throw new Error('the distance does not name the stop: ' + near.textContent);
        btn.click();
        if (document.getElementById('sp2Pool'))
          throw new Error('the pool stayed after it was dismissed');
      } finally {
        sp2ShowPool = keepPool; sp2PoolBtn();
        sp2Facet = keepF; sp2VrPick(keepView);
      }
    });

    if (V2) step('a run says where its first load runs out', () => {
      const keepView = sp2ViewOn;
      try {
        sp2VrPick('vPlanned');
        const runs = [...document.querySelectorAll('.sp2-dg:not(.none)')];
        if (!runs.length) throw new Error('Planned draws no runs');
        let seen = 0;
        runs.forEach(g => {
          const k = g.dataset.k;
          const ids = [...g.querySelectorAll('.sp2-card[data-id]')].map(c => c.dataset.id);
          const list = ids.map(id => SP2_ORDERS.filter(o => o.id === id)[0]);
          // a run reads in the order the day runs it
          for (let i = 1; i < list.length; i++)
            if (list[i].t < list[i - 1].t)
              throw new Error(SP2_DRIVERS[k].name + '\u2019s run is out of order');
          const cap = sp2RigCap(k);
          let run = 0, cut = -1;
          list.forEach((o, i) => { run += sp2Gal(o); if (cut < 0 && run > cap) cut = i; });
          const line = g.querySelectorAll('.sp2-dg-cut');
          if (cut < 0) {
            if (line.length) throw new Error(SP2_DRIVERS[k].name +
              '\u2019s run fits one load and still says it does not');
            return;
          }
          seen++;
          if (line.length !== 1)
            throw new Error(line.length + ' load lines in ' + SP2_DRIVERS[k].name + '\u2019s run');
          // it sits above the card that tips the load over, and says what it costs
          const after = line[0].nextElementSibling;
          const id = after && after.querySelector('.sp2-card[data-id]');
          if (!id || id.dataset.id !== list[cut].id)
            throw new Error('the line is not above the order that breaks the load');
          const read = line[0].textContent.replace(/\s+/g, ' ');
          if (read.indexOf(SP2_DRIVERS[k].truck) < 0 || read.indexOf(cap.toLocaleString()) < 0)
            throw new Error('the line does not say what the rig holds: ' + read);
          const loads = Math.ceil(list.reduce((n, o) => n + sp2Gal(o), 0) / cap);
          if (read.indexOf(loads + ' loads') < 0)
            throw new Error('the line does not say it takes ' + loads + ' loads: ' + read);
        });
        if (!seen) throw new Error('no run in the day asks for more than one load');
      } finally { sp2VrPick(keepView); }
    });

    if (V2) await astep('a status chip is one state, and a way into the list', async () => {
      const keepF = JSON.parse(JSON.stringify(sp2Facet));
      const keepShow = sp2ShowFilters;
      try {
        sp2Facet.ostatus = ['Planned', 'Unplanned'];
        sp2ShowFilters = true;
        sp2Render();
        const chips = [...document.querySelectorAll('#sp2ShelfO .sp2-chipf')];
        const read = chips.map(c => c.textContent.replace(/\s+/g, ' ').trim());
        if (!read.some(t => /Unplanned/.test(t)) ||
            !read.some(t => /Planned/.test(t) && !/Unplanned/.test(t)))
          throw new Error('the two states are not two chips: ' + read.join(' | '));
        if (document.querySelector('#sp2ShelfO .sp2-chipf-n'))
          throw new Error('status is still a count with its states a hover away');
        // the orders nobody has taken are one run at the foot of the list
        const run = document.getElementById('sp2Unplanned');
        if (!run) throw new Error('the unplanned orders are not a run of their own');
        const sc = document.getElementById('sp2TlWrap');
        sc.scrollTop = 0;
        const away = run.getBoundingClientRect().top - sc.getBoundingClientRect().top;
        if (away < 200) throw new Error('the unplanned run is already in view; nothing to jump to');
        // and the chip is what takes you to it
        const go = [...document.querySelectorAll('#sp2ShelfO .sp2-chipf')]
          .find(c => /Unplanned/.test(c.textContent)).querySelector('.sp2-chipf-go');
        if (!go) throw new Error('the chip cannot be followed, only removed');
        if (getComputedStyle(go).cursor !== 'pointer')
          throw new Error('the chip does not read as a way in');
        go.click();
        await rest();                   // the ride is smooth and long
        // at the top of the list, give or take the head that is stuck over it
        const now = run.getBoundingClientRect().top - sc.getBoundingClientRect().top;
        if (now < -8 || now > 48)
          throw new Error('the list stopped ' + Math.round(now) + 'px off the unplanned run');
      } finally {
        sp2Facet = keepF; sp2ShowFilters = keepShow; sp2Render();
        document.getElementById('sp2TlWrap').scrollTop = 0;
      }
    });

    if (V2) step('the filter panel says which list it is filtering', () => {
      // an underline and a weight change were too quiet for the choice the
      // whole panel hangs on
      sp2FpToggle({ stopPropagation(){} });
      const tabs = [...document.querySelectorAll('.sp2-fp-tab')];
      if (tabs.length < 2) throw new Error('the panel has ' + tabs.length + ' lists to filter');
      if (!tabs[0].closest('.sp2-fp-seg'))
        throw new Error('the lists are not one control');
      const on = tabs.filter(t => t.classList.contains('on'));
      if (on.length !== 1) throw new Error(on.length + ' lists read as selected');
      // every panel opens 4px under the control that opened it \u2014 the CSS used to
      // measure from the header the button sits in, which put it 16px away
      const fb = document.getElementById('sp2FpBtn').getBoundingClientRect();
      const pb = document.getElementById('sp2Fp').getBoundingClientRect();
      const away = pb.top - fb.bottom;
      if (Math.abs(away - 4) > 1)
        throw new Error('the panel opens ' + away.toFixed(1) + 'px under the Filters button');

      // and it runs the width of the panel, the lists sharing it equally
      const seg = tabs[0].closest('.sp2-fp-seg');
      const panel = document.getElementById('sp2Fp');
      const sw = seg.getBoundingClientRect().width, pw = panel.getBoundingClientRect().width;
      if (pw - sw > 24)
        throw new Error('the control is ' + Math.round(sw) + 'px in a ' + Math.round(pw) + 'px panel');
      const widths = tabs.map(t => t.getBoundingClientRect().width);
      if (Math.max(...widths) - Math.min(...widths) > 2)
        throw new Error('the lists do not share the control equally');
      const off = tabs.find(t => !t.classList.contains('on'));
      const a = getComputedStyle(on[0]), b2 = getComputedStyle(off);
      if (a.backgroundColor === b2.backgroundColor)
        throw new Error('the selected list is not filled');
      if (/rgba\(0, 0, 0, 0\)|transparent/.test(a.backgroundColor))
        throw new Error('the selected list has no fill at all');
      if (a.color === b2.color) throw new Error('the selected list reads in the same ink');
      // and it moves with the choice \u2014 the panel redraws, so read it again
      const want = off.textContent.trim();
      off.click();
      const after = [...document.querySelectorAll('.sp2-fp-tab')];
      const nowOn = after.filter(t => t.classList.contains('on'));
      if (nowOn.length !== 1) throw new Error(nowOn.length + ' lists read as selected at once');
      if (nowOn[0].textContent.trim() !== want)
        throw new Error('clicking a list selected ' + nowOn[0].textContent.trim());
      after[0].click();
      sp2FpClose && sp2FpClose();
      document.getElementById('sp2Fp').classList.remove('on');
    });

    if (V2) step('both columns carry the same two tools', () => {
      shutLanes();                      // back to how the board opens
      // whatever one column can do to itself, the other can too
      const ords = document.querySelector('.sp2-col-orders .sp2-tools-r');
      const drvs = document.querySelector('.sp2-col-unit .sp2-tools-r');
      if (!ords || !drvs) throw new Error('a column has no tools');
      [['orders', ords], ['drivers', drvs]].forEach(([which, box]) => {
        const pop = box.querySelector('[onclick*="sp2PopOut"]');
        if (!pop) throw new Error(which + ' cannot be opened in its own window');
        if (pop.getAttribute('onclick').indexOf(which) < 0)
          throw new Error(which + '\u2019s pop-out opens the wrong column');
      });

      // and the lanes collapse the way the cards do, by the same icon
      const lb = document.getElementById('sp2LaneAllBtn');
      if (!lb) throw new Error('the driver column has no expand-all');
      // Only the rig being worked on is open, so the tool starts by offering
      // to expand the rest — the opposite of the cards, which start open.
      if (!/Expand/.test(lb.title))
        throw new Error('the other lanes start collapsed, so it should offer to expand');
      if (lb.querySelectorAll('circle').length !== 3)
        throw new Error('expand-all is not the three-line icon');
      const lanes = () => [...document.querySelectorAll('.sp2-ln')];
      const other = () => lanes().find(l => !l.classList.contains('on'));
      if (!lanes().length) throw new Error('no lanes to expand');
      // a collapsed lane keeps its two head rows and nothing else
      if (document.querySelector('.sp2-ln:not(.on) .sp2-rt,.sp2-ln:not(.on) .sp2-ln-stops'))
        throw new Error('a collapsed lane still shows its day');
      if (!lanes().every(l => l.querySelector('.sp2-ln-truck')))
        throw new Error('a collapsed lane dropped its rig');
      // and it shows the fill as a shape, not only as a number
      lanes().filter(l => !l.classList.contains('on')).forEach(l => {
        const k2 = l.dataset.k, bar = l.querySelector('.sp2-ln-bar > i');
        if (!bar) throw new Error(SP2_DRIVERS[k2].truck + ' is collapsed with no fill bar');
        const r2 = sp2RigRoom(k2);
        const want = r2.cap ? Math.round(r2.used / r2.cap * 100) : 0;
        if (Math.abs(parseFloat(bar.style.width) - want) > 1)
          throw new Error(SP2_DRIVERS[k2].truck + '\u2019s bar reads ' + bar.style.width +
                          ', its tanks hold ' + want + '%');
      });
      const openLane = lanes().find(l => l.classList.contains('on'));
      if (openLane && openLane.querySelector('.sp2-ln-bar'))
        throw new Error('the open rig carries the collapsed bar as well as its table');
      const short = other().getBoundingClientRect().height;
      lb.click();
      if (other().getBoundingClientRect().height <= short)
        throw new Error('expanding the lanes added no height');
      if (!/Collapse/.test(lb.title)) throw new Error('open, it does not offer to collapse');
      if (lb.querySelectorAll('circle').length !== 1)
        throw new Error('collapse-all is not the one-line icon');
      lb.click();
      if (other().getBoundingClientRect().height !== short)
        throw new Error('collapsing did not put the lanes back');
      // and the rig being worked on is open either way
      const sel = lanes().find(l => l.classList.contains('on'));
      if (sel && !sel.querySelector('.sp2-two'))
        throw new Error('the rig being worked on is collapsed too');
      // and a press inside it leaves it open: every control in the card sends
      // its click up through the lane
      const inside = sel.querySelector('.sp2-ct-row, .sp2-stopw, .sp2-rig') || sel;
      inside.click();
      const after = [...document.querySelectorAll('.sp2-ln')]
        .find(l => l.dataset.k === sel.dataset.k);
      if (!after.classList.contains('on') || !after.querySelector('.sp2-two'))
        throw new Error('a click inside the open rig collapsed it');
    });

    if (V2) step('the planner opens on a rig that can still be planned', () => {
      openLanes();
      // It opened on the one rig the day plans past its tanks, where nothing
      // can be added: every order read "No room" and no split was on offer,
      // because none is possible there.
      const k0 = sp2FirstPlannable();
      if (!k0) throw new Error('no rig in the column can be planned into');
      sp2PickDriver(k0);
      const lanes0 = [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k);
      const head = lanes0.find(k => sp2RigRoom(k).free > 0 && !sp2RigRoom(k).over);
      if (head !== k0)
        throw new Error('the column opens on ' + k0 + ', not on ' + head + ' at its head');
      const r0 = sp2RigRoom(k0);
      if (r0.over)
        throw new Error('the planner opens on a rig that is ' + r0.over + ' gal over capacity');
      if (!r0.free)
        throw new Error('the planner opens on a rig with no room to plan into');
      // and the over-committed rig is still there, with its banner and its split
      const over = [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k)
        .filter(x => sp2RigRoom(x).over);
      if (!over.length) throw new Error('no rig in the day is over capacity any more');
      const lane0 = document.querySelector('.sp2-ln[data-k="' + over[0] + '"]');
      if (!lane0.querySelector('.sp2-over-warn')) throw new Error('it draws no banner');
      if (!lane0.querySelector('.sp2-over-s'))
        throw new Error('the order that broke it cannot be split');
    });

    if (V2) step('the planner opens on the lane it has selected', () => {
      // the selected lane was the eleventh of twenty: the outline said one
      // thing and the screen showed ten other rigs
      const sel = document.querySelector('.sp2-ln.on');
      if (!sel) throw new Error('no lane is selected');
      const host = document.getElementById('sp2V2');
      if (typeof sp2ShowSelected !== 'function')
        throw new Error('nothing brings the selected lane into view');
      host.scrollTop = 0;
      sp2ShowSelected();                       // what startup does
      const a = sel.getBoundingClientRect(), b = host.getBoundingClientRect();
      if (a.top > b.bottom - 40 || a.bottom < b.top + 40)
        throw new Error('the selected lane opens ' + Math.round(a.top - b.top) + 'px from the top of a ' +
                        Math.round(b.height) + 'px column');
      // and since that lane is the one over capacity, so is its banner
      if (sp2Overload(sel.dataset.k) && !sel.querySelector('.sp2-over-warn'))
        throw new Error('the lane is over capacity and draws no banner');
    });

    if (V2) step('the day shows a rig planned past its tanks', () => {
      openLanes();
      // the banner, its readings and the split are all behind one state; a day
      // that never reaches it hides the lot
      const over = [...document.querySelectorAll('.sp2-ln')]
        .map(l => l.dataset.k).filter(k => !!sp2Overload(k));
      if (!over.length) throw new Error('no rig in the day is over capacity');
      const lane = document.querySelector('.sp2-ln[data-k="' + over[0] + '"]');
      if (!lane.querySelector('.sp2-over-warn')) throw new Error('the lane does not draw the banner');
      if (!lane.querySelector('.sp2-over-row')) throw new Error('the banner lists nothing');
      if (!lane.querySelector('.sp2-over-s'))
        throw new Error('nothing in the day can be split, so the split cannot be seen');
    });

    if (V2) step('a rig with nothing left to fill says so in green', () => {
      // Reached the way a dispatcher reaches it: split an order so that what
      // goes on lands the rig exactly on full — never over.
      sp2SetDrvFilter('available');
      // any rig in the day whose free space one order can be split to fill
      // exactly — whichever rig that turns out to be
      let k = null, room = 0, pick = null;
      [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k).some(x => {
        const r = sp2RigRoom(x);
        if (!(r.free > 0) || r.over) return false;
        const o = SP2_ORDERS.filter(y => !y.driver && sp2Gal(y) > r.free)
          .find(y => { const pl = sp2SplitPlan(x, y, r.free); return pl && pl.fits === r.free; });
        if (!o) return false;
        k = x; room = r.free; pick = o;
        return true;
      });
      if (!pick) throw new Error('nothing in the day would land a rig on full');

      // the day is handed back exactly as it was found: later steps read the
      // same rigs, orders and routes this one borrows
      const wasDrv = sp2Driver;
      const rig = SP2_DRIVERS[k];
      const keep = {
        load: JSON.parse(JSON.stringify(rig.load || [])),
        tload: JSON.parse(JSON.stringify(rig.tload || [])),
        prods: JSON.parse(JSON.stringify(pick.prods)),
        n: SP2_ORDERS.length,
      };
      const giveBack = () => {
        SP2_ORDERS.length = keep.n;
        pick.prods = JSON.parse(JSON.stringify(keep.prods));
        pick.driver = '';
        delete pick.split;
        rig.load = JSON.parse(JSON.stringify(keep.load));
        rig.tload = JSON.parse(JSON.stringify(keep.tload));
        sp2Worked[k] = false;
        sp2Driver = wasDrv;
        sp2Render();
      };

      sp2PickDriver(k);
      const was = document.querySelector('.sp2-ln.on .sp2-sg');
      if (!was) throw new Error('the open lane offers nothing to fill');
      if (was.classList.contains('full'))
        throw new Error('a rig with ' + room + ' gal free already reads as full');
      if (was.querySelector('.sp2-sg-tick'))
        throw new Error('a rig with room still carries the tick');

      pick.driver = k;
      sp2SplitGo(k, pick.id, room);
      try {
      const r = sp2RigRoom(k);
      if (r.free !== 0 || r.over) throw new Error('the split did not land the rig on full');

      const sg = document.querySelector('.sp2-ln.on .sp2-sg');
      if (!sg || !sg.classList.contains('full'))
        throw new Error('a full rig does not wear the full banner');
      const ttl = sg.querySelector('.sp2-sg-ttl').textContent;
      if (ttl !== 'The compartments are full')
        throw new Error('the heading still reads: ' + ttl);
      // the same banner, in the green that means done: a tenth of green behind
      // it, green all the way round
      const cs = getComputedStyle(sg);
      // read the token where the banner reads it: in the merged bundle every
      // screen's :root is scoped to its own container, so the document element
      // carries none of the planner's tokens
      const scope = sg.closest('.sp2') || document.documentElement;
      const green = getComputedStyle(scope).getPropertyValue('--status-success').trim();
      if (cs.borderTopColor !== getComputedStyle(sg).borderBottomColor)
        throw new Error('the stroke is not the same all the way round');
      const probe = document.createElement('i');
      probe.style.color = green; scope.appendChild(probe);
      const want = getComputedStyle(probe).color; probe.remove();
      if (cs.borderTopColor !== want)
        throw new Error('the stroke is not the green we use: ' + cs.borderTopColor);
      if (cs.backgroundColor === 'rgba(0, 0, 0, 0)' || cs.backgroundColor === want)
        throw new Error('the ground is not a tint of green: ' + cs.backgroundColor);

      // a filled green disc with a white mark in it, not an outline
      const tick = sg.querySelector('.sp2-sg-tick');
      if (!tick) throw new Error('the full banner carries no tick');
      const ts = getComputedStyle(tick);
      if (ts.backgroundColor !== want)
        throw new Error('the disc is not filled green: ' + ts.backgroundColor);
      if (!/rgb\(255, 255, 255\)/.test(ts.color))
        throw new Error('the mark is not white: ' + ts.color);
      const box = tick.getBoundingClientRect();
      if (Math.abs(box.width - box.height) > 1 || box.width < 12)
        throw new Error('the disc is not a circle of a readable size');
      if (parseFloat(ts.borderTopLeftRadius) < box.width / 2 - 0.5)
        throw new Error('the disc is not round');
      if (!tick.querySelector('svg')) throw new Error('the disc holds no mark');

      // one fact, once: the heading says it, so the sentence under it goes
      if (sg.querySelector('.sp2-sg-none'))
        throw new Error('the banner says the rig is full twice');
      if (sg.querySelector('.sp2-sg-item'))
        throw new Error('a full rig is still offered orders');
      } finally { giveBack(); }
      if (sp2RigRoom(k).free !== room)
        throw new Error('the run did not give the rig back as it found it');
    });

    if (V2) step('an order too big for the room left can be split', () => {
      // fill a rig past its capacity, then split the one order the rig could
      // take part of: what fits stays, the rest becomes its own order
      sp2SetDrvFilter('available');
      // Build the state outright rather than inheriting whatever the run has
      // done to the day: one rig, one compartment part-filled with a product,
      // and one order of that product bigger than the rig. The order breaks
      // capacity AND the rig has room for part of it, which is the case a
      // split is for.
      const k = [...document.querySelectorAll('.sp2-ln')][0].dataset.k;
      sp2PickDriver(k);
      SP2_ORDERS.filter(x => x.driver === k).forEach(x => { x.driver = ''; });
      unloadRig(k);
      const cells0 = sp2Cells(k);
      const P = cells0[0].l.p || 'UNL87';
      cells0[0].l.p = P;
      cells0[0].l.q = Math.round(cells0[0].cap / 2);
      const grow = SP2_ORDERS.filter(x => !x.driver && x.prods.length === 1)[0];
      if (!grow) throw new Error('no unplanned order to work with');
      const wasProds = JSON.parse(JSON.stringify(grow.prods));
      grow.prods = [{ p:P, q: sp2RigCap(k) + 500 }];
      grow.driver = k;
      sp2RenderUnit();
      const lane = () => document.querySelector('.sp2-ln[data-k="' + k + '"]');
      const btn = lane().querySelector('.sp2-over-s');
      if (!btn) throw new Error('no order on this rig can be split');
      const row = btn.closest('.sp2-over-row');
      const id = row.querySelector('.sp2-over-id').textContent.trim();
      const o = SP2_ORDERS.filter(x => x.id === id)[0];

      // the split is offered only where there is room for part of it
      [...lane().querySelectorAll('.sp2-over-row')].forEach(r => {
        const rid = r.querySelector('.sp2-over-id').textContent.trim();
        const ro = SP2_ORDERS.filter(x => x.id === rid)[0];
        const can = sp2SplitPlan(k, ro).fits > 0;
        if (can !== !!r.querySelector('.sp2-over-s'))
          throw new Error(rid + (can ? ' can be split and is not offered it'
                                     : ' cannot be split and is offered it'));
      });
      // one line forking into two: three strokes out of a single point, not
      // the two crossing strokes of a shuffle
      const paths = [...btn.querySelectorAll('path')].map(p2 => p2.getAttribute('d'));
      if (paths.length < 3) throw new Error('the split icon is drawn with ' + paths.length + ' strokes');
      if (!paths.filter(d2 => /^M9 12/.test(d2)).length)
        throw new Error('the split icon does not fork from one stem');

      // the label waits for the cursor, like the remove beside it
      const lbl = btn.querySelector('.sp2-over-x-l');
      if (!lbl || !/Split order/.test(lbl.textContent))
        throw new Error('the split does not name itself');
      if (lbl.getBoundingClientRect().width > 2)
        throw new Error('the split label is open before it is hovered');

      const plan = sp2SplitPlan(k, o);
      const req = sp2Gal(o);
      if (!plan.fits || !plan.left) throw new Error('this order does not need splitting');

      // it says what it will do before it does it
      btn.click();
      const dlg = document.getElementById('sp2CfmScrim');
      if (!dlg.classList.contains('on')) throw new Error('splitting does not ask first');
      const said = dlg.innerText;
      [req, plan.fits, plan.left].forEach(n => {
        if (said.indexOf(n.toLocaleString()) < 0)
          throw new Error('the dialog does not state ' + n.toLocaleString() + ' gal: ' + said);
      });
      if (sp2Gal(o) !== req) throw new Error('it split before the answer');

      /* THE ORDER IS IN THE TITLE (Pavan, 2026-12-03), so it is not repeated
         in every line. One sentence says what was asked for; two rows say
         where each half of it goes. */
      if (document.getElementById('sp2CfmT').textContent.indexOf(SP2_DRIVERS[k].truck) < 0)
        throw new Error('the question does not name the truck it is splitting onto');
      const lead = document.getElementById('sp2CfmP');
      if (getComputedStyle(lead).display === 'none')
        throw new Error('the question does not open with what was ordered');
      if (lead.textContent.indexOf(req.toLocaleString()) < 0)
        throw new Error('the opening sentence does not state the order request: ' + lead.textContent);

      const box = document.getElementById('sp2CfmParts');
      if (!box.classList.contains('on')) throw new Error('the split question is still a paragraph');
      const rows = [...box.querySelectorAll('.sp2-cfm-pt')];
      if (rows.length !== 2)
        throw new Error('the split is in ' + rows.length + ' parts, not two');
      const want = [
        { k:'Split 1', gal:plan.fits, s:'Will be moved to ' + SP2_DRIVERS[k].truck },
        { k:'Split 2', gal:plan.left, s:'Will stay as an unplanned order' },
      ];
      rows.forEach((r, i) => {
        const dt = r.querySelector('dt'), dd = r.querySelector('dd'), sub = r.querySelector('p');
        if (!dt || !dd || !sub) throw new Error('part ' + (i + 1) + ' is not a name, a number and a line');
        if (dt.textContent.trim() !== want[i].k)
          throw new Error('part ' + (i + 1) + ' is called \u201c' + dt.textContent.trim() +
                          '\u201d, not \u201c' + want[i].k + '\u201d');
        if (dd.textContent.trim() !== want[i].gal.toLocaleString() + ' gal')
          throw new Error('part ' + (i + 1) + ' reads ' + dd.textContent.trim() +
                          ', not ' + want[i].gal.toLocaleString() + ' gal');
        if (sub.textContent.trim() !== want[i].s)
          throw new Error('part ' + (i + 1) + ' says \u201c' + sub.textContent.trim() +
                          '\u201d, not \u201c' + want[i].s + '\u201d');
        // the number the customer was given is said once, at the top
        if (r.textContent.indexOf(id) >= 0)
          throw new Error('part ' + (i + 1) + ' repeats the order number');
        // every number is read against the one beside it, so they line up
        if (getComputedStyle(dd).fontVariantNumeric.indexOf('tabular-nums') < 0)
          throw new Error('part ' + (i + 1) + ' does not set its figures on one width');
        if (dd.scrollWidth > dd.clientWidth + 1)
          throw new Error('part ' + (i + 1) + ' clips its gallons');
        // each part is cut off from the next, so neither is read into the other
        if (i && getComputedStyle(r).borderTopStyle !== 'dashed')
          throw new Error('part ' + (i + 1) + ' runs into the part above it');
        if (!i && getComputedStyle(r).borderTopWidth !== '0px')
          throw new Error('the first part is ruled off from the sentence');
      });
      // the two halves add up to what was ordered
      if (want[0].gal + want[1].gal !== req)
        throw new Error('the two splits do not add up to the order request');

      /* ONLY ONE OF THEM MOVES (Pavan, 2026-12-03). Split 1 leaves the order
         for the truck; split 2 stays put. The one that moves is marked \u2014 in
         the blue this screen already uses for a split \u2014 and says it again on
         its own line: the drop, the arrow, the truck. */
      if (!rows[0].classList.contains('move') || rows[1].classList.contains('move'))
        throw new Error('the gallons that move are not the ones marked');
      const bgOf = e2 => getComputedStyle(e2).backgroundColor;
      if (bgOf(rows[0]) === bgOf(rows[1]))
        throw new Error('both splits are on the same ground');
      const dd0 = rows[0].querySelector('dd'), dd1 = rows[1].querySelector('dd');
      if (getComputedStyle(dd0).color === getComputedStyle(dd1).color)
        throw new Error('the gallons that move read the same as the ones that stay');
      // the marked row still has to be read, and the tokens are oklab, so the
      // browser resolves them rather than this step trying to
      const cx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const toRgb = c => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#fff'; cx.fillRect(0, 0, 1, 1);
        cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); return [...cx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      const lum2 = c => { const [r2, g2, b2] = toRgb(c); return 0.2126 * lin(r2) + 0.7152 * lin(g2) + 0.0722 * lin(b2); };
      const contrast = (a, b) => (Math.max(lum2(a), lum2(b)) + 0.05) / (Math.min(lum2(a), lum2(b)) + 0.05);
      if (contrast(getComputedStyle(dd0).color, bgOf(rows[0])) < 4.5)
        throw new Error('the moving gallons do not read against their own ground');

      const line = rows[0].querySelector('p');
      const strip = line.querySelector('.sp2-cfm-mv');
      if (!strip) throw new Error('nothing draws the move');
      if (rows[1].querySelector('.sp2-cfm-mv'))
        throw new Error('the gallons that stay are drawn as moving too');
      if (line.firstElementChild !== strip)
        throw new Error('the marks do not open the line under Split 1');
      const marks = [...strip.querySelectorAll('svg')];
      if (marks.length !== 3)
        throw new Error('the move is drawn in ' + marks.length + ' marks, not three');
      const sz = marks.map(m => Math.round(m.getBoundingClientRect().width));
      if (sz.some(w => w > 20)) throw new Error('the marks are an illustration, not icons: ' + sz);
      // fuel, then the arrow, then the truck it goes onto \u2014 in that order
      const xs = marks.map(m => m.getBoundingClientRect().left);
      if (!(xs[0] < xs[1] && xs[1] < xs[2])) throw new Error('the move is drawn out of order');
      if (marks.some(m => m.getAttribute('stroke') !== 'currentColor'))
        throw new Error('a mark carries its own colour instead of the row\u2019s');
      // they ride the line that was already there, so nothing below moves down
      const h = e2 => Math.round(e2.getBoundingClientRect().height);
      if (h(rows[0]) !== h(rows[1]))
        throw new Error('the marks cost the row ' + (h(rows[0]) - h(rows[1])) + 'px of height');
      if (Math.abs(strip.getBoundingClientRect().left - line.getBoundingClientRect().left) > 1.5)
        throw new Error('the marks are indented from the line they open');

      document.getElementById('sp2CfmOk').click();
      // the number the customer was given stays on the part that ships
      const kid = SP2_ORDERS.filter(x => x.split && x.split.of === id)[0];
      if (!kid) throw new Error('the remainder did not become an order');
      if (kid.id !== id + '-2') throw new Error('the remainder is called ' + kid.id);
      if (kid.driver) throw new Error('the remainder went onto a truck by itself');
      if (sp2Gal(kid) !== plan.left)
        throw new Error('the remainder is ' + sp2Gal(kid) + ' gal, not ' + plan.left);
      if (sp2Gal(o) !== plan.fits)
        throw new Error('what stayed is ' + sp2Gal(o) + ' gal, not ' + plan.fits);
      if (sp2Gal(o) + sp2Gal(kid) !== req)
        throw new Error('the two halves do not add up to what was ordered');

      // and both say so afterwards, in the toast and on the cards
      const toast = document.getElementById('sp2Toast').textContent;
      [req, plan.fits, plan.left].forEach(n => {
        if (toast.indexOf(n.toLocaleString()) < 0)
          throw new Error('the toast does not state ' + n.toLocaleString() + ' gal: ' + toast);
      });
      if (toast.indexOf(kid.id) < 0) throw new Error('the toast does not name the new order');
      sp2SetQuick('all');
      const kidCard = document.querySelector('.sp2-card[data-id="' + kid.id + '"]');
      if (!kidCard) throw new Error('the remainder is not in the orders column');
      const pill = kidCard.querySelector('.sp2-pill-split');
      if (!pill) throw new Error('the remainder does not read as a split');
      [req, plan.fits, plan.left].forEach(n => {
        if (pill.title.indexOf(n.toLocaleString()) < 0)
          throw new Error('the pill does not account for ' + n.toLocaleString() + ' gal');
      });
      // put the day back
      SP2_ORDERS.splice(SP2_ORDERS.indexOf(kid), 1);
      grow.prods = wasProds;
      grow.driver = '';
      delete grow.split;
      unloadRig(k);
      sp2SetQuick('unplanned');
      sp2RenderUnit();
    });

    if (V2) step('ranked by fit, the list answers what fills this rig', () => {
      // One compartment half full of UNL87, one full of something else, three
      // empty. The order that tops up the UNL87 and fills an empty tank should
      // come first, and the card should say what it would do.
      sp2SetDrvFilter('all');
      const k = [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k)
        .find(x => sp2Cells(x).length >= 4);
      if (!k) throw new Error('no rig with four compartments');
      sp2PickDriver(k);
      SP2_ORDERS.filter(o => o.driver === k).forEach(o => { o.driver = ''; });
      unloadRig(k);
      const cells = sp2Cells(k);
      cells[0].l.p = 'UNL87'; cells[0].l.q = Math.round(cells[0].cap / 2);
      sp2Render();

      // the reading is about the rig, not about the sort: a driver is selected,
      // so it stands in time order too
      sp2SetSort('time');
      if (!document.querySelector('.sp2-card .sp2-fitbar'))
        throw new Error('the reading vanishes when the list is not ranked by it');

      sp2SetSort('fit');
      const cards = [...document.querySelectorAll('.sp2-card')];
      if (!cards.length) throw new Error('nothing in the list');
      const first = cards[0];
      if (!first.querySelector('.sp2-fitbar'))
        throw new Error('ranked by fit, the card does not say what the fit is');
      // the reading is the card's own banner: its first child, edge to edge
      // across the top, nothing between it and the card's rim
      const bar0 = first.querySelector('.sp2-fitbar');
      if (first.firstElementChild !== bar0)
        throw new Error('the reading is not the first thing on the card');
      const bb = bar0.getBoundingClientRect(), cb = first.getBoundingClientRect();
      if (bb.top - cb.top > 2 || bb.left - cb.left > 2 || cb.right - bb.right > 2)
        throw new Error('the reading is inset from the card by ' +
          Math.round(Math.max(bb.top - cb.top, bb.left - cb.left, cb.right - bb.right)) + 'px');

      // every reading is the model's, and it is a percentage
      cards.slice(0, 8).forEach(c => {
        const o = SP2_ORDERS.filter(x => x.id === c.dataset.id)[0];
        if (!o || o.driver) return;
        const f = sp2FitFor(k, o);
        const said = c.querySelector('.sp2-fitbar');
        if (!said) throw new Error(o.id + ' carries no reading');
        // The reading is a MATCH: the gallons ordered against the gallons free.
        // 100% is the whole order; anything less is what a split would put on;
        // nothing placeable is not a percentage at all.
        if (!f.fits) {
          if (!/No room/.test(said.textContent))
            throw new Error(o.id + ' can load nothing and does not say so: ' + said.textContent);
          if (/%/.test(said.textContent))
            throw new Error(o.id + ' can load nothing and still shows a percentage');
        } else {
          // ONE match, everywhere one is said: the smaller of the two gallons
          // over the larger, so 100% is an exact meeting either way round
          const want = f.match;
          if (said.textContent.indexOf(want + '% match') < 0)
            throw new Error(o.id + ' says "' + said.textContent.trim() + '", it is a ' +
                            want + '% match against the room');
          if (want !== Math.round(Math.min(f.total, f.room) / Math.max(f.total, f.room) * 100))
            throw new Error('the match is not the smaller over the larger');
          if (f.splits && !/needs a split/.test(said.textContent))
            throw new Error(o.id + ' needs splitting and the reading does not say so');
          if (!f.splits && /needs a split/.test(said.textContent))
            throw new Error(o.id + ' goes on whole and still asks for a split');
          if (want > 100) throw new Error('a match over 100%: ' + want);
        }
        if (said.closest('.sp2-card-top'))
          throw new Error('the reading is back inside the head row');
        // Every card against a chosen rig carries a line as well as a pill:
        // what a split would put on, or why nothing places at all.
        // the words are behind the i on the banner now, not a line on the card
        const sp = c.querySelector('.sp2-fitbar-tip');
        if (f.splits) {
          if (!c.querySelector('.sp2-fitbar-i'))
            throw new Error(o.id + ' can be split and carries no i to ask');
          if (!sp) throw new Error(o.id + ' can be split and does not say so');
          if (getComputedStyle(sp).display !== 'none')
            throw new Error('the split detail is showing before the i is hovered');
          // ONE tooltip: the bar drops the browser's own where it has an i
          if (c.querySelector('.sp2-fitbar').getAttribute('title'))
            throw new Error(o.id + ' would show two tooltips at once');
          // and the i is at the bar's own end
          const bar = c.querySelector('.sp2-fitbar').getBoundingClientRect();
          const ic = c.querySelector('.sp2-fitbar-i').getBoundingClientRect();
          if (bar.right - ic.right > 16)
            throw new Error('the i is ' + Math.round(bar.right - ic.right) +
                            'px off the end of the banner');
          if (sp.textContent.indexOf(f.fits.toLocaleString() + ' gal') < 0)
            throw new Error(o.id + '\u2019s split does not say the gallons: ' + sp.textContent);
          if (sp.textContent.indexOf(f.over.toLocaleString() + ' gal') < 0)
            throw new Error(o.id + '\u2019s split does not say what is left over');
          // two short lines and no arithmetic to follow: what goes on, where
          // it goes, and what still needs a truck — no percentages at all
          if (!/^Split it/.test(sp.textContent))
            throw new Error('the split does not open by naming the act: ' + sp.textContent);
          if (!/needs another truck/.test(sp.textContent))
            throw new Error('it does not say the rest needs another truck');
          if (/%/.test(sp.textContent))
            throw new Error('the split is back to doing arithmetic: ' + sp.textContent);
          if (!sp.querySelector('br')) throw new Error('the split is not two lines');
        } else if (!f.fits) {
          // why nothing places is the same sentence on every card, so it is
          // said once over the list, never card by card
          if (sp) throw new Error(o.id + ' repeats the reason the whole list shares');
        } else if (sp) {
          throw new Error(o.id + ' goes on whole and still carries a split line');
        }
      });

      // a rig with room still offers splits \u2014 further down, after the matches
      if (sp2RigRoom(k).free > 0) {
        const anySplit = [...cards].some(c => c.querySelector('.sp2-fitbar-i'));
        const anyBig = SP2_ORDERS.some(o2 => !o2.driver && sp2Gal(o2) > sp2RigRoom(k).free &&
                                             sp2FitFor(k, o2).fits > 0);
        if (anyBig && !anySplit)
          throw new Error('orders too big for the room left carry no i to ask');
      }

      // the list runs: what goes on whole, by how much of the free space it
      // takes; then what would need splitting; then what no tank can take
      const fitOf = id => sp2FitFor(k, SP2_ORDERS.filter(x => x.id === id)[0]);
      const tier = f2 => !f2.fits ? 0 : f2.splits ? 1 : 2;
      const seq = cards.map(c => c.dataset.id)
        .filter(id => { const o = SP2_ORDERS.filter(x => x.id === id)[0]; return o && !o.driver; });
      if (seq.length < 3) throw new Error('too few unplanned orders to judge the order');
      for (let i = 1; i < seq.length; i++) {
        const a = fitOf(seq[i - 1]), b2 = fitOf(seq[i]);
        if (tier(b2) > tier(a))
          throw new Error(seq[i] + ' is a better match than ' + seq[i - 1] + ' and ranks below it');
        if (tier(a) === 2 && tier(b2) === 2) {
          const pa = Math.round(a.total / a.room * 100), pb = Math.round(b2.total / b2.room * 100);
          if (pb > pa)
            throw new Error(seq[i] + ' takes ' + pb + '% of the free space and ranks below ' +
                            seq[i - 1] + ' at ' + pa + '%');
        }
      }

      // why nothing places is said ONCE, over the list, and only while it is
      // true of every order on it
      const bn = document.getElementById('sp2Bn');
      if (!bn) throw new Error('the orders list has no banner of its own');
      const openNow = sp2Visible().filter(o => !sp2Planned(o));
      const allStuck = openNow.length > 0 &&
        openNow.every(o => { const f2 = sp2FitFor(k, o); return f2 && !f2.fits; });
      if (allStuck) {
        if (bn.hidden) throw new Error('nothing on the list can go on and the list does not say so');
        if (!/over capacity|another product/.test(bn.textContent))
          throw new Error('the banner gives no reason: ' + bn.textContent);
        if (bn.textContent.indexOf(SP2_DRIVERS[k].truck) < 0)
          throw new Error('the banner does not name the rig it is about');
        // on top of the list, 8px each side, as every banner is
        const col = document.querySelector('.sp2-col-orders').getBoundingClientRect();
        const bnb = bn.getBoundingClientRect();
        if (Math.round(bnb.left - col.left) !== 8 || Math.round(col.right - bnb.right) !== 8)
          throw new Error('the banner is not 8px from each side of the column');
        if (bnb.top > document.getElementById('sp2TlWrap').getBoundingClientRect().top)
          throw new Error('the banner is not above the list');
      } else if (!bn.hidden) {
        throw new Error('the banner is up while some of the list can still go on');
      }

      // nothing may be offered that the rig has no room to be committed to
      const sg3 = document.querySelector('.sp2-ln.on .sp2-sg');
      if (sg3) {
        const rr = sp2RigRoom(k);
        const offered = [...sg3.querySelectorAll('.sp2-sg-id')].map(e => e.textContent);
        const sum = offered.reduce((a, id) =>
          a + sp2Gal(SP2_ORDERS.filter(x => x.id === id)[0] || { prods: [] }), 0);
        if (sum > rr.free)
          throw new Error('the row offers ' + sum + ' gal onto ' + rr.free + ' gal of room');
        if (rr.over && offered.length)
          throw new Error('an over-committed rig is still offered orders');
      }

      // and the rig states what is committed, what is in the tanks, and what
      // may still be added \u2014 which is the number every pill is read against
      const foot = document.querySelector('.sp2-ln.on .sp2-rig-foot');
      if (!foot) throw new Error('the rig does not say what is planned, loaded and free');
      // the bar reads left to right: the pair at the near end, and emptying
      // the rig at the far end of the same line
      const read = foot.querySelector('.sp2-rig-read');
      if (!read) throw new Error('planned and free are not grouped');
      const fb = foot.getBoundingClientRect(), rb = read.getBoundingClientRect();
      if (rb.left - fb.left > 14)
        throw new Error('planned and free start ' + (rb.left - fb.left).toFixed(1) +
                        'px in, not at the bar\'s near edge');
      // the far end of the same line is the ratio, named: the acts moved up
      // into the drawing's own corner (Pavan, 2026-12-03)
      if (foot.querySelector('.sp2-rig-act .sp2-trl-btn, .sp2-rig-act .sp2-rig-more'))
        throw new Error('hitching or clearing is still on the readings\' line');
      const tools2 = foot.querySelector('.sp2-rig-tools');
      if (!tools2) throw new Error('the bar does not carry the rig\'s marks');
      const ratio = document.querySelector('.sp2-ln.on .sp2-rig-box .sp2-pie-btn');
      if (!ratio) throw new Error('the ratio is not in the drawing\'s corner');
      if (!/Order ratio/.test(ratio.textContent))
        throw new Error('the ratio is a mark with no name: ' + ratio.textContent.trim());
      const ab = tools2.getBoundingClientRect();
      if (fb.right - ab.right > 14)
        throw new Error('the marks stop ' + (fb.right - ab.right).toFixed(1) +
                        'px short of the bar\'s far edge');
      if (ab.left < rb.right)
        throw new Error('the marks are not after the readings');
      [tools2].forEach(e2 => {
        const eb = e2.getBoundingClientRect();
        if (Math.abs(((eb.top + eb.bottom) / 2) - ((rb.top + rb.bottom) / 2)) > 2)
          throw new Error('an act is not on the readings\' line');
      });
      // nothing is loaded yet — this is a plan — so nothing says "unload"
      if (/unload/i.test(foot.textContent))
        throw new Error('the bar still talks about unloading');
      // One truck is one choice, so the clear mark acts on it. Put something
      // behind it and there are three, which the same mark opens under itself.
      const tools = document.querySelector('.sp2-ln.on .sp2-rig-tools');
      if (!tools) throw new Error('the rig carries no marks over its drawing');
      const hadTrl = SP2_DRIVERS[k].trailer;
      if (!hadTrl && document.getElementById('sp2RigM' + k))
        throw new Error('a truck on its own is given a menu it does not need');
      if (!hadTrl) sp2AddTrailer('TR-200', k);
      const menu = document.getElementById('sp2RigM' + k);
      if (!menu) throw new Error('a hitched rig is given no choice of what to clear');
      if (getComputedStyle(menu).display !== 'none')
        throw new Error('the menu is laid out before it is opened');
      const mark = document.querySelector('.sp2-ln.on .sp2-rig-t.clear');
      mark.click();
      if (!menu.classList.contains('on') || getComputedStyle(menu).display === 'none')
        throw new Error('the menu did not open');
      // the marks are on the card's last line, so the menu opens upward
      if (menu.getBoundingClientRect().bottom > mark.getBoundingClientRect().top + 1)
        throw new Error('the menu does not hang off the mark that opens it');
      const items = [...menu.querySelectorAll('.sp2-rig-mi')];
      if (items.length !== 3)
        throw new Error('a hitched rig offers ' + items.length + ' ways to clear, not 3');
      if (!/Clear the truck/.test(items.map(i => i.textContent).join(' ')))
        throw new Error('the menu does not offer to clear the truck');
      if (!/trailer only/.test(menu.textContent))
        throw new Error('a hitched rig is not offered its trailer on its own');
      items.forEach(i => {
        const what = /trailer/.test(i.textContent) ? 'trailer'
          : /truck only|the truck$/.test(i.textContent.trim()) ? 'truck' : 'all';
        if (!sp2Held(k, what) !== i.disabled)
          throw new Error('"' + i.textContent + '" is ' + (i.disabled ? 'off' : 'on') +
                          ' with ' + sp2Held(k, what) + ' gal in it');
      });
      // one under another, left edges lined up — never a row of buttons
      const boxes = items.map(i => i.getBoundingClientRect());
      boxes.forEach((bx, n) => {
        if (!n) return;
        if (bx.top < boxes[n - 1].bottom - 1)
          throw new Error('the choices are laid out side by side, not one under another');
        if (Math.abs(bx.left - boxes[0].left) > 1)
          throw new Error('the choices do not share a left edge');
      });
      mark.click();
      if (menu.classList.contains('on') || getComputedStyle(menu).display !== 'none')
        throw new Error('pressing it again did not close it');
      if (!hadTrl) sp2DropTrailer(k);
      const room = sp2RigRoom(k);
      // two readings, not three \u2014 loaded said the same as planned on every rig
      // whose orders fit, and the tanks are read in the compartment table
      if (/loaded/.test(foot.textContent))
        throw new Error('the truck box still carries a third reading');
      [[room.plan, 'planned']].forEach(([gal, word]) => {
        const el = [...read.querySelectorAll('span')].find(x => x.textContent.indexOf(word) >= 0);
        if (!el) throw new Error('nothing says what is ' + word);
        if (el.textContent.indexOf(gal.toLocaleString() + ' gal') < 0)
          throw new Error(word + ' reads "' + el.textContent.trim() + '", the rig has ' +
                          gal.toLocaleString());
      });
      // the free reading by its own class: the readings group also carries the
      // button that opens the breakdown, which used to be the last span here
      const lastEl = read.querySelector('.sp2-rig-over,.sp2-rig-free');
      if (!lastEl) throw new Error('the bar says neither what is free nor what is over');
      if (room.over) {
        if (lastEl.textContent.indexOf('over capacity') < 0)
          throw new Error('a rig planned past its tanks does not say so: ' + lastEl.textContent);
        if (lastEl.textContent.indexOf(room.over.toLocaleString() + ' gal') < 0)
          throw new Error('it does not say by how much');
        if (/free/.test(foot.textContent))
          throw new Error('a rig with nothing to give still offers free space');
      } else {
        if (lastEl.textContent.indexOf(room.free.toLocaleString() + ' gal') < 0)
          throw new Error('free reads "' + lastEl.textContent.trim() + '", the rig has ' +
                          room.free.toLocaleString());
        if (room.plan + room.free !== room.cap)
          throw new Error('planned and free do not add up to the rig');
      }
      // the one number the column and the drop gate must agree on
      const gate = sp2RigCap(k) - SP2_ORDERS.filter(o => o.driver === k)
        .reduce((a, o) => a + sp2Gal(o), 0);
      if (room.free !== Math.max(0, gate))
        throw new Error('the column sees ' + room.free + ' gal free and the drop gate sees ' + gate);

      SP2_ORDERS.filter(o => o.driver === k).forEach(o => { o.driver = ''; });
      unloadRig(k);
      sp2SetSort('time');
      sp2SetDrvFilter('available');
      sp2Render();
    });

    if (V2) step('every compartment says whose gallons are in it', () => {
      // Four orders of one grade pour into the same tanks, so the table has to
      // name them or the card can say C1 holds 2,500 gal and never say who put
      // them there.
      const k = [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k)
        .find(x => SP2_ORDERS.filter(o => o.driver === x).length >= 3 && sp2RigRoom(x).used > 0);
      if (!k) throw new Error('no loaded rig with three orders on it');
      sp2PickDriver(k);

      // the books balance: every compartment's owners sum to its gallons, and
      // every order's gallons are somewhere
      sp2Cells(k).forEach(c => {
        const sum = (c.l.by || []).reduce((a, x) => a + x.q, 0);
        if (sum !== c.l.q)
          throw new Error(sp2CompName(c.u, c.i) + ' holds ' + c.l.q + ' gal and accounts for ' + sum);
        (c.l.by || []).forEach(x => {
          const o = SP2_ORDERS.filter(y => y.id === x.id)[0];
          if (!o) throw new Error(sp2CompName(c.u, c.i) + ' names ' + x.id + ', which is not an order');
          if (o.driver !== k) throw new Error(x.id + ' is in the tanks and not on this rig');
        });
      });
      SP2_ORDERS.filter(o => o.driver === k).forEach(o => {
        const held = sp2Cells(k).reduce((a, c) =>
          a + (c.l.by || []).filter(x => x.id === o.id).reduce((b, x) => b + x.q, 0), 0);
        if (held > sp2Gal(o))
          throw new Error(o.id + ' has ' + held + ' gal in the tanks and ordered ' + sp2Gal(o));
      });

      // and the table shows it, compartment by compartment
      const rows = [...document.querySelectorAll('.sp2-ln.on .sp2-ct-row')];
      if (!rows.length) throw new Error('the open lane has no compartment table');
      rows.forEach((r, i) => {
        const c = sp2Cells(k)[i];
        if (!c) return;
        const who = r.querySelector('.sp2-ct-who');
        const ids = sp2ByIds(c.l);
        if (!ids.length) {
          if (who) throw new Error(sp2CompName(c.u, c.i) + ' names orders it does not hold');
          return;
        }
        if (!who) throw new Error(sp2CompName(c.u, c.i) + ' does not say whose gallons it holds');
        ids.forEach(id => {
          if (who.textContent.indexOf(id) < 0)
            throw new Error(sp2CompName(c.u, c.i) + ' holds ' + id + ' and does not name it');
        });
      });

      // taking an order off takes its own gallons, not someone else's
      const first = SP2_ORDERS.filter(o => o.driver === k)[0];
      const others = SP2_ORDERS.filter(o => o.driver === k && o.id !== first.id).map(o => o.id);
      const before = {};
      others.forEach(id => {
        before[id] = sp2Cells(k).reduce((a, c) =>
          a + (c.l.by || []).filter(x => x.id === id).reduce((b, x) => b + x.q, 0), 0);
      });
      sp2UnplanOrder({ stopPropagation(){} }, k, first.id);
      others.forEach(id => {
        const now = sp2Cells(k).reduce((a, c) =>
          a + (c.l.by || []).filter(x => x.id === id).reduce((b, x) => b + x.q, 0), 0);
        if (now !== before[id])
          throw new Error('taking ' + first.id + ' off moved ' + id + '\u2019s gallons too');
      });
      if (sp2Cells(k).some(c => (c.l.by || []).some(x => x.id === first.id)))
        throw new Error(first.id + ' came off the rig and its gallons are still in a tank');
    });

    if (V2) step('a rig cannot be planned past its tanks', () => {
      // Fill a rig to its capacity one order at a time, then try to add more.
      // The planner does not take it and go red: it says what the room is, and
      // the only way more goes on is a split.
      sp2SetDrvFilter('all');
      const k = [...document.querySelectorAll('.sp2-ln')][0].dataset.k;
      sp2PickDriver(k);
      SP2_ORDERS.filter(o => o.driver === k).forEach(o => { o.driver = ''; });
      unloadRig(k);
      const cap = sp2RigCap(k);
      const planned = () => SP2_ORDERS.filter(o => o.driver === k).reduce((a, o) => a + sp2Gal(o), 0);
      const put = id => {
        sp2Drag = [id];
        sp2Drop({ preventDefault(){}, stopPropagation(){}, dataTransfer:{ getData: () => id } },
                'auto', -1, k);
      };
      // fill it as far as whole orders go
      SP2_ORDERS.filter(o => !o.driver).forEach(o => {
        if (sp2Gal(o) <= cap - planned()) put(o.id);
        if (planned() > cap) throw new Error('it planned ' + planned() + ' onto ' + cap);
      });
      const full = planned();
      if (!full) throw new Error('nothing could be planned on an empty rig');
      if (full > cap) throw new Error('the rig is planned past its tanks');

      // now one that does not fit: it is not taken, and the room is stated
      const left = cap - full;
      const big = SP2_ORDERS.filter(o => !o.driver && sp2Gal(o) > left)[0];
      if (!big) throw new Error('nothing left that the rig has no room for');
      const t = document.getElementById('sp2Toast');
      t.textContent = ''; t.className = '';
      sp2CfmClose();
      put(big.id);
      if (big.driver === k) throw new Error(big.id + ' went on a rig with ' + left + ' gal of room');
      if (planned() !== full) throw new Error('the rig took something anyway');
      const dlg = document.getElementById('sp2CfmScrim').classList.contains('on');
      const said = dlg ? document.getElementById('sp2CfmP').textContent : t.textContent;
      if (!said) throw new Error('it refused the order and said nothing');
      if (said.indexOf(cap.toLocaleString()) < 0)
        throw new Error('it does not say what the rig holds: ' + said);

      // and if a split is on offer, taking it fills the rig rather than
      // overfilling it
      if (dlg) {
        if (!/Split/.test(document.getElementById('sp2CfmT').textContent))
          throw new Error('the dialog is not the split offer');
        document.getElementById('sp2CfmOk').click();
        if (planned() > cap)
          throw new Error('the split planned ' + planned() + ' onto ' + cap);
        if (big.driver !== k) throw new Error('the split did not put any of it on');
        const kid = SP2_ORDERS.filter(x => x.split && x.split.of === big.id)[0];
        if (!kid) throw new Error('the remainder did not become an order');
        if (kid.driver) throw new Error('the remainder went onto the rig too');
        SP2_ORDERS.splice(SP2_ORDERS.indexOf(kid), 1);
      }

      SP2_ORDERS.filter(o => o.driver === k).forEach(o => { o.driver = ''; delete o.split; });
      unloadRig(k);
      t.textContent = ''; t.className = ''; t.style.display = 'none';
      sp2SetDrvFilter('available');
      sp2RenderUnit();
    });

    if (V2) step('an order the rig has no room for is refused, not absorbed', () => {
      // 9,000 gal onto a 2,800 gal wagon. The rig cannot be planned past its
      // tanks, so the order is not taken at all: nothing loads, nothing is
      // assigned, and the line says what the room is.
      sp2SetDrvFilter('available');
      // a rig with every compartment already spoken for: a new product has
      // nowhere to go, however much room is left inside those compartments
      const small = [...document.querySelectorAll('.sp2-ln')]
        .map(l => l.dataset.k)
        .filter(k => sp2Cells(k).length && sp2Cells(k).every(c => c.l.p))
        .sort((a, b) => sp2RigCap(a) - sp2RigCap(b))[0];
      if (!small) throw new Error('no rig has all its compartments loaded');
      const taken = {};
      sp2Cells(small).forEach(c => { taken[c.l.p] = 1; });
      const big = SP2_ORDERS.filter(o => !o.driver && sp2Lines(o).every(l => !taken[l.p]))
        .sort((a, b) => sp2Gal(b) - sp2Gal(a))[0];
      if (!big || sp2Gal(big) <= sp2RigCap(small))
        throw new Error('no order big enough to swamp ' + small);
      const cells = () => sp2Cells(small).map(c => c.l.q).join(',');
      const was = cells();
      const t = document.getElementById('sp2Toast');
      t.textContent = ''; t.className = '';
      sp2Drag = [big.id];
      sp2Drop({ preventDefault(){}, stopPropagation(){}, dataTransfer:{ getData: () => big.id } },
              'auto', -1, small);
      if (cells() !== was) throw new Error('it loaded fuel there was no room for');
      if (big.driver === small) throw new Error('it took an order the rig cannot carry');
      const said = t.textContent;
      if (!said) throw new Error('nothing was said at all');
      if (/loaded onto/.test(said)) throw new Error('a refusal reads as a receipt: ' + said);
      if (!t.classList.contains('warn')) throw new Error('a refusal looks like any other toast');
      if (said.indexOf(sp2RigCap(small).toLocaleString()) < 0)
        throw new Error('it does not say what the rig holds');
      if (!/holding another product|is full/.test(said))
        throw new Error('it does not say why none of it can go on: ' + said);
      // and nothing has been quietly planned past the tanks
      const plannedNow = SP2_ORDERS.filter(o => o.driver === small)
        .reduce((a, o) => a + sp2Gal(o), 0);
      if (plannedNow > sp2RigCap(small))
        throw new Error('the rig is planned to ' + plannedNow + ' on ' + sp2RigCap(small));
      t.textContent = ''; t.className = ''; t.style.display = 'none';
      sp2RenderUnit();
    });

    if (V2) step('the chips say how well each order fits, and which fit best', () => {
      openLanes();
      sp2SetDrvFilter('available');
      const lane = [...document.querySelectorAll('.sp2-ln')]
        .find(l => SP2_ORDERS.filter(o => o.driver === l.dataset.k).length >= 3);
      if (!lane) throw new Error('no lane carries three orders');
      const k = lane.dataset.k;
      const mine = SP2_ORDERS.filter(o => o.driver === k);
      // the unit's own chips, not the ones the head's breakdown repeats
      const chips = [...lane.querySelectorAll('.sp2-ln-stops .sp2-stopw')];
      // every chip states its own fit, and it is the fit the model computes
      chips.forEach(c => {
        const id = c.dataset.id;
        const o = SP2_ORDERS.filter(x => x.id === id)[0];
        const said = c.querySelector('.sp2-stop-fit');
        if (!said) throw new Error(id + ' does not say how well it fits');
        if (said.textContent.trim() !== sp2OrderFit(k, o).pct + '% of truck')
          throw new Error(id + ' says ' + said.textContent.trim() + ', the rig says ' +
                          sp2OrderFit(k, o).pct + '%');
      });

      // and the marked ones are the ones that fill it best
      const best = sp2BestFits(k, mine);
      const lit = chips.filter(c => c.classList.contains('fit'));
      if (!lit.length) throw new Error('nothing is marked as the best fit');
      if (lit.length !== Object.keys(best).length)
        throw new Error(lit.length + ' chips lit for ' + Object.keys(best).length + ' best fits');
      const top = Math.max(...mine.map(o => sp2OrderFit(k, o).pct));
      lit.forEach(c => {
        const id = c.dataset.id;
        if (!best[id]) throw new Error(id + ' is lit and is not a best fit');
        if (top - sp2OrderFit(k, SP2_ORDERS.filter(x => x.id === id)[0]).pct > 2)
          throw new Error(id + ' is lit and is not within two points of the best');
      });
      // the highlight is the violet one, as every highlight is \u2014 and it has to
      // actually resolve: an undeclared token takes the whole color-mix with it
      // the violet marks the ORDER \u2014 the fit chip is busy saying how good the
      // fit is \u2014 and it has to actually resolve: an undeclared token takes the
      // whole color-mix with it
      const other = chips.find(c => !c.classList.contains('fit'));
      const pillOf = w => w.querySelector('.sp2-stop');
      const cs = getComputedStyle(pillOf(lit[0]));
      if (/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor))
        throw new Error('the best-fit tint did not resolve');
      if (cs.boxShadow === 'none') throw new Error('the best-fit order chip has no rim');
      if (other && cs.backgroundColor === getComputedStyle(pillOf(other)).backgroundColor)
        throw new Error('a best fit looks like every other chip');
      if (other && cs.boxShadow === getComputedStyle(pillOf(other)).boxShadow)
        throw new Error('the best fit carries no rim the others lack');

      // the share is of the WHOLE rig, not of the compartments it lands in:
      // three orders on one truck cannot all read 100%
      chips.forEach(c => {
        const o = SP2_ORDERS.filter(x => x.id === c.dataset.id)[0];
        const pct = sp2OrderFit(k, o).pct;
        if (pct !== Math.round(sp2Gal(o) / sp2RigCap(k) * 100))
          throw new Error(c.dataset.id + ' is not measured against the rig');
      });
      const hundreds = chips.filter(c => /^100%/.test(c.querySelector('.sp2-stop-fit').textContent));
      if (hundreds.length > 1)
        throw new Error(hundreds.length + ' orders on one truck each fill 100% of it');
      const sum = SP2_ORDERS.filter(o => o.driver === k)
        .reduce((a, o) => a + sp2OrderFit(k, o).pct, 0);
      if (!sp2Overload(k) && sum > 105)
        throw new Error('the shares add up to ' + sum + '% of a rig that is not over capacity');

      // and it is coloured by the verdict, not by nothing
      const bands = { low:0, mid:0, high:0 };
      chips.forEach(c => {
        const o = SP2_ORDERS.filter(x => x.id === c.dataset.id)[0];
        const pct = sp2OrderFit(k, o).pct;
        const want = pct > 100 ? 'low' : pct >= 40 ? 'high' : pct >= 15 ? 'mid' : 'low';
        const t = c.querySelector('.sp2-stop-fit');
        if (!t.classList.contains(want))
          throw new Error(c.dataset.id + ' at ' + pct + '% is not read as ' + want);
        bands[want]++;
      });
      // the three readings are three colours, and none of them is the chip grey
      const seen = {};
      ['low', 'mid', 'high'].forEach(b => {
        const t = document.querySelector('.sp2-stop-fit.' + b);
        if (!t) return;
        const c = getComputedStyle(t).color, bg = getComputedStyle(t).backgroundColor;
        Object.keys(seen).forEach(other => {
          if (seen[other].c === c) throw new Error(b + ' and ' + other + ' read in the same ink');
          if (seen[other].bg === bg) throw new Error(b + ' and ' + other + ' are the same fill');
        });
        seen[b] = { c, bg };
      });
      if (Object.keys(seen).length < 2)
        throw new Error('the day never shows two different fits');

      // the fit is its own chip, docked to the order's: 1px of air at the top
      // and bottom of the join, and a left edge cut to the pill's own end
      chips.forEach(c => {
        const pill = c.querySelector('.sp2-stop'), t = c.querySelector('.sp2-stop-fit');
        if (!pill.contains(t) === false) throw new Error('the fit is still inside the order chip');
        const a = pill.getBoundingClientRect(), b = t.getBoundingClientRect();
        if (Math.abs(a.height - b.height) > 1) throw new Error('the two chips are different heights');
        if (Math.abs((a.right - b.left) - 7) > 1.5)
          throw new Error('the fit chip overlaps the pill by ' + (a.right - b.left).toFixed(1) +
                          'px, not the 7px the cutout needs');
        const m = getComputedStyle(t).maskImage || getComputedStyle(t).webkitMaskImage;
        if (!m || m === 'none' || m.indexOf('radial-gradient') < 0)
          throw new Error('the fit chip has no cutout on its left edge');
        const rad = getComputedStyle(t).borderRadius;
        if (/^0px 0px 0px 0px/.test(rad) || rad.indexOf('0px') !== 0)
          throw new Error('the fit chip is rounded on the wrong side: ' + rad);
      });

      // what is over capacity is in the banner, and only there
      const cap = sp2RigCap(k);
      // keep putting orders on until it is genuinely past its tanks - the
      // day's rigs are not all loaded to the same point any more
      const planned = () => SP2_ORDERS.filter(o => o.driver === k)
        .reduce((n, o) => n + sp2Gal(o), 0);
      SP2_ORDERS.filter(o => !o.driver).forEach(o => {
        if (planned() > cap) return;
        o.driver = k;
      });
      sp2RenderUnit();
      const l2 = document.querySelector('.sp2-ln[data-k="' + k + '"]');
      const over = sp2Overload(k);
      if (!over) throw new Error('the rig did not go over capacity');
      const ids = [...l2.querySelectorAll('.sp2-stopw')].map(c => c.dataset.id);
      over.past.forEach(o => {
        if (ids.indexOf(o.id) >= 0) throw new Error(o.id + ' is over capacity and still chipped outside the banner');
        if (!l2.querySelector('.sp2-over-warn').textContent.match(o.id))
          throw new Error(o.id + ' is over capacity and not in the banner');
      });
      // and the fit stays outside it
      if (l2.querySelector('.sp2-over-warn .sp2-stop-fit'))
        throw new Error('the banner reads out a fit');
      SP2_ORDERS.filter(o => o.driver === k).forEach(o => { o.driver = ''; });
      unloadRig(k);
      mine.forEach(o => { o.driver = k; });
      sp2RenderUnit();
      // ticking orders against the open rig says what they would do to it
      const fit = document.getElementById('sp2PickFit');
      if (!fit) throw new Error('the picked chip says nothing about the rig');
      sp2ClearPicks();
      const free = sp2RigRoom(sp2Driver).free;
      const pick = SP2_ORDERS.filter(o => !o.driver)[0];
      if (pick) {
        sp2Picked[pick.id] = true; sp2Render();
        const said = document.getElementById('sp2PickFit');
        if (said.hidden) throw new Error('nothing is said about what was picked');
        if (said.textContent.indexOf(sp2Gal(pick).toLocaleString() + ' gal') < 0)
          throw new Error('it does not say what was picked: ' + said.textContent);
        const over = sp2Gal(pick) > free;
        if (over && !/more than/.test(said.textContent))
          throw new Error('it exceeds the rig and does not say so: ' + said.textContent);
        if (over && !said.classList.contains('over'))
          throw new Error('exceeding the rig is not marked');
        if (!over && said.textContent.indexOf('% of the') < 0)
          throw new Error('it does not say how much of the room it takes');
        const pct = free ? Math.round(sp2Gal(pick) / free * 100) : 0;
        if (!over && pct >= 95 && !said.classList.contains('near'))
          throw new Error('a load at ' + pct + '% of the room is not marked as near');
        sp2ClearPicks();
        if (!document.getElementById('sp2PickFit').hidden)
          throw new Error('it still speaks with nothing picked');
      }
      if (chips.length !== mine.length)
        throw new Error('the lane shows ' + chips.length + ' chips for ' + mine.length + ' orders');

      // the unit says what it is, above its chips
      // the checks above re-render the lane, so the boxes are measured off the
      // DOM as it stands now \u2014 a detached node reports nothing but zeros
      const now = [...document.querySelectorAll('.sp2-ln')].find(l => l.dataset.k === k);
      if (!now) throw new Error('the lane is gone');
      const hd = now.querySelector('.sp2-ln-stops .sp2-stops-hd');
      if (!hd) throw new Error('the chips are not under a heading');
      if (!/truck utilization/i.test(hd.textContent))
        throw new Error('the heading does not name the unit: ' + hd.textContent);
      const chipNow = now.querySelectorAll('.sp2-ln-stops .sp2-stopw')[0];
      if (!chipNow) throw new Error('the unit has no chips to head');
      if (hd.getBoundingClientRect().bottom > chipNow.getBoundingClientRect().top + 1)
        throw new Error('the heading is not above the chips');
      // the DS spaces a card's units 16px apart and 6px inside: the heading
      // belongs to its chips, and the next unit is plainly a next unit
      const gapTo = (a, b) => Math.round(b.getBoundingClientRect().top -
                                         a.getBoundingClientRect().bottom);
      const inside = gapTo(hd, chipNow);
      if (inside !== 6)
        throw new Error('the heading sits ' + inside + 'px off its chips, not 6');
      const unit = now.querySelector('.sp2-ln-stops');
      const above = now.querySelector('.sp2-two') || now.querySelector('.sp2-bars');
      if (above && gapTo(above, unit) !== 16)
        throw new Error('the unit sits ' + gapTo(above, unit) + 'px under the one above, not 16');
      const fill = now.querySelector('.sp2-sg');
      if (fill && gapTo(unit, fill) !== 16)
        throw new Error('the fill section sits ' + gapTo(unit, fill) +
                        'px under the chips, not 16');
      // and a chip is the order and its gallons, not the clock
      if (lane.querySelector('.sp2-stop-t'))
        throw new Error('the time is back on the chips');
      chips.forEach(c => {
        const id = c.dataset.id, o2 = SP2_ORDERS.filter(x => x.id === id)[0];
        if (c.querySelector('.sp2-stop').textContent.indexOf(sp2Hhmm(o2.t)) >= 0)
          throw new Error(id + '\u2019s chip still reads the clock');
      });

    });

    if (V2) step('the route reads point to point, and a stop can be dropped there', () => {
      sp2SetDrvFilter('available');
      const k = SP2_ORDERS.filter(o => o.driver)[0].driver;
      sp2PickDriver(k);
      const rows = [...document.querySelectorAll('.sp2-ln[data-k="' + k + '"] .sp2-rt-row')];
      if (!rows.length) throw new Error('no stops on the route');

      // no box around a stop \u2014 the dot and the thread are the whole of it
      rows.forEach(r => {
        const cs = getComputedStyle(r);
        if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent')
          throw new Error('a stop is still filled: ' + cs.backgroundColor);
        if (cs.boxShadow !== 'none') throw new Error('a stop is still ringed');
        if (parseFloat(cs.borderRadius) > 0) throw new Error('a stop still reads as a box');
        if (!r.querySelector('.sp2-rt-dot')) throw new Error('a stop has no point');
      });
      // selection moved onto the point itself
      sp2PickOrder(rows[0].querySelector('.sp2-rt-id').textContent.trim());
      const sel = document.querySelector('.sp2-ln[data-k="' + k + '"] .sp2-rt-row.sel');
      if (!sel) throw new Error('picking a stop does not mark it');
      if (getComputedStyle(sel).boxShadow !== 'none') throw new Error('the picked stop is boxed again');
      const dot = getComputedStyle(sel.querySelector('.sp2-rt-dot')).backgroundColor;
      const plain = getComputedStyle(document.querySelector('.sp2-ln[data-k="' + k +
        '"] .sp2-rt-row:not(.sel) .sp2-rt-dot')).backgroundColor;
      if (dot === plain) throw new Error('the picked stop looks like every other');

      // the remove waits on the row and is reached from the stop
      const row = [...document.querySelectorAll('.sp2-ln[data-k="' + k + '"] .sp2-rt-row')][0];
      const x = row.querySelector('.sp2-rt-x');
      if (!x) throw new Error('a stop cannot be taken off from the route');
      if (parseFloat(getComputedStyle(x).opacity) > 0.01)
        throw new Error('the remove is showing before the row is hovered');
      if (row.tagName === 'BUTTON') throw new Error('a button cannot hold the remove button');
      const id = row.querySelector('.sp2-rt-id').textContent.trim();
      x.click();
      if (SP2_ORDERS.filter(o => o.id === id)[0].driver === k)
        throw new Error('removing from the route left the order on the rig');
    });

    if (V2) step('a rig is only cleared on purpose', () => {
      sp2SetDrvFilter('available');
      // a truck on its own: one choice, so the mark acts rather than opening
      // a menu of three
      const lane0 = [...document.querySelectorAll('.sp2-ln')]
        .find(l => !SP2_DRIVERS[l.dataset.k].trailer);
      if (!lane0) throw new Error('every available rig has a trailer behind it');
      const k = lane0.dataset.k;
      sp2PickDriver(k);
      unloadRig(k);
      sp2RenderUnit();
      // what changes is whether the mark can be used
      const item = () => document.querySelector('.sp2-ln.on .sp2-rig-t.clear');
      if (!item()) throw new Error('the rig has no way to clear its compartments');
      if (!item().disabled) throw new Error('an empty rig still offers to be cleared');

      // put something in it and the choice comes alive
      const d = SP2_DRIVERS[k];
      d.load[0].p = 'UNL87';
      d.load[0].q = Math.min(500, SP2_TRUCKS[d.truck].comps[0].cap);
      sp2RenderUnit();
      const b = item();
      if (!b || b.disabled) throw new Error('a rig with fuel placed in it cannot be cleared');
      // and it sits with the rig's other marks, at the end of its own line
      if (!b.closest('.sp2-rig-foot'))
        throw new Error('clearing is not among the rig\'s own marks');
      if (/Clear|Unload/.test(document.querySelector('.sp2-ln.on .sp2-ln-truck').textContent))
        throw new Error('the lane head still carries the act');

      // it asks before it throws the morning away
      b.click();
      const dlg = document.getElementById('sp2CfmScrim');
      if (!dlg.classList.contains('on')) throw new Error('it cleared the rig without asking');
      if (d.load[0].q === 0) throw new Error('it cleared the rig before the answer');
      if (!/Clear/.test(document.getElementById('sp2CfmOk').textContent))
        throw new Error('the confirm does not name the act');
      if (/unload/i.test(document.getElementById('sp2CfmT').textContent +
                         document.getElementById('sp2CfmP').textContent))
        throw new Error('the confirm still talks about unloading');
      if (!/stay planned/.test(document.getElementById('sp2CfmP').textContent))
        throw new Error('the confirm does not say what survives it');
      sp2CfmClose();
      if (d.load[0].q === 0) throw new Error('cancelling cleared it anyway');
      const planned = SP2_ORDERS.filter(o => o.driver === k).length;
      item().click();
      document.getElementById('sp2CfmOk').click();
      if (sp2Cells(k).some(c => c.l.q)) throw new Error('confirming did not clear it');
      if (dlg.classList.contains('on')) throw new Error('the dialog stayed up');
      // clearing throws away where the fuel was going, never the plan itself
      if (SP2_ORDERS.filter(o => o.driver === k).length !== planned)
        throw new Error('clearing took the orders off the rig as well');
    });

    if (V2) await astep('choosing a rig carries it to the top as it opens', async () => {
      sp2Worked = {};
      const host = document.getElementById('sp2V2');
      const hb = () => host.getBoundingClientRect();
      const lanes = () => [...host.querySelectorAll('.sp2-ln')].map(l => l.dataset.k);
      host.scrollTop = 0;
      // one that is on screen, so it grows from the height it had. The open
      // card can be taller than the column, so look further down if need be.
      const collapsed = () => [...host.querySelectorAll('.sp2-ln')]
        .filter(l => { const r = l.getBoundingClientRect();
                       return r.top > hb().top + 4 && r.top < hb().bottom - 40 &&
                              !l.classList.contains('on'); });
      if (!collapsed().length) host.scrollTop = Math.max(0, host.scrollHeight - host.clientHeight);
      const seen = [...host.querySelectorAll('.sp2-ln')]
        .filter(l => { const r = l.getBoundingClientRect();
                       return r.top > hb().top + 4 && r.top < hb().bottom - 40 &&
                              !l.classList.contains('on'); });
      const el0 = seen[seen.length - 1];
      if (!el0) throw new Error('no collapsed lane is on screen to press');
      const k = el0.dataset.k;
      const was = lanes();
      const h0 = el0.getBoundingClientRect().height;
      const from = host.scrollTop;
      sp2LaneClick(k);
      const el = () => host.querySelector('.sp2-ln[data-k="' + k + '"]');
      const where = () => el().getBoundingClientRect().top - hb().top;
      const far = where();
      // it grows rather than appearing at its full height
      const cs = getComputedStyle(el());
      if (parseFloat(cs.height) >= h0 + 1 && !cs.transition.includes('height'))
        throw new Error('the card opened without growing into it');
      // beat one is a short lift, not the whole journey: while the card is
      // still growing the column has moved a little way and no further
      await settle(160);
      const lift = host.scrollTop - from;
      if (far > 300 && lift > 140)
        throw new Error('the column moved ' + Math.round(lift) +
                        'px while the card was still opening');
      // and the orders column waits its turn: nothing re-ranks while the card
      // is still on its way up
      if (sp2Sort === 'fit')
        throw new Error('the orders re-ranked before the card had settled');
      await rest();                   // the card grows and the column glides
      // the motion leaves no inline height behind
      if (el().style.height || el().style.transition)
        throw new Error('the card kept the styles the motion gave it');
      // and it comes to rest in the MIDDLE of the column, wherever it sat in
      // the list - the first cards cannot be scrolled that far down and hold
      // at the top instead, which is the only place a card may stop short.
      const lb = el().getBoundingClientRect(), cb = hb();
      const offCentre = (lb.top + lb.bottom) / 2 - (cb.top + cb.bottom) / 2;
      if (host.scrollTop > 1 && Math.abs(offCentre) > 6)
        throw new Error('the card stopped ' + Math.round(offCentre) + 'px off the middle');
      if (host.scrollTop <= 1 && lb.top - cb.top > 2)
        throw new Error('at the head of the list the card is not at the top');
      // there is room under the last lane for it to reach the middle as well
      const last = [...host.querySelectorAll('.sp2-ln')].pop();
      if (parseFloat(getComputedStyle(host).paddingBottom) <
          (host.clientHeight - el().getBoundingClientRect().height) / 2 - 1)
        throw new Error('the column has no room under it to centre the last lane');
      if (lanes().join() !== was.join()) throw new Error('the motion reordered the column');

      // and the orders re-rank themselves against the rig now in hand: best
      // match first, then the ones that only go on as a split, then the ones
      // with nowhere to go. The rig's own orders lead whatever the order is.
      for (let i = 0; i < 20 && sp2Sort !== 'fit'; i++) await settle(120);
      if (sp2Sort !== 'fit') throw new Error('the column did not rank itself for the rig');
      if (document.getElementById('sp2SortN').textContent !== 'Best match')
        throw new Error('the sort does not say it ranks by match');
      const rank = [...document.querySelectorAll('#sp2Tl .sp2-card[data-id]')]
        .map(c => SP2_ORDERS.filter(o => o.id === c.dataset.id)[0])
        .filter(o => o && o.driver !== sp2Driver)
        .map(o => { const f = sp2FitFor(sp2Driver, o);
                    const band = f.fits ? (f.splits ? 1 : 2) : 0;
                    return band * 1000 + (band ? f.match : 0); });
      if (rank.length < 4) throw new Error('too few orders to read a ranking from');
      for (let i = 1; i < rank.length; i++)
        if (rank[i] > rank[i - 1])
          throw new Error('the order at ' + (i + 1) + ' matches better than the one above it');
      // and the cards shuffle into that order rather than blinking into it
      sp2SetSort('time');
      sp2RankForRig();
      const sliding = document.querySelectorAll('.sp2-vrow.sp2-shuffling').length;
      if (!sliding) throw new Error('the cards did not slide to their new places');
      await settle();
      if (document.querySelectorAll('.sp2-vrow.sp2-shuffling').length)
        throw new Error('a card is still sliding when the shuffle is over');
      if ([...document.querySelectorAll('.sp2-vrow')].some(r => r.style.transform))
        throw new Error('the shuffle left a card off its place');
      host.scrollTop = 0;
      sp2FoldSync();                  // the strip follows the scroll, not the render
      sp2SetSort('time');
    });

    if (V2) step('the rig being planned opens where it sits', () => {
      sp2Worked = {};
      const host = document.getElementById('sp2V2');
      const keys = () => [...host.querySelectorAll('.sp2-ln')].map(l => l.dataset.k);
      const all = keys();
      // a rig from further down the list, so staying put is a real answer
      const k = all[Math.min(3, all.length - 1)];
      if (!k) throw new Error('the column has no lanes');
      const was = all.indexOf(k);
      sp2PickDriver(k);
      if (keys().join() !== all.join())
        throw new Error('choosing a rig reordered the column');
      if (keys().indexOf(k) !== was)
        throw new Error('choosing it moved it from ' + was + ' to ' + keys().indexOf(k));
      // it is the one that is open, and every other lane is collapsed
      const open = [...host.querySelectorAll('.sp2-ln.on')];
      if (open.length !== 1 || open[0].dataset.k !== k)
        throw new Error(open.length + ' lanes are open, and the chosen one is ' +
                        (open[0] ? open[0].dataset.k : 'none'));
      if ([...host.querySelectorAll('.sp2-ln')]
            .some(l => l.dataset.k !== k && l.querySelector('.sp2-two')))
        throw new Error('another lane is open under it');

      // the card itself scrolls with the list — what holds at the top once it
      // has gone is the folded strip
      const on = host.querySelector('.sp2-ln.on');
      if (getComputedStyle(on).position === 'sticky')
        throw new Error('the chosen card is still pinned instead of scrolling');

      const fold = document.getElementById('sp2Fold');
      if (!fold) throw new Error('the chosen rig has no folded strip');
      if (fold.classList.contains('on'))
        throw new Error('it is folded before anything has been scrolled');
      // it takes no space in the list while it is away, and it trips at the
      // foot of the compartments band — where the rig itself has gone past
      const two = host.querySelector('.sp2-ln.on .sp2-two');
      if (!two) throw new Error('the chosen rig draws no compartments band');
      const away = () => two.getBoundingClientRect().bottom - host.getBoundingClientRect().top;
      if (host.scrollHeight < host.clientHeight + away() + 40)
        throw new Error('the column is too short to scroll the card away');

      // folds exactly when that section reaches the top of the column
      const trip = host.scrollTop + away();
      host.scrollTop = trip - 20; sp2FoldSync();
      if (fold.classList.contains('on'))
        throw new Error('it folded ' + Math.round(away()) + 'px early');
      host.scrollTop = trip; sp2FoldSync();
      if (!fold.classList.contains('on'))
        throw new Error('the section reached the top and the card did not fold');
      // showing it moved nothing: its own height is cancelled
      if (Math.abs(away()) > 1)
        throw new Error('folding shifted the list by ' + away().toFixed(1) + 'px');
      if (Math.abs(parseFloat(fold.style.marginBottom) + fold.offsetHeight) > 1)
        throw new Error('the strip takes up room in the list');

      // and it holds at the top while the rest goes under it
      host.scrollTop = trip + 300; sp2FoldSync();
      const fb = fold.getBoundingClientRect(), hb = host.getBoundingClientRect();
      if (Math.abs(fb.top - hb.top) > 1)
        throw new Error('the strip slid to ' + (fb.top - hb.top).toFixed(1) + 'px');
      if (!fold.classList.contains('on')) throw new Error('it let go on the way down');

      // it does not sit against the column's header: air above it, and the
      // strip spans the column so the lanes cannot scroll through that air
      const fcard = fold.querySelector('.sp2-fold-card').getBoundingClientRect();
      const air = Math.round(fcard.top - fb.top);
      if (air < 8) throw new Error('the folded card sits ' + air + 'px under the header');
      if (Math.round(fb.width) !== Math.round(hb.width))
        throw new Error('the strip does not span the column, so the air above it is see-through');
      if (getComputedStyle(fold).backgroundColor === 'rgba(0, 0, 0, 0)')
        throw new Error('the strip is transparent and the lanes show through its air');

      // the banner sits against the card, with the fill of the tanks in it
      const card = fold.querySelector('.sp2-fold-card');
      const bn = fold.querySelector('.sp2-fold-bn');
      if (!card || !bn) throw new Error('the strip is not a card and a banner');
      const gap = bn.getBoundingClientRect().top - card.getBoundingClientRect().bottom;
      if (Math.abs(gap) > 1)
        throw new Error('the banner sits ' + gap.toFixed(1) + 'px off the card');
      if (!/Load planning in progress/.test(bn.textContent))
        throw new Error('the banner does not say what is going on: ' + bn.textContent);
      const pct = sp2RigRoom(k).usedPct;
      if (bn.textContent.indexOf(pct + '%') < 0)
        throw new Error('the banner reads "' + bn.textContent.trim() + '", the tanks are ' +
                        pct + '% full');

      // scrolling back up brings the card back
      host.scrollTop = 0; sp2FoldSync();
      if (fold.classList.contains('on'))
        throw new Error('the strip stayed up with the card back on screen');
    });

    if (V2) step('leaving a rig you loaded with room to spare asks first', () => {
      sp2Worked = {};
      const host = document.getElementById('sp2V2');
      const k = [...host.querySelectorAll('.sp2-ln')].map(l => l.dataset.k)
        .find(x => sp2RigRoom(x).free > 0);
      if (!k) throw new Error('no rig in the column has room');
      sp2PickDriver(k);
      const other = [...host.querySelectorAll('.sp2-ln')].map(l => l.dataset.k)
        .find(x => x !== k);
      const dlg = document.getElementById('sp2CfmScrim');

      // a rig you only looked at is not a rig you worked on
      sp2LaneClick(other);
      if (dlg.classList.contains('on')) throw new Error('an untouched rig asked on the way out');
      if (sp2Driver !== other) throw new Error('it did not move on');

      // load it, and leaving it is worth a word
      sp2PickDriver(k);
      sp2PackInto(k, [{ p: 'UNL87', q: 200 }], 'auto', -1, 'SMOKE');
      sp2RenderUnit();
      sp2LaneClick(other);
      if (!dlg.classList.contains('on'))
        throw new Error('it left a part-filled rig without a word');
      if (sp2Driver !== k) throw new Error('it moved on before the answer');
      const said = document.getElementById('sp2CfmP').textContent;
      const room = sp2RigRoom(k);
      if (!/previous load plan will be drafted/.test(said))
        throw new Error('it does not say what becomes of the plan: "' + said + '"');
      if (said.indexOf(room.free.toLocaleString() + ' gal') < 0)
        throw new Error('it does not say how much room is left: "' + said + '"');
      if (said.indexOf(SP2_DRIVERS[other].truck) < 0)
        throw new Error('it does not say where you are going');
      document.getElementById('sp2CfmOk').click();
      if (sp2Driver !== other) throw new Error('confirming did not move on');

      // and it is asked once, not every time you step back
      sp2LaneClick(k);
      sp2LaneClick(other);
      if (dlg.classList.contains('on')) throw new Error('it asked about the same rig twice');
      sp2TakeOut(k, [{ p: 'UNL87', q: 200 }], 'SMOKE');
      sp2Worked = {};
      sp2PickDriver(k);
    });

    if (V2) step('the tank monitor reads top-down, with room of its own', () => {
      const k = sp2Driver || [...document.querySelectorAll('.sp2-ln')][0].dataset.k;
      sp2PickDriver(k);
      const d = SP2_DRIVERS[k];
      d.load[0].p = 'UNL87';
      d.load[0].q = Math.round(SP2_TRUCKS[d.truck].comps[0].cap * 0.48);
      sp2RenderUnit();
      const cell = document.querySelector('.sp2-ln.on .sp2-ct .sp2-ct-f');
      if (!cell) throw new Error('no tank monitor cell');
      const bar = cell.querySelector('.sp2-ct-bar'), pct = cell.querySelector('.sp2-ct-pct');
      if (!bar || !pct) throw new Error('the monitor is missing its bar or its reading');
      const br = bar.getBoundingClientRect(), pr = pct.getBoundingClientRect();
      if (br.bottom > pr.top + 1) throw new Error('the bar is not above the reading');
      if (Math.abs(br.left - pr.left) > 2) throw new Error('the bar and the reading are not aligned');
      // the bar now runs the column rather than fighting the number for it
      const cr = cell.getBoundingClientRect();
      if (br.width < cr.width * 0.6)
        throw new Error('the bar is ' + Math.round(br.width) + 'px in a ' + Math.round(cr.width) + 'px column');
      if (cr.right - br.right < 10)
        throw new Error('the monitor has only ' + Math.round(cr.right - br.right) + 'px on its right');
      if (parseFloat(getComputedStyle(pct).fontSize) >= parseFloat(getComputedStyle(cell.parentElement.querySelector('.sp2-ct-p')).fontSize))
        throw new Error('the reading is not the smaller text');
      // and it did not take that room from the gallons
      const gal = document.querySelector('.sp2-ln.on .sp2-ct input.sp2-cell');
      if (gal.scrollWidth > gal.clientWidth + 2) throw new Error('the gallons no longer fit');
    });

    if (V2) step('a planned order answers with its own rig, and only its own', () => {
      sp2SetQuick('planned');
      sp2SetDrvFilter('available');
      const card = document.querySelector('.sp2-card');
      if (!card) throw new Error('nothing planned to select');
      const id = card.dataset.id;
      const o = SP2_ORDERS.filter(x => x.id === id)[0];
      if (!o.driver) throw new Error('the planned list is showing an unplanned order');

      // a planned order cannot be gathered up and dragged — it is already on a rig
      [...document.querySelectorAll('.sp2-card')].forEach(c => {
        if (c.querySelector('.sp2-cbx')) throw new Error(c.dataset.id + ' still offers a tick');
      });

      card.click();
      const lanes = [...document.querySelectorAll('.sp2-ln')];
      if (lanes.length !== 1)
        throw new Error('the column still shows ' + lanes.length + ' rigs');
      if (lanes[0].dataset.k !== o.driver)
        throw new Error('the column shows the wrong rig');
      if (!lanes[0].classList.contains('on')) throw new Error("the rig's day is not open");
      if (sp2Driver !== o.driver) throw new Error('the open rig is not the order\'s');
      // and it is the whole day, not just this drop
      if (!lanes[0].querySelector('.sp2-rt-row')) throw new Error("the day's route is not shown");
      if (!lanes[0].querySelector('.sp2-ct')) throw new Error('the load is not shown');
      // the stop for THIS order reads as the selected one
      const mine = [...lanes[0].querySelectorAll('.sp2-rt-row')]
        .filter(r => r.textContent.indexOf(id) >= 0);
      if (!mine.length) throw new Error(id + ' is not a stop on its own rig');
      if (!mine[0].classList.contains('sel')) throw new Error('the stop is not marked as the one selected');

      // picking another planned order moves the column to that rig
      const other = [...document.querySelectorAll('.sp2-card')]
        .find(c => SP2_ORDERS.filter(x => x.id === c.dataset.id)[0].driver !== o.driver);
      if (other) {
        const o2 = SP2_ORDERS.filter(x => x.id === other.dataset.id)[0];
        other.click();
        const now = [...document.querySelectorAll('.sp2-ln')];
        if (now.length !== 1 || now[0].dataset.k !== o2.driver)
          throw new Error('picking another planned order did not move the column');
      }

      // an unplanned order puts the whole fleet back, because any rig might take it
      sp2SetQuick('unplanned');
      const free = document.querySelector('.sp2-card');
      if (free) {
        free.click();
        if (document.querySelectorAll('.sp2-ln').length < 2)
          throw new Error('an unplanned order still shows one rig');
      }
      // so does asking the column a question of your own
      sp2SetQuick('planned');
      document.querySelector('.sp2-card').click();
      if (document.querySelectorAll('.sp2-ln').length !== 1) throw new Error('the pin did not take');
      sp2SetDrvFilter('all');
      if (document.querySelectorAll('.sp2-ln').length < 2)
        throw new Error('the filters cannot get the fleet back');
      sp2SetDrvFilter('available');
      sp2SetQuick('unplanned');
      sp2SelOrder = null;
      sp2Render();
    });

    if (V2) step('the driver column is headed by the unified view', () => {
      sp2ResetWidth();
      const hdr = document.querySelector('.sp2-head');

      // the presets, then a control row under them
      const vr = hdr.querySelector('.sp2-vr');
      const tb = hdr.querySelector('.sp2-tools');
      const shelf = document.getElementById('sp2ShelfD');
      if (!vr || !tb || !shelf) throw new Error('a unit of the head is missing');
      if (vr.textContent.trim().indexOf('All') !== 0) throw new Error('the first tab is not All');
      if (!vr.querySelector('.sp2-vr-add')) throw new Error('there is no + View');
      if (vr.querySelector('.sp2-vr-end')) throw new Error('Export is still on the row');
      if (tb.getBoundingClientRect().top < vr.getBoundingClientRect().bottom - 1)
        throw new Error('the controls are not under the presets');
      // the planner has no header of its own any more; the date is on the row
      if (document.querySelector('.sp2-hdr')) throw new Error('the planner header is still here');
      const date = tb.querySelector('.sp2-date');
      if (!date) throw new Error('the date control is not on the row');
      const mid = e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; };
      const leftC = tb.querySelector('.sp2-tools-l');
      if (Math.abs(mid(date) - mid(leftC)) > 4) throw new Error('the date is off the control row');
      if (date.getBoundingClientRect().left < leftC.getBoundingClientRect().right)
        throw new Error('the date is not to the right of the filters');
      if (tb.getBoundingClientRect().right - date.getBoundingClientRect().right > 4)
        throw new Error('the date is not against the right edge');
      // and a preset narrows BOTH columns at once
      const both = sp2Views.filter(v => /Available orders and drivers/.test(v.name))[0];
      if (!both) throw new Error('the preset that opens the planner is gone');
      if (!(both.state.facet.ostatus || []).length || !(both.state.facet.room || []).length)
        throw new Error('the preset narrows only one column');

      // search, then Filters, then Sort — narrowing before ordering
      const ctl = [...leftC.children].map(c => c.className);
      if (ctl.length !== 3) throw new Error('the controls are ' + ctl.length + ', not three');
      if (ctl[0].indexOf('sp2-srch') < 0) throw new Error('search does not lead the controls');
      const fb = leftC.querySelector('#sp2FpBtn'), sb = leftC.querySelector('#sp2SortBtn');
      if (!fb || !sb) throw new Error('Filters and sort are not on the row');
      if (fb.getBoundingClientRect().left > sb.getBoundingClientRect().left)
        throw new Error('sort comes before Filters');
      if (tb.querySelector('[data-d],[data-s],[data-q]')) throw new Error('a quick filter is still on the row');
      if (document.getElementById('sp2GbBtn')) throw new Error('Group by is still here');
      if (typeof sp2Group !== 'undefined') throw new Error('grouping left its state behind');
      if (ctl.some(c => c.indexOf('sp2-seg') >= 0)) throw new Error('a segment is still on the row');

      // ── the filter panel narrows, and says how far before you commit
      sp2SetDrvFilter('all');
      sp2FpClear();                 // start from nothing, whatever ran before
      sp2FpToggle();
      const fp = document.getElementById('sp2Fp');
      if (getComputedStyle(fp).display === 'none') throw new Error('Filters does not open');
      // two tabs, one per list, so there is no doubt what a tick narrows
      const tabs = [...fp.querySelectorAll('.sp2-fp-tab')].map(b => b.textContent.replace(/\d+$/, '').trim());
      if (tabs.join('|') !== 'Orders|Drivers and trucks')
        throw new Error('the panel is not two tabs: ' + tabs.join('|'));
      SP2_FACETS.forEach(f => {
        const tab = (SP2_GROUP_COL[f.g] || 'drivers');
        if (tab !== (f.c || 'drivers')) throw new Error(f.label + ' is under the wrong tab');
      });
      // each tab's menu lists only its own groups
      sp2FpTabs('orders');
      if (fp.querySelectorAll('.sp2-fp-f').length !== sp2TabGroups('orders').length)
        throw new Error('the Orders tab lists the wrong groups');
      if (!/order/.test(fp.querySelector('.sp2-fp-n').textContent))
        throw new Error('the Orders tab counts rigs');
      sp2FpTabs('drivers');
      if (fp.querySelectorAll('.sp2-fp-f').length !== sp2TabGroups('drivers').length)
        throw new Error('the Drivers tab lists the wrong groups');
      if (!/rig/.test(fp.querySelector('.sp2-fp-n').textContent))
        throw new Error('the Drivers tab counts orders');
      // the menu lists the GROUPS; each group's dimensions are headed sections
      if (fp.querySelectorAll('.sp2-fp-f').length === SP2_GROUPS.length)
        throw new Error('the tabs are not splitting the groups');
      SP2_FACETS.forEach(f => {
        if (SP2_GROUPS.indexOf(f.g) < 0) throw new Error(f.label + ' is in no group');
      });
      // driver and shift are their own groups, and every group's dimensions
      // are headed inside its pane
      ['Driver', 'Shift', 'Hubs', 'Truck & trailer', 'Truck capacity'].forEach(g => {
        if (SP2_GROUPS.indexOf(g) < 0) throw new Error(g + ' is not a group');
        if (!sp2GroupFacets(g).length) throw new Error(g + ' holds no dimension');
      });
      if (sp2GroupFacets('Driver').some(f => f.k === 'shift'))
        throw new Error('shift is still mixed in with the driver');
      SP2_GROUPS.forEach(g => {
        sp2FpTabs(SP2_GROUP_COL[g] || 'drivers');
        sp2FpPick(g);
        const fs = sp2GroupFacets(g);
        if (fs.length < 2) return;                     // one dimension needs no heading
        const secs = [...fp.querySelectorAll('.sp2-fp-sec')].map(e => e.textContent.trim());
        fs.forEach(f => {
          if (secs.indexOf(f.label) < 0) throw new Error(f.label + ' has no heading in ' + g);
        });
      });

      // a rig says what it is on its own line, and a long list can be searched
      sp2FpTabs('drivers');
      sp2FpPick('Truck & trailer');
      const tk = SP2_FACETS.filter(f => f.k === 'rig')[0];
      if (!tk) throw new Error('the truck and the trailer are not one list');
      if (SP2_FACETS.some(f => f.k === 'truck' || f.k === 'trailer'))
        throw new Error('the old truck or trailer facet is still here');
      if (!tk.searchable) throw new Error('thirty rigs with no search');
      if (!fp.querySelector('.sp2-fp-srch input')) throw new Error('the search box is not drawn');
      if (!/number/.test(fp.querySelector('.sp2-fp-srch input').placeholder))
        throw new Error('the search does not say it takes a number');
      // every truck AND every trailer, each wearing which it is
      Object.keys(SP2_TRUCKS).concat(Object.keys(SP2_TRAILERS)).forEach(n => {
        if (sp2FacetOpts(tk).indexOf(n) < 0) throw new Error(n + ' is not listed');
        if (!/compartments/.test(tk.desc(n))) throw new Error(n + ' does not say what it holds');
      });
      const firstTruck = fp.querySelector('.sp2-fp-o');
      const desc = firstTruck.querySelector('.sp2-fp-o-d');
      if (!desc) throw new Error('a rig does not say what it is');
      if (!/compartments/.test(desc.textContent) || !/gal/.test(desc.textContent))
        throw new Error('the rig line misses its compartments or gallons: ' + desc.textContent);
      const kinds = [...fp.querySelectorAll('.sp2-fp-o .sp2-pill-kind')].map(e => e.textContent);
      if (kinds.indexOf('Truck') < 0) throw new Error('a truck wears no Truck pill');

      // the segment narrows the list to one kind, and All puts it back
      if (!fp.querySelector('.sp2-fp-seg')) throw new Error('there is no all/trucks/trailers segment');
      if (fp.querySelectorAll('.sp2-fp-seg .sp2-seg-btn.on').length !== 1)
        throw new Error('the segment does not open on one choice');
      if (fp.querySelector('.sp2-fp-seg .sp2-seg-btn.on').textContent !== 'All')
        throw new Error('the segment does not open on All');
      // the name is the text node; the pill is a span beside it
      const shown = () => [...fp.querySelectorAll('.sp2-fp-o .sp2-fp-o-v')]
        .map(e => e.firstChild.textContent.trim());
      sp2FpSegPick('rig', 'trailer');
      if (shown().some(v => SP2_TRUCKS[v])) throw new Error('a truck is listed under Trailers');
      if (!Object.keys(SP2_TRAILERS).every(n => shown().indexOf(n) >= 0))
        throw new Error('Trailers does not list every trailer');
      sp2FpSegPick('rig', 'truck');
      if (shown().some(v => SP2_TRAILERS[v])) throw new Error('a trailer is listed under Trucks');
      if (!Object.keys(SP2_TRUCKS).every(n => shown().indexOf(n) >= 0))
        throw new Error('Trucks does not list every truck');
      sp2FpSegPick('rig', 'all');
      // a trailer number picked on its own keeps the rigs pulling it
      const someTrl = Object.keys(SP2_TRAILERS).find(n =>
        Object.keys(SP2_DRIVERS).some(k2 => SP2_DRIVERS[k2].trailer === n));
      if (someTrl) {
        sp2FpTick('rig', someTrl); sp2FpApply();
        const got = sp2DriverKeys();
        if (!got.length) throw new Error('a trailer number matches no rig');
        got.forEach(k2 => {
          if (SP2_DRIVERS[k2].trailer !== someTrl)
            throw new Error('a rig without ' + someTrl + ' is shown');
        });
        sp2FpClear(); sp2FpToggle(); sp2FpTabs('drivers'); sp2FpPick('Truck & trailer');
      }
      sp2FpSearch('rig', 'nothing-matches-this');
      if (!fp.querySelector('.sp2-fp-none')) throw new Error('a search with no hits says nothing');
      sp2FpSearch('rig', '');

      // ── capacity is a range you slide, and it takes itself off at full width
      sp2FpTabs('drivers');
      sp2FpPick('Truck capacity');
      const cap = SP2_FACETS.filter(f => f.k === 'cap')[0];
      if (cap.kind !== 'range') throw new Error('capacity is not a range');
      if (fp.querySelectorAll('.sp2-rng-i').length !== 2) throw new Error('the range has no two ends');
      sp2FpRange('cap', 'lo', 2000);
      sp2FpRange('cap', 'hi', 8000);
      if ((sp2FpStage.cap || [])[0] !== '2000-8000') throw new Error('the range did not take');
      const want = Object.keys(SP2_DRIVERS).filter(k2 => {
        const free = sp2RigFill(k2).free; return free >= 2000 && free <= 8000; });
      sp2FpApply();
      if (sp2DriverKeys().length !== want.length)
        throw new Error('the range left ' + sp2DriverKeys().length + ' of ' + want.length);
      if (!document.querySelector('.sp2-chipf').textContent.indexOf('2,000'))
        throw new Error('the chip does not read the range');
      sp2FpToggle();
      sp2FpRange('cap', 'lo', cap.lo);
      sp2FpRange('cap', 'hi', cap.hi);
      if ((sp2FpStage.cap || []).length) throw new Error('a full-width range is still a filter');
      sp2FpApply();

      // ── a product shows the rigs that can actually take it
      const takes = SP2_FACETS.filter(f => f.k === 'takes')[0];
      sp2FpToggle();
      sp2FpTick('takes', 'Kerosene');
      sp2FpApply();
      const canTake = sp2DriverKeys();
      if (!canTake.length) throw new Error('no rig can take Kerosene');
      if (canTake.length === Object.keys(SP2_DRIVERS).length)
        throw new Error('every rig takes it — the filter says nothing');
      canTake.forEach(k2 => {
        if (takes.of(SP2_DRIVERS[k2], k2).indexOf('Kerosene') < 0)
          throw new Error(SP2_DRIVERS[k2].truck + ' cannot take Kerosene and is shown');
      });
      // a rig with no empty compartment only takes what it already carries
      const shut = Object.keys(SP2_DRIVERS).find(k2 =>
        !sp2Cells(k2).some(c => !c.l.q && c.cap > 0));
      if (shut) {
        const can = takes.of(SP2_DRIVERS[shut], shut);
        can.forEach(pr => {
          if (!sp2Cells(shut).some(c => c.l.p === pr && c.l.q < c.cap))
            throw new Error(SP2_DRIVERS[shut].truck + ' is full and still offers ' + pr);
        });
      }
      sp2FpClear();
      // on leave is a word under Hours of service, and the rigs behind it are real
      const duty = SP2_FACETS.filter(f => f.k === 'duty')[0];
      if (duty.label.indexOf('HOS') < 0) throw new Error('duty is not headed as hours of service');
      if (duty.opts.indexOf('On leave') < 0) throw new Error('On leave is not a duty');
      if (!Object.keys(SP2_DRIVERS).some(k => sp2Duty(SP2_DRIVERS[k]) === 'On leave'))
        throw new Error('nobody is on leave, so the option is a dead control');
      // the blocks above close the panel on Apply; the footer only redraws
      // while it is open, so reopen before reading it
      if (getComputedStyle(fp).display === 'none') sp2FpToggle();
      const before = sp2DriverKeys().length;
      sp2FpTabs('drivers');
      sp2FpPick('Hubs');
      const hub = SP2_DRIVERS[Object.keys(SP2_DRIVERS)[0]].hub;
      sp2FpTick('hub', hub);
      if (sp2DriverKeys().length !== before)
        throw new Error('a staged tick changed the list before Apply');
      const said = +fp.querySelector('.sp2-fp-n b').textContent;
      sp2FpApply();
      const after = sp2DriverKeys();
      if (after.length !== said)
        throw new Error('the footer promised ' + said + ' and gave ' + after.length);
      after.forEach(k => {
        if (SP2_DRIVERS[k].hub !== hub) throw new Error('a rig from another hub is still shown');
      });
      if (document.getElementById('sp2FpN').textContent !== '1')
        throw new Error('Filters does not count what is applied');

      // ── the chip shelf shows it on the column it narrows
      if (getComputedStyle(shelf).display === 'none') throw new Error('a narrowed list has no chips');
      const chip = shelf.querySelector('.sp2-chipf');
      if (!chip || chip.textContent.indexOf(hub) < 0) throw new Error('the chip does not name the value');
      chip.querySelector('.sp2-chipf-x').click();
      if (sp2DriverKeys().length !== before) throw new Error('dropping the chip did not widen the list');
      if (getComputedStyle(shelf).display !== 'none') throw new Error('the shelf stayed up with nothing on it');

      // ── a view saves the whole narrowing, and opens in it
      sp2FpToggle(); sp2FpTabs('drivers'); sp2FpPick('Hubs'); sp2FpTick('hub', hub); sp2FpApply();
      sp2VrNew();
      const sug = document.getElementById('sp2DlgI').placeholder;
      if (!sug || sug.indexOf(hub) < 0) throw new Error('the view does not name itself from the filters');
      sp2DlgSave();
      if (!sp2ViewOn) throw new Error('the view was not made active');
      if (sp2ViewDirty()) throw new Error('a just-saved view reads as changed');
      const made = sp2Views.filter(v => v.id === sp2ViewOn)[0];
      if (made.name !== sug) throw new Error('saving with an empty box did not take the suggestion');

      // All puts it back; the view tab brings it all back
      sp2VrAll();
      if (sp2ViewOn) throw new Error('All did not leave the view');
      if ((sp2Facet.hub || []).length) throw new Error('All kept the view\'s filters');
      sp2VrPick(made.id);
      if ((sp2Facet.hub || [])[0] !== hub) throw new Error('the view did not restore its filters');

      // changing anything marks it, and one press updates it
      sp2FpToggle(); sp2FpTabs('drivers'); sp2FpPick('Truck & trailer');
      sp2FpSegPick('rig', 'all');
      sp2FpTick('class', SP2_TRUCKS[SP2_DRIVERS[Object.keys(SP2_DRIVERS)[0]].truck].type);
      sp2FpApply();
      if (!sp2ViewDirty()) throw new Error('a changed view does not read as changed');
      if (!document.querySelector('.sp2-vr-wrap .sp2-vr-ico[title="Update changes"]'))
        throw new Error('a changed view offers no update');
      sp2VrUpdate(made.id);
      if (sp2ViewDirty()) throw new Error('updating did not clean the view');
      sp2VrDelete(made.id);
      if (sp2Views.some(v => v.id === made.id)) throw new Error('the view was not deleted');
      if (!sp2Views.some(v => /Available orders and drivers/.test(v.name)))
        throw new Error('deleting a view took the preset with it');

      // put the column back
      sp2FpClear();
      sp2SetDrvFilter('available');
    });

    if (V2) step('an order is filtered by what it carries and who it is for', () => {
      const fp = document.getElementById('sp2Fp');
      if (getComputedStyle(fp).display === 'none') sp2FpToggle();
      sp2FpTabs('orders');

      // ── the product list is the real catalogue, blends a small part of it
      sp2FpPick('Products');
      const pf = SP2_FACETS.filter(f => f.k === 'oprod')[0];
      if (!pf) throw new Error('there is no product filter');
      const opts = sp2FacetOpts(pf);
      if (opts.length < 20) throw new Error('only ' + opts.length + ' products are listed');
      const blends = opts.filter(v => SP2_BLENDS[v]);
      if (!blends.length) throw new Error('no blend is listed as a product');
      if (blends.length > opts.length / 4)
        throw new Error('blends are ' + blends.length + ' of ' + opts.length + ' \u2014 not a small part');
      // no ratio anywhere on the option \u2014 that belongs to the order
      if (/%|\d+\s*:\s*\d+/.test(fp.querySelector('.sp2-fp-opts').textContent))
        throw new Error('the product list names a ratio');
      if (!pf.searchable) throw new Error('a list this long has no search');

      // every product listed is one an order actually carries
      const carried = {};
      SP2_ORDERS.forEach(o => o.prods.forEach(pr => { carried[pr.p] = 1; }));
      opts.forEach(v => { if (!carried[v]) throw new Error(v + ' is on no order'); });

      // and ticking one leaves only the orders carrying it
      const pick = opts.find(v => sp2OrderCountFor(pf, v) > 0);
      sp2FpTick('oprod', pick);
      sp2FpApply();
      SP2_ORDERS.filter(o => sp2OrderMatch(o, sp2Facet)).forEach(o => {
        if (!o.prods.some(pr => pr.p === pick))
          throw new Error(o.id + ' does not carry ' + pick + ' and is shown');
      });
      sp2FpClear();

      // ── customer, ship-to and the window stand on their own in the menu
      if (getComputedStyle(fp).display === 'none') sp2FpToggle();
      sp2FpTabs('orders');
      ['Customers', 'Ship-tos', 'Delivery window'].forEach(g => {
        if (sp2TabGroups('orders').indexOf(g) < 0)
          throw new Error(g + ' is not its own group on the Orders tab');
        if (sp2GroupFacets(g).length !== 1) throw new Error(g + ' holds more than its own filter');
      });
      if (sp2GroupFacets('Order').some(f => /cust|shipto|win/.test(f.k)))
        throw new Error('one of the three is still nested under Order');
      sp2FpPick('Customers');
      const cf = SP2_FACETS.filter(f => f.k === 'cust')[0];
      const sf = SP2_FACETS.filter(f => f.k === 'shipto')[0];
      if (!cf || !sf) throw new Error('customer and ship-to are not both filters');
      if (sp2FacetOpts(cf).length >= sp2FacetOpts(sf).length)
        throw new Error('a customer is not fewer than its ship-tos');
      if (sp2FacetOpts(cf).some(v => /\u2014/.test(v)))
        throw new Error('a customer still carries its site name');
      const cust = sp2FacetOpts(cf)[0];
      sp2FpTick('cust', cust);
      sp2FpApply();
      SP2_ORDERS.filter(o => sp2OrderMatch(o, sp2Facet)).forEach(o => {
        if (sp2CustOf(o.ship) !== cust) throw new Error(o.id + ' is another customer\u2019s');
      });
      sp2FpClear();

      // ── the delivery window is a filter of its own
      if (getComputedStyle(fp).display === 'none') sp2FpToggle();
      sp2FpTabs('orders');
      sp2FpPick('Delivery window');
      const wf = SP2_FACETS.filter(f => f.k === 'win')[0];
      if (!wf) throw new Error('there is no delivery window filter');
      if (wf.opts.length < 3) throw new Error('the window bands are too few to plan against');
      // a window that straddles two bands answers with both
      const straddles = SP2_ORDERS.find(o2 => wf.ord(o2).length > 1);
      if (!straddles) throw new Error('no window spans two bands — the bands are not overlapping');
      const band = wf.opts.find(v2 => sp2OrderCountFor(wf, v2) > 0);
      sp2FpTick('win', band);
      sp2FpApply();
      const bd = SP2_WIN_BANDS.filter(b2 => b2.k === band)[0];
      SP2_ORDERS.filter(o2 => sp2OrderMatch(o2, sp2Facet)).forEach(o2 => {
        const w2 = sp2Win(o2);
        if (!(w2.from < bd.to && w2.to > bd.from))
          throw new Error(o2.id + ' does not touch ' + band + ' and is shown');
      });
      sp2FpClear();

      // ── planning is gone from the rigs
      if (SP2_GROUPS.indexOf('Planning') >= 0) throw new Error('Planning is still a group');
      if (SP2_FACETS.some(f => f.k === 'plan' || f.k === 'risk'))
        throw new Error('a planning filter is still here');
      sp2SetDrvFilter('available');
    });

    if (V2) step('a loaded driver card runs the day down a rail', () => {
      openLanes();
      sp2SetDrvFilter('all');
      const k = Object.keys(SP2_DRIVERS)
        .find(x => SP2_ORDERS.filter(o => o.driver === x).length >= 2);
      if (!k) throw new Error('nobody has a run to show');
      sp2Render();

      // a rig with nothing on it has no route to draw
      const bare = Object.keys(SP2_DRIVERS)
        .find(x => !SP2_ORDERS.filter(o => o.driver === x).length);
      if (bare && document.querySelector('.sp2-ln[data-k="' + bare + '"] .sp2-rt'))
        throw new Error('an empty rig still draws a route');

      const card = document.querySelector('.sp2-ln[data-k="' + k + '"] .sp2-ln-drv');
      if (!card) throw new Error('no driver card');
      const rt = card.querySelector('.sp2-rt');
      if (!rt) throw new Error('a loaded driver card draws no route');

      // the route lives with the DRIVER, not with the truck
      if (document.querySelector('.sp2-ln[data-k="' + k + '"] .sp2-ln-day .sp2-rt'))
        throw new Error('the route is in the truck card');

      const rows = [...rt.querySelectorAll('.sp2-rt-row')];
      const run = sp2Route(k);
      if (!run.length) throw new Error('sp2Route says there is no run');
      if (rows.length !== Math.min(run.length, k === sp2Driver ? run.length : 5))
        throw new Error('the rail skips stops');

      let last = -1;
      rows.forEach((row, i) => {
        const r = run[i];
        // order number, expected time, and the verdict on the window
        const ship = row.querySelector('.sp2-rt-ship');
        const id = row.querySelector('.sp2-rt-id');
        const eta = row.querySelector('.sp2-rt-eta');
        const note = row.querySelector('.sp2-rt-note');
        if (!ship || ship.textContent.trim() !== r.o.ship)
          throw new Error('stop ' + i + ' does not name where it is going');
        if (!id || id.textContent.trim() !== r.o.id)
          throw new Error('stop ' + i + ' does not name its order');
        if (!eta || eta.textContent.trim() !== sp2Hhmm(r.eta))
          throw new Error(r.o.id + ' does not carry the time it is expected');
        if (!note || !note.textContent.trim())
          throw new Error(r.o.id + ' does not say whether it makes its window');
        // the ship-to leads, the time sits at the right-hand edge
        const sr = ship.getBoundingClientRect(), er = eta.getBoundingClientRect();
        if (sr.left >= er.left) throw new Error('the time is not to the right of the ship-to');
        if (sr.top > note.getBoundingClientRect().top)
          throw new Error('the order number is above the ship-to');

        // time runs DOWN the rail
        if (r.eta < last) throw new Error('the stops are out of order');
        last = r.eta;

        // the verdict has to be the arithmetic, not a decoration
        const want = r.eta + 10 < r.w.from ? 'early' : r.eta <= r.w.to ? 'ok' : 'late';
        if (want !== r.kind) throw new Error(r.o.id + ': ' + r.kind + ' but the window says ' + want);
        if (!row.classList.contains(want))
          throw new Error(r.o.id + ' is ' + want + ' and the row does not say so');
        if (want === 'ok' && !/In window/.test(note.textContent))
          throw new Error(r.o.id + ' makes its window and does not say so');
        if (want === 'late' && !/late/.test(note.textContent))
          throw new Error(r.o.id + ' misses its window and does not say so');

        // and the dot is the only colour — one fact, one form
        if (!row.querySelector('.sp2-rt-dot')) throw new Error('stop ' + i + ' has no node');
      });

      // the run has its own question: does the driver get home inside the shift
      const end = rt.querySelector('.sp2-rt-end');
      const e = sp2RunEnd(k);
      if (!end) throw new Error('the run does not say when the rig is back');
      if (end.textContent.indexOf(sp2Hhmm(e.back)) < 0)
        throw new Error('the hub time is not ' + sp2Hhmm(e.back));
      if (e.over && !end.querySelector('.sp2-rt-over'))
        throw new Error('the run ends ' + sp2Dur(e.over) + ' past the shift and does not say so');
      if (!e.over && end.querySelector('.sp2-rt-over'))
        throw new Error('a run inside its shift is flagged as over');
      // the return leg always counts, so the hub time is after the last stop
      if (e.back <= run[run.length - 1].eta)
        throw new Error('the rig is back before it left the last stop');

      // and somewhere in the day a run DOES overrun, or the line proves nothing
      if (!Object.keys(SP2_DRIVERS).some(x => { const r = sp2RunEnd(x); return r && r.over; }))
        throw new Error('no run in the day ends past its shift');

      // a stop is a way into its order
      const sel = SP2_ORDERS.filter(o => o.driver === k)[0];
      rows[0].click();
      if (sp2SelOrder !== run[0].o.id) throw new Error('a stop does not select its order');
      sp2PickOrder(sp2SelOrder);
      if (sel) sp2Render();
    });

    if (V2) step('picking an order says nothing it has not already said', () => {
      sp2SetQuick('all');
      const toast = document.getElementById('sp2Toast');
      toast.style.display = 'none';
      const un = SP2_ORDERS.find(o => !o.driver);
      if (!un) throw new Error('nothing unplanned to pick');
      sp2PickOrder(un.id);
      // the card already says Unplanned, and the pill beside it says what the
      // order would do to the rig — a toast repeating either is noise
      if (toast.style.display === 'block')
        throw new Error('picking an order raised a toast: "' + toast.textContent + '"');
    });

    if (V2) step('every order card is the round-3 card', () => {
      // the new shape is given to whatever is FIRST, so the list has to be in
      // a settled order before anything is typed into it — sorted by fit, a
      // changed quantity reorders the column and the first card is somebody else
      sp2SetQuick('all');
      sp2SetSort('time');
      if (sp2BlendOnly) sp2ToggleBlend();
      const all = [...document.querySelectorAll('.sp2-card')];
      if (!all.length) throw new Error('no cards on screen');
      const other = all.filter(c2 => !c2.classList.contains('sp2-v3'));
      if (other.length)
        throw new Error(other.length + ' cards are still on the old shape');
      let c = all[0];

      // the head says which order it is, and nothing about fit
      ['.sp2-ord', '.sp2-kind', '.sp2-pill', '.sp2-chev'].forEach(sel => {
        if (!c.querySelector('.sp2-card-top ' + sel)) throw new Error(sel + ' is not in the head');
      });
      // the tick is only on what can still be dragged somewhere
      const o0 = SP2_ORDERS.filter(x => x.id === c.dataset.id)[0];
      if (!!c.querySelector('.sp2-card-top .sp2-cbx') === !!o0.driver)
        throw new Error(o0.driver ? 'a planned order carries a tick' : 'an unplanned order has no tick');
      if (c.querySelector('.sp2-card-top .sp2-open'))
        throw new Error('the head still uses the old open icon');
      // the status and the way in share the right edge
      const head = c.querySelector('.sp2-card-top');
      const pill = head.querySelector('.sp2-pill').getBoundingClientRect();
      const chev = head.querySelector('.sp2-chev').getBoundingClientRect();
      const kind = head.querySelector('.sp2-kind').getBoundingClientRect();
      if (pill.left <= kind.right) throw new Error('the status is not at the right edge');
      if (chev.left <= pill.right) throw new Error('the chevron is not last');
      if (head.getBoundingClientRect().right - chev.right > 4)
        throw new Error('the chevron is not against the card edge');
      if (c.querySelector('.sp2-who')) throw new Error('the old who-has-it chip is back');
      if (c.querySelector('.sp2-trip')) throw new Error('the run from the hub is still on the card');

      // where it goes: a pin, the name, and the address one hover away
      if (!c.querySelector('.sp2-ship-row .sp2-pin')) throw new Error('the ship-to has no pin');
      const o = SP2_ORDERS.filter(x => x.id === c.querySelector('.sp2-ord').textContent)[0];
      const tip = c.querySelector('.sp2-tip');
      if (!tip || tip.textContent !== o.addr) throw new Error('the address is not in the tooltip');
      if (getComputedStyle(tip).display !== 'none') throw new Error('the tooltip shows before it is hovered');
      if (c.innerText.indexOf(o.addr) >= 0) throw new Error('the address is still printed on the card');

      // the window reads as a time of day
      const w = c.querySelector('.sp2-win').textContent;
      if (!/^\d{1,2}:\d{2} (AM|PM) – \d{1,2}:\d{2} (AM|PM)$/.test(w))
        throw new Error('the window does not read as a clock time: ' + w);

      // the products are a SECTION of the card, not a card inside it: one rule
      // divides them from the head, and the table runs to the card's edges
      // the table is a click away at rest, so open it to read it
      if (!c.querySelector('.sp2-lt')) {
        c.querySelector('.sp2-lsum').click();
        c = document.querySelector('.sp2-card[data-id="' + c.dataset.id + '"]');
      }
      const lt0 = c.querySelector('.sp2-lt');
      if (!lt0) throw new Error('the two units are not divided');
      // the rule sits on the summary line the table hangs from
      if (parseFloat(getComputedStyle(c.querySelector('.sp2-lsum')).borderTopWidth) < 1)
        throw new Error('nothing divides the two units');
      const cs = getComputedStyle(lt0);
      ['borderTopWidth', 'borderLeftWidth', 'borderRightWidth', 'borderBottomWidth'].forEach(side => {
        if (parseFloat(cs[side]) > 0) throw new Error('the products are still boxed in a card');
      });
      if (parseFloat(cs.borderRadius) > 0) throw new Error('the products still read as a card');
      if (c.querySelector('.sp2-rule')) throw new Error('a second rule stacks on the divider');
      const cb = c.getBoundingClientRect(), tb = lt0.getBoundingClientRect();
      const inset = { left: tb.left - cb.left, right: cb.right - tb.right, bottom: cb.bottom - tb.bottom };
      Object.keys(inset).forEach(side => {
        if (inset[side] > 4)
          throw new Error('the products sit ' + Math.round(inset[side]) + 'px off the ' +
                          side + ' edge — they should run to it');
      });

      // the blend ratio is a column only when a line carries a blend
      const lt = c.querySelector('.sp2-lt');
      if (!lt) throw new Error('the lines table is missing');
      const heads = [...lt.querySelectorAll('.sp2-lt-head>span')].map(e => e.textContent);
      const racked = sp2Lines(o);
      const wantsRatio = racked.some(pr => pr.blend);
      if (wantsRatio !== (heads.indexOf('Ratio') >= 0))
        throw new Error(wantsRatio ? 'a blended order has no ratio column'
                                   : 'an order with no blend still has a ratio column');

      // the table lists what the terminal racks — a blend is its constituents,
      // one row each, every row naming its own blend and share
      const names = [...c.querySelectorAll('.sp2-lt-p')].map(e => e.innerText.trim());
      if (names.length !== racked.length)
        throw new Error('the table lists ' + names.length + ' of ' + racked.length + ' racked lines');
      racked.forEach((pr, i) => {
        if (names[i].indexOf(pr.p) < 0) throw new Error('line ' + (i + 1) + ' is not ' + pr.p);
      });
      if (wantsRatio) {
        if (!lt.classList.contains('blended')) throw new Error('the table is not in its blended shape');
        const cells = [...lt.querySelectorAll('.sp2-lt-ratio')];
        racked.forEach((pr, i) => {
          // a constituent carries its SHARE, never the blend's name — UNL87 is
          // not "E10", it is one of the two products an E10 is made from
          const want = pr.blend ? pr.pct + '%' : '—';
          if (cells[i].textContent.trim() !== want)
            throw new Error(pr.p + ' reads ' + cells[i].textContent.trim() + ', not ' + want);
          if (pr.blend && cells[i].textContent.indexOf(pr.blend) >= 0)
            throw new Error(pr.p + ' is still labelled ' + pr.blend);
          if (pr.blend && !/Blended with/.test(cells[i].title || ''))
            throw new Error(pr.p + ' does not say what it is blended with');
          // the rows of one blend are bracketed together; a straight product is not
          const bracketed = cells[i].classList.contains('g');
          if (!!pr.blend !== bracketed)
            throw new Error(pr.p + (bracketed ? ' is bracketed and is not a blend'
                                              : ' is in a blend and is not bracketed'));
          if (pr.blend) {
            const want2 = pr.n === 0 ? 'g-first' : pr.n === pr.of - 1 ? 'g-last' : 'g-mid';
            if (!cells[i].classList.contains(want2))
              throw new Error(pr.p + ' is not the ' + want2 + ' of its blend');
          }
        });
        // two blends on one order are two brackets, not one
        const firsts = cells.filter(x => x.classList.contains('g-first')).length;
        const blends = new Set(racked.filter(pr => pr.blend).map(pr => pr.src)).size;
        if (firsts !== blends) throw new Error(blends + ' blends drew ' + firsts + ' brackets');
      }

      // every racked line's quantity and type are correctable in place; the
      // product itself is not
      const cellsQ = [...c.querySelectorAll('input.sp2-cell')];
      const units = [...c.querySelectorAll('select.sp2-cell-u')];
      if (cellsQ.length !== racked.length) throw new Error('not every quantity is editable');
      if (units.length !== racked.length) throw new Error('not every line names its type');
      if (units[0].options.length < 3) throw new Error('the type picker has too few choices');
      if (units[0].value !== 'gal') throw new Error('the type does not default to gallons');
      if (c.querySelector('.sp2-lt-p input,.sp2-lt-p select'))
        throw new Error('the product name is editable and should not be');

      // the total follows what is typed, and a blend keeps its ratio
      const tot = () => document.querySelector('.sp2-card.sp2-v3 .sp2-lsum').innerText.replace(/\s+/g, ' ');
      if (tot().indexOf(sp2Gal(o).toLocaleString() + ' gal') < 0)
        throw new Error('the total does not state the order: ' + tot());
      const keep = o.prods.map(pr => pr.q);
      const row0 = racked[0];
      const cell = document.querySelector('.sp2-card.sp2-v3 input.sp2-cell');
      cell.value = '1,000'; cell.dispatchEvent(new Event('change', { bubbles: true }));
      const now = SP2_ORDERS.filter(x => x.id === o.id)[0];
      if (row0.blend) {
        // typing into a constituent moves the whole blend; its partner follows
        const after = sp2Lines(now);
        if (after[0].q !== 1000)
          throw new Error('the constituent reads ' + after[0].q + ' after 1,000 was typed');
        const grp = after.filter(l => l.src === row0.src);
        const sum = grp.reduce((a, l) => a + l.q, 0);
        grp.forEach(l => {
          if (Math.abs(Math.round(l.q / sum * 100) - l.pct) > 1)
            throw new Error(l.p + ' left the ratio: ' + Math.round(l.q / sum * 100) + '% for ' + l.pct + '%');
        });
      } else if (now.prods[row0.src].q !== 1000) {
        throw new Error('typing a quantity did not reach the order');
      }
      const want = now.prods.reduce((a, pr) => a + pr.q, 0).toLocaleString() + ' gal';
      if (tot().indexOf(want) < 0) throw new Error('the total reads ' + tot() + ', not ' + want);
      keep.forEach((q, i) => { now.prods[i].q = q; });
      sp2Render();

      // a unit that is not gallons is counted on its own, never folded in
      const u = document.querySelector('.sp2-card.sp2-v3 select.sp2-cell-u');
      u.value = 'case'; u.dispatchEvent(new Event('change', { bubbles: true }));
      if (tot().indexOf('case') < 0) throw new Error('the total ignores the unit it was given');
      const u2 = document.querySelector('.sp2-card.sp2-v3 select.sp2-cell-u');
      u2.value = 'gal'; u2.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // The bands were V2's second round and are V1's design now; V2's own card
    // is checked by its own step above.
    if (!V2) step('the card splits: who and where left, what right', () => {
      sp2SetQuick('all');
      if (sp2BlendOnly) sp2ToggleBlend();
      // the first card is the round-3 trial; the bands still govern the rest
      const card = document.querySelector(V2 ? '.sp2-card:not(.sp2-v3)' : '.sp2-card');
      const L = card.querySelector('.sp2-card-l'), R = card.querySelector('.sp2-card-r');
      if (!L || !R) throw new Error('the card is missing a band');
      if (!V2 && L.getBoundingClientRect().left >= R.getBoundingClientRect().left)
        throw new Error('the halves are the wrong way round');
      // V2 does not split side by side at all — it reads down in three bands:
      // which order it is, where it goes, what is on it.
      const head = V2 ? card.querySelector('.sp2-card-top') : L;
      ['.sp2-kind', '.sp2-ord', '.sp2-pill'].forEach(sel => {
        if (!head.querySelector(sel)) throw new Error(sel + ' is not in the head');
      });
      ['.sp2-ship', '.sp2-addr'].forEach(sel => {
        if (!L.querySelector(sel)) throw new Error(sel + ' is not in the destination band');
      });
      if (V2) {
        // unplanned: how it would fit · planned: who already has it
        if (!head.querySelector('.sp2-who'))
          throw new Error('the head says neither the fit nor who has it');
        if (!L.querySelector('.sp2-meta')) throw new Error('the window and the run are not in the band');
        if (!L.querySelector('.sp2-when')) throw new Error('the card does not state its delivery window');
        if (!L.querySelector('.sp2-trip')) throw new Error('the card does not state the run from the hub');
        if (!card.querySelector('.sp2-cbx')) throw new Error('the card cannot be picked');
        if (!card.querySelector('.sp2-open')) throw new Error('the card has no way into its sheet');
        // the bands stack, one under the next
        const tops = ['.sp2-card-top', '.sp2-card-l', '.sp2-card-r', '.sp2-load-foot']
          .map(sel => { const e = card.querySelector(sel);
                        if (!e) throw new Error(sel + ' band is missing');
                        return e.getBoundingClientRect().top; });
        tops.forEach((t, i) => {
          if (i && t <= tops[i - 1]) throw new Error('the bands do not read top to bottom');
        });
        // the load band closes with the order's total
        const tot = card.querySelector('.sp2-load-tot').textContent;
        const ord = SP2_ORDERS.filter(x => x.id === card.querySelector('.sp2-ord').textContent)[0];
        if (tot !== sp2Gal(ord).toLocaleString() + ' gal')
          throw new Error('the load band closes with ' + tot + ', not ' + sp2Gal(ord).toLocaleString() + ' gal');
      }
      if (L.querySelector(V2 ? '.sp2-prow-q' : '.sp2-prow')) throw new Error('a product is in the wrong band');
      const id = card.querySelector('.sp2-ord').textContent;
      const o = SP2_ORDERS.filter(x => x.id === id)[0];
      // a blend is two lines on the card — one per constituent — so the chips
      // are counted against what is actually racked, not against the order lines
      const want = sp2Lines(o).length;
      // V2 caps the load band: the first two, then a "+N" that opens the rest
      const cap = V2 ? Math.min(want, SP2_PROD_CAP) : want;
      const seen = R.querySelectorAll(V2 ? '.sp2-prow-q' : '.sp2-prow').length;
      if (seen !== cap) throw new Error(id + ' lists ' + seen + ' of ' + cap + ' products');
      if (V2) {
        if (R.querySelectorAll('.sp2-chip').length !== cap)
          throw new Error(id + ' does not give every shown product its own chip');
        const more = card.querySelector('.sp2-more');
        if (want > SP2_PROD_CAP) {
          if (!more) throw new Error(id + ' hides ' + (want - cap) + ' products with no way to them');
          if (more.textContent !== '+' + (want - cap))
            throw new Error(id + ' says ' + more.textContent + ', not +' + (want - cap));
          // opening re-renders the column, so the card has to be found again
          more.click();
          const re = document.querySelector('.sp2-card[data-id="' + id + '"]');
          if (!re) throw new Error(id + ' left the column when its load band opened');
          const opened = re.querySelectorAll('.sp2-prow-q').length;
          if (opened !== want) throw new Error(id + ' opened to ' + opened + ' of ' + want);
          const less = re.querySelector('.sp2-more');
          if (!less || less.textContent !== 'Show less')
            throw new Error(id + ' is open with no way to fold it back');
          less.click();
        } else if (more) {
          throw new Error(id + ' has nothing hidden but still offers a "+N"');
        }
      }
      R.querySelectorAll('.sp2-prow-q').forEach(q => {
        if (!/[\d,]+ gal/.test(q.textContent)) throw new Error('a product has no quantity');
      });
    });
    // V2 lists what was ORDERED — a blend is one line with a ratio column, and
    // the constituents the terminal racks live in the order sheet.
    if (!V2) step('a blend is one chip per constituent, not one for the pair', () => {
      sp2SetQuick('all');
      if (!sp2BlendOnly) sp2ToggleBlend();
      // V2 draws each constituent as a chip with its share beside it, so a row
      // is the chip + the share + the quantity rather than one boxed line.
      const rows = V2
        ? [...document.querySelectorAll('.sp2-card:not(.sp2-v3) .sp2-prow-b')]
            .filter(b => b.textContent.trim())
            .map(b => ({ name: b.previousElementSibling.textContent.trim(), share: b.textContent.trim() }))
        : [...document.querySelectorAll('.sp2-prow.blend')];
      if (!rows.length) throw new Error('no blended product on screen');
      if (V2) {
        rows.forEach(r => {
          if (SP2_BLENDS[r.name])
            throw new Error(r.name + ' is the blend itself — the constituents are still sharing a chip');
          const m = r.share.match(/^(\S+) \u00b7 (\d+)%$/);
          if (!m) throw new Error(r.name + ' does not name its blend and share: ' + r.share);
          const b = SP2_BLENDS[m[1]];
          if (!b) throw new Error(m[1] + ' is not a blend we carry');
          const part = b.parts.filter(x => x.p === r.name)[0];
          if (!part) throw new Error(r.name + ' is not part of ' + m[1]);
          if (String(part.pct) !== m[2])
            throw new Error(r.name + ' shows ' + m[2] + '% of ' + m[1] + ', not ' + part.pct + '%');
        });
      } else
      rows.forEach(r => {
        const name = r.querySelector('.sp2-prow-p').textContent;
        if (SP2_BLENDS[name])
          throw new Error(name + ' is the blend itself — the constituents are still sharing a chip');
        const pill = r.querySelector('.sp2-pill-blend');
        if (!pill) throw new Error(name + ' has no blend label beside it');
        const m = pill.textContent.match(/^(\S+) (\d+)%$/);
        if (!m) throw new Error(name + ' does not name its blend and share: ' + pill.textContent);
        const b = SP2_BLENDS[m[1]];
        if (!b) throw new Error(m[1] + ' is not a blend we carry');
        const part = b.parts.filter(x => x.p === name)[0];
        if (!part) throw new Error(name + ' is not part of ' + m[1]);
        if (String(part.pct) !== m[2])
          throw new Error(name + ' shows ' + m[2] + '% of ' + m[1] + ', not ' + part.pct + '%');
      });
      // both constituents are on the card, and the gallons split in ratio
      const o = SP2_ORDERS.filter(x => sp2HasBlend(x))[0];
      const on = [...document.querySelectorAll('.sp2-card')]
        .filter(c => c.querySelector('.sp2-ord').textContent === o.id)[0];
      if (on && !on.classList.contains('sp2-v3')) {
        const bl = o.prods.filter(pr => sp2IsBlend(pr.p))[0], parts = SP2_BLENDS[bl.p].parts;
        const texts = V2
          ? [...on.querySelectorAll('.sp2-card-r')].map(r => r.innerText)
          : [...on.querySelectorAll('.sp2-prow')].map(r => r.innerText);
        parts.forEach(part => {
          const want = Math.round(bl.q * part.pct / 100).toLocaleString() + ' gal';
          if (!texts.some(x => x.indexOf(part.p) >= 0 && x.indexOf(want) >= 0))
            throw new Error(o.id + ' has no chip for ' + part.p + ' at ' + want);
        });
      }
      // and a straight product carries neither label nor share
      sp2ToggleBlend();
      if (V2) {
        // the share cell is there for every product and empty on a straight one
        const shares = [...document.querySelectorAll('.sp2-prow-b')];
        if (!shares.length) throw new Error('no products on screen to compare');
        const plain = shares.filter(b => !b.textContent.trim());
        if (!plain.length) throw new Error('no straight product to compare');
        plain.forEach(b => {
          const name = b.previousElementSibling.textContent.trim();
          if (SP2_BLENDS[name]) throw new Error(name + ' is a blend drawn as a straight product');
        });
      } else {
      const plain = [...document.querySelectorAll('.sp2-prow:not(.blend)')];
      if (!plain.length) throw new Error('no straight product to compare');
      plain.forEach(r => {
        if (r.querySelector('.sp2-pill-blend'))
          throw new Error(r.querySelector('.sp2-prow-p').textContent + ' is not a blend but reads like one');
      });
      }
    });
    step('a width set by hand is remembered', () => {
      const grip = document.getElementById('sp2Split');
      const col = document.querySelector('.sp2-col-orders');
      const body = document.getElementById('sp2Body');
      try { localStorage.removeItem('sp2ColWidth'); } catch (e) { return; }
      const r = body.getBoundingClientRect();
      grip.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: r.left + col.getBoundingClientRect().width }));
      document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: r.left + r.width * 0.45 }));
      document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      const kept = localStorage.getItem('sp2ColWidth');
      if (!kept) throw new Error('the width was not kept');
      if (Math.abs(parseFloat(kept) - 45) > 1) throw new Error('kept ' + kept + ', expected about 45%');
      if (col.style.flexBasis !== kept) throw new Error('what was kept is not what is showing');
      sp2ResetWidth();
    });
    step('an assigned order leaves the orders column', () => {
      openLanes();
      sp2SetQuick('unplanned');
      const un = SP2_ORDERS.filter(o => !o.driver)[0];
      const onList = () => [...document.querySelectorAll('.sp2-card .sp2-ord')].some(e => e.textContent === un.id);
      if (!onList()) throw new Error(un.id + ' is not in the column to begin with');
      const lane = [...document.querySelectorAll('.sp2-ln')].find(l => !l.classList.contains('on'));
      const k = lane.dataset.k;
      sp2Drag = un.id;
      sp2Drop({ preventDefault(){}, stopPropagation(){}, dataTransfer:{ getData: () => un.id } }, 'auto', -1, k);
      if (un.driver !== k) throw new Error('the drop did not take');
      if (onList()) throw new Error(un.id + ' is still in the orders column after being planned');
      // and it can be taken back off, which puts it back
      sp2UnplanOrder({ stopPropagation(){} }, k, un.id);
      if (un.driver) throw new Error('taking it off left it assigned');
      if (!onList()) throw new Error('it did not come back to the orders column');
      if (SP2_DRIVERS[k].load.some(l => l.p === un.prods[0].p && l.q >= un.prods[0].q) &&
          !SP2_ORDERS.some(o => o.driver === k && o.prods.some(pr => pr.p === un.prods[0].p)))
        throw new Error('its gallons are still on the truck');
    });
    step('an order planned on someone else cannot be taken', () => {
      const taken = SP2_ORDERS.filter(o => o.driver)[0];
      const owner = taken.driver;
      const other = [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k).find(x => x !== owner);
      sp2Drag = taken.id;
      sp2Drop({ preventDefault(){}, stopPropagation(){}, dataTransfer:{ getData: () => taken.id } }, 'auto', -1, other);
      if (taken.driver !== owner) throw new Error('it moved to another driver behind their back');
      if (!/planned on/.test(document.getElementById('sp2Toast').textContent))
        throw new Error('nothing said why it was refused');
    });
    step('too many gallons is flagged, with ways out', () => {
      openLanes();
      // load a rig past its capacity and see what the lane says
      const lane = [...document.querySelectorAll('.sp2-ln')].find(l => !l.classList.contains('on'));
      const k = lane.dataset.k;
      SP2_ORDERS.filter(o => o.driver === k).forEach(o => { o.driver = ''; });
      unloadRig(k);
      const cap = sp2RigCap(k);
      let piled = 0;
      SP2_ORDERS.filter(o => !o.driver).forEach(o => {
        if (piled > cap) return;
        o.driver = k; piled += sp2Gal(o);
      });
      sp2RenderUnit();
      const over = sp2Overload(k);
      if (!over) throw new Error('piled ' + piled + ' gal onto ' + cap + ' and it did not notice');
      const card = [...document.querySelectorAll('.sp2-ln')].find(l => l.dataset.k === k);
      const warn = card.querySelector('.sp2-over-warn');
      if (!warn) throw new Error('no warning on the lane');
      if (!V2) {
        if (!/over by/.test(warn.textContent)) throw new Error('it does not say by how much');
      } else {
        // two readings, and only those: what the tanks hold, and the surplus
        const head = warn.querySelector('.sp2-over-head');
        const cap = head.querySelector('.sp2-over-cap'), by = head.querySelector('.sp2-over-by');
        if (!cap || !by) throw new Error('the banner does not split the two readings');
        const want = 'Tank capacity: ' + sp2RigCap(k).toLocaleString() + ' gal';
        if (cap.textContent.trim() !== want)
          throw new Error('the banner reads "' + cap.textContent.trim() + '", not "' + want + '"');
        const wantBy = 'Exceeded by: ' + over.over.toLocaleString() + ' gal';
        if (by.textContent.trim() !== wantBy)
          throw new Error('the banner reads "' + by.textContent.trim() + '", not "' + wantBy + '"');
        // the fact is in ink, the surplus is in red, side by side
        if (getComputedStyle(cap).color === getComputedStyle(by).color)
          throw new Error('both readings are the same colour');
        const cb = cap.getBoundingClientRect(), bb = by.getBoundingClientRect();
        if (Math.abs(cb.top - bb.top) > 2) throw new Error('the two readings are not on one line');
        if (bb.left - cb.right < 10)
          throw new Error('only ' + Math.round(bb.left - cb.right) + 'px between the two readings');
      }
      if (!V2) {
        const fixes = warn.querySelectorAll('.sp2-fix');
        if (fixes.length < 2) throw new Error('only ' + fixes.length + ' way out offered');
        const before = sp2Overload(k).over;
        sp2TrimOrder({ stopPropagation(){} }, k, over.trim.id, over.over);
        if (sp2Overload(k)) throw new Error('cutting ' + before + ' gal did not clear the overload');
        return;
      }
      // one kind of chip in the banner: a reading you can remove, nothing else
      if (warn.querySelector('.sp2-fix,button:not(.sp2-over-act)'))
        throw new Error('the banner carries a second kind of control');
      if (typeof window.sp2SwapOrder === 'function')
        throw new Error('the swap is still reachable');

      // one order broke it, and that is the one named \u2014 listing everything
      // behind it read as "all five of these are over capacity"
      const rows = [...warn.querySelectorAll('.sp2-over-row')];
      if (!rows.length) throw new Error('nothing says which order is over');
      if (rows.length !== 1)
        throw new Error('it lists ' + rows.length + ' orders, not the one that broke it');
      if (over.past.length !== 1)
        throw new Error('the model holds ' + over.past.length + ' orders past capacity, not one');
      // and it is the stop where the running total crosses, by the clock
      const byTime = SP2_ORDERS.filter(o => o.driver === k).sort((a, b) => a.t - b.t);
      let run2 = 0, want2 = null;
      byTime.forEach(o => { run2 += sp2Gal(o); if (run2 > sp2RigCap(k) && !want2) want2 = o.id; });
      if (over.past[0].id !== want2)
        throw new Error('it names ' + over.past[0].id + ', but ' + want2 + ' is where it crosses');
      rows.forEach((r, i) => {
        const id = r.querySelector('.sp2-over-id').textContent.trim();
        if (id !== over.past[i].id) throw new Error('row ' + i + ' names ' + id);
        if (r.querySelector('.sp2-over-q').textContent.trim() !== sp2Gal(over.past[i]).toLocaleString() + ' gal')
          throw new Error(id + ' does not say what it adds');
        if (!r.querySelector('.sp2-over-x')) throw new Error(id + ' has no remove');
      });
      // they stand side by side rather than stacking down the card
      if (rows.length > 1) {
        const a = rows[0].getBoundingClientRect(), b2 = rows[1].getBoundingClientRect();
        if (Math.abs(a.top - b2.top) > 2)
          throw new Error('the orders past capacity still stack one per line');
        if (a.width > warn.getBoundingClientRect().width * 0.6)
          throw new Error('each reading is still as wide as the card');
      }
      // the gallons are never quietly rewritten \u2014 nothing cuts an order down
      if (/\bCut\b/.test(warn.textContent)) throw new Error('it still offers to cut an order');
      if (typeof window.sp2TrimOrder === 'function') throw new Error('the cut is still reachable');
      // the remove is an icon that names itself when reached for
      const x = rows[0].querySelector('.sp2-over-x');   // the remove, never the split
      const lbl = x.querySelector('.sp2-over-x-l');
      if (!lbl || !/Remove order/.test(lbl.textContent))
        throw new Error('the remove does not say what it does');
      if (lbl.getBoundingClientRect().width > 2)
        throw new Error('the label is open before it is hovered');

      // the timeline says where the day stops fitting
      const line = card.querySelector('.sp2-rt-cap');
      if (!line) throw new Error('the route does not mark the capacity breach');
      if (!/Tank capacity exceeded\. Remove orders\./.test(line.textContent))
        throw new Error('the capacity line does not read as asked: ' + line.textContent);
      const red = getComputedStyle(line).color;
      if (red === getComputedStyle(card.querySelector('.sp2-rt-hd')).color)
        throw new Error('the capacity line is not called out in red');
      // it sits where it breaks: every stop above it fits, the one below does not
      const shown = [...card.querySelectorAll('.sp2-rt-row,.sp2-rt-cap')];
      const at = shown.indexOf(line);
      if (at >= 0) {
        const rigCap = sp2RigCap(k), route = sp2Route(k);
        let run = 0;
        for (let i = 0; i < at; i++) run += sp2Gal(route[i].o);
        if (run > rigCap) throw new Error('the line sits past the stop that breaks it');
        if (at < shown.length - 1 && run + sp2Gal(route[at].o) <= rigCap)
          throw new Error('the line sits before the stop that breaks it');
      }

      // taking one off is what the row does
      const firstId = over.past[0].id;
      const wasOver = over.over;
      x.click();
      if (SP2_ORDERS.filter(o => o.id === firstId)[0].driver === k)
        throw new Error('the remove left the order on the rig');
      const after = sp2Overload(k);
      if (after && after.over >= wasOver) throw new Error('removing it did not help');
    });
    step(V2 ? 'the load is a table you balance' : 'fuel moves in the quantity you choose', () => {
      sp2PickDriver('d0');
      const d = SP2_DRIVERS.d0;
      unloadRig('d0');
      d.load[1].p = 'HO DSL'; d.load[1].q = Math.min(800, SP2_TRUCKS[d.truck].comps[1].cap);
      sp2RenderUnit();

      if (V2) {
        // moving fuel is no longer a mode: the compartments are a table and
        // the gallons are typed in place
        if (document.querySelector('.sp2-sv [onclick*="sp2CompClick"]'))
          throw new Error('the drawing still carries the two-click move');
        const t = document.querySelector('.sp2-ln.on .sp2-ct');
        if (!t) throw new Error('the open lane has no compartment table');
        const cells = [...t.querySelectorAll('input.sp2-cell')];
        if (cells.length !== sp2Cells('d0').length)
          throw new Error('the table lists ' + cells.length + ' of ' + sp2Cells('d0').length + ' compartments');
        // One bar under both halves, so the table and the drawing end on the
        // same line. "Balanced \u00b7 N gal placed" was the gallons column said
        // over again; what is planned and what is free belong to the rig.
        const bar = () => document.querySelector('.sp2-ln.on .sp2-rig-foot');
        const foot = () => bar().innerText;
        if (document.querySelector('.sp2-ln.on .sp2-ct-foot'))
          throw new Error('the table still carries a foot of its own');
        if (/Balanced/.test(foot())) throw new Error('the balanced line is back');
        if (!/planned/.test(foot()) || !/free|over capacity/.test(foot()))
          throw new Error('the bar does not carry the rig\u2019s two readings: ' + foot());
        const halves = [t.getBoundingClientRect().bottom,
                        document.querySelector('.sp2-ln.on .sp2-rig-box').getBoundingClientRect().bottom];
        if (Math.abs(halves[0] - halves[1]) > 2)
          throw new Error('the table and the drawing do not end on the same line');
        if (bar().getBoundingClientRect().width <
            document.querySelector('.sp2-ln.on .sp2-two').getBoundingClientRect().width - 4)
          throw new Error('the bar does not run the width of the box');

        // take some out: it is held, not lost, and the card says so
        const was = d.load[1].q, take = 200;
        const type = (n, v) => {
          const el = document.querySelectorAll('.sp2-ln.on .sp2-ct input.sp2-cell')[n];
          el.value = String(v); el.dispatchEvent(new Event('change', { bubbles: true }));
        };
        type(1, was - take);
        if (d.load[1].q !== was - take) throw new Error('typing did not reach the compartment');
        const loose = document.querySelector('.sp2-ln.on .sp2-ct-loose');
        if (!loose) throw new Error('the gallons taken out are not held anywhere');
        if (loose.textContent.indexOf(take.toLocaleString()) < 0)
          throw new Error('it holds ' + loose.textContent + ', not ' + take + ' gal');
        const sum = () => sp2Cells('d0').reduce((a, c) => a + c.l.q, 0);
        if (sum() !== was - take) throw new Error('the placed total did not drop by what came out');

        // an empty compartment names what is waiting for it
        const labels = [...document.querySelectorAll('.sp2-ln.on .sp2-ct-p')].map(e => e.innerText);
        if (!labels.some(x => /takes HO DSL/.test(x)))
          throw new Error('no compartment says what it would take');

        // a second product cannot be loosened while something is still loose
        const other = d.load.findIndex((l, i) => i !== 1 && l.q > 0);
        if (other >= 0) {
          const held = d.load[other].q;
          type(other, held - 50);
          if (d.load[other].q !== held)
            throw new Error('it loosened a second product while one was still loose');
          if (!/Place the/.test(document.getElementById('sp2Toast').textContent))
            throw new Error('it did not say why');
        }

        // put it back in by typing, and the card balances again
        type(1, was);
        if (d.load[1].q !== was) throw new Error('typing it back did not land');
        if (document.querySelector('.sp2-ln.on .sp2-ct-loose'))
          throw new Error('it still thinks something is loose');
        if (/still to place/.test(foot()))
          throw new Error('the bar still says something is to be placed');

        // a compartment never takes more than it holds
        const cap = SP2_TRUCKS[d.truck].comps[1].cap;
        type(1, cap + 5000);
        if (d.load[1].q > cap)
          throw new Error('C2 took ' + d.load[1].q + ' gal into a ' + cap + ' gal compartment');

        // and one press puts whatever is loose where it fits
        type(1, 0);
        if (!document.querySelector('.sp2-ln.on .sp2-ct-loose'))
          throw new Error('emptying a compartment loosened nothing');
        document.querySelector('.sp2-ln.on .sp2-ct-btn').click();
        if (document.querySelector('.sp2-ln.on .sp2-ct-loose'))
          throw new Error('"Put it where it fits" left fuel loose');

        // undo puts the whole round back
        const undo = document.querySelector('.sp2-ln.on .sp2-ct-btn.out');
        if (!undo) throw new Error('there is no way back');
        undo.click();
        if (sp2Pend) throw new Error('undo left something loose');
        return;
      }

      const from = 1, to = 0;
      const moved = { p: d.load[from].p, q: d.load[from].q };
      const stop = { stopPropagation() {}, currentTarget: document.querySelector('.sp2-sv') };
      sp2CompClick(stop, 'd0', 'truck', from);
      if (!sp2MoveFrom) throw new Error('the compartment was not picked up');
      if (!document.querySelector('.sp2-sv-held')) throw new Error('nothing shows it is held');
      sp2CompClick(stop, 'd0', 'truck', to);
      const n = document.getElementById('sp2MoveN');
      if (!n) throw new Error('it did not ask how much to move');
      if (+n.value !== Math.min(moved.q, SP2_TRUCKS[d.truck].comps[to].cap))
        throw new Error('it did not default to as much as fits');
      if (d.load[to].q) throw new Error('it moved before being told how much');
      const part = Math.round(moved.q / 4 / 50) * 50 || 50;
      sp2MoveSync(part);
      sp2DoMove('d0');
      if (d.load[to].q !== part) throw new Error('moved ' + d.load[to].q + ' gal, not ' + part);
      if (d.load[from].q !== moved.q - part) throw new Error('the source did not keep the rest');
      if (d.load[from].p !== moved.p) throw new Error('the source forgot its product');
      if (sp2MoveFrom || sp2MoveTo) throw new Error('the move did not finish');
      if (sp2MoveMax > SP2_TRUCKS[d.truck].comps[to].cap)
        throw new Error('it would allow more than the compartment holds');
      const otherProd = d.load.findIndex((l, i) => i !== to && l.q > 0 && l.p !== d.load[to].p);
      if (otherProd >= 0) {
        sp2CompClick(stop, 'd0', 'truck', otherProd);
        sp2CompClick(stop, 'd0', 'truck', to);
        if (!/one product per compartment/.test(document.getElementById('sp2Toast').textContent))
          throw new Error('it allowed two products into one compartment');
        sp2MoveCancel();
      }
    });
    step('the columns resize, and either can go its own way', () => {
      const grip = document.getElementById('sp2Split');
      if (!grip) throw new Error('no grip between the columns');
      if (getComputedStyle(grip).cursor !== 'col-resize') throw new Error('the grip does not say it resizes');
      const col = document.querySelector('.sp2-col-orders');
      const body = document.getElementById('sp2Body');
      // flex-basis is animated, and an animating property measures as the value
      // it is coming FROM — so take the transition off while we check
      const keep = col.style.transition;
      col.style.transition = 'none';
      const before = col.getBoundingClientRect().width;
      const r = body.getBoundingClientRect();
      grip.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: r.left + before }));
      document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: r.left + r.width * 0.55 }));
      document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      void col.offsetWidth;
      const after = col.getBoundingClientRect().width;
      col.style.transition = keep;
      if (Math.abs(after - before) < 40) throw new Error('the column did not move: ' + Math.round(before) + ' → ' + Math.round(after));
      sp2ResetWidth();
      if (typeof sp2PopOut !== 'function') throw new Error('a column cannot be popped out');
      if (document.querySelectorAll('.sp2-col-hdr .sp2-ico-btn,.sp2-col-hdr .sp2-ico-tool').length < 2)
        throw new Error('only one column offers to pop out');
      // and the popped-out page shows one column
      body.setAttribute('data-only', 'drivers');
      if (getComputedStyle(document.querySelector('.sp2-col-orders')).display !== 'none')
        throw new Error('popping out drivers leaves the orders column up');
      body.removeAttribute('data-only');
      sp2FitRig();
    });
    step('every lane states its load', () => {
      openLanes();
      document.querySelectorAll('.sp2-ln').forEach(l => {
        if (!l.querySelector('.sp2-ln-truck-id').textContent.trim()) throw new Error('a lane has no truck');
        const planned = SP2_ORDERS.some(o => o.driver === l.dataset.k);
        if (V2) {
          // what the rig IS, always; what is ON it, only when something is
          const comps = l.querySelector('.sp2-ln-comps');
          if (!comps) throw new Error('a lane does not say what the rig is');
          if (planned) {
            if (!l.querySelector('.sp2-ln-cap')) throw new Error('a loaded lane does not say how full it is');
            if (!l.querySelector('.sp2-ln-orders')) throw new Error('a loaded lane does not say how many orders');
            if (!l.querySelector('.sp2-stopw,.sp2-stop-none')) throw new Error('a loaded lane has no order chips');
          } else if (!l.classList.contains('on')) {
            if (l.querySelector('.sp2-ln-cap')) throw new Error('an empty lane still reads out 0%');
            if (l.querySelector('.sp2-ln-orders')) throw new Error('an empty lane still counts orders');
            if (!/gal/.test(comps.textContent)) throw new Error('an empty lane does not state its capacity');
            if (!l.querySelector('.sp2-ln-none')) throw new Error('an empty lane does not say planning has not started');
          }
          return;
        }
        if (!l.querySelector('.sp2-ln-cap')) throw new Error('a lane does not say how full it is');
        if (!l.querySelector('.sp2-ln-stops')) throw new Error('a lane has no stops row');
      });
    });
    if (V2) step('the foot states the day, and opens out', () => {
      const sum = document.getElementById('sp2Day');
      const bar = document.getElementById('sp2DayBar');
      if (!sum || !bar) throw new Error('the planner has no summary bar');

      // it is the last thing in the planner, under BOTH columns, and it is
      // not inside either scroller — so nothing scrolls it away
      const body = document.getElementById('sp2Body');
      if (sum.parentElement !== body.parentElement || sum.previousElementSibling !== body)
        throw new Error('the bar is not the last thing under the two columns');
      if (sum.closest('#sp2V2') || sum.closest('#sp2TlWrap'))
        throw new Error('the bar lives inside a scroller');
      const br = bar.getBoundingClientRect();
      if (Math.abs(br.right - br.left - body.getBoundingClientRect().width) > 2)
        throw new Error('the bar does not span both columns');
      if (br.bottom > innerHeight + 1 || br.bottom < innerHeight - 1)
        throw new Error('the bar does not sit at the foot of the screen');
      const host = document.getElementById('sp2V2');
      const was = br.top;
      host.scrollTop = 400;
      if (Math.abs(bar.getBoundingClientRect().top - was) > 1)
        throw new Error('the bar moved when the lanes scrolled');
      host.scrollTop = 0;

      // the readings, in the order they were asked for - coverage leads, since
      // how much of the day is on a truck is the one live score
      const reads = [...bar.querySelectorAll('.sp2-day-i')];
      if (reads.length !== 8)
        throw new Error('the bar carries ' + reads.length + ' readings, not eight');
      const want = [/of the day.s gallons planned/, /of its orders/,
                    /load plans done/, /trucks available/, /planned orders pending/,
                    /unplanned orders pending/, /gal.*pending/, /gal.*compartment space free/];
      reads.forEach((r, i) => {
        if (!r.querySelector('b')) throw new Error('a reading has no number');
        if (!want[i].test(r.textContent))
          throw new Error('reading ' + (i + 1) + ' is "' + r.textContent.trim() + '"');
      });
      if (bar.querySelectorAll('.sp2-day-sep').length !== reads.length - 1)
        throw new Error('the readings are not kept apart');
      if (bar.scrollWidth - bar.clientWidth > 1)
        throw new Error('the bar overflows its own line');

      // every number is the model's, counted over the whole day
      const t = sp2DayTotals();
      const onDuty = Object.keys(SP2_DRIVERS).filter(k => SP2_DRIVERS[k].state !== 'off-duty');
      if (t.rigs !== onDuty.length) throw new Error('the rig count is not the roster on duty');
      if (t.avail !== onDuty.filter(k => sp2Avail(SP2_DRIVERS[k])).length)
        throw new Error('available is not what the facet means by available');
      if (t.done !== onDuty.filter(k => { const r = sp2RigRoom(k);
            return !r.over && !r.free && SP2_ORDERS.some(o => o.driver === k); }).length)
        throw new Error('done is not "planned to capacity"');
      if (t.unplanned !== SP2_ORDERS.filter(o => !o.driver).length)
        throw new Error('the unplanned count is wrong');
      if (t.planned !== SP2_ORDERS.filter(o => !!o.driver).length)
        throw new Error('the planned count is wrong');
      if (t.galUnplanned !== SP2_ORDERS.filter(o => !o.driver).reduce((a, o) => a + sp2Gal(o), 0))
        throw new Error('the gallons pending are wrong');
      if (t.free !== onDuty.reduce((a, k) => a + sp2RigRoom(k).free, 0))
        throw new Error('the free space is not the sum of the rigs');
      if (!bar.textContent.includes(t.galUnplanned.toLocaleString()))
        throw new Error('the bar does not print the gallons it counted');

      // the day is the day: narrowing the list does not change it
      const before = bar.textContent;
      sp2SetQuick('planned');
      if (bar.textContent !== before)
        throw new Error('the bar followed the filter instead of stating the day');
      sp2SetQuick('unplanned');

      // but planning an order does change it
      const k2 = [...document.querySelectorAll('.sp2-ln')].map(l => l.dataset.k)
        .find(x => { const r = sp2RigRoom(x);
          return r.free > 0 && SP2_ORDERS.some(o => !o.driver && sp2Gal(o) <= r.free &&
                                                    sp2FitFor(x, o).fits === sp2Gal(o)); });
      if (k2) {
        const o2 = SP2_ORDERS.filter(o => !o.driver && sp2Gal(o) <= sp2RigRoom(k2).free &&
                                          sp2FitFor(k2, o).fits === sp2Gal(o))[0];
        const n0 = sp2DayTotals();
        sp2Drag = o2.id;
        sp2Drop({ preventDefault(){}, stopPropagation(){},
                  dataTransfer:{ getData: () => o2.id } }, 'auto', -1, k2);
        if (o2.driver !== k2) throw new Error('the drop did not take');
        const n1 = sp2DayTotals();
        if (n1.unplanned !== n0.unplanned - 1 || n1.planned !== n0.planned + 1)
          throw new Error('planning an order did not move it from pending to planned');
        if (n1.galUnplanned !== n0.galUnplanned - sp2Gal(o2))
          throw new Error('the gallons pending did not come down by the order');
        if (n1.free >= n0.free)
          throw new Error('the free space did not come down');
        sp2UnplanOrder({ stopPropagation(){} }, k2, o2.id);
        const n2 = sp2DayTotals();
        if (n2.unplanned !== n0.unplanned || n2.galUnplanned !== n0.galUnplanned)
          throw new Error('taking it back off did not give the day back');
      }

      // pressing it opens the same facts, broken out, above the bar
      const more = document.getElementById('sp2DayMore');
      if (!more.hidden) throw new Error('the breakdown is open before it is asked for');
      bar.click();
      if (more.hidden) throw new Error('pressing the bar opened nothing');
      if (bar.getAttribute('aria-expanded') !== 'true')
        throw new Error('the bar does not say it is open');
      const groups = [...more.querySelectorAll('.sp2-day-g')];
      if (groups.length < 3) throw new Error('the breakdown has nothing in it');
      const all = more.textContent;
      ['In progress', 'Not started', 'Over capacity', 'Compartments with room',
       'outside the window', 'Loaded in the tanks'].forEach(w2 => {
        if (all.indexOf(w2) < 0) throw new Error('the breakdown never says "' + w2 + '"');
      });
      const t2 = sp2DayTotals();
      if (t2.done + t2.going + t2.none + t2.over !== t2.rigs)
        throw new Error('the plan states do not add up to the roster on duty');
      // it sits ABOVE the bar and never covers it
      if (more.getBoundingClientRect().bottom > bar.getBoundingClientRect().top + 1)
        throw new Error('the breakdown covers the bar');
      if (document.documentElement.scrollWidth > innerWidth + 2)
        throw new Error('the breakdown made the page scroll sideways');
      bar.click();
      if (!more.hidden) throw new Error('pressing it again did not close it');
    });

    if (V2) step('the run hands the screen back on V2', () => {
      sp2VerPick('v2');
      if (sp2Ver !== 'v2') throw new Error('the screen did not go back to V2');
      if (document.querySelector('.sp2-ln.on .sp2-sg'))
        throw new Error('V2 is showing V1\u2019s fill section');
      if (!document.querySelector('.sp2-ln.on .sp2-rig-t.rec'))
        throw new Error('V2 lost its Recommendation button');
    });

    step('the run gives back the column width it borrowed', () => {
      sp2GiveWidthBack();
      let now = null;
      try { now = localStorage.getItem('sp2ColWidth'); } catch (e) { return; }
      if (now !== sp2TheirWidth)
        throw new Error('the width was ' + sp2TheirWidth + ' before the run and ' + now + ' after it');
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
  document.querySelectorAll('svg:not(.sp2-sv):not(.sp2-pie)').forEach(s => {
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

  return JSON.stringify(out, null, 1);
})();
