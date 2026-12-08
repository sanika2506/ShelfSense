import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { createDemo } from '../src/lib/demo.js';

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) in your local environment.');
}
const client = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const email = 'demo@shelfsense.app';

function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

async function findDemo() {
  for (let page = 1; ; page++) {
    const { users } = unwrap(await client.auth.admin.listUsers({ page, perPage: 100 }));
    const user = users.find((entry) => entry.email?.toLowerCase() === email);
    if (user || users.length < 100) return user;
  }
}

let user = await findDemo();
const existing = Boolean(user);
if (!user) {
  const password = process.env.SUPABASE_DEMO_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error('Set SUPABASE_DEMO_PASSWORD to a private password of at least 8 characters before creating the Supabase demo account.');
  }
  user = unwrap(await client.auth.admin.createUser({ email, password, email_confirm: true })).user;
}
const owner_id = user.id;
function fixtureId(key) {
  const hash = createHash('sha256').update(`${owner_id}:${key}`).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}
const demo = createDemo();
for (const table of ['products', 'batches', 'sales', 'events']) {
  const rows = demo[table].map((row) => ({
    ...row, owner_id, id: fixtureId(row.id),
    ...(row.product_id ? { product_id: fixtureId(row.product_id) } : {}),
  }));
  unwrap(await client.from(table).upsert(rows, { onConflict: 'id', ignoreDuplicates: true }));
}
const { latitude, longitude } = demo.settings;
unwrap(await client.from('shop_settings').upsert({ owner_id, latitude, longitude }, { onConflict: 'owner_id', ignoreDuplicates: true }));
console.log(`Demo inventory seeded for ${email}.${existing ? ' Existing account credentials were preserved.' : ''}`);
