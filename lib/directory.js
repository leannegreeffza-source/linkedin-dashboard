// Directory of Clients (companies), Client contacts (people), Staff and Suppliers.
// The same config drives validation on the server and the forms/tables in the app.

export const DIRECTORY = {
  companies: {
    label: 'Clients (Companies)', short: 'Companies', singular: 'Company', unique: 'name',
    fields: [
      { key: 'name', label: 'Company name', required: true, table: true },
      { key: 'industry', label: 'Industry', table: true },
      { key: 'accountManagerId', label: 'Account manager', type: 'ref', ref: 'staff', table: true },
      { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Prospect', 'Inactive'], default: 'Active', table: true },
      { key: 'phone', label: 'Phone', type: 'tel' },
      { key: 'email', label: 'General email', type: 'email' },
      { key: 'website', label: 'Website', type: 'url' },
      { key: 'vatNumber', label: 'VAT / Reg number' },
      { key: 'address', label: 'Address', type: 'textarea', wide: true },
      { key: 'notes', label: 'Notes', type: 'textarea', wide: true },
    ],
  },
  contacts: {
    label: 'Client Contacts', short: 'Contacts', singular: 'Contact', unique: 'email',
    fields: [
      { key: 'name', label: 'Full name', required: true, table: true },
      { key: 'companyId', label: 'Company', type: 'ref', ref: 'companies', table: true },
      { key: 'title', label: 'Job title', table: true },
      { key: 'email', label: 'Email', type: 'email', table: true },
      { key: 'phone', label: 'Phone', type: 'tel', table: true },
      { key: 'mobile', label: 'Mobile', type: 'tel' },
      { key: 'primary', label: 'Main contact for this company', type: 'select', options: ['No', 'Yes'], default: 'No' },
      { key: 'notes', label: 'Notes', type: 'textarea', wide: true },
    ],
  },
  staff: {
    label: 'Staff', short: 'Staff', singular: 'Staff member', unique: 'name',
    fields: [
      { key: 'name', label: 'Name (as used in the tracker)', required: true, table: true },
      { key: 'fullName', label: 'Full name', table: true },
      { key: 'title', label: 'Job title', table: true },
      { key: 'department', label: 'Department' },
      { key: 'email', label: 'Email', type: 'email', table: true },
      { key: 'phone', label: 'Phone', type: 'tel', table: true },
      { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'], default: 'Active', table: true },
      { key: 'notes', label: 'Notes', type: 'textarea', wide: true },
    ],
  },
  suppliers: {
    label: 'Suppliers', short: 'Suppliers', singular: 'Supplier', unique: 'name',
    fields: [
      { key: 'name', label: 'Supplier name', required: true, table: true },
      { key: 'category', label: 'Service / category', table: true },
      { key: 'contactPerson', label: 'Contact person', table: true },
      { key: 'email', label: 'Email', type: 'email', table: true },
      { key: 'phone', label: 'Phone', type: 'tel', table: true },
      { key: 'website', label: 'Website', type: 'url' },
      { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'], default: 'Active', table: true },
      { key: 'notes', label: 'Notes', type: 'textarea', wide: true },
    ],
  },
};

export const DIRECTORY_TYPES = Object.keys(DIRECTORY);

export function cleanRecord(type, input = {}) {
  const cfg = DIRECTORY[type];
  const out = {};
  for (const f of cfg.fields) {
    let v = input[f.key] == null ? '' : String(input[f.key]).trim().slice(0, f.type === 'textarea' ? 4000 : 300);
    if (f.type === 'select' && !f.options.includes(v)) v = f.default || f.options[0];
    if (f.type === 'email') v = v.toLowerCase();
    if (f.type === 'url' && v && !/^https?:\/\//i.test(v)) v = 'https://' + v;
    out[f.key] = v;
  }
  return out;
}

export function validateRecord(type, rec) {
  const cfg = DIRECTORY[type];
  for (const f of cfg.fields) {
    if (f.required && !rec[f.key]) return `${f.label} is required.`;
    if (f.type === 'email' && rec[f.key] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rec[f.key])) return `${f.label} doesn't look like a valid email.`;
  }
  return null;
}

// Split "Marius & Cara" / "Sam | Zin" / "Natalie, Zin" into names.
export function splitPeople(s) {
  return String(s || '').split(/\s*(?:&|,|\/|\||\band\b)\s*/i).map((x) => x.trim()).filter(Boolean);
}

const NOT_PEOPLE = new Set(['client', 'tbc', 'tbd', 'all', 'team', 'n/a', 'na', '-', '—', 'designer', 'design', 'dev', 'developer', 'agency', 'supplier']);
export const isPersonName = (n) => n && !NOT_PEOPLE.has(n.toLowerCase()) && n.length <= 40;
