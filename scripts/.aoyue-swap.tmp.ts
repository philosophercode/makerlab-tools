import { neon } from "@neondatabase/serverless";
import { getDb } from "../src/lib/db/client.ts";
import { updateResource } from "../src/lib/data/resources.ts";
import { listManualsDueForArchive } from "../src/lib/data/manual-archives.ts";

const TOOL = "494b044e-8a4c-4e38-a9d4-4d1068790d2e";
const RESOURCE = "f9bad718-c032-445e-b36d-b67c98623f30";
const ENGLISH = "https://images-na.ssl-images-amazon.com/images/I/A1lOeHYwyZL.pdf";

const sql = neon(process.env.DATABASE_URL!);
const admins = (await sql`select id, email from "user" where role = 'super_admin'`) as { id: string; email: string }[];
const actor = admins.find((u) => /steinberg/i.test(u.email)) ?? admins[0];
if (!actor) throw new Error("no super admin to stamp the edit with");

const db = await getDb();
const written = await updateResource(db, { toolId: TOOL, resourceId: RESOURCE }, {
  url: ENGLISH,
}, { actorUserId: actor.id });
console.log("update:", JSON.stringify(written));

const due = await listManualsDueForArchive({ db, limit: 10, day: Math.floor(Date.now() / 86_400_000) + 1 });
console.log(`manuals due for the nightly archive: ${due.due}; tonight's batch includes AOYUE: ${due.ids.includes(RESOURCE)}`);
process.exit(0);
