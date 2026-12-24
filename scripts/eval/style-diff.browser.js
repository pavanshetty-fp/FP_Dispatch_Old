/*
  CHECK — what a change ACTUALLY did to the screen, against what it meant to.

  WHY THIS EXISTS. Four regressions in one day, all the same shape:

    M-084  moved a CSS rule without reading what it had been absorbing, and
           silently stripped every style off the Recommendations button
    M-085  picked column widths and gaps by eye instead of the 4px scale
    M-086  blanket-reset `.sp2-ln.shut` to clear a card wrapper; three of the
           four declarations cleared nothing and the fourth threw away the
           padding that was the column's entire spacing
    (this) gave a card `--fp-row-hover` on hover - the band a TABLE ROW takes
           so the eye can follow it across a table - so the card went grey,
           when the card already had a hover of its own: a rim and a lift

  Every one is the same mistake: a value invented at the call site instead of
  read from what was already there. And none of them could be caught by what
  was running - clip-check finds content that is cut off, spacing-check finds
  numbers off the scale. Both would pass a grey card with a lift replaced by
  a wash, because grey is a colour and #e8eaed is not a number.

  What catches all four is not a rule about taste. It is a DIFF: the screen as
  it was, against the screen as it is, property by property. Anything that
  changed and was not meant to changed anyway, and shows up here.

  HOW IT WORKS. The page as it stands is compared against the same page built
  from a baseline file, loaded in a hidden iframe at the same size. For every
  element matching the probe selectors it compares the computed styles that
  carry a design decision, and - because :hover cannot be computed - the
  declarations of any :hover rule in the sheet that would match that element.

  Run it the way clip-check runs, with a baseline staged beside the page:

    git show HEAD:prototypes/load-planning-fuel.html > prototypes/_base.html

    window.__sd = await (await fetch('/_style-diff.browser.js')).text();
    await eval(window.__sd)({ base: '/_base.html' });

  It reports CHANGES, not faults: a change you meant is signal that the thing
  you meant to change is the thing that changed. A line you did not expect is
  the bug, found before it ships rather than after it is pointed out.

  ONE CAVEAT, so its noise is not read as news. It compares the FIRST element
  matching each probe, and the baseline boots to the page's default state. If
  the live page has a rig open and the baseline does not, the first `.sp2-ln`
  is an open lane on one side and a shut one on the other, and the diff will
  report differences that are the state, not the change. Put the live page
  back to its default state before running it, or read such a line as a
  question rather than a finding.

  It also found the fourth regression's sibling: a cell class named `.sp2-c`
  that collided with an existing CARD of the same name, which is why every
  reading on the collapsed bar wore a rim and a radius nobody asked for.
  A new class is a value too - check the name is free before taking it.
*/

(async function () {
  const DEFAULTS = {
    base: "/_base.html",
    // what carries a design decision. Deliberately not everything: diffing
    // every computed property buries the answer in layout noise that follows
    // from the content, which is the failure mode tokens.mjs warns about.
    props: [
      "background-color", "color", "border-top-color", "border-top-width",
      "border-top-style", "border-radius", "box-shadow", "opacity",
      "padding-top", "padding-right", "padding-bottom", "padding-left",
      "margin-top", "margin-right", "margin-bottom", "margin-left",
      "gap", "font-size", "font-weight", "line-height", "display",
      "align-items", "justify-content", "min-height", "min-width",
    ],
    // one representative element per selector; the first match, since a list
    // of twenty identical rigs says the same thing twenty times
    probes: [
      ".sp2-ln", ".sp2-ln .sp2-v2-bar", ".sp2-bar-read", ".sp2-rdg",
      ".sp2-ln-truck-id", ".sp2-ln-name", ".sp2-av", ".sp2-c", ".sp2-card",
      ".sp2-recs-btn", ".sp2-seg-btn", ".sp2-date-inp", ".sp2-day-i", ".sp2-btn",
    ],
    settle: 3000,
  };

  return async function styleDiff(opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});

    // the baseline, built in a hidden frame the same size as this window so
    // anything width-dependent resolves the same way it does on screen
    const frame = document.createElement("iframe");
    frame.style.cssText =
      `position:fixed;left:-99999px;top:0;width:${window.innerWidth}px;` +
      `height:${window.innerHeight}px;border:0;visibility:hidden;`;
    frame.src = o.base;
    document.body.appendChild(frame);
    await new Promise((r) => {
      frame.addEventListener("load", r, { once: true });
      setTimeout(r, 15000);
    });
    await new Promise((r) => setTimeout(r, o.settle));
    const other = frame.contentDocument;
    if (!other) { frame.remove(); return [{ error: "baseline did not load" }]; }

    // Every :hover declaration in a sheet, by selector. :hover cannot be
    // computed, and it is where two of the four regressions lived.
    const hoverRules = (doc) => {
      const out = [];
      for (const sheet of doc.styleSheets) {
        let rules;
        try { rules = sheet.cssRules; } catch { continue; }
        for (const r of rules || []) {
          if (!r.selectorText || !r.selectorText.includes(":hover")) continue;
          out.push({ sel: r.selectorText, css: r.style.cssText });
        }
      }
      return out;
    };
    const hoverFor = (rules, el, doc) =>
      rules
        .filter((r) => {
          // does this :hover rule apply to this element, hover aside?
          const plain = r.sel.replace(/:hover/g, "");
          try { return el.matches(plain) || el.closest(plain.split(" ")[0]); }
          catch { return false; }
        })
        .map((r) => `${r.sel} { ${r.css} }`)
        .sort();

    const liveHover = hoverRules(document), baseHover = hoverRules(other);
    const findings = [];

    for (const sel of o.probes) {
      const a = other.querySelector(sel), b = document.querySelector(sel);
      if (!a && !b) continue;
      if (!a) { findings.push({ sel, what: "new", note: "not in the baseline" }); continue; }
      if (!b) { findings.push({ sel, what: "gone", note: "was in the baseline" }); continue; }

      const ca = frame.contentWindow.getComputedStyle(a);
      const cb = window.getComputedStyle(b);
      for (const p of o.props) {
        const va = ca.getPropertyValue(p), vb = cb.getPropertyValue(p);
        if (va !== vb) findings.push({ sel, what: p, was: va, now: vb });
      }

      const ha = hoverFor(baseHover, a, other).join("\n");
      const hb = hoverFor(liveHover, b, document).join("\n");
      if (ha !== hb) findings.push({ sel, what: ":hover", was: ha || "(none)", now: hb || "(none)" });
    }

    frame.remove();
    return findings;
  };
})();
