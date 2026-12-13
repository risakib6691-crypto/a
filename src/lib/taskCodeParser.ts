export interface ParsedTaskCodeItem {
  title: string;
  websiteUrl: string;
  category: string;
  description: string;
  fee: number;
  status: 'active' | 'paused';
}

export interface TaskCodeParseResult {
  tasks: ParsedTaskCodeItem[];
  error: string | null;
}

export const SINGLE_TASK_CODE_TEMPLATE = `{
  "title": "Review Partner Landing Page",
  "websiteUrl": "https://example.com/",
  "category": "Website Audit",
  "fee": 1.5,
  "status": "active",
  "description": "Visit the website, test mobile layout and loading speed, and write a brief review."
}`;

export const BULK_TASKS_CODE_TEMPLATE = `[
  {
    "title": "Check Homepage Speed & Navigation",
    "websiteUrl": "https://example.com/",
    "category": "Website Audit",
    "fee": 1.5,
    "status": "active",
    "description": "Open the homepage, verify header links load cleanly, and submit feedback."
  },
  {
    "title": "Verify Checkout Flow Usability",
    "websiteUrl": "https://example.com/pricing",
    "category": "UX Review",
    "fee": 2.0,
    "status": "active",
    "description": "Inspect the pricing page layout and check button responsiveness on mobile."
  },
  {
    "title": "SEO Meta & Title Inspection",
    "websiteUrl": "https://example.com/about",
    "category": "SEO Check",
    "fee": 1.25,
    "status": "active",
    "description": "Review page headings, readability, and footer links."
  }
]`;

function stripCodeWrappers(raw: string): string {
  let cleaned = raw.trim();

  // Remove markdown fenced code block wrappers if pasted
  const fenceMatch = cleaned.match(/^```(?:json|js|ts|javascript|typescript)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  // Strip optional JS variable / export prefix (e.g. "const tasks = [...];")
  cleaned = cleaned
    .replace(/^(?:export\s+default\s+|(?:const|let|var)\s+[a-zA-Z_$][\w$]*\s*=\s*)/i, '')
    .replace(/;\s*$/, '')
    .trim();

  // Remove trailing commas before closing ] or }
  cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');

  return cleaned;
}

function normalizeParsedRecord(raw: unknown, index: number): { item?: ParsedTaskCodeItem; error?: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { error: `Task #${index + 1}: expected a task object.` };
  }

  const obj = raw as Record<string, unknown>;
  const rawTitle = obj.title ?? obj.name ?? '';
  const rawUrl = obj.websiteUrl ?? obj.url ?? obj.link ?? '';
  const rawCategory = obj.category ?? obj.type ?? 'Website Audit';
  const rawDescription = obj.description ?? obj.instructions ?? obj.desc ?? '';
  const rawFee = obj.fee ?? obj.reward ?? obj.amount ?? 0;
  const rawStatus = obj.status === 'paused' ? 'paused' : 'active';

  const title = String(rawTitle).trim().slice(0, 160);
  const websiteUrl = String(rawUrl).trim().slice(0, 500);
  const category = (String(rawCategory).trim() || 'Website Audit').slice(0, 60);
  const description = String(rawDescription).trim().slice(0, 1000);
  const feeNum = Math.round(Number(rawFee) * 100) / 100;

  if (title.length < 2) {
    return { error: `Task #${index + 1}: "title" must be at least 2 characters.` };
  }
  if (!/^https?:\/\/.+/i.test(websiteUrl) || websiteUrl.length < 8) {
    return { error: `Task #${index + 1} ("${title}"): "websiteUrl" must start with http:// or https://.` };
  }
  if (!Number.isFinite(feeNum) || feeNum <= 0 || feeNum > 10000) {
    return { error: `Task #${index + 1} ("${title}"): "fee" must be between 0.01 and 10000 USDT.` };
  }

  return {
    item: {
      title,
      websiteUrl,
      category,
      description,
      fee: feeNum,
      status: rawStatus,
    },
  };
}

export function parseTasksCode(rawInput: string): TaskCodeParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { tasks: [], error: null };
  }

  const cleaned = stripCodeWrappers(trimmed);

  // Path 1: JSON object or array
  if (cleaned.startsWith('{') || cleaned.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(cleaned);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      if (list.length === 0) {
        return { tasks: [], error: 'Task array is empty. Add at least 1 task object.' };
      }
      if (list.length > 100) {
        return { tasks: [], error: 'Maximum 100 tasks can be imported at once.' };
      }
      const tasks: ParsedTaskCodeItem[] = [];
      for (let i = 0; i < list.length; i += 1) {
        const res = normalizeParsedRecord(list[i], i);
        if (res.error || !res.item) {
          return { tasks: [], error: res.error || `Invalid task at index ${i}.` };
        }
        tasks.push(res.item);
      }
      return { tasks, error: null };
    } catch (err) {
      return {
        tasks: [],
        error: `Code syntax error: ${err instanceof Error ? err.message : 'Invalid JSON syntax.'}`,
      };
    }
  }

  // Path 2: Pipe-delimited lines -> Title | https://url.com | 1.50 | Category | Description
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//') && !l.startsWith('#'));

  if (lines.length > 0 && lines.every((l) => l.includes('|'))) {
    if (lines.length > 100) {
      return { tasks: [], error: 'Maximum 100 tasks can be imported at once.' };
    }
    const tasks: ParsedTaskCodeItem[] = [];
    for (let i = 0; i < lines.length; i += 1) {
      const parts = lines[i].split('|').map((p) => p.trim());
      const [t, u, f, c, d] = parts;
      const res = normalizeParsedRecord(
        {
          title: t || '',
          websiteUrl: u || '',
          fee: f ? Number(f) : 0,
          category: c || 'Website Audit',
          description: d || '',
          status: 'active',
        },
        i
      );
      if (res.error || !res.item) {
        return { tasks: [], error: res.error || `Invalid line #${i + 1}.` };
      }
      tasks.push(res.item);
    }
    return { tasks, error: null };
  }

  return {
    tasks: [],
    error:
      'Enter valid JSON ({ ... } or [ { ... } ]) or pipe-separated lines (Title | https://url.com | 1.50 | Category | Description).',
  };
}
