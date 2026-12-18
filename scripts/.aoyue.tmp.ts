import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL!);
const rows = await sql`
  select r.id as resource_id, r.*, a.id as attachment_id, a.source_key, a.created_at, d.id as doc_id, d.status, d.page_count
    from tools t join resources r on r.tool_id = t.id
    left join attachments a on a.owner_type = 'resource' and a.owner_id = r.id
    left join manual_documents d on d.attachment_id = a.id
   where t.slug in ('aoyue-int-2703a', 'bosch-gst-150-bce')
   order by t.slug, a.created_at`;
console.log(JSON.stringify(rows, null, 1));
