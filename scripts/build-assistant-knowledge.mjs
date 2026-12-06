// Only allowlisted public lesson pages and public study-note data enter this index.
// No environment files, account records, backend code or remote embeds are read.
import { readFile, writeFile } from "node:fs/promises";
import vm from "node:vm";
import { lessons } from '../content/curriculum.mjs';

const subjects = { "3dbio.html": "Biology", "3dchem.html": "Chemistry", "3dphysics.html": "Physics",
  "3dcomp.html": "Computer Studies", "3dculture.html": "Culture", "3dgeo.html": "Geography" };
const text = value => value.replace(/<!--[\s\S]*?-->/g, " ")
  .replace(/<(script|style|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
  .replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&")
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/\s+/g, " ").trim();

const chunks = [
  { title: "Getting started with Soma", url: "index.html#explore-subjects", text: "Soma is a 3D learning website. Start on the homepage and choose Biology, Chemistry, Physics, Geography, Culture or Computer Studies. On a subject page, choose Start Learning Now or scroll to Learning Modules, then expand a topic. Some lessons contain interactive models; placeholders are not working models." },
  { title: "Find a lesson or topic", url: "3dbio.html#learning-modules", text: "Use the search field in the subject navbar to find a topic in the current page. On a phone, tap the magnifying-glass icon first. Search highlights matching text and can open matching modules. Previous and Next move between results; Clear Search removes highlights. Escape closes the mobile search field. Choose another subject from the Subjects menu if needed." },
  { title: "Using interactive 3D models", url: "index.html#explore-subjects", text: "Choose a subject and expand a Learning Module. Drag on an available interactive model to rotate it and use its controls or zoom gesture to inspect details. External models need an internet connection and may take time to load. Some models are placeholders. The homepage has an interactive heart model. Model downloads are advertised in Premium but availability is not established for every model." },
  { title: "Account, sign in and profile settings", url: "signinup.html", text: "Use Sign In or Sign Up on the account page. Registration asks for first/last name, email and a password of at least eight characters. Signed-in users open Account from their profile menu to change display name, avatar and preferred accent color, then save. The sun/moon toggle changes light/dark mode separately from the saved account accent color. Account settings include password change, deactivation and deletion. Do not send credentials or private account details in chat. The guide cannot view or modify account records." },
  { title: "Soma Premium and test payments", url: "payment.html", text: "Premium is advertised at $2.99 USD per month. Advertised benefits include account setup, personalisation, all subjects, all 3D models, no ads, downloads and priority/community support. The free plan includes model exploration and community support. Checkout currently uses Flutterwave TEST mode: a single mock payment, no real charge, no automatic renewal and no paid entitlement activation. Payment currently does not control account creation. Select a currency on the payment page; a 15-minute quote shows the charge. Uganda mobile money requires UGX and enabled merchant methods. Other currencies may show an estimate with USD checkout. The guide cannot confirm a payment or account subscription status." },
  { title: "Flutterwave test OTP and payment troubleshooting", url: "payment.html", text: "For Flutterwave TEST mobile money, the published mock success OTP is 123456, so do not wait for a real SMS. This is only a sandbox code, never a live OTP. A hosted checkout error such as ECONNRESET may be a connection reset during provider processing; it does not prove whether payment succeeded. Never share card details, real OTPs or secret keys here. Return to Soma for server verification; if unsure, check the Flutterwave test dashboard or contact support through the site's Contact menu. Real payment collection and billing are not enabled by this guide." },
  { title: "Get help and contact Soma", url: "index.html", text: "Use Contact Us or About Us in the site's navigation to open the corresponding panel. Many footer links are placeholders; do not assume separate support, tutorial, certification or collaboration services exist. This guide helps with navigation and published learning content. It does not browse the internet, operate your account, certify learning, process payments or provide live human tutoring." }
];

const notesSource = await readFile("assets/js/soma-topic-notes.js", "utf8");
const start = notesSource.indexOf("var DATA =");
const end = notesSource.indexOf("function ready(", start);
if (start < 0 || end < 0) throw new Error("Study-note data could not be located");
const notes = JSON.parse(vm.runInNewContext(notesSource.slice(start, end) + "; JSON.stringify(DATA)", {}, { timeout: 1000 }));

for (const [page, subject] of Object.entries(subjects)) {
  const html = await readFile(page, "utf8");
  const hero = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const headers = [...html.matchAll(/<h2\b[^>]*class="accordion-header"[^>]*>[\s\S]*?<button\b([^>]*)>([\s\S]*?)<\/button>[\s\S]*?<\/h2>/gi)];
  chunks.push({ title: subject + " learning modules", url: page + "#learning-modules",
    text: text(hero?.[1] || subject) + ". Published modules: " + headers.map(header => text(header[2])).join("; ").slice(0, 1400) });
  for (let index = 0; index < headers.length; index++) {
    const header = headers[index];
    const id = header[1].match(/data-bs-target="#([\w-]+)"/)?.[1];
    if (!id || !html.includes('id="' + id + '"')) continue;
    const entry = notes[page]?.[id];
    const body = text(html.slice(header.index + header[0].length, headers[index + 1]?.index || header.index + 2400)).slice(0, 900);
    const details = entry ? entry.notes.join(" ") + " " + entry.why : body;
    chunks.push({ title: subject + " — " + (entry?.title || text(header[2])), url: page + "#" + id, text: details.slice(0, 1600) });
  }
}

const curriculumPages = {biology:'3dbio.html',chemistry:'3dchem.html',physics:'3dphysics.html',computing:'3dcomp.html',geography:'3dgeo.html',culture:'3dculture.html'};
for (const lesson of lessons) {
  const page = curriculumPages[lesson.subject];
  chunks.push({title:subjects[page]+' — '+lesson.title,url:page+'#'+lesson.id,
    text:(lesson.sections.map(([heading,body])=>heading+': '+body).join(' ')+' Apply: '+lesson.activity+
      ' Future model suggestion (not an available model): '+lesson.model+'. Further reading: '+lesson.source[0]).slice(0,1600)});
}
const unique = [...new Map(chunks.map(chunk => [chunk.url + "|" + chunk.title, chunk])).values()];
await writeFile("lib/soma-knowledge.mjs", "// Generated from public Soma content. Run npm run build:assistant after lesson changes.\nexport default " + JSON.stringify(unique, null, 2) + ";\n");
console.log("Built " + unique.length + " public Soma guide entries.");
