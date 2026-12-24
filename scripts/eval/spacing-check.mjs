/*
  CHECK — spacing discipline on the prototype HTML.

  WHY THIS EXISTS. The design system already says spacing is the 4px scale,
  and FP-DS-2026 already has a guard that enforces it — but that guard scans
  the React source (prototypes/unified-view, src/components, src/lib) and has
  never once looked at the standalone prototype HTMLs, which is where all the
  planner work happens. So every value in those files has been chosen by eye
  for months, and the only check running before a report was the clip check,
  which finds content that is CUT OFF and has no opinion about rhythm, scale
  or dead space. A bar can pass clip-check with a quarter of its width empty
  and six columns crammed into the rest. That is exactly what shipped.
  (Pavan, 2026-12-24: "There needs to be some kind of a cross check that
  needs to happen in terms of spacing and design system." — miss M-085)

  WHAT IT CHECKS. Every px length in the file's own CSS, against the scale in
  FP-DS-2026 docs/fpds/01-foundations.md §3:

    · lengths are the 4px step — 4, 8, 12, 16, 20, 24 …
    · 1, 2 and 3px are allowed: hairlines, rims, focus rings, nudges
    · odd lengths inside an SVG viewBox are drawings, not layout

  WHAT IT DOES NOT CHECK, and why. Dead space and cramped columns are real
  defects (they are what Pavan actually saw) but they live in the RENDERED
  layout, not in the stylesheet — a 308px hole is the sum of a dozen correct
  rules meeting a wide container. That is the browser-side half of this, and
  it belongs in the clip-check pass where the page is already open.

  Run:  node scripts/eval/spacing-check.mjs [file ...]
*/

import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { basename } from "node:path";

const STEP = 4;
// hairlines, rims and focus rings are not layout and never were on the scale
const FINE = new Set([1, 2, 3]);

// Properties whose px values ARE layout. Anything not named here (line-height,
// letter-spacing, font-size, shadows, transforms, backgrounds) is left alone:
// a type ramp is its own scale and borrowing the spacing one would be wrong.
const LAYOUT = new RegExp(
  "(?:^|[;{\\s])(" +
  "margin|margin-top|margin-right|margin-bottom|margin-left|" +
  "padding|padding-top|padding-right|padding-bottom|padding-left|" +
  "gap|row-gap|column-gap|" +
  "width|min-width|max-width|height|min-height|max-height|" +
  "top|right|bottom|left|inset|" +
  "flex-basis" +
  ")\\s*:\\s*([^;}]+)", "gi");

function cssOf(html) {
  // every <style> block, with its offset, so findings can name a line
  const out = [];
  const re = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  let m;
  while ((m = re.exec(html))) out.push({ at: m.index, css: m[1] });
  return out;
}

function stripComments(css) {
  // keep the length, so offsets still point at the right line
  return css.replace(/\/\*[\s\S]*?\*\//g, (c) => " ".repeat(c.length));
}

export function check(file) {
  const html = readFileSync(file, "utf8");
  const findings = [];
  for (const block of cssOf(html)) {
    const css = stripComments(block.css);
    let m;
    LAYOUT.lastIndex = 0;
    while ((m = LAYOUT.exec(css))) {
      const prop = m[1].toLowerCase();
      const value = m[2];
      // a calc() or a var() is somebody's deliberate arithmetic; so is a
      // percentage, a viewport unit or auto
      if (/calc\(|var\(|%|vw|vh|auto/.test(value)) continue;
      for (const px of value.matchAll(/(-?\d+(?:\.\d+)?)px/g)) {
        const n = Math.abs(parseFloat(px[1]));
        if (n === 0 || FINE.has(n)) continue;
        if (Number.isInteger(n) && n % STEP === 0) continue;
        const upto = html.slice(0, block.at + 7 + m.index);
        findings.push({
          line: upto.split("\n").length,
          prop,
          value: px[0],
          near: Math.round(n / STEP) * STEP,
          snippet: (m[0].trim().slice(0, 72)),
        });
      }
    }
  }
  return findings;
}

/*
  CHANGED LINES BY DEFAULT, and that is deliberate. The first full run of this
  on load-planning-fuel.html found 1,242 values off the scale: the file is a
  year of work laid down before anything was checking, and sweeping all of it
  at once would rewrite screens that are already signed off, to fix a rhythm
  nobody has complained about on most of them. A gate that reports 1,242
  things is a gate nobody reads — tokens.mjs in the design system says the
  same in its own header, and it is right.

  So this gates NEW work: whatever the working tree has changed against a
  given ref. The backlog is real and stays visible with --all, to be swept
  deliberately rather than in the middle of something else.
*/
function changedLines(file, ref) {
  try {
    const out = execSync(`git diff -U0 ${ref} -- ${file}`, { encoding: "utf8" });
    const live = new Set();
    for (const m of out.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))?/gm)) {
      const from = +m[1], n = m[2] === undefined ? 1 : +m[2];
      for (let i = 0; i < n; i++) live.add(from + i);
    }
    return live;
  } catch {
    return null;                       // not a repo, or the ref is unknown
  }
}

const args = process.argv.slice(2);
const all = args.includes("--all");
const refAt = args.indexOf("--since");
const ref = refAt >= 0 ? args[refAt + 1] : "HEAD";
const files = args.filter((a, i) =>
  !a.startsWith("--") && !(refAt >= 0 && i === refAt + 1));

const targets = files.length ? files
  : ["prototypes/load-planning-fuel.html",
     "prototypes/load-planning-lubes.html"];

let total = 0, hidden = 0;
for (const f of targets) {
  if (!existsSync(f)) { console.log(`skip ${f} — not here`); continue; }
  let found = check(f);
  const whole = found.length;
  if (!all) {
    const live = changedLines(f, ref);
    if (live) found = found.filter((x) => live.has(x.line));
    hidden += whole - found.length;
  }
  total += found.length;
  console.log(`\n${basename(f)} — ${found.length} off the 4px scale` +
    (all ? "" : ` in what changed since ${ref}` +
      (whole - found.length ? ` (${whole - found.length} older, --all to see)` : "")));
  for (const x of found.slice(0, 60))
    console.log(`  ${String(x.line).padStart(6)}  ${x.prop}: ${x.value}` +
                `  → ${x.near}px   ${x.snippet}`);
  if (found.length > 60) console.log(`  … and ${found.length - 60} more`);
}
console.log(`\n${total} finding${total === 1 ? "" : "s"}` +
  (hidden ? ` · ${hidden} older ones held back` : ""));
process.exit(0);
