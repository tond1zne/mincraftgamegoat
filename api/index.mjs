import { neon } from '@neondatabase/serverless';
import { createApp } from '../lib/app.mjs';
let app;
export default async function (req, res) {
  if (!app) {
    const sql = neon(process.env.DATABASE_URL);
    app = createApp((t, p = []) => sql.query(t, p), process.env);
  }
  return app(req, res);
}
