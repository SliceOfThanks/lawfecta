// Step 13 (docs/briefs/step-13-dela-guide.md): the DELA guide on the Dashboard. The opening message and its buttons are
// built here from the member's real state (no AI, instant, free). A typed question goes to the AI, which may only
// offer one of the buttons already on screen; code checks that before anyone sees it.
import { STARTERS } from "../documents/model.ts";

export type Choice = { id: string; label: string; link?: string; starter?: string; gig?: string };
export type GuideState = { step: string; side: "attorney" | "freelancer"; facts: Record<string, any> };

const q = (s: unknown) => "“" + String(s ?? "").slice(0, 120) + "”";
const n = (x: unknown) => Number(x) || 0;
const plural = (k: number, one: string, many: string) => k + " " + (k === 1 ? one : many);

// Tasks that are good to hand to a freelancer first (low risk, clear steps), in order of how often firms delegate them
const DELEGABLE = ["doc-review", "int-inquiry", "eng-onboard", "mat-open", "eng-letter", "cls-close", "bil-invoice", "adm-hire"];

// Tasks that fit a practice best come first (MVP 2026-11-09: onboard from what DELA learned about the firm)
const BY_PRACTICE: Array<[RegExp, string[]]> = [
  [/family|divorce|custody/i, ["int-inquiry", "doc-review", "eng-onboard"]],
  [/estate|probate|trust|elder/i, ["eng-onboard", "eng-letter", "doc-review"]],
  [/injury|accident|malpractice/i, ["int-inquiry", "mat-open", "doc-review"]],
  [/immigration/i, ["eng-onboard", "doc-review", "int-inquiry"]],
  [/litigation|civil|commercial|employment/i, ["doc-review", "mat-open", "int-inquiry"]],
  [/real estate|business|corporate|contract/i, ["doc-review", "eng-letter", "bil-invoice"]],
  [/criminal|defense|traffic/i, ["int-inquiry", "eng-onboard", "mat-open"]],
  [/bankruptcy|debt/i, ["int-inquiry", "doc-review", "bil-invoice"]],
];
export function practiceOrder(areas: string[] = []): string[] {
  const out: string[] = [];
  for (const a of areas) for (const [re, ids] of BY_PRACTICE) if (re.test(String(a))) for (const id of ids) if (!out.includes(id)) out.push(id);
  for (const id of DELEGABLE) if (!out.includes(id)) out.push(id);
  return out;
}

// Three suggestions, the firm's practice first, skipping the parts of the practice the firm already documented
// Step 96b-2: tasks the firm's tools make easy to hand over (a billing tool: the invoices; e-signature: the engagement
// letter; an intake or scheduling tool: new inquiries; practice management: opening the matter)
const BY_TOOL: Array<[RegExp, string]> = [
  [/^(lawpay|quickbooks|cosmolex)$/i, "bil-invoice"], [/^(docusign|adobe acrobat)$/i, "eng-letter"], [/^(lawmatics|calendly)$/i, "int-inquiry"],
  [/^(clio|mycase|practicepanther|smokeball|filevine|rocket matter|caret legal|litify|abacus)$/i, "mat-open"],
];
export function toolOrder(tools: string[] = []): string[] {
  const out: string[] = [];
  for (const t of tools) for (const [re, id] of BY_TOOL) if (re.test(String(t).trim()) && !out.includes(id)) out.push(id);
  return out;
}
export function pickStarters(lifecycles: string[] = [], limit = 3, areas: string[] = [], tools: string[] = []): Array<{ id: string; title: string }> {
  const have = new Set(lifecycles);
  // The practice's first task stays first; then what the firm's tools make easy; then the rest
  const prac = practiceOrder(areas), byTool = toolOrder(tools);
  const order = byTool.length ? [...new Set([...prac.slice(0, 1), ...byTool, ...prac])] : prac;
  const all = order.map((id) => STARTERS.find((s) => s.id === id)).filter((s): s is NonNullable<typeof s> => !!s && !s.high_risk);
  const fresh = all.filter((s) => !have.has(s.lifecycle));
  return (fresh.length >= limit ? fresh : [...fresh, ...all.filter((s) => !fresh.includes(s))]).slice(0, limit).map((s) => ({ id: s.id, title: s.title }));
}

const FIELD_WORDS: Record<string, string> = {
  first_name: "your first name", last_name: "your last name", headline: "a headline", summary: "a short summary", practice_areas: "practice areas",
  skills: "skills", software: "the software you use", timezone: "your time zone", capacity_hours_week: "hours you can take on each week", rate: "your rate",
  states_excluded: "states you do not work in", experience_years: "years of experience", photo: "a photo", everything: "your profile",
  services: "at least one service", states_served: "the states you serve",
};
export const fieldWords = (k: string) => FIELD_WORDS[k] ?? k.replaceAll("_", " ");
const listWords = (xs: string[]) => xs.length <= 1 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1];

