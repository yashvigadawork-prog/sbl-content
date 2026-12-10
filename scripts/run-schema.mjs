// Runs schema.sql against DATABASE_URL (idempotent). Usage: node --env-file=.env.local scripts/run-schema.mjs
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);
const statements = readFileSync(new URL("../schema.sql", import.meta.url), "utf8")
  .split(/;\s*\n/)
  .map((s) => s.replace(/--.*$/gm, "").trim())
  .filter(Boolean);
for (const s of statements) await sql.query(s);
const rows = await sql.query("select table_name from information_schema.tables where table_schema = 'public' order by 1");
console.log(`Ran ${statements.length} statements. Tables: ${rows.map((r) => r.table_name).join(", ")}`);
