import {
  CustomFolder,
  EmailMessage,
  SheetContact,
  SheetDatabaseState,
  SheetMailLog,
  SheetNote,
  UserPreferences,
} from '../types';
import { AuthExpiredError } from './gmailService';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';

export const DEFAULT_DB_TITLE = 'BoxReview_Master_Database';
const LEGACY_DB_TITLE = 'Yahoo_Master_Database';

const TAB_NAMES = {
  MAIL_LOG: 'Mail_Log',
  CUSTOM_FOLDERS: 'Custom_Folders',
  CONTACTS: 'Contacts',
  NOTES_TASKS: 'Notes_Tasks',
  PREFERENCES: 'Preferences',
} as const;

const HEADERS: Record<string, string[]> = {
  [TAB_NAMES.MAIL_LOG]: [
    'MessageID',
    'ThreadID',
    'From',
    'To',
    'Subject',
    'Folder',
    'Starred',
    'Snippet',
    'Notes',
    'SyncedAt',
  ],
  [TAB_NAMES.CUSTOM_FOLDERS]: ['FolderID', 'Name', 'Color', 'QueryOrFilter', 'CreatedAt'],
  [TAB_NAMES.CONTACTS]: ['ContactID', 'Name', 'Email', 'Company', 'Phone', 'Notes', 'UpdatedAt'],
  [TAB_NAMES.NOTES_TASKS]: ['NoteID', 'Title', 'Content', 'Status', 'UpdatedAt'],
  [TAB_NAMES.PREFERENCES]: ['Key', 'Value', 'UpdatedAt'],
};

const DEFAULT_PREFERENCES: UserPreferences = {
  density: 'comfortable',
  signature: 'Sent from Box Review Mail',
  defaultView: 'mail',
  theme: 'light',
  autoSyncInbox: true,
};

async function googleFetch<T>(url: string, accessToken: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new AuthExpiredError();
  }

  if (!res.ok) {
    const errText = await res.text();
    let msg = `Google Sheets request failed (${res.status})`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.error?.message) msg = parsed.error.message;
    } catch {
      // Keep default message
    }
    throw new Error(msg);
  }

  return res.json() as Promise<T>;
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match) return match[1];
  return trimmed;
}

function sheetIdStorageKey(uid: string) {
  return `box_review_master_sheet_id_${uid}`;
}

export function getSavedSheetId(uid: string): string | null {
  try {
    return (
      localStorage.getItem(sheetIdStorageKey(uid)) ||
      localStorage.getItem(`yahoo_master_sheet_id_${uid}`)
    );
  } catch {
    return null;
  }
}

export function saveSheetIdPointer(uid: string, spreadsheetId: string): void {
  try {
    localStorage.setItem(sheetIdStorageKey(uid), spreadsheetId);
  } catch {
    // Ignore storage errors
  }
}

interface SpreadsheetMetadata {
  spreadsheetId: string;
  spreadsheetUrl: string;
  properties: { title: string };
  sheets: Array<{ properties: { sheetId: number; title: string } }>;
}

async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  return googleFetch<SpreadsheetMetadata>(
    `${SHEETS_API}/${spreadsheetId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`,
    accessToken
  );
}

async function ensureRequiredTabs(
  accessToken: string,
  meta: SpreadsheetMetadata
): Promise<SpreadsheetMetadata> {
  const existingTitles = new Set(meta.sheets.map((s) => s.properties.title));
  const missingTabs = Object.values(TAB_NAMES).filter((t) => !existingTitles.has(t));

  if (missingTabs.length > 0) {
    await googleFetch(`${SHEETS_API}/${meta.spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: missingTabs.map((title) => ({
          addSheet: { properties: { title } },
        })),
      }),
    });

    // Write headers into newly added tabs
    await googleFetch(`${SHEETS_API}/${meta.spreadsheetId}/values:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: missingTabs.map((title) => ({
          range: `'${title}'!A1`,
          values: [HEADERS[title]],
        })),
      }),
    });

    return getSpreadsheetMetadata(accessToken, meta.spreadsheetId);
  }

  return meta;
}

