import { fetchAllResources, fetchAllTools } from "./src/lib/notion.ts";

const [resources, tools] = await Promise.all([fetchAllResources(), fetchAllTools()]);
console.log(`Total resources: ${resources.length}`);

const pdfResources = resources.filter((r) => {
  const url = r.fields.url || "";
  const cleaned = url.split("?")[0].toLowerCase();
  if (cleaned.endsWith(".pdf")) return true;
  return (r.fields.files || []).some((f) => f.filename?.toLowerCase().endsWith(".pdf"));
});
console.log(`PDF resources: ${pdfResources.length}`);
for (const r of pdfResources.slice(0, 10)) {
  console.log(`  - [${r.fields.type || "?"}] ${r.fields.title} → ${r.fields.url || (r.fields.files?.[0]?.url ?? "")}`);
  console.log(`    tool ids: ${(r.fields.tool || []).join(", ") || "(none)"}`);
}

const toolMap = new Map(tools.map((t) => [t.id, t.fields.name]));
const byTool = new Map();
for (const r of pdfResources) {
  for (const tid of r.fields.tool || []) {
    const list = byTool.get(tid) || [];
    list.push(r);
    byTool.set(tid, list);
  }
}
console.log(`\nTools with PDF resources: ${byTool.size}`);
const examples = [...byTool.entries()].slice(0, 5);
for (const [tid, rs] of examples) {
  console.log(`  ${toolMap.get(tid) || tid}: ${rs.length} PDF(s)`);
  for (const r of rs) console.log(`    - ${r.fields.title}`);
}
