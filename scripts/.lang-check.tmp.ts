import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL!);
const rows = await sql`
  select d.id, d.title, d.status, t.slug,
         sum(length(p.text)) as chars,
         sum(length(regexp_replace(p.text, '[^А-Яа-яЁё]', '', 'g'))) as cyrillic,
         sum(length(regexp_replace(p.text, '[^一-鿿]', '', 'g'))) as cjk
    from manual_documents d
    left join tools t on t.id = d.tool_id
    join manual_pages p on p.document_id = d.id
   group by d.id, d.title, d.status, t.slug`;
const flagged = rows.filter((r: any) => Number(r.cyrillic) + Number(r.cjk) > 0.05 * Number(r.chars));
console.log(`${rows.length} documents with text; ${flagged.length} mostly non-Latin:`);
for (const r of flagged as any[]) console.log(`- ${r.slug} · ${r.title} · ${r.status} · cyrillic ${r.cyrillic}/${r.chars}, cjk ${r.cjk}`);
