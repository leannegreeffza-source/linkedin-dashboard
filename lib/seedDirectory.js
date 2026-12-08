// Works out Clients, Client contacts and Staff from the jobs already in the tracker.
// Never overwrites anything: existing names are skipped. Only tidies records that an earlier
// "Fill from jobs" created and nobody has edited since.
import { splitPeople, isPersonName } from './directory';

const INTERNAL = new Set(['proposals', 'case studies', 'internal', 'turn left', 'turn left media', 'other', 'admin']);
const BUSINESS_WORDS = /\b(group|company|co|bank|media|ltd|pty|holdings|inc|global|healthy|business|banking|insurance|capital|partners|agency|studio|solutions|services)\b/i;
const looksLikePerson = (s) => /^[A-Z][a-z'-]+ [A-Z][a-z'-]+$/.test(s.trim()) && !BUSINESS_WORDS.test(s);
const lc = (s) => String(s || '').trim().toLowerCase();

// "ABSA - Clement Motale" -> { company: 'ABSA', person: 'Clement Motale' }
// "Standard Bank Vincenzia" (+ campaign "... - Vincenzia Leitich") -> { company: 'Standard Bank', person: 'Vincenzia Leitich' }
function splitClient(client, campaign, knownBases) {
  const name = String(client || '').trim();
  let company = name, extra = '';
  const dash = name.split(/\s+[-–]\s+/);
  if (dash.length > 1) { company = dash[0].trim(); extra = dash.slice(1).join(' ').trim(); }
  else {
    const base = knownBases.filter((b) => lc(name).startsWith(lc(b) + ' ')).sort((a, b) => b.length - a.length)[0];
    if (base) { company = base; extra = name.slice(base.length).trim(); }
  }
  if (!extra) return { company, person: '' };
  // expand a first name to a full name found in the campaign, e.g. "Vincenzia" -> "Vincenzia Leitich"
  const m = String(campaign || '').match(new RegExp(`\\b(${extra.split(' ')[0]}\\s+[A-Z][a-z'-]+)\\b`));
  const person = m ? m[1] : extra;
  return looksLikePerson(person) || /^[A-Z][a-z]+$/.test(person) ? { company, person } : { company: name, person: '' };
}

export function planSeed({ jobs, companies, contacts, staff, users }) {
  const plan = { companies: [], contacts: [], staff: [], removeCompanies: [], notes: [] };
  const allClients = [...new Set(jobs.map((j) => (j.client || '').trim()).filter(Boolean))];
  // bases = client names that are a prefix of another client name ("Standard Bank" for "Standard Bank Vincenzia")
  const bases = allClients.filter((c) => allClients.some((o) => o !== c && lc(o).startsWith(lc(c) + ' ')));

  const coByName = new Map(companies.map((c) => [lc(c.name), c]));
  const addCompany = (name, extra = {}) => {
    const k = lc(name);
    if (!name || INTERNAL.has(k) || coByName.has(k)) return coByName.get(k) || null;
    const rec = { name, industry: '', accountManagerId: '', status: 'Active', phone: '', email: '', website: '', vatNumber: '', address: '', notes: '', ...extra };
    plan.companies.push(rec);
    coByName.set(k, rec);
    return rec;
  };
  const ctKey = (name, coName) => `${lc(name)}|${lc(coName)}`;
  const coNameOf = (id) => companies.find((c) => c.id === id)?.name || '';
  const haveCt = new Set(contacts.map((c) => ctKey(c.name, coNameOf(c.companyId))));
  const addContact = (name, company, notes) => {
    const k = ctKey(name, company?.name);
    if (!name || haveCt.has(k)) return;
    haveCt.add(k);
    plan.contacts.push({ name, companyName: company?.name || '', title: '', email: '', phone: '', mobile: '', primary: 'No', notes });
  };

  // agencies that bring work in (e.g. Jula Media)
  const agencyJobs = {};
  for (const j of jobs) if (j.agency && lc(j.agency) !== 'direct') agencyJobs[j.agency] = (agencyJobs[j.agency] || 0) + 1;

  // 1. clients from real jobs
  for (const j of jobs) {
    if (INTERNAL.has(lc(j.client))) continue;
    const { company, person } = splitClient(j.client, j.campaignName, bases);
    const co = addCompany(company);
    if (person) addContact(person, co || coByName.get(lc(company)), `From job ${j.jobNumber}: ${j.campaignName}`);
  }
  for (const [agency, n] of Object.entries(agencyJobs)) {
    const existing = coByName.get(lc(agency));
    if (existing && !existing.id && !existing.notes) existing.notes = `Agency partner — ${n} job${n === 1 ? '' : 's'} come through ${agency}.`;
    else addCompany(agency, { notes: `Agency partner — ${n} job${n === 1 ? '' : 's'} come through ${agency}.` });
  }

  // 2. prospects from the "Proposals" job
  for (const j of jobs.filter((x) => lc(x.client) === 'proposals')) {
    for (const t of j.tasks || []) {
      if (t.section === 'archive') continue;
      const title = t.title.split(/\s+[-–]\s+/)[0].trim();
      const existing = [...coByName.values()].find((c) => lc(title) === lc(c.name) || lc(title).startsWith(lc(c.name) + ' '));
      if (existing) continue; // e.g. "Discovery Healthy Company" belongs to Discovery
      const note = `Prospect (Proposals): ${t.notes || t.title}${t.owner ? ` — ${t.owner}` : ''}`;
      if (looksLikePerson(title)) addContact(title, null, note);
      else addCompany(title, { status: 'Prospect', notes: note });
    }
  }

  // 3. tidy: companies an earlier fill created from person/internal client names, never edited since
  for (const c of companies) {
    const auto = String(c.createdBy || '').includes('(from jobs)') && c.updatedAt === c.createdAt;
    if (!auto || contacts.some((x) => x.companyId === c.id)) continue;
    const { company, person } = splitClient(c.name, jobs.find((j) => lc(j.client) === lc(c.name))?.campaignName, bases);
    if (INTERNAL.has(lc(c.name)) || (person && lc(company) !== lc(c.name))) {
      plan.removeCompanies.push(c);
      if (person && !coByName.has(lc(company))) addCompany(company);
    }
  }

  // 4. staff from leads and task owners
  const haveSt = new Set(staff.map((s) => lc(s.name)));
  for (const j of jobs) {
    for (const n of [...splitPeople(j.projectLead), ...splitPeople(j.coLead), ...(j.tasks || []).flatMap((t) => splitPeople(t.owner))]) {
      if (!isPersonName(n) || haveSt.has(lc(n))) continue;
      haveSt.add(lc(n));
      const u = users.find((x) => lc(x.name) === lc(n) || lc(x.name).split(' ')[0] === lc(n));
      plan.staff.push({ name: n, fullName: u?.name || '', title: '', department: '', email: u?.email || '', phone: '', status: 'Active', notes: '' });
    }
  }
  return plan;
}