export async function createYahooDatabaseSpreadsheet(
  accessToken: string,
  uid: string
): Promise<SpreadsheetMetadata> {
  const created = await googleFetch<SpreadsheetMetadata>(SHEETS_API, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: DEFAULT_DB_TITLE },
      sheets: Object.values(TAB_NAMES).map((title) => ({
        properties: { title },
      })),
    }),
  });

  const now = new Date().toISOString();
  await googleFetch(`${SHEETS_API}/${created.spreadsheetId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: [
        ...Object.entries(HEADERS).map(([tab, row]) => ({
          range: `'${tab}'!A1`,
          values: [row],
        })),
        {
          range: `'${TAB_NAMES.CUSTOM_FOLDERS}'!A2`,
          values: [
            ['fld_priority', 'VIP & Priority', '#6001D2', 'is:important', now],
            ['fld_receipts', 'Bills & Receipts', '#0F766E', 'receipt OR invoice OR order', now],
            ['fld_newsletters', 'Newsletters', '#B45309', 'unsubscribe OR newsletter', now],
          ],
        },
        {
          range: `'${TAB_NAMES.NOTES_TASKS}'!A2`,
          values: [
            [
              'note_welcome',
              'Welcome to Box Review Sheet DB',
              'Your custom folders, contacts, notes, and logged emails are saved directly in this Google Sheet.',
              'Active',
              now,
            ],
          ],
        },
        {
          range: `'${TAB_NAMES.PREFERENCES}'!A2`,
          values: [
            ['density', DEFAULT_PREFERENCES.density, now],
            ['signature', DEFAULT_PREFERENCES.signature, now],
            ['defaultView', DEFAULT_PREFERENCES.defaultView, now],
            ['theme', DEFAULT_PREFERENCES.theme, now],
            ['autoSyncInbox', String(DEFAULT_PREFERENCES.autoSyncInbox), now],
          ],
        },
      ],
    }),
  });

  saveSheetIdPointer(uid, created.spreadsheetId);
  return created;
}

export async function initOrFindDatabaseSheet(
  accessToken: string,
  uid: string
): Promise<SheetDatabaseState> {
  let meta: SpreadsheetMetadata | null = null;
  const savedId = getSavedSheetId(uid);

  if (savedId) {
    try {
      meta = await getSpreadsheetMetadata(accessToken, savedId);
    } catch (err) {
      if (err instanceof AuthExpiredError) throw err;
      meta = null;
    }
  }

  if (!meta) {
    // Search app-created spreadsheets in user's Google Drive
    const query = encodeURIComponent(
      `(name='${DEFAULT_DB_TITLE}' or name='${LEGACY_DB_TITLE}') and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`
    );
    const driveRes = await googleFetch<{
      files?: Array<{ id: string; name: string }>;
    }>(`${DRIVE_API}?q=${query}&fields=files(id,name)&orderBy=modifiedTime desc`, accessToken);

    if (driveRes.files && driveRes.files.length > 0) {
      meta = await getSpreadsheetMetadata(accessToken, driveRes.files[0].id);
      saveSheetIdPointer(uid, meta.spreadsheetId);
    }
  }

  if (!meta) {
    meta = await createYahooDatabaseSpreadsheet(accessToken, uid);
  } else {
    meta = await ensureRequiredTabs(accessToken, meta);
  }

  return loadDatabaseState(accessToken, meta.spreadsheetId, meta);
}

export async function connectCustomSpreadsheet(
  accessToken: string,
  uid: string,
  sheetIdOrUrl: string
): Promise<SheetDatabaseState> {
  const spreadsheetId = extractSpreadsheetId(sheetIdOrUrl);
  if (!spreadsheetId) {
    throw new Error('Please enter a valid Google Sheets URL or Spreadsheet ID.');
  }
  let meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  meta = await ensureRequiredTabs(accessToken, meta);
  saveSheetIdPointer(uid, meta.spreadsheetId);
  return loadDatabaseState(accessToken, meta.spreadsheetId, meta);
}

export async function loadDatabaseState(
  accessToken: string,
  spreadsheetId: string,
  existingMeta?: SpreadsheetMetadata
): Promise<SheetDatabaseState> {
  const meta = existingMeta || (await ensureRequiredTabs(accessToken, await getSpreadsheetMetadata(accessToken, spreadsheetId)));

  const ranges = Object.values(TAB_NAMES)
    .map((tab) => `ranges=${encodeURIComponent(`'${tab}'!A2:J500`)}`)
    .join('&');

  const batch = await googleFetch<{
    valueRanges: Array<{ range: string; values?: string[][] }>;
  }>(`${SHEETS_API}/${spreadsheetId}/values:batchGet?${ranges}`, accessToken);

  const [mailRows, folderRows, contactRows, noteRows, prefRows] = batch.valueRanges.map(
    (vr) => vr.values || []
  );

  const mailLogs: SheetMailLog[] = mailRows
    .filter((r) => r[0])
    .map((r) => ({
      messageId: r[0] || '',
      threadId: r[1] || '',
      from: r[2] || '',
      to: r[3] || '',
      subject: r[4] || '',
      folder: r[5] || 'INBOX',
      starred: r[6] || 'No',
      snippet: r[7] || '',
      notes: r[8] || '',
      syncedAt: r[9] || '',
    }));

  const customFolders: CustomFolder[] = folderRows
    .filter((r) => r[0] && r[1])
    .map((r) => ({
      id: r[0],
      name: r[1],
      color: r[2] || '#6001D2',
      query: r[3] || '',
      createdAt: r[4] || '',
    }));

  const contacts: SheetContact[] = contactRows
    .filter((r) => r[0] && (r[1] || r[2]))
    .map((r) => ({
      id: r[0],
      name: r[1] || '',
      email: r[2] || '',
      company: r[3] || '',
      phone: r[4] || '',
      notes: r[5] || '',
      updatedAt: r[6] || '',
    }));

  const notes: SheetNote[] = noteRows
    .filter((r) => r[0] && r[1])
    .map((r) => ({
      id: r[0],
      title: r[1],
      content: r[2] || '',
      status: r[3] === 'Done' ? 'Done' : 'Active',
      updatedAt: r[4] || '',
    }));

  const prefs: UserPreferences = { ...DEFAULT_PREFERENCES };
  for (const r of prefRows) {
    if (r[0] === 'density' && (r[1] === 'compact' || r[1] === 'comfortable')) {
      prefs.density = r[1];
    } else if (r[0] === 'signature' && r[1] !== undefined) {
      prefs.signature = r[1];
    } else if (
      r[0] === 'defaultView' &&
      (r[1] === 'mail' || r[1] === 'portal' || r[1] === 'sheets' || r[1] === 'contacts')
    ) {
      prefs.defaultView = r[1];
    } else if (r[0] === 'theme' && (r[1] === 'light' || r[1] === 'dark')) {
      prefs.theme = r[1];
    } else if (r[0] === 'autoSyncInbox') {
      prefs.autoSyncInbox = r[1] === 'true';
    }
  }

  return {
    spreadsheetId: meta.spreadsheetId,
    spreadsheetTitle: meta.properties.title,
    spreadsheetUrl: meta.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${meta.spreadsheetId}/edit`,
    mailLogs,
    customFolders,
    contacts,
    notes,
    preferences: prefs,
    lastSyncedAt: new Date().toISOString(),
  };
}

