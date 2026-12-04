// Shared constants — mirror the guidelines in the Weekly Agency Tracker template.

export const SECTIONS = [
  { key: 'done', label: 'Done this week', icon: '✅', dateLabel: 'Started', tone: 'emerald' },
  { key: 'next', label: 'Next week', icon: '📅', dateLabel: 'Started', tone: 'sky' },
  { key: 'blockers', label: 'Blockers to address', icon: '🚧', dateLabel: 'Started', tone: 'rose' },
  { key: 'todo', label: 'Still to be done', icon: '♣', dateLabel: 'Started', tone: 'amber' },
  { key: 'archive', label: 'Archive (completed work)', icon: '📦', dateLabel: 'Completed', tone: 'slate' },
];

export const SECTION_KEYS = SECTIONS.map((s) => s.key);

export const TASK_STATUSES = ['Not started', 'In Progress', 'On Hold', 'Completed'];
export const PRIORITIES = ['High', 'Medium', 'Low', 'None'];
export const JOB_STATUSES = ['Active', 'On Hold', 'Pipeline', 'Completed'];

export const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1, None: 0 };

export const AGENCIES = ['Direct', 'Jula Media'];
