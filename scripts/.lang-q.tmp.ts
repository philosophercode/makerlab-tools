import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL!);
const rows = (await sql`select q.question, t.slug from manual_eval_questions q left join tools t on t.id = q.tool_id`) as { question: string; slug: string }[];
const en = /\b(the|how|what|do|does|i|my|should|can|is|why|to|when|which|it|of|a)\b/gi;
const nonEnglish = rows.filter((r) => {
  const words = r.question.split(/\s+/).length;
  const hits = (r.question.match(en) ?? []).length;
  return hits / words < 0.15 || /[àâçéèêëîïôûùüÿñ¿¡äößœ]/i.test(r.question) || /[^\x00-\x7F’–—…]/.test(r.question.replace(/[àâçéèêëîïôûùüÿñ¿¡äößœ]/gi, ""));
});
console.log(`${rows.length} questions; ${nonEnglish.length} look non-English:`);
const bySlug = new Map<string, number>();
for (const r of nonEnglish) bySlug.set(r.slug, (bySlug.get(r.slug) ?? 0) + 1);
for (const [s, n] of bySlug) console.log(`  ${n}  ${s}`);
for (const r of nonEnglish.slice(0, 6)) console.log(`  e.g. ${r.question}`);