async function rewriteTabRows(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  rows: string[][]
): Promise<void> {
  await googleFetch(
    `${SHEETS_API}/${spreadsheetId}/values/${encodeURIComponent(`'${tabName}'!A2:J1000`)}:clear`,
    accessToken,
    { method: 'POST' }
  );

  if (rows.length > 0) {
    await googleFetch(
      `${SHEETS_API}/${spreadsheetId}/values/${encodeURIComponent(`'${tabName}'!A2`)}?valueInputOption=USER_ENTERED`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({ values: rows }),
      }
    );
  }
}

export async function saveMailLogsToSheet(
  accessToken: string,
  spreadsheetId: string,
  logs: SheetMailLog[]
): Promise<void> {
  const rows = logs.map((l) => [
    l.messageId,
    l.threadId,
    l.from,
    l.to,
    l.subject,
    l.folder,
    l.starred,
    l.snippet,
    l.notes,
    l.syncedAt,
  ]);
  await rewriteTabRows(accessToken, spreadsheetId, TAB_NAMES.MAIL_LOG, rows);
}

export function emailToSheetLog(
  email: EmailMessage,
  folder: string,
  notes = ''
): SheetMailLog {
  return {
    messageId: email.id,
    threadId: email.threadId,
    from: email.from || email.fromEmail,
    to: email.to,
    subject: email.subject,
    folder,
    starred: email.isStarred ? 'Yes' : 'No',
    snippet: email.snippet.slice(0, 180),
    notes,
    syncedAt: new Date().toISOString(),
  };
}

