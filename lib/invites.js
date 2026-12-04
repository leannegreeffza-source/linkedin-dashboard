import { hGetAll, hSet, hDel } from './store';

const DAYS = 7;

function origin(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  const h = req.headers;
  const host = h.get('x-forwarded-host') || h.get('host');
  const proto = h.get('x-forwarded-proto') || (host?.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

// Creates a one-time link; any older links for the same user stop working.
export async function createInvite(user, req) {
  const all = await hGetAll('invites');
  for (const inv of all) if (inv.userId === user.id || inv.expires < Date.now()) await hDel('invites', inv.token);
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = Buffer.from(bytes).toString('base64url');
  await hSet('invites', token, { token, userId: user.id, expires: Date.now() + DAYS * 86400000 });
  return `${origin(req)}/invite/${token}`;
}