export function guideMessage(s: GuideState): { text: string; choices: Choice[] } {
  const f = s.facts ?? {};
  if (s.side === "attorney") {
    const og = f.open_gig ?? {}, dg = f.draft_gig ?? {}, dp = f.draft_playbook ?? {}, ap = f.approved_playbook ?? {}, dl = f.delegation ?? {};
    const areas = (Array.isArray(f.practice_areas) ? f.practice_areas : []).map(String).filter(Boolean);
    const tasks = (lim: number) => pickStarters(f.lifecycles ?? [], lim, areas).map((t) => ({ id: "start_playbook", label: "Draft: " + t.title, starter: t.id }));
    const practice = areas.length ? "Based on your " + listWords(areas.slice(0, 2).map((a) => a.toLowerCase())) + " practice, these" : "These";
    switch (s.step) {
      case "firm":
        return { text: "Welcome to Dela AI. First, tell Dela AI about your firm in a sentence or two: your practice areas, the states you work in and the systems you use. Dela AI uses it in every document and to pick the tasks worth handing off.",
          choices: [{ id: "firm", label: "Tell Dela AI about my firm" }] };
      case "review_proposals":
        // With one proposal there is nothing to compare (review 2026-11-17, item 4)
        return n(og.proposals) === 1
          ? { text: "1 proposal arrived for " + q(og.title) + ". Review it and decide whether to hire.",
            choices: [{ id: "open_gig", label: "Review the proposal", link: `/dela?tab=projects&gig=${og.id}&view=proposals` }] }
          : { text: plural(n(og.proposals), "proposal", "proposals") + " arrived for " + q(og.title) + ". Compare them side by side and choose one.",
            choices: [{ id: "open_gig", label: "Compare the proposals", link: `/dela?tab=projects&gig=${og.id}&view=proposals` }] };
      case "invite":
        return { text: "Your gig " + q(og.title) + " is live, and " + plural(n(og.matches), "freelancer fits", "freelancers fit") + " it. Invite the best ones. Invited freelancers usually answer first.",
          choices: [{ id: "open_gig", label: "See who fits", link: `/dela?tab=projects&gig=${og.id}&view=matches` }] };
      case "post_gig":
        return { text: "Your gig " + q(dg.title) + " is ready. Check the budget and the dates, then post it. Freelancers who fit are told right away.",
          choices: [{ id: "open_gig", label: "Review and post the gig", link: `/dela?tab=projects&gig=${dg.id}` }] };
      case "verify": {
        // Fix (final test dry run, 2026-12-01): the days come from verify.target_business_days (f.check_days), and a
        // license already sent is with the Team: the card says so and does not ask for it again
        const days = n(f.check_days) > 0 ? plural(n(f.check_days), "business day", "business days") : "a few business days";
        if (f.license_sent) return { text: "Your gig " + q(dg.title) + " is ready, and your license is with the Lawfecta Team. They usually answer within " + days + ". Once it is verified the gig can go live; if you already clicked \"Post the gig\", Dela AI posts it by itself.",
          choices: [{ id: "open_gig", label: "Look at the gig", link: `/dela?tab=projects&gig=${dg.id}` }] };
        return { text: "Your gig " + q(dg.title) + " is ready. Posting needs your bar license checked first. The Lawfecta Team usually answers within " + days + ".",
          choices: [{ id: "open_tab", label: "Add my license", link: "/dela?tab=home&next=license&side=attorney" }, { id: "open_gig", label: "Look at the gig", link: `/dela?tab=projects&gig=${dg.id}` }] };
      }
      case "continue_delegation":
        return { text: "You are part way through handing off " + q(dl.title) + " (step " + n(dl.stage) + " of 5). Pick up where you left off and Dela AI writes the gig with you.",
          choices: [{ id: "open_playbook", label: "Continue handing it off", link: `/dela?tab=library&pb=${dl.playbook_id}` }] };
      case "delegate":
        return { text: q(ap.title) + " is approved. Dela AI can find the steps a freelancer can take over, then write the gig for you.",
          choices: [{ id: "open_playbook", label: "Find steps to hand off", link: `/dela?tab=library&pb=${ap.id}` }] };
      case "approve_playbook":
        return { text: "Your playbook " + q(dp.title) + " is drafted. Read it, fix anything that is off, and approve it. Then Dela AI marks the steps a freelancer can do.",
          choices: [{ id: "open_playbook", label: "Open " + q(dp.title), link: `/dela?tab=library&pb=${dp.id}` }] };
      case "next_task":
        return { text: "Nice work. Want to hand off another task? These are good next ones.", choices: [...tasks(2), { id: "describe_task", label: "Something else" }] };
      default:
        return { text: "Let's take one task off your desk. " + practice + " are good to hand off first. Pick one and Dela AI drafts the playbook in a few minutes. You approve it, then Dela AI writes a gig so a freelancer can do the work.",
          choices: [...tasks(3), { id: "describe_task", label: "Something else" }] };
    }
  }
  const missing = (Array.isArray(f.missing) ? f.missing : []).map(String).filter(Boolean).slice(0, 3).map(fieldWords);
  switch (s.step) {
    case "restricted":
      return { text: "Your freelancer account is on hold, so attorneys cannot see you right now. The Lawfecta Team will email you; you can also ask them from the Inbox.", choices: [] };
    case "profile":
      return { text: "Attorneys only see complete profiles. You still need " + (missing.length ? listWords(missing) : "a few details") + ". Dela AI can draft what is missing from what you tell it.",
        choices: [{ id: "open_tab", label: "Finish my profile", link: "/dela?tab=profile" }] };
    case "agency_profile": {
      const am = ((f.agency ?? {}).missing ?? []).map(String).slice(0, 3).map(fieldWords);
      return { text: "Attorneys who hire an agency read the agency profile first. Yours still needs " + (am.length ? listWords(am) : "a few details") + ". Dela AI can draft it from a few lines about your agency.",
        choices: [{ id: "open_tab", label: "Build my agency profile", link: "/dela?tab=agency" }] };
    }
    case "verify_linkedin":
      return { text: "One step before you show up in matches: the LinkedIn check. It takes about a minute.", choices: [{ id: "open_tab", label: "Do the LinkedIn check", link: "/dela?tab=profile" }] };
    case "availability":
      return { text: "Confirm you are taking new work so attorneys can match you. It takes one click and keeps you in matches.",
        choices: [{ id: "open_tab", label: "Confirm my availability", link: "/dela?tab=profile" }] };
    case "invitations":
      return { text: plural(n(f.invitations), "attorney invited", "attorneys invited") + " you to a gig. Answer soon; an invited proposal does not use your monthly allowance.",
        choices: [{ id: "open_tab", label: "See my invitations", link: "/dela?tab=work" }] };
    case "new_gigs": {
      const gigs = (Array.isArray(f.new_gigs) ? f.new_gigs : []) as Array<Record<string, any>>;
      const lines = gigs.map((g) => q(g.title) + ": " + (g.reasons ?? []).slice(0, 3).join("; ")).join(". ");
      return { text: plural(gigs.length, "new gig fits", "new gigs fit") + " you. " + lines + ".",
        choices: gigs.flatMap((g) => [{ id: "open_gig", label: "See " + q(g.title), link: `/dela?tab=work&gig=${g.id}`, gig: String(g.id) }, { id: "not_for_me", label: "Not for me", gig: String(g.id) }]) };
    }
    case "first_proposal":
      return { text: plural(n(f.matches), "gig fits", "gigs fit") + " you. Send your first proposal; Dela AI can draft it with you from your profile.",
        choices: [{ id: "open_tab", label: "See the gigs", link: "/dela?tab=work" }] };
    case "verify_waiting":
      return { text: "Your LinkedIn check is with the Lawfecta Team. Meanwhile, make your profile stronger so you rank higher when it clears.",
        choices: [{ id: "open_tab", label: "Improve my profile", link: "/dela?tab=profile" }] };
    default:
      return { text: "You are set. Teach Dela AI about your work so your proposals sound like you. New gigs that fit you will show up right here.",
        choices: [{ id: "open_tab", label: "Teach Dela AI about my work", link: "/dela?tab=ai" }, { id: "open_tab", label: "See open gigs", link: "/dela?tab=work" }] };
  }
}

