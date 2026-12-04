// Storage layer.
// Production: Upstash Redis (add it from Vercel → Storage → Upstash/Redis; env vars are injected automatically).
// Local dev without Redis: a JSON file in ./.data/db.json.
import { Redis } from '@upstash/redis';
import fs from 'fs';
import path from 'path';

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const PREFIX = 'jt:';
let redis = null;
if (url && token) redis = new Redis({ url, token });

export function storageReady() {
  return Boolean(redis) || !process.env.VERCEL;
}

export class StorageNotConfigured extends Error {
  constructor() {
    super('Database not connected. In Vercel, open the project → Storage → connect an Upstash Redis database, then redeploy.');
  }
}

// ---------- file fallback (local only) ----------
const FILE = path.join(process.cwd(), '.data', 'db.json');
function readFile() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; }
}
function writeFile(db) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}
function parse(v) {
  if (v == null) return null;
  if (typeof v === 'string') { try { return JSON.parse(v); } catch { return v; } }
  return v;
}

function guard() {
  if (!redis && process.env.VERCEL) throw new StorageNotConfigured();
}

// Hash helpers: a "collection" is a Redis hash of id -> JSON.
export async function hGetAll(coll) {
  guard();
  if (redis) {
    const res = (await redis.hgetall(PREFIX + coll)) || {};
    return Object.values(res).map(parse).filter(Boolean);
  }
  return Object.values(readFile()[coll] || {});
}

export async function hGet(coll, id) {
  guard();
  if (redis) return parse(await redis.hget(PREFIX + coll, id));
  return (readFile()[coll] || {})[id] || null;
}

export async function hSet(coll, id, value) {
  guard();
  if (redis) { await redis.hset(PREFIX + coll, { [id]: JSON.stringify(value) }); return value; }
  const db = readFile();
  db[coll] = db[coll] || {};
  db[coll][id] = value;
  writeFile(db);
  return value;
}

export async function hSetMany(coll, entries) {
  guard();
  if (!entries.length) return;
  if (redis) {
    const obj = {};
    for (const [id, v] of entries) obj[id] = JSON.stringify(v);
    await redis.hset(PREFIX + coll, obj);
    return;
  }
  const db = readFile();
  db[coll] = db[coll] || {};
  for (const [id, v] of entries) db[coll][id] = v;
  writeFile(db);
}

export async function hDel(coll, id) {
  guard();
  if (redis) { await redis.hdel(PREFIX + coll, id); return; }
  const db = readFile();
  if (db[coll]) delete db[coll][id];
  writeFile(db);
}

export function newId(prefix = '') {
  return prefix + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
}
