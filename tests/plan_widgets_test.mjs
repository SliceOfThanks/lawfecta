// Tests for tools/build_plan_widgets.mjs (docs/briefs/step-pricing-widgets.md).
// node --test tests/plan_widgets_test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { build, handoff, loadDecisions, OUT_DIR, HANDOFF } from "../tools/build_plan_widgets.mjs";

const d = loadDecisions();
const files = build(d);
const dollars = (c) => "$" + (c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2));

test("committed widgets match config/decisions.json", () => {
  for (const [f, body] of Object.entries(files)) {
    assert.equal(readFileSync(join(OUT_DIR, f), "utf8"), body, f + " is out of date; run node tools/build_plan_widgets.mjs");
  }
});

test("BD widget rules: no backslash, no web addresses, no regex calls, no shortcodes", () => {
  for (const [f, body] of Object.entries(files)) {
    assert.ok(!body.includes(String.fromCharCode(92)), f + " has a backslash");
    assert.ok(!body.includes("http://") && !body.includes("https://"), f + " has a web address");
    assert.ok(!body.includes("RegExp") && !body.includes(".match(") && !body.includes(".replace("), f + " uses regex");
    assert.ok(!body.toLowerCase().includes("[widget="), f + " has a widget shortcode");
  }
});

test("every Confirmed price and its yearly price appear in the right widgets", () => {
  const sides = { "DELA-Plans-Attorney.html": ["attorney"], "DELA-Plans-Freelancer.html": ["freelancer"], "DELA-Plans-Agency.html": ["freelancer"], "DELA-Plans-All.html": ["attorney", "freelancer"] };
  for (const [f, list] of Object.entries(sides)) {
    for (const side of list) {
      for (const t of d.plans.tiers) {
        const m = d.plans[side].monthly_cents[t];
        assert.ok(files[f].includes(dollars(m) + "<small> / month"), f + " misses " + side + " " + t + " monthly");
        assert.ok(files[f].includes(dollars(m * 10) + "<small> / year"), f + " misses " + side + " " + t + " yearly");
      }
    }
  }
  assert.ok(!files["DELA-Plans-Attorney.html"].includes(dollars(d.plans.freelancer.monthly_cents.plus) + "<small> / month"), "attorney widget shows a freelancer price");
});

test("only Confirmed limits are shown", () => {
  for (const l of d.limits) {
    if (l.status === "C") continue;
    for (const [f, body] of Object.entries(files)) assert.ok(!body.includes(l.label), f + " shows Open limit " + l.label);
  }
});

test("every plan has a signup link slot and a button", () => {
  const codes = (side) => d.plans.tiers.map((t) => side + "_" + t);
  const want = { "DELA-Plans-Attorney.html": codes("att"), "DELA-Plans-Freelancer.html": codes("fl"), "DELA-Plans-Agency.html": codes("fl"), "DELA-Plans-All.html": [...codes("att"), ...codes("fl")] };
  for (const [f, list] of Object.entries(want)) {
    for (const c of list) {
      assert.ok(files[f].includes("  " + c + ": \"/join\""), f + " has no link line for " + c);
      assert.ok(files[f].includes("data-plan=\"" + c + "\""), f + " has no button for " + c);
    }
  }
});

test("each widget has its own id and link list so two can share a page", () => {
  const ids = Object.values(files).map((b) => b.split("<div id=\"")[1].split("\"")[0]);
  assert.equal(new Set(ids).size, ids.length);
});

test("ChatGPT handoff document is current and holds every widget and link line", () => {
  const doc = handoff(d, files);
  assert.equal(readFileSync(join(OUT_DIR, "..", "..", HANDOFF), "utf8"), doc, "handoff is out of date; run node tools/build_plan_widgets.mjs");
  assert.ok(!doc.includes(String.fromCharCode(8212)), "no em dashes in what Stacey reads");
  for (const [f, body] of Object.entries(files)) {
    assert.ok(doc.includes(body.trimEnd()), "handoff misses the full code of " + f);
    for (const line of body.split("\n").filter((l) => l.startsWith("  att_") || l.startsWith("  fl_"))) {
      assert.ok(doc.includes("| `" + line.trim() + "` |"), "handoff misses link line " + line.trim() + " for " + f);
    }
  }
});

// Fix (Stacey 2026-12-01): the platform fee is 5% on every plan, for attorneys, freelancers and agencies. No plan lowers it.
// Step 153 (Stacey 2026-12-24): a freelancer or agency on Free pays the Free plan's fee (7.5%); nothing else changes.
test("every widget shows the one platform fee and no other percent", () => {
  const val = (k) => d.sections.flatMap((s) => s.items).find((i) => i.key === k).value;
  const one = { attorney: val("fee.client_bps"), freelancer: val("fee.freelancer_bps"), free: val("fee.freelancer_free_bps") };
  assert.ok(one.free > one.freelancer, "Free must pay more than the paid plans");
  for (const f of ["DELA-Plans-Freelancer.html", "DELA-Plans-Agency.html"]) {
    const shown = [...files[f].matchAll(/Platform fee[^<]*<\/span><span>([0-9.]+)%/g)].map((m) => Number(m[1]) * 100);
    assert.deepEqual(shown, [one.free, one.freelancer, one.freelancer, one.freelancer], f + " must show the Free fee on Free only");
  }
  const attShown = [...files["DELA-Plans-Attorney.html"].matchAll(/Platform fee[^<]*<\/span><span>([0-9.]+)%/g)].map((m) => Number(m[1]) * 100);
  assert.deepEqual(attShown, [one.attorney, one.attorney, one.attorney, one.attorney], "attorney plans all show the client fee");
  const onDisk = Object.keys(files).map((f) => [f + " (committed)", readFileSync(join(OUT_DIR, f), "utf8")]);
  for (const [f, body] of [...Object.entries(files), ...onDisk]) {
    const shown = [...body.matchAll(/Platform fee[^<]*<\/span><span>([0-9.]+)%/g)].map((m) => Number(m[1]) * 100);
    assert.ok(shown.length >= 4, f + " shows no platform fee");
    for (const bps of shown) assert.ok(bps === one.attorney || bps === one.freelancer || bps === one.free, f + " shows a platform fee of " + bps / 100 + "%");
  }
  for (const doc of [handoff(d, files), readFileSync(join(OUT_DIR, "..", "..", HANDOFF), "utf8")]) for (const bad of ["4% fee", "3.5% fee", "3% fee", ">4%<", ">3.5%<", ">3%<"]) assert.ok(!doc.includes(bad), "handoff shows " + bad);
});

test("the builder refuses a plan whose fee differs from the one platform fee", () => {
  const bad = JSON.parse(JSON.stringify(d));
  bad.plans.freelancer.fee_bps.pro = 350;
  assert.throws(() => build(bad), /platform fee/i);
  const bad2 = JSON.parse(JSON.stringify(d));
  bad2.plans.attorney.fee_bps.business = 300;
  assert.throws(() => build(bad2), /platform fee/i);
  // Step 153: Free must list the Free plan's fee, and that fee is never below the paid plans' fee
  const bad3 = JSON.parse(JSON.stringify(d));
  bad3.plans.freelancer.fee_bps.free = 500;
  assert.throws(() => build(bad3), /platform fee/i);
  const bad4 = JSON.parse(JSON.stringify(d));
  bad4.sections.flatMap((s) => s.items).find((i) => i.key === "fee.freelancer_free_bps").value = 400;
  bad4.plans.freelancer.fee_bps.free = 400;
  assert.throws(() => build(bad4), /platform fee/i);
});