export async function saveCustomFoldersToSheet(
  accessToken: string,
  spreadsheetId: string,
  folders: CustomFolder[]
): Promise<void> {
  const rows = folders.map((f) => [f.id, f.name, f.color, f.query, f.createdAt]);
  await rewriteTabRows(accessToken, spreadsheetId, TAB_NAMES.CUSTOM_FOLDERS, rows);
}

export async function saveContactsToSheet(
  accessToken: string,
  spreadsheetId: string,
  contacts: SheetContact[]
): Promise<void> {
  const rows = contacts.map((c) => [
    c.id,
    c.name,
    c.email,
    c.company,
    c.phone,
    c.notes,
    c.updatedAt,
  ]);
  await rewriteTabRows(accessToken, spreadsheetId, TAB_NAMES.CONTACTS, rows);
}

export async function saveNotesToSheet(
  accessToken: string,
  spreadsheetId: string,
  notes: SheetNote[]
): Promise<void> {
  const rows = notes.map((n) => [n.id, n.title, n.content, n.status, n.updatedAt]);
  await rewriteTabRows(accessToken, spreadsheetId, TAB_NAMES.NOTES_TASKS, rows);
}

export async function syncIncomingInboxToSheet(
  accessToken: string,
  spreadsheetId: string,
  existingLogs: SheetMailLog[],
  inboxEmails: EmailMessage[]
): Promise<{ updatedLogs: SheetMailLog[]; newCount: number }> {
  const existingMap = new Map(existingLogs.map((l) => [l.messageId, l]));
  let newCount = 0;

  const incomingIds = new Set<string>();
  const freshEntries: SheetMailLog[] = [];

  for (const email of inboxEmails) {
    incomingIds.add(email.id);
    const prev = existingMap.get(email.id);
    if (!prev) {
      newCount += 1;
      freshEntries.push(emailToSheetLog(email, 'INBOX'));
    } else {
      freshEntries.push({
        ...emailToSheetLog(email, prev.folder || 'INBOX', prev.notes),
        syncedAt: prev.syncedAt || new Date().toISOString(),
      });
    }
  }

  const remainingOld = existingLogs.filter((l) => !incomingIds.has(l.messageId));
  const updatedLogs = [...freshEntries, ...remainingOld];

  if (newCount > 0 || existingLogs.length === 0) {
    await saveMailLogsToSheet(accessToken, spreadsheetId, updatedLogs);
  }

  return { updatedLogs, newCount };
}

export async function savePreferencesToSheet(
  accessToken: string,
  spreadsheetId: string,
  prefs: UserPreferences
): Promise<void> {
  const now = new Date().toISOString();
  const rows = [
    ['density', prefs.density, now],
    ['signature', prefs.signature, now],
    ['defaultView', prefs.defaultView, now],
    ['theme', prefs.theme, now],
    ['autoSyncInbox', String(prefs.autoSyncInbox), now],
  ];
  await rewriteTabRows(accessToken, spreadsheetId, TAB_NAMES.PREFERENCES, rows);
}