// ---------- A typed question ----------
export const GUIDE_SYSTEM = "You are the Dela AI guide inside Lawfecta, a marketplace where attorneys hand the back-office work of a law firm to vetted freelancers " +
  "(paralegals, legal assistants, bookkeepers, marketers, IT, HR and operations specialists). Answer the member's question in two to four short, plain sentences. Help them take the next step on Lawfecta. " +
  "Never give legal advice, never invent features, prices or rules, and never ask for client details or sensitive data. If a question needs a person, say the " +
  "Lawfecta Team can help from the Inbox. You may suggest one of the buttons listed as available, by its number, or none. " +
  "Answer only with JSON: {\"text\":\"...\",\"button\":number or null}.";

export function guidePrompt(s: GuideState, m: { text: string; choices: Choice[] }, question: string): string {
  return [
    "Member side: " + s.side,
    "Their next step: " + s.step,
    "What the guide just told them: " + m.text,
    "Buttons available: " + (m.choices.length ? m.choices.map((c, i) => (i + 1) + ". " + c.label).join("; ") : "none"),
    "Their question: " + question.replace(/\s+/g, " ").trim().slice(0, 1000),
  ].join("\n");
}

// Code decides what reaches the screen: plain text without ruling words, and only a button that was on offer
const RULING = /\b(legal advice|you must|liable|liability|breach of contract|lawsuit|sue)\b/i;
export function readGuideReply(j: Record<string, any> | null, choices: Choice[]): { text: string; choice: Choice | null } | null {
  if (!j) return null;
  const text = String(j.text ?? "").replace(/\s+/g, " ").trim().slice(0, 800);
  if (!text || RULING.test(text)) return null;
  const k = Math.round(Number(j.button));
  const choice = Number.isFinite(k) && k >= 1 && k <= choices.length ? choices[k - 1] : null;
  return { text, choice };
}
