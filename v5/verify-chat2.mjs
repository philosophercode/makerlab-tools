import { fetchAllResources } from "./src/lib/notion.ts";

const FORM4_TOOL_ID = "35d90a97-f14a-81aa-a4eb-e8e3eda4b337";
const MAX = 3;

function isPdfUrl(url) {
  if (!url) return false;
  return url.split("?")[0].toLowerCase().endsWith(".pdf");
}
function pickPdfUrl(r) {
  if (isPdfUrl(r.fields.url)) return r.fields.url;
  const f = (r.fields.files || []).find((x) => isPdfUrl(x.filename) || isPdfUrl(x.url));
  return f?.url || null;
}

const resources = await fetchAllResources();
const forTool = resources.filter(
  (r) => r.fields.published !== false && (r.fields.tool || []).includes(FORM4_TOOL_ID)
);
console.log(`Form 4 resources matched: ${forTool.length}`);

const manuals = [];
for (const r of forTool) {
  const url = pickPdfUrl(r);
  if (!url) { console.log(`  skip non-PDF: ${r.fields.title}`); continue; }
  if (manuals.length >= MAX) { console.log(`  skip (cap): ${r.fields.title}`); continue; }
  manuals.push({ title: r.fields.title, url });
}

console.log("\nFile parts that would be attached:");
const fileParts = manuals.map((m) => ({
  type: "file",
  mediaType: "application/pdf",
  data: new URL(m.url).toString(),
  filename: `${m.title}.pdf`,
  providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } },
}));
console.log(JSON.stringify(fileParts, null, 2));
