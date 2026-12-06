import fs from 'node:fs';
import path from 'node:path';
import { pool } from './db';

async function migrate() {
  const sql = fs.readFileSync(path.resolve(__dirname, '../db/schema.sql'), 'utf8');
  await pool.query(sql);
  console.log('✅ Migration complete');
  await pool.end();
}

migrate().catch((err) => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});