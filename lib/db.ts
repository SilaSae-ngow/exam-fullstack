import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const g = globalThis as unknown as { _db?: Database.Database };

function create() {
  const db = new Database(path.join(process.cwd(), "data.db"));
  db.pragma("foreign_keys = ON");
  db.exec(fs.readFileSync(path.join(process.cwd(), "sql/schema.sql"), "utf8"));
  db.exec(fs.readFileSync(path.join(process.cwd(), "sql/seed.sql"), "utf8"));
  return db;
}

// เก็บไว้ใน globalThis กันเปิด connection ซ้ำตอน dev hot reload
export const db = (g._db ??= create());