// Step 140 (docs/briefs/step-140-connect-linkedin.md): "Connect LinkedIn". The member signs in on LinkedIn's own page
// (Sign In with LinkedIn using OpenID Connect) and LinkedIn tells DELA the name on that account. DELA asks only for the
// name (scope "openid profile"), keeps no access key, and never sees the member's LinkedIn password.
// Nothing here decides a check: the database does (dela_linkedin_connect_finish), with the comparison made below.

export const LINKEDIN_AUTHORIZE = "https://www.linkedin.com/oauth/v2/authorization";
export const LINKEDIN_TOKEN = "https://www.linkedin.com/oauth/v2/accessToken";
export const LINKEDIN_USERINFO = "https://api.linkedin.com/v2/userinfo";

export function authorizeUrl(clientId: string, redirectUri: string, state: string): string {
  const q = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: redirectUri, state, scope: "openid profile" });
  return LINKEDIN_AUTHORIZE + "?" + q.toString();
}

export type LinkedInPerson = { sub: string; given: string; family: string; name: string };

// Trades the one-use code for the name on the LinkedIn account. Throws "linkedin_refused" when LinkedIn says no to the
// code (used twice, too old, wrong keys) and "linkedin_unreachable" when LinkedIn cannot be reached or answers oddly.
export async function linkedinPerson(f: typeof fetch, clientId: string, clientSecret: string, redirectUri: string, code: string): Promise<LinkedInPerson> {
  let tok: Response;
  try {
    tok = await f(LINKEDIN_TOKEN, {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri }).toString(),
    });
  } catch { throw new Error("linkedin_unreachable"); }
  if (tok.status >= 400 && tok.status < 500) throw new Error("linkedin_refused");
  if (!tok.ok) throw new Error("linkedin_unreachable");
  const t = await tok.json().catch(() => null) as Record<string, unknown> | null;
  const access = typeof t?.access_token === "string" ? t.access_token : "";
  if (!access) throw new Error("linkedin_unreachable");
  let who: Response;
  try { who = await f(LINKEDIN_USERINFO, { headers: { authorization: "Bearer " + access, accept: "application/json" } }); } catch { throw new Error("linkedin_unreachable"); }
  if (!who.ok) throw new Error("linkedin_unreachable");
  const u = await who.json().catch(() => null) as Record<string, unknown> | null;
  const s = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 200) : "");
  const sub = s(u?.sub), given = s(u?.given_name), family = s(u?.family_name);
  if (!sub) throw new Error("linkedin_unreachable");
  return { sub, given, family, name: s(u?.name) || (given + " " + family).trim() };
}

// ---------- The name comparison ----------
// The rule (brief, question 4): the same last name and the same first name, where capitals, accents, hyphens, spaces
// and dots do not count; one shared last name is enough when someone has two; a known short form (Joe, Joseph) or one
// first name starting with the other counts as the same first name. Anything else is "no", which only means a person
// on the Lawfecta Team looks at it. It is never a refusal.

