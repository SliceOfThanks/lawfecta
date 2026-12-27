#!/usr/bin/env node
// Builds the DELA plan and pricing widgets for Brilliant Directories from config/decisions.json.
// Brief: docs/briefs/step-pricing-widgets.md
//
//   node tools/build_plan_widgets.mjs           write widgets/pricing/*.html
//   node tools/build_plan_widgets.mjs --check   fail if the committed widgets differ from what the tool builds
//
// Only Confirmed (status C) numbers are shown. Prices are never typed here; they come from the decisions file.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const OUT_DIR = join(ROOT, "widgets", "pricing");
export const DEFAULT_LINK = "/join";

export function loadDecisions() {
  return JSON.parse(readFileSync(join(ROOT, "config", "decisions.json"), "utf8"));
}

function item(d, key) {
  for (const s of d.sections) for (const i of s.items || []) if (i.key === key) return i;
  throw new Error("decisions.json has no item " + key);
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function money(cents) {
  if (!Number.isInteger(cents)) throw new Error("money must be whole cents: " + cents);
  const whole = cents % 100 === 0;
  return "$" + (whole ? String(cents / 100) : (cents / 100).toFixed(2));
}

function pct(bps) {
  return String(bps / 100) + "%";
}

function yearlyCents(d, monthly) {
  if (d.plans.annual.value !== "ten_times_monthly") throw new Error("unknown annual rule " + d.plans.annual.value);
  return monthly * 10;
}

// The three audiences. Agency uses the freelancer plans (Stacey 2026-12-01), in agency wording.
const ROLES = {
  attorney: {
    key: "att", side: "attorney", tab: "Attorneys", title: "Plans for attorneys",
    intro: "Delegate back office and legal support work to vetted freelancers. Pick the plan that fits your practice.",
    feature: "business", badge: "For firms",
    names: { free: "Free", plus: "Plus", pro: "Pro", business: "Business" },
    blurbs: {
      free: "Try Dela AI and post your first Flex Gig.",
      plus: "For solo attorneys who delegate often.",
      pro: "For busy practices with steady delegation.",
      business: "For firms with a team.",
    },
    labels: { "att.team_seats": "Team seats included" },
  },
  freelancer: {
    key: "fl", side: "freelancer", tab: "Freelancers", title: "Plans for freelancers",
    intro: "Find attorney clients, send proposals and get paid through Dela AI. Pick the plan that fits your business.",
    feature: "pro", badge: "Popular choice",
    names: { free: "Free", plus: "Plus", pro: "Pro", business: "Business" },
    blurbs: {
      free: "Get started and send your first proposals.",
      plus: "For freelancers building a client base.",
      pro: "For full-time freelancers.",
      business: "For freelancers who run a team.",
    },
    labels: { "fl.team_seats": "Team seats included" },
  },
  agency: {
    key: "ag", side: "freelancer", tab: "Agencies", title: "Plans for agencies",
    intro: "Run your legal support agency on Dela AI: win attorney clients, share the work with your team and get paid in one place.",
    feature: "business", badge: "For agencies",
    names: { free: "Free", plus: "Plus", pro: "Pro", business: "Business (agency)" },
    blurbs: {
      free: "Set up your agency profile and start sending proposals.",
      plus: "For a growing agency winning its first clients.",
      pro: "For an established agency with steady work.",
      business: "For agencies with a team. Built for agency owners.",
    },
    labels: { "fl.team_seats": "Agency team seats included" },
  },
};

// Hard rule (Stacey 2026-12-01, changed 2026-12-24): the platform fee is 5% on every plan, for attorneys, freelancers
// and agencies, except a freelancer or agency on Free, who pays the Free plan's fee (7.5%) and needs no subscription
// to be hired. The numbers come from the fee settings, never from a plan. Only a custom plan Stacey creates may
// differ, and custom plans are not shown in these widgets. A plan with any other fee stops the build.
export function planFee(d, side, tier) {
  const paid = item(d, side === "attorney" ? "fee.client_bps" : "fee.freelancer_bps").value;
  const v = side === "freelancer" && tier === "free" ? item(d, "fee.freelancer_free_bps").value : paid;
  if (v < paid) throw new Error(`The platform fee on Free (${pct(v)}) is below the paid plans' fee (${pct(paid)}). Free never pays a lower platform fee.`);
  if (d.plans[side].fee_bps[tier] !== v) {
    throw new Error(`The platform fee is ${pct(v)} on the ${side} ${tier} plan, but config/decisions.json lists ${pct(d.plans[side].fee_bps[tier])}. No standard plan lowers the platform fee.`);
  }
  return v;
}
// The fee of the paid plans of a side (every attorney plan; Plus, Pro and Business for freelancers), with every tier checked
export function oneFee(d, side) {
  for (const t of d.plans.tiers) planFee(d, side, t);
  return item(d, side === "attorney" ? "fee.client_bps" : "fee.freelancer_bps").value;
}
// One sentence for the notes and the handoff: the fee on each side's plans
function feeSentence(d, side) {
  const paid = oneFee(d, side), free = planFee(d, side, "free");
  return free === paid ? `The platform fee is ${pct(paid)} on every plan.`
    : `The platform fee is ${pct(free)} on the Free plan and ${pct(paid)} on Plus, Pro and Business. You do not need a subscription to be hired.`;
}

function featureRows(d, role, tier) {
  const rows = [["Platform fee (your side)", pct(planFee(d, role.side, tier))]];
  for (const l of d.limits) {
    if (l.status !== "C") continue;
    if (l.side !== role.side && l.side !== "both") continue;
    const v = l.values[tier];
    let shown;
    if (v === null) shown = "No cap";
    else if (v === true) shown = "Included";
    else if (v === false) continue;
    else shown = String(v) + (l.period === "month" && !l.label.includes("per month") ? " a month" : "");
    rows.push([role.labels[l.key] || l.label.replace(/ \(OpenAI or Claude\)$/, ""), shown]);
  }
  return rows;
}

function css(id) {
  const r = "#" + id;
  return `<style>
${r}{--dp-navy:#1d2030;--dp-burg:#8b2146;--dp-hot:#d23b62;--dp-blue:#0d83dd;--dp-pink:#fbeef2;--dp-ink:#1f2a37;--dp-muted:#5b6474;--dp-line:#e6e1e6;font-family:Inter,Arial,Helvetica,sans-serif;color:var(--dp-ink);max-width:1180px;margin:0 auto;padding:0 16px;box-sizing:border-box;line-height:1.45}
${r} *{box-sizing:border-box}
${r} .dp-hero{background:linear-gradient(120deg,var(--dp-navy),var(--dp-burg));color:#fff;border-radius:20px;padding:36px 24px 28px;text-align:center;margin:0 0 24px}
${r} .dp-hero h2{margin:0 0 8px;font-size:30px;line-height:1.2;color:#fff;font-weight:800}
${r} .dp-hero p{margin:0 auto;max-width:640px;font-size:16px;color:#f3e6ec}
${r} .dp-switches{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-top:20px}
${r} .dp-seg{display:inline-flex;background:rgba(255,255,255,.14);border-radius:999px;padding:4px;flex-wrap:wrap;justify-content:center}
${r} .dp-seg button{appearance:none;border:0;background:transparent;color:#fff;font:inherit;font-weight:600;font-size:14px;padding:8px 16px;border-radius:999px;cursor:pointer}
${r} .dp-seg button[aria-pressed="true"]{background:#fff;color:var(--dp-burg)}
${r} .dp-seg button:focus-visible{outline:3px solid #ffd2de;outline-offset:2px}
${r} .dp-save{display:inline-block;margin-left:6px;font-size:11px;font-weight:700;background:var(--dp-hot);color:#fff;border-radius:999px;padding:2px 7px;vertical-align:middle}
${r} .dp-role{display:none}
${r} .dp-role.dp-on{display:block}
${r} .dp-role h3{text-align:center;margin:0 0 6px;font-size:22px;color:var(--dp-navy)}
${r} .dp-role .dp-intro{text-align:center;margin:0 auto 18px;max-width:640px;color:var(--dp-muted)}
${r} .dp-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
${r} .dp-card{position:relative;background:#fff;border:1px solid var(--dp-line);border-radius:16px;padding:22px 18px 18px;display:flex;flex-direction:column}
${r} .dp-card.dp-feat{border:2px solid var(--dp-hot);box-shadow:0 10px 28px rgba(139,33,70,.14)}
${r} .dp-badge{position:absolute;top:-12px;left:50%;transform:translateX(-50%);background:linear-gradient(90deg,var(--dp-burg),var(--dp-hot));color:#fff;font-size:12px;font-weight:700;padding:4px 12px;border-radius:999px;white-space:nowrap}
${r} .dp-name{margin:0;font-size:19px;font-weight:800;color:var(--dp-navy)}
${r} .dp-blurb{margin:4px 0 14px;font-size:14px;color:var(--dp-muted);min-height:40px}
${r} .dp-price{margin:0;font-size:34px;font-weight:800;color:var(--dp-navy);line-height:1.1}
${r} .dp-price small{font-size:14px;font-weight:600;color:var(--dp-muted)}
${r} .dp-y{display:none}
${r}.dp-yearly .dp-y{display:inline}
${r}.dp-yearly .dp-m{display:none}
${r} .dp-sub{margin:4px 0 16px;font-size:13px;color:var(--dp-muted);min-height:18px}
${r} .dp-btn{display:block;text-align:center;text-decoration:none;background:var(--dp-blue);color:#fff;font-weight:700;border-radius:999px;padding:11px 14px;margin:0 0 16px}
${r} .dp-btn:hover,${r} .dp-btn:focus{background:#0a6db8;color:#fff;text-decoration:none}
${r} .dp-feat .dp-btn{background:var(--dp-burg)}
${r} .dp-feat .dp-btn:hover,${r} .dp-feat .dp-btn:focus{background:#701a38}
${r} .dp-list{list-style:none;margin:0;padding:0;border-top:1px solid var(--dp-line)}
${r} .dp-list li{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--dp-line);font-size:14px}
${r} .dp-list li span:last-child{font-weight:700;color:var(--dp-navy);text-align:right;white-space:nowrap}
${r} .dp-notes{background:var(--dp-pink);border-radius:14px;padding:16px 20px;margin:22px 0 8px;font-size:14px;color:var(--dp-ink)}
${r} .dp-notes ul{margin:0;padding-left:18px}
${r} .dp-notes li{margin:4px 0}
@media (max-width:980px){${r} .dp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:600px){${r} .dp-grid{grid-template-columns:1fr;gap:22px}${r} .dp-hero h2{font-size:24px}${r} .dp-blurb{min-height:0}}
</style>`;
}

function card(d, role, tier, linkVar) {
  const p = d.plans[role.side];
  const m = p.monthly_cents[tier];
  const y = yearlyCents(d, m);
  const feat = tier === role.feature;
  const code = role.side === "attorney" ? "att_" + tier : "fl_" + tier;
  const free = m === 0;
  const rows = featureRows(d, role, tier).map(([k, v]) => `<li><span>${esc(k)}</span><span>${esc(v)}</span></li>`).join("");
  const sub = free
    ? `<span class="dp-m">No monthly charge</span><span class="dp-y">No yearly charge</span>`
    : `<span class="dp-m">or ${money(y)} a year (two months free)</span><span class="dp-y">same as ${money(Math.round(y / 12))} a month</span>`;
  return `<div class="dp-card${feat ? " dp-feat" : ""}">${feat ? `<span class="dp-badge">${esc(role.badge)}</span>` : ""}
<p class="dp-name">${esc(role.names[tier])}</p>
<p class="dp-blurb">${esc(role.blurbs[tier])}</p>
<p class="dp-price"><span class="dp-m">${money(m)}<small> / month</small></span><span class="dp-y">${money(y)}<small> / year</small></span></p>
<p class="dp-sub">${sub}</p>
<a class="dp-btn" data-plan="${code}" href="${DEFAULT_LINK}">${free ? "Join free" : "Choose " + esc(role.names[tier])}</a>
<ul class="dp-list">${rows}</ul>
</div>`;
}

function notes(d, role) {
  const floor = money(item(d, "fees.floor_cents_per_party").value);
  const seat = money(item(d, "seats.extra_monthly_cents").value);
  const trialDays = item(d, "trial.days").value;
  const trialTier = d.plans.tier_names[item(d, "trial.tier").value];
  const seats = d.limits.find((l) => l.key === (role.side === "attorney" ? "att.team_seats" : "fl.team_seats")).values.business;
  const who = role.key === "att" ? "attorney" : role.key === "ag" ? "agency" : "freelancer";
  return `<div class="dp-notes"><ul>
<li>Yearly plans cost 10 times the monthly price, so you get two months free.</li>
<li>${feeSentence(d, role.side)} It is charged on each engagement, separately for each side, with a minimum of ${floor} per side. It is charged once per engagement, not per milestone.</li>
<li>Business includes ${seats} team seats, the owner included. Extra seats are ${seat} a month each.</li>
<li>New members get a ${trialDays} day free trial of ${esc(trialTier)}.</li>
<li>Your ${who} plan is separate from any other Dela AI plan you hold. Each side has its own plan, fees and limits.</li>
<li>Do not put confidential client information in Dela AI. Members are responsible for what they enter.</li>
</ul></div>`;
}

function roleBlock(d, role, linkVar, on) {
  const cards = d.plans.tiers.map((t) => card(d, role, t, linkVar)).join("\n");
  return `<section class="dp-role${on ? " dp-on" : ""}" data-role="${role.key}" aria-label="${esc(role.title)}">
<h3>${esc(role.title)}</h3>
<p class="dp-intro">${esc(role.intro)}</p>
<div class="dp-grid">
${cards}
</div>
${notes(d, role)}
</section>`;
}

function linkBlock(varName, codes, roleWords) {
  const lines = codes.map((c, i) => `  ${c}: "${DEFAULT_LINK}"${i < codes.length - 1 ? "," : ""}`).join("\n");
  return `<!-- SIGNUP LINKS (change these): put each plan's signup page between the quotes, for example "/join" or the plan's BD checkout page.
     ${roleWords} -->
<script>
var ${varName} = {
${lines}
};
</script>`;
}

function script(id, varName, multiRole) {
  // Plain code for BD: no backslashes, no regex functions.
  return `<script>
(function () {
  var root = document.getElementById("${id}");
  if (!root || root.getAttribute("data-started")) { return; }
  root.setAttribute("data-started", "1");
  var links = window.${varName} || {};
  var btns = root.querySelectorAll("a.dp-btn");
  for (var i = 0; i < btns.length; i++) {
    var code = btns[i].getAttribute("data-plan");
    if (links[code]) { btns[i].setAttribute("href", links[code]); }
  }
  function group(name, onPick) {
    var bs = root.querySelectorAll("button[data-" + name + "]");
    for (var j = 0; j < bs.length; j++) {
      bs[j].addEventListener("click", function () {
        for (var k = 0; k < bs.length; k++) { bs[k].setAttribute("aria-pressed", bs[k] === this ? "true" : "false"); }
        onPick(this.getAttribute("data-" + name));
      });
    }
  }
  group("period", function (v) {
    if (v === "yearly") { root.classList.add("dp-yearly"); } else { root.classList.remove("dp-yearly"); }
  });${multiRole ? `
  group("show", function (v) {
    var rs = root.querySelectorAll(".dp-role");
    for (var n = 0; n < rs.length; n++) {
      if (rs[n].getAttribute("data-role") === v) { rs[n].classList.add("dp-on"); } else { rs[n].classList.remove("dp-on"); }
    }
  });` : ""}
})();
</script>`;
}

function widget(d, { name, id, varName, roles, heroTitle, heroText }) {
  const multi = roles.length > 1;
  const codes = [];
  for (const r of roles) for (const t of d.plans.tiers) {
    const c = (r.side === "attorney" ? "att_" : "fl_") + t;
    if (!codes.includes(c)) codes.push(c);
  }
  const roleWords = multi
    ? "att_ links are the attorney plans. fl_ links are the freelancer plans; the Agencies tab uses the same fl_ links."
    : roles[0].key === "ag"
      ? "Agency plans are the freelancer plans, so these are the fl_ links."
      : "One line per plan: free, plus, pro, business.";
  const roleSeg = multi
    ? `<div class="dp-seg" role="group" aria-label="Who are you">${roles.map((r, i) => `<button type="button" data-show="${r.key}" aria-pressed="${i === 0}">${esc(r.tab)}</button>`).join("")}</div>`
    : "";
  const periodSeg = `<div class="dp-seg" role="group" aria-label="Billing period"><button type="button" data-period="monthly" aria-pressed="true">Monthly</button><button type="button" data-period="yearly" aria-pressed="false">Yearly<span class="dp-save">2 months free</span></button></div>`;
  return `<!-- ${name}: Dela AI plans widget for Brilliant Directories.
     Made by tools/build_plan_widgets.mjs from config/decisions.json (sheet ${d.sheet_version}, updated ${d.updated}).
     Do not edit prices here. When a price or limit changes in the Decision Sheet, Claude makes a new copy of this widget. -->
${linkBlock(varName, codes, roleWords)}
${css(id)}
<div id="${id}">
<div class="dp-hero">
<h2>${esc(heroTitle)}</h2>
<p>${esc(heroText)}</p>
<div class="dp-switches">${roleSeg}${periodSeg}</div>
</div>
${roles.map((r, i) => roleBlock(d, r, varName, i === 0)).join("\n")}
</div>
${script(id, varName, multi)}
`;
}

export function build(d = loadDecisions()) {
  return {
    "DELA-Plans-Attorney.html": widget(d, { name: "DELA-Plans-Attorney", id: "dela-plans-att", varName: "delaPlansAttLinks", roles: [ROLES.attorney], heroTitle: "Dela AI plans for attorneys", heroText: "Simple monthly plans. Pay yearly and get two months free." }),
    "DELA-Plans-Freelancer.html": widget(d, { name: "DELA-Plans-Freelancer", id: "dela-plans-fl", varName: "delaPlansFlLinks", roles: [ROLES.freelancer], heroTitle: "Dela AI plans for freelancers", heroText: "Simple monthly plans. Pay yearly and get two months free." }),
    "DELA-Plans-Agency.html": widget(d, { name: "DELA-Plans-Agency", id: "dela-plans-ag", varName: "delaPlansAgLinks", roles: [ROLES.agency], heroTitle: "Dela AI plans for agencies", heroText: "Simple monthly plans. Pay yearly and get two months free." }),
    "DELA-Plans-All.html": widget(d, { name: "DELA-Plans-All", id: "dela-plans-all", varName: "delaPlansAllLinks", roles: [ROLES.attorney, ROLES.freelancer, ROLES.agency], heroTitle: "Dela AI plans", heroText: "Choose who you are to see your plans. Pay yearly and get two months free." }),
  };
}

export const HANDOFF = join("docs", "handoffs", "DELA-Plans-Widgets-ChatGPT-Handoff.md");

const WIDGET_INFO = [
  { file: "DELA-Plans-Attorney.html", id: "dela-plans-att", varName: "delaPlansAttLinks", shows: "The four attorney plans.", use: "An attorney page, or anywhere you talk to attorneys." },
  { file: "DELA-Plans-Freelancer.html", id: "dela-plans-fl", varName: "delaPlansFlLinks", shows: "The four freelancer plans.", use: "A freelancer page, or anywhere you talk to freelancers." },
  { file: "DELA-Plans-Agency.html", id: "dela-plans-ag", varName: "delaPlansAgLinks", shows: "The four freelancer plans in agency wording. Business is shown as Business (agency).", use: "An agency page." },
  { file: "DELA-Plans-All.html", id: "dela-plans-all", varName: "delaPlansAllLinks", shows: "All three audiences in one widget, with Attorneys, Freelancers and Agencies buttons.", use: "One main pricing page." },
];

function planLabel(d, code) {
  const [side, tier] = code.split("_");
  const who = side === "att" ? "Attorney" : "Freelancer";
  const p = d.plans[side === "att" ? "attorney" : "freelancer"];
  return `${who} ${d.plans.tier_names[tier]} (${money(p.monthly_cents[tier])} a month)`;
}

// The ChatGPT handoff document: everything ChatGPT needs to walk Stacey through setup, with the full widget code.
export function handoff(d, files) {
  const L = [];
  const priceRow = (side) => d.plans.tiers.map((t) => `${d.plans.tier_names[t]} ${money(d.plans[side].monthly_cents[t])} a month`).join(", ");
  L.push("# Dela AI plan widgets: setup handoff for ChatGPT", "");
  L.push(`Made by tools/build_plan_widgets.mjs from config/decisions.json (sheet ${d.sheet_version}, updated ${d.updated}). Do not edit this file by hand.`, "");
  L.push("## 1. Instructions for ChatGPT", "");
  L.push("You are helping Stacey, the owner of Lawfecta, add four pricing widgets to her Brilliant Directories (BD) website. Stacey is not technical. Walk her through one step at a time and wait for her to say each step is done before giving the next one.", "");
  L.push("Rules:");
  L.push("- The widget code is in section 7. Give it to Stacey exactly as written. Do not shorten, reformat or improve it.");
  L.push("- The only things to change are the signup link values described in section 3. Change nothing else.");
  L.push("- Keep the quote marks around each link and the comma at the end of each line (the last line in each list has no comma).");
  L.push("- BD widgets must not contain backslashes, full web addresses that start with http or https, or regex functions. Links must be paths that start with a slash, for example /join.");
  L.push(`- The platform fee is ${pct(oneFee(d, "attorney"))} on every attorney plan and on the paid freelancer and agency plans (Plus, Pro, Business). On the Free freelancer and agency plan it is ${pct(planFee(d, "freelancer", "free"))}. Never show any other fee, and never show a fee below ${pct(oneFee(d, "freelancer"))} for any plan.`);
  L.push("- Do not change any price, fee or limit. Prices come from Lawfecta's approved Decision Sheet. If Stacey wants a price changed, tell her to ask Claude for new copies of the widgets.");
  L.push("- Every instruction must say exactly where to click and what to type or paste.", "");
  L.push("## 2. What these widgets are", "");
  L.push("| Widget name | What it shows | Good place for it |", "|---|---|---|");
  for (const w of WIDGET_INFO) L.push(`| ${w.file.replace(".html", "")} | ${w.shows} | ${w.use} |`);
  L.push("");
  L.push("Every widget has a Monthly and Yearly switch. Yearly is 10 times the monthly price (two months free). Only approved numbers are shown.", "");
  L.push(`- Attorney plans: ${priceRow("attorney")}.`);
  L.push(`- Freelancer and agency plans: ${priceRow("freelancer")}.`);
  L.push(`- Platform fee: ${pct(oneFee(d, "attorney"))} for attorneys on every plan. For freelancers and agencies: ${pct(planFee(d, "freelancer", "free"))} on Free and ${pct(oneFee(d, "freelancer"))} on Plus, Pro and Business. A freelancer on Free does not need a subscription to be hired.`, "");
  L.push("Each plan has a button. The button goes to the signup link for that plan (section 3).", "");
  L.push("## 3. What to replace and where", "");
  L.push("Where: at the very top of each widget's code there is a block that starts with the words `SIGNUP LINKS (change these)`. Under it is a short list, one line per plan. Every link starts as `\"/join\"` (the website's join page) because the Dela AI membership plans are not set up on the website yet.", "");
  L.push("What: replace `/join` between the quotes with the signup page for that plan on www.lawfecta.co. Use only the part after the website name, starting with a slash. For example, if the signup page is www.lawfecta.co/checkout/7, the line becomes `fl_plus: \"/checkout/7\",`. If Stacey does not have a plan's signup page yet, leave that line as `\"/join\"`.", "");
  L.push("Stacey can find a plan's signup page in the BD admin where her membership plans are listed (Membership Plans). The exact link depends on how each plan is set up, so ask her to open the plan's signup page on the website, copy the address from the browser, and paste it to you. Then give her back the finished line, using only the part after the website name.", "");
  for (const w of WIDGET_INFO) {
    const body = files[w.file];
    const lines = body.split("\n").filter((l) => l.startsWith("  att_") || l.startsWith("  fl_"));
    L.push(`### ${w.file.replace(".html", "")}`, "");
    L.push(`The list is named \`${w.varName}\`.${w.file === "DELA-Plans-Agency.html" ? " Agency plans are the freelancer plans, so they use the fl_ lines." : ""}${w.file === "DELA-Plans-All.html" ? " The Agencies button uses the same fl_ lines as the Freelancers button, so one change updates both." : ""}`, "");
    L.push("| Line in the code now | Plan | Replace /join with |", "|---|---|---|");
    for (const l of lines) {
      const code = l.trim().split(":")[0];
      L.push(`| \`${l.trim()}\` | ${planLabel(d, code)} | That plan's signup page, for example /checkout/... |`);
    }
    L.push("");
  }
  L.push("Optional word changes (not needed): in the code, the big heading is inside `<h2>` near the top, the line under it is the `<p>` right after it, and each plan's short description is in a line with `class=\"dp-blurb\"`. Only the words between the tags may be changed. Do not change prices this way.", "");
  L.push("## 4. Setup steps in Brilliant Directories", "");
  L.push("Repeat these steps for each widget Stacey wants to use.", "");
  L.push("1. Go to the BD admin for www.lawfecta.co and sign in.");
  L.push("2. Click **Toolbox**, then **Widget Manager**.");
  L.push("3. Click **Create New Widget**.");
  L.push("4. In the widget name box, type the widget name exactly, for example `DELA-Plans-Attorney`.");
  L.push("5. Copy the whole code block for that widget from section 7 (from the first line `<!--` to the last line `</script>`) and paste it into the widget code box. Paste it into the widget's code area, not into a page's text editor.");
  L.push("6. In the pasted code, change the signup link lines from section 3 if Stacey has the signup pages.");
  L.push("7. Click **Save**.");
  L.push("8. Add the widget to the page where it should show, the same way Stacey places her other BD widgets on a page, and save the page.", "");
  L.push("Two or more of these widgets can be on the same page; each has its own name and its own link list.", "");
  L.push("## 5. How to check it", "");
  L.push("Open the page on a computer and on a phone, then check:");
  L.push("- In DELA-Plans-All, the Attorneys, Freelancers and Agencies buttons switch the plans.");
  L.push("- The Monthly and Yearly switch changes the prices, and each yearly price is 10 times the monthly price.");
  L.push("- Every plan button goes to the right signup page.");
  L.push("- On the phone, the plans stack one under another and nothing runs off the side of the screen.");
  L.push("- The rest of the page (menu, footer, other content) looks the same as before.", "");
  L.push("Tell Stacey to send Claude a list of anything that looks wrong, with the widget name and the page.", "");
  L.push("## 6. If something goes wrong", "");
  L.push("- The page shows code as text: the code was pasted into a page text editor. Delete it there and paste it into the widget's code box in Widget Manager instead.");
  L.push("- The buttons do nothing when clicked, or Monthly and Yearly do not switch: part of the code was lost. Delete the widget's code, paste the full code block again, and save.");
  L.push("- A button still goes to the join page: that plan's link line still says /join, or the change was not saved. Check the line in section 3 and save again.");
  L.push("- A link goes to the wrong page: check that the link starts with a slash and has no http or https and no website name.");
  L.push("- The prices look wrong: do not edit them. Ask Claude for new copies of the widgets.", "");
  L.push("## 7. The widget code", "");
  for (const w of WIDGET_INFO) {
    L.push(`### ${w.file.replace(".html", "")}`, "");
    L.push("```html", files[w.file].replace(/\n$/, ""), "```", "");
  }
  return L.join("\n");
}

export function outputs(d = loadDecisions()) {
  const files = build(d);
  const out = {};
  for (const [f, body] of Object.entries(files)) out[join("widgets", "pricing", f)] = body;
  out[HANDOFF] = handoff(d, files);
  return out;
}

function main(argv) {
  const files = outputs();
  if (argv.includes("--check")) {
    const stale = [];
    for (const [f, body] of Object.entries(files)) {
      let cur = "";
      try { cur = readFileSync(join(ROOT, f), "utf8"); } catch { /* missing */ }
      if (cur !== body) stale.push(f);
    }
    if (stale.length) {
      console.log("Plan widgets are out of date: " + stale.join(", ") + ". Run node tools/build_plan_widgets.mjs");
      return 1;
    }
    console.log("Plan widgets match config/decisions.json");
    return 0;
  }
  for (const [f, body] of Object.entries(files)) {
    mkdirSync(dirname(join(ROOT, f)), { recursive: true });
    writeFileSync(join(ROOT, f), body);
  }
  console.log("Wrote " + Object.keys(files).join(", "));
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exit(main(process.argv.slice(2)));
