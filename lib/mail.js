// Optional: sends invite emails through Resend (https://resend.com) when RESEND_API_KEY and EMAIL_FROM are set.
// Without them, the admin uses "Copy link" or "Open in email" (their own mail app) instead.
export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendEmail({ to, subject, text, html }) {
  if (!emailConfigured()) throw new Error('Automatic email is not set up. Use "Open in email" or "Copy link" instead.');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text, html }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Email failed to send (${res.status}): ${body.slice(0, 200)}`);
  }
}

export function inviteMessage({ name, link, inviter, password, email }) {
  const subject = 'Your access to the Turn Left Job Tracker';
  const lines = [
    `Hi ${name || ''},`.trim(),
    '',
    `${inviter || 'Your admin'} has given you access to the Turn Left Job Tracker.`,
    '',
  ];
  if (link) lines.push('Set your password and sign in here (link valid for 7 days):', link, '');
  if (password) lines.push(`Email: ${email}`, `Temporary password: ${password}`, '', 'Please change it after signing in.', '');
  lines.push('This access is personal to you — please do not share it.');
  return { subject, text: lines.join('\n') };
}