const SHORT_FORMS: string[][] = [
  ["alexander", "alex", "sandy", "xander"], ["alexandra", "alex", "sandra", "sandy", "lexi"], ["andrew", "andy", "drew"], ["anthony", "tony"], ["barbara", "barb"],
  ["benjamin", "ben", "benny"], ["catherine", "katherine", "kathryn", "cathy", "kathy", "kate", "katie", "kat", "cat"], ["charles", "charlie", "chuck", "chas"],
  ["christopher", "chris", "kit"], ["christine", "christina", "chris", "chrissy", "tina"], ["daniel", "dan", "danny"], ["david", "dave", "davey"], ["deborah", "debra", "deb", "debbie"],
  ["donald", "don", "donny"], ["edward", "ed", "eddie", "ted", "ned"], ["elizabeth", "liz", "lizzie", "beth", "betty", "eliza", "libby", "lisa"], ["francis", "frank", "fran"],
  ["frances", "fran", "frankie"], ["gregory", "greg"], ["jacob", "jake"], ["james", "jim", "jimmy", "jamie"], ["jennifer", "jen", "jenny"], ["jessica", "jess", "jessie"],
  ["john", "jack", "johnny", "jon"], ["jonathan", "jon", "jonny"], ["joseph", "joe", "joey"], ["joshua", "josh"], ["katherine", "kathleen", "kathy", "kate", "katie", "kay"],
  ["kenneth", "ken", "kenny"], ["lawrence", "laurence", "larry"], ["margaret", "maggie", "meg", "peggy", "marge", "margie", "greta"], ["matthew", "matt"], ["michael", "mike", "mikey", "mick"],
  ["michelle", "shelly", "mich"], ["nathaniel", "nathan", "nate", "nat"], ["nicholas", "nick", "nicky"], ["nicole", "nicky", "nikki"], ["patricia", "pat", "patty", "trish", "tricia"],
  ["patrick", "pat", "paddy"], ["peter", "pete"], ["rebecca", "becky", "becca", "beck"], ["richard", "rick", "rich", "dick", "ricky"], ["robert", "rob", "bob", "bobby", "robbie", "bert"],
  ["ronald", "ron", "ronny"], ["samuel", "sam", "sammy"], ["samantha", "sam", "sammie"], ["stephen", "steven", "steve"], ["stephanie", "steph"], ["susan", "sue", "susie", "suzy"],
  ["theodore", "ted", "teddy", "theo"], ["thomas", "tom", "tommy"], ["timothy", "tim", "timmy"], ["victoria", "vicky", "tori"], ["william", "will", "bill", "billy", "willy", "liam"],
  ["zachary", "zach", "zack"],
];

// Lower case, accents removed, split into words on anything that is not a letter (so "Mary-Anne O'Neil" gives
// mary, anne, o, neil). Titles and suffixes are dropped.
const NOISE = new Set(["mr", "mrs", "ms", "miss", "dr", "esq", "jr", "sr", "ii", "iii", "iv", "phd", "jd", "md", "cpa", "mba"]);
export function nameWords(v: string): string[] {
  const plain = v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return plain.split(/[^a-z]+/).filter((w) => w && !NOISE.has(w));
}

function sameFirst(a: string, b: string): boolean {
  if (a === b) return true;
  // One starts with the other, three letters or more: Rob and Robert, Nic and Nicole
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length >= 3 && long.startsWith(short)) return true;
  return SHORT_FORMS.some((g) => g.includes(a) && g.includes(b));
}

export function namesMatch(profileFirst: string, profileLast: string, liGiven: string, liFamily: string): boolean {
  const pf = nameWords(profileFirst), pl = nameWords(profileLast), lf = nameWords(liGiven), ll = nameWords(liFamily);
  if (!pf.length || !pl.length || !lf.length || !ll.length) return false;
  // Last name: the whole name written together is the same (De La Cruz, Delacruz), or one full word is shared and it
  // is not a small word (de, la, van). A single letter is never enough.
  const small = new Set(["de", "la", "del", "van", "von", "der", "den", "di", "da", "dos", "du", "le", "el", "al", "bin", "st", "o", "mc", "mac"]);
  const lastSame = pl.join("") === ll.join("") || pl.some((w) => w.length >= 2 && !small.has(w) && ll.includes(w));
  if (!lastSame) return false;
  // First name: the first word of each (a middle name on one side does not matter)
  return sameFirst(pf[0], lf[0]) || pf.join("") === lf.join("");
}

// ---------- The address typed ----------
// LinkedIn's sign-in gives a name, never the profile address of the account (AI review issue 123). So the address the
// member typed is checked against the name LinkedIn gave: its handle (linkedin.com/in/joe-rapuano-358010207) must
// carry the last name, or one full word of it of three letters or more. An address that does not (a business page
// name, another person's handle) is "no", which only means a person on the Lawfecta Team looks at it.
export function addressFits(url: string, liFamily: string): boolean {
  const m = /linkedin\.com\/in\/([^/?#]+)/i.exec(String(url ?? ""));
  if (!m) return false;
  let handle = m[1];
  try { handle = decodeURIComponent(handle); } catch { /* the handle as typed */ }
  const letters = handle.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, "");
  const family = nameWords(liFamily);
  if (!letters || !family.length) return false;
  return (family.join("").length >= 2 && letters.includes(family.join(""))) || family.some((w) => w.length >= 3 && letters.includes(w));
}
