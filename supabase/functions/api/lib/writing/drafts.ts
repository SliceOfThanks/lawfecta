// Step 108 (docs/briefs/step-108-freelancer-ai-in-place.md): writing help where a freelancer works. DELA drafts a whole
// proposal from the gig and the freelancer's own profile, and a community article from the freelancer's own points.
// DELA's AI only suggests; code checks every answer before the member sees it: known boxes only, no price, no blanks
// to fill in, no contact details. Nothing here saves, sends or publishes.
import { plainText } from "../ai/text.ts";
import { hasPlaceholder } from "../helpers/model.ts";
import { stripContact } from "../profiles/contact.ts";

export const PROPOSAL_DRAFT_SYSTEM = `You help a freelancer on Lawfecta (legal support or other back-office work for law firms) write a proposal for one gig.
Use only facts from the gig, the freelancer's own profile and the freelancer's notes. Never invent a qualification, license, employer, number, review or result, and never name a tool, software, platform or workflow the profile does not list. Write only what speaks for the freelancer on this gig. Never point out a gap, a weakness or experience they do not have, and never compare their background unfavourably with the gig: when the profile has little that fits, keep the qualifications to the few true lines that do fit and put what is missing in "questions", as something for the freelancer to add.
Never state or hint a price, a rate, a fee, a discount or a number of days: the freelancer sets those. Never put a placeholder such as [date] or <name> in a box: when a fact is missing, leave that box empty and ask for it in "questions".
Write in the first person, in plain words, with no hype, no client names and no contact details. Keep everything on Lawfecta: never suggest email, phone, another website or payment outside it. Never give legal advice.
Answer only with JSON: {"included": "a short list, one item per line, of what the work includes, from the gig's steps", "excluded": "one to three lines of what the work leaves out, so the attorney compares complete proposals", "schedule": "one line on the order of the work, with no dates and no number of days", "qualifications": "3 to 6 short lines that connect their real experience, skills and tools to this gig", "message": "one or two friendly sentences to the attorney", "questions": ["up to 2 questions the freelancer should answer or ask, or none"]}.`;

export const ARTICLE_SYSTEM = `You help a freelancer on Lawfecta (legal support or other back-office work for law firms) draft a community article that shows attorneys what they know.
Use only the topic and the points the freelancer gives, and their own profile for who they are. Never invent a fact, statistic, study, quote, case, court rule, client story, employer or result. Never name a tool the points or the profile do not name.
Write about how the work is done: process, tools, habits, checklists, mistakes to avoid. Never say what the law is or what a reader should do in a legal matter, and never give legal advice.
No client names or client details, no contact details, no prices, no promise of results, no hype. Never put a placeholder such as [date] or <name> in the text: when something is missing, leave it out and ask for it in "questions".
Write in the first person, in plain words: a short opening, three to five short sections with a plain heading each (a heading is a line that starts with "## "), short paragraphs or lists (a list line starts with "- "), and a two sentence close. 350 to 600 words.
Answer only with JSON: {"title": "a clear title of at most 12 words", "body": "the article", "questions": ["up to 3 facts that would make it stronger, or none"]}.`;

// A sentence that names an amount of money or a length of time (in digits or in words) is taken out of a proposal draft: price and time are the
// freelancer's own decision, typed in their own boxes
const NUM = "(?:\\d[\\d,.]*|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|fifteen|twenty|thirty|forty|fifty|sixty|ninety|hundred|thousand|few|several|couple of)";
const MONEY = new RegExp("(\\$\\s?\\d|\\b" + NUM + "\\s?(dollars|usd|bucks)\\b|\\b(per|an|a)\\s+hour\\b|\\bhourly rate\\b)", "i");
const DAYS = new RegExp("\\b" + NUM + "[\\s-]*(business |working |calendar )?(day|days|week|weeks|hour|hours)\\b", "i");
// Every box is checked for both: a price or a deadline in the text could disagree with the price and days boxes
function noNumbers(t: string): string {
  return t.split("\n").map((line) => line.split(/(?<=[.!?])\s+/).filter((x) => !MONEY.test(x) && !DAYS.test(x)).join(" ")).filter((line, i, all) => line.trim() || (i > 0 && all[i - 1].trim())).join("\n").trim();
}
function box(x: unknown, max: number): string {
  const t = stripContact(noNumbers(plainText(String(x ?? "")))).text.trim().slice(0, max);
  return hasPlaceholder(t) ? "" : t;
}
const asked = (x: unknown, n: number) => (Array.isArray(x) ? x : []).map((q) => plainText(String(q ?? "")).trim().slice(0, 200)).filter(Boolean).slice(0, n);

export type ProposalDraft = { included: string; excluded: string; schedule: string; qualifications: string; message: string; questions: string[] };
export function readProposalDraft(j: any): ProposalDraft | null {
  if (!j || typeof j !== "object") return null;
  const d = { included: box(j.included, 1500), excluded: box(j.excluded, 800), schedule: box(j.schedule, 300), qualifications: box(j.qualifications, 1500), message: box(j.message, 500), questions: asked(j.questions, 2) };
  return d.included || d.qualifications ? d : null;
}

export type ArticleDraft = { title: string; body: string; questions: string[] };
// The article keeps its light marks (## headings and - lists); pictures and links are the member's to add on the website
export function readArticleDraft(j: any): ArticleDraft | null {
  if (!j || typeof j !== "object") return null;
  const title = stripContact(plainText(String(j.title ?? ""))).text.replace(/\s+/g, " ").trim().slice(0, 120);
  let body = String(j.body ?? "").replace(/!\[[^\]\n]*\]\([^)\n]*\)/g, "").replace(/\[([^\]\n]+)\]\([^)\n]*\)/g, (_m: string, t: string) => t).replace(/\*\*|__/g, "").replace(/\r/g, "");
  body = stripContact(body).text.split("\n").filter((line) => !hasPlaceholder(line)).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 6000);
  if (!title || hasPlaceholder(title) || body.length < 200) return null;
  return { title, body, questions: asked(j.questions, 3) };
}
