import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL!);
const rows = (await sql`select page_number, length(text) as chars,
    length(regexp_replace(text, '[^А-Яа-яЁёІіЇїЄєҚқҒғҮүҰұӘәӨөҺһ]', '', 'g')) as cyr,
    left(regexp_replace(text, '\s+', ' ', 'g'), 90) as head
  from manual_pages where document_id = '0744198e-fecd-4b6c-bf08-01c31538248d' order by page_number`) as any[];
for (const r of rows) console.log(`p${r.page_number} ${r.cyr}/${r.chars} ${r.head}`);
