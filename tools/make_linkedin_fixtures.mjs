// Makes the sample files for step 141 "Import from LinkedIn" (tests/fixtures/linkedin). The people are made up.
//   npx deno run -A tools/make_linkedin_fixtures.mjs
// The two profile files are laid out like the PDF LinkedIn makes with "More", then "Save to PDF": a grey column on
// the left with "Contact" (an email, a phone, the linkedin.com/in/ address) and "Top Skills", then the name, the
// headline, the place, "Summary", "Experience" and "Education", with "Page 1 of 2" at the foot of each page.
// The same two files go to the tester with the check file, so they read like real profiles. The files are the same
// every time the script runs (fixed dates, no random numbers), so a run changes nothing in git.
import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";

const OUT = new URL("../tests/fixtures/linkedin/", import.meta.url);
const W = 612, H = 792, LEFT = 22, MAIN = 224, MAIN_W = 360, FOOT = 40;
const DARK = rgb(0.1, 0.1, 0.1), GREY = rgb(0.45, 0.45, 0.45), SIDE = rgb(0.16, 0.24, 0.31), WHITE = rgb(1, 1, 1), PALE = rgb(0.82, 0.86, 0.9);
const FIXED = new Date("2026-12-21T12:00:00Z");

function wrap(font, text, size, width) {
  const lines = [];
  let line = "";
  for (let word of String(text).split(" ")) {
    // A word wider than the column (a web address) is broken after a hyphen or a slash, as LinkedIn does
    while (font.widthOfTextAtSize(word, size) > width) {
      let cut = word.length - 1;
      while (cut > 1 && (font.widthOfTextAtSize(word.slice(0, cut), size) > width || !/[-/]/.test(word[cut - 1]))) cut--;
      if (cut <= 1) break;
      if (line) { lines.push(line); line = ""; }
      lines.push(word.slice(0, cut)); word = word.slice(cut);
    }
    const next = line ? line + " " + word : word;
    if (line && font.widthOfTextAtSize(next, size) > width) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

async function newDoc(title) {
  const doc = await PDFDocument.create();
  doc.setTitle(title); doc.setProducer("Lawfecta test files"); doc.setCreator("Lawfecta test files");
  doc.setCreationDate(FIXED); doc.setModificationDate(FIXED);
  return { doc, plain: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };
}
const save = async (doc, name) => { await Deno.writeFile(new URL(name, OUT), await doc.save({ useObjectStreams: false })); console.log("wrote tests/fixtures/linkedin/" + name); };

// p: { name, headline, place, contact: [lines], skills: [], extra: [{ heading, lines }], summary, jobs: [{ company, title, dates, place, text }], schools: [{ school, line }] }
// pagesWanted: the profile is padded with more "Experience" pages until it has this many (for the page limit check)
async function profile(file, p, pagesWanted = 0) {
  const { doc, plain, bold } = await newDoc(p.name + " profile");
  const pages = [];
  let page, y;
  const addPage = () => {
    page = doc.addPage([W, H]); pages.push(page);
    page.drawRectangle({ x: 0, y: 0, width: 200, height: H, color: SIDE });
    y = H - 56;
  };
  addPage();
  // The left column of page 1 comes first in the file, as in LinkedIn's own PDF
  let ly = H - 56;
  const side = (text, size, font, color, gap) => { for (const l of wrap(font, text, size, 160)) { page.drawText(l, { x: LEFT, y: ly, size, font, color }); ly -= size + 4; } ly -= gap; };
  side("Contact", 13, bold, WHITE, 4);
  for (const c of p.contact) side(c, 10.5, plain, PALE, 1);
  ly -= 12;
  side("Top Skills", 13, bold, WHITE, 4);
  for (const s of p.skills) side(s, 10.5, plain, PALE, 1);
  for (const x of p.extra ?? []) { ly -= 12; side(x.heading, 13, bold, WHITE, 4); for (const l of x.lines) side(l, 10.5, plain, PALE, 1); }

  const main = (text, size, font, color, gap) => {
    for (const l of wrap(font, text, size, MAIN_W)) {
      if (y < FOOT + 30) addPage();
      page.drawText(l, { x: MAIN, y, size, font, color }); y -= size + 4.5;
    }
    y -= gap;
  };
  main(p.name, 26, plain, DARK, 2);
  main(p.headline, 12, plain, DARK, 0);
  main(p.place, 12, plain, GREY, 16);
  main("Summary", 15.75, plain, DARK, 4);
  for (const para of p.summary) main(para, 10.5, plain, DARK, 6);
  y -= 8;
  main("Experience", 15.75, plain, DARK, 4);
  const job = (j) => {
    main(j.company, 12, plain, DARK, 0);
    main(j.title, 11.5, plain, DARK, 0);
    main(j.dates, 10.5, plain, GREY, 0);
    if (j.place) main(j.place, 10.5, plain, GREY, 2);
    for (const para of j.text) main(para, 10.5, plain, DARK, 4);
    y -= 8;
  };
  p.jobs.forEach(job);
  while (pages.length < pagesWanted) { addPage(); job(p.jobs[p.jobs.length - 1]); }
  if (y < FOOT + 110) addPage(); // a heading is not left alone at the foot of a page
  main("Education", 15.75, plain, DARK, 4);
  for (const s of p.schools) { main(s.school, 12, plain, DARK, 0); main(s.line, 10.5, plain, GREY, 8); }
  pages.forEach((pg, i) => {
    const t = "Page " + (i + 1) + " of " + pages.length;
    pg.drawText(t, { x: MAIN + (MAIN_W - plain.widthOfTextAtSize(t, 9)) / 2, y: 24, size: 9, font: plain, color: GREY });
  });
  await save(doc, file);
}

const JORDAN = {
  name: "Jordan Avery",
  headline: "Freelance Litigation Paralegal | Discovery, Deposition Summaries, Trial Preparation",
  place: "Columbus, Ohio, United States",
  contact: ["(614) 555-0142 (Mobile)", "jordan.avery@example.com", "www.linkedin.com/in/jordan-avery-paralegal (LinkedIn)", "www.averyparalegal.example (Company)"],
  skills: ["Discovery", "Deposition Summaries", "Trial Preparation"],
  extra: [{ heading: "Certifications", lines: ["Paralegal Certificate (ABA approved)", "Notary Public, State of Ohio"] }],
  summary: [
    "I am a freelance litigation paralegal. For nine years I have worked for plaintiff personal injury and employment firms of two to ten lawyers, from intake through trial.",
    "My work is discovery requests and responses, deposition summaries, medical chronologies, e-filing and trial binders. I work in Clio, MyCase, Westlaw and Adobe Acrobat.",
    "I work set hours each week and send a short status note at the end of every work day.",
  ],
  jobs: [
    { company: "Self-employed", title: "Freelance Paralegal", dates: "March 2021 - Present (5 years 10 months)", place: "Columbus, Ohio, United States",
      text: ["Discovery requests and responses, deposition summaries and trial binders for plaintiff firms.", "E-filing in Ohio state courts and in federal court. Legal research in Westlaw."] },
    { company: "Harlow & Pike LLP", title: "Litigation Paralegal", dates: "June 2017 - February 2021 (3 years 9 months)", place: "Columbus, Ohio, United States",
      text: ["Managed about 60 open personal injury files from intake to settlement.", "Prepared medical chronologies and demand packages. Kept the case calendar in Clio."] },
    { company: "Brightwater Legal Group", title: "Legal Assistant", dates: "August 2015 - May 2017 (1 year 10 months)", place: "Dayton, Ohio, United States",
      text: ["Client intake calls, file opening and scheduling for a four-attorney employment practice."] },
  ],
  schools: [
    { school: "Westfield Community College", line: "Paralegal Certificate (ABA approved), Paralegal Studies - (2015 - 2016)" },
    { school: "State University", line: "Bachelor of Arts - BA, Political Science - (2010 - 2014)" },
  ],
};

const MORGAN = {
  name: "Morgan Reyes",
  headline: "Founding Attorney at Morgan Reyes Law | Plaintiff Employment Law",
  place: "Denver, Colorado, United States",
  contact: ["(303) 555-0117 (Work)", "morgan@morganreyeslaw.example", "www.linkedin.com/in/morgan-reyes-employment-law (LinkedIn)", "www.morganreyeslaw.example (Company)"],
  skills: ["Employment Law", "Civil Litigation", "Wage and Hour Law"],
  extra: [{ heading: "Languages", lines: ["English (Native or Bilingual)", "Spanish (Professional Working)"] }],
  summary: [
    "I represent employees in wage, discrimination and retaliation cases. I started Morgan Reyes Law in 2015 after eight years in a defense practice. We are a firm of three lawyers in Denver.",
    "We hand off discovery, document review and intake follow-up to outside paralegals and legal assistants. Every assignment comes with written instructions and one contact person at the firm.",
    "The firm works in Clio, Everlaw and Microsoft 365.",
  ],
  jobs: [
    { company: "Morgan Reyes Law", title: "Founding Attorney", dates: "January 2015 - Present (12 years)", place: "Denver, Colorado, United States",
      text: ["Plaintiff employment practice: unpaid wages, discrimination and retaliation, in state and federal court and before the state labor agency.", "I supervise two associates and the outside paralegals who work on our cases."] },
    { company: "Calder & Stone LLP", title: "Associate", dates: "September 2007 - December 2014 (7 years 4 months)", place: "Denver, Colorado, United States",
      text: ["Employment defense for mid-sized employers: agency charges, wage claims and single-plaintiff litigation."] },
  ],
  schools: [
    { school: "University of Colorado Law School", line: "Doctor of Law - JD - (2004 - 2007)" },
    { school: "Colorado College", line: "Bachelor of Arts - BA, History - (2000 - 2004)" },
  ],
};

// A letter with words that is not a profile: for "This does not look like LinkedIn's PDF"
async function invoice() {
  const { doc, plain, bold } = await newDoc("Invoice 1042");
  const page = doc.addPage([W, H]);
  let y = H - 72;
  const line = (t, size = 11, font = plain) => { page.drawText(t, { x: 72, y, size, font, color: DARK }); y -= size + 8; };
  line("Northgate Office Supply", 18, bold);
  line("Invoice 1042");
  line("Date: December 1, 2026");
  y -= 12;
  line("Bill to: Front Desk, Suite 200", 11, bold);
  y -= 12;
  line("12 boxes of copy paper, letter size");
  line("4 toner cartridges, black");
  line("2 cases of file folders, legal size");
  y -= 12;
  line("Payment is due in 30 days. Thank you for your order.");
  await save(doc, "not-a-profile.pdf");
}

// A scan: a page with a picture and no words
async function noWords() {
  const { doc } = await newDoc("Scan");
  const page = doc.addPage([W, H]);
  page.drawRectangle({ x: 72, y: 200, width: 468, height: 500, color: rgb(0.9, 0.9, 0.9) });
  page.drawRectangle({ x: 110, y: 560, width: 300, height: 14, color: rgb(0.6, 0.6, 0.6) });
  page.drawRectangle({ x: 110, y: 520, width: 380, height: 10, color: rgb(0.7, 0.7, 0.7) });
  await save(doc, "no-words.pdf");
}

// A PDF locked with a password. Written by hand (the PDF library here does not lock files): one empty page and a
// standard security entry whose password words are filler, so no password, the empty one included, opens it.
async function locked() {
  const hex = (seed) => Array.from({ length: 32 }, (_, i) => ((seed * 31 + i * 17) % 251).toString(16).padStart(2, "0")).join("");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>",
    "<< /Filter /Standard /V 1 /R 2 /Length 40 /P -44 /O <" + hex(7) + "> /U <" + hex(11) + "> >>",
  ];
  let out = "%PDF-1.4\n";
  const at = [];
  objects.forEach((o, i) => { at.push(out.length); out += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
  const xref = out.length;
  out += "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n" + at.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("");
  out += "trailer\n<< /Size " + (objects.length + 1) + " /Root 1 0 R /Encrypt 4 0 R /ID [<" + hex(3).slice(0, 32) + "> <" + hex(3).slice(0, 32) + ">] >>\nstartxref\n" + xref + "\n%%EOF\n";
  await Deno.writeFile(new URL("locked.pdf", OUT), new TextEncoder().encode(out));
  console.log("wrote tests/fixtures/linkedin/locked.pdf");
}

await Deno.mkdir(OUT, { recursive: true });
await profile("freelancer-profile.pdf", JORDAN);
await profile("attorney-profile.pdf", MORGAN);
await profile("other-name-profile.pdf", { ...JORDAN, name: "Taylor Brooks", contact: ["(614) 555-0188 (Mobile)", "taylor.brooks@example.com", "www.linkedin.com/in/taylor-brooks-paralegal (LinkedIn)"] });
await profile("too-many-pages.pdf", JORDAN, 16);
await invoice();
await noWords();
await locked();
