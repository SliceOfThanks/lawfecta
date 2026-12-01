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
