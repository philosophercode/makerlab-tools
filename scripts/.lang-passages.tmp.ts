import { neon } from "@neondatabase/serverless";
import { looksEnglish } from "../src/lib/manuals/language.ts";
const sql = neon(process.env.DATABASE_URL!);
const rows = (await sql`select t.slug, c.document_id, c.content from manual_chunks c join manual_documents d on d.id = c.document_id left join tools t on t.id = d.tool_id where d.status = 'ready'`) as { slug: string; document_id: string; content: string }[];
const byDoc = new Map<string, { slug: string; n: number; en: number }>();
for (const r of rows) {
  const d = byDoc.get(r.document_id) ?? { slug: r.slug, n: 0, en: 0 };
  d.n += 1; if (looksEnglish(r.content)) d.en += 1;
  byDoc.set(r.document_id, d);
}
const all = [...byDoc.values()];
console.log(`${rows.length} passages in ${all.length} documents; ${rows.length - all.reduce((s, d) => s + d.en, 0)} not English`);
for (const d of all.filter((d) => d.en < d.n).sort((a, b) => a.en / a.n - b.en / b.n)) console.log(`  ${d.slug}: ${d.en}/${d.n} English`);
