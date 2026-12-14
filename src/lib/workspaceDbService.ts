import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  CustomFolder,
  MailLogEntry,
  UserPreferences,
  WorkspaceContact,
  WorkspaceDatabaseState,
  WorkspaceNote,
} from '../types';
import { db } from './googleAuth';
import { handleFirestoreError, OperationType } from './signInTracker';

export const DEFAULT_PREFERENCES: UserPreferences = {
  density: 'comfortable',
  signature: 'Box Review Workspace',
  defaultView: 'tasks',
  theme: 'light',
  autoSyncInbox: false,
};

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof val === 'object' && 'seconds' in val) {
    return new Date(Number((val as { seconds: number }).seconds) * 1000).toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

async function ensureWorkspaceRootAndSeed(uid: string): Promise<void> {
  const rootPath = `users/${uid}`;
  const rootRef = doc(db, 'users', uid);

  let rootSnap;
  try {
    rootSnap = await getDoc(rootRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, rootPath);
  }

  if (rootSnap.exists()) {
    return;
  }

  try {
    await setDoc(rootRef, {
      uid,
      initialized: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, rootPath);
  }

  const batch = writeBatch(db);

  const starterFolders = [
    { id: 'fld_priority', name: 'VIP & Priority', color: '#3390EC', query: 'priority' },
    { id: 'fld_billing', name: 'Bills & Receipts', color: '#0F766E', query: 'billing' },
    { id: 'fld_reading', name: 'Saved Reading', color: '#B45309', query: 'reading' },
  ];

  for (const f of starterFolders) {
    batch.set(doc(db, 'users', uid, 'customFolders', f.id), {
      ownerUid: uid,
      id: f.id,
      name: f.name,
      color: f.color,
      query: f.query,
      createdAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'users', uid, 'notes', 'note_welcome'), {
    ownerUid: uid,
    id: 'note_welcome',
    title: 'Welcome to Box Review Workspace',
    content:
      'Your custom folders, contacts, notes, and workspace preferences are stored securely in your private Box Review cloud database.',
    status: 'Active',
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', uid, 'preferences', 'settings'), {
    ownerUid: uid,
    density: DEFAULT_PREFERENCES.density,
    signature: DEFAULT_PREFERENCES.signature,
    defaultView: DEFAULT_PREFERENCES.defaultView,
    theme: DEFAULT_PREFERENCES.theme,
    autoSyncInbox: DEFAULT_PREFERENCES.autoSyncInbox,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/seed`);
  }
}

export async function loadWorkspaceDb(uid: string): Promise<WorkspaceDatabaseState> {
  await ensureWorkspaceRootAndSeed(uid);

  const mailLogsPath = `users/${uid}/mailLogs`;
  const foldersPath = `users/${uid}/customFolders`;
  const contactsPath = `users/${uid}/contacts`;
  const notesPath = `users/${uid}/notes`;
  const prefsPath = `users/${uid}/preferences/settings`;

  let mailLogs: MailLogEntry[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'mailLogs'),
      where('ownerUid', '==', uid),
      orderBy('syncedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    mailLogs = snap.docs.map((d) => {
      const data = d.data();
      return {
        messageId: String(data.messageId || d.id),
        threadId: String(data.threadId || ''),
        from: String(data.from || ''),
        to: String(data.to || ''),
        subject: String(data.subject || ''),
        folder: String(data.folder || 'General'),
        starred: data.starred === 'Yes' ? 'Yes' : 'No',
        snippet: String(data.snippet || ''),
        notes: String(data.notes || ''),
        syncedAt: toIsoString(data.syncedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, mailLogsPath);
  }

  let customFolders: CustomFolder[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'customFolders'),
      where('ownerUid', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    customFolders = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        name: String(data.name || ''),
        color: String(data.color || '#3390EC'),
        query: String(data.query || ''),
        createdAt: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, foldersPath);
  }

  let contacts: WorkspaceContact[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'contacts'),
      where('ownerUid', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    contacts = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        name: String(data.name || ''),
        email: String(data.email || ''),
        company: String(data.company || ''),
        phone: String(data.phone || ''),
        notes: String(data.notes || ''),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, contactsPath);
  }

  let notes: WorkspaceNote[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'notes'),
      where('ownerUid', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    notes = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        title: String(data.title || ''),
        content: String(data.content || ''),
        status: data.status === 'Done' ? 'Done' : 'Active',
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, notesPath);
  }

  let preferences: UserPreferences = { ...DEFAULT_PREFERENCES };
  try {
    const pSnap = await getDoc(doc(db, 'users', uid, 'preferences', 'settings'));
    if (pSnap.exists()) {
      const d = pSnap.data();
      preferences = {
        density: d.density === 'compact' ? 'compact' : 'comfortable',
        signature: typeof d.signature === 'string' ? d.signature : DEFAULT_PREFERENCES.signature,
        defaultView:
          d.defaultView === 'tasks' ||
          d.defaultView === 'wallet' ||
          d.defaultView === 'database' ||
          d.defaultView === 'contacts'
            ? d.defaultView
            : 'tasks',
        theme: d.theme === 'dark' ? 'dark' : 'light',
        autoSyncInbox: false,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, prefsPath);
  }

  return {
    mailLogs,
    customFolders,
    contacts,
    notes,
    preferences,
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function createCustomFolderInDb(
  uid: string,
  name: string,
  queryStr: string,
  color: string
): Promise<CustomFolder> {
  const id = sanitizeDocId(`fld_${Date.now()}`);
  const folder: CustomFolder = {
    id,
    name: name.trim().slice(0, 80),
    color: color.slice(0, 32),
    query: queryStr.trim().slice(0, 300),
    createdAt: new Date().toISOString(),
  };

  const path = `users/${uid}/customFolders/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'customFolders', id), {
      ownerUid: uid,
      id: folder.id,
      name: folder.name,
      color: folder.color,
      query: folder.query,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return folder;
}

export async function deleteCustomFolderFromDb(uid: string, folderId: string): Promise<void> {
  const safeId = sanitizeDocId(folderId);
  const path = `users/${uid}/customFolders/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customFolders', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addContactInDb(
  uid: string,
  contact: Omit<WorkspaceContact, 'id' | 'updatedAt'>
): Promise<WorkspaceContact> {
  const id = sanitizeDocId(`cnt_${Date.now()}`);
  const entry: WorkspaceContact = {
    id,
    name: contact.name.trim().slice(0, 120),
    email: contact.email.trim().slice(0, 160),
    company: (contact.company || '').trim().slice(0, 120),
    phone: (contact.phone || '').trim().slice(0, 40),
    notes: (contact.notes || '').trim().slice(0, 500),
    updatedAt: new Date().toISOString(),
  };

  const path = `users/${uid}/contacts/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'contacts', id), {
      ownerUid: uid,
      id: entry.id,
      name: entry.name,
      email: entry.email,
      company: entry.company,
      phone: entry.phone,
      notes: entry.notes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return entry;
}

export async function deleteContactFromDb(uid: string, contactId: string): Promise<void> {
  const safeId = sanitizeDocId(contactId);
  const path = `users/${uid}/contacts/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'contacts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addNoteInDb(
  uid: string,
  title: string,
  content: string
): Promise<WorkspaceNote> {
  const id = sanitizeDocId(`note_${Date.now()}`);
  const entry: WorkspaceNote = {
    id,
    title: title.trim().slice(0, 200),
    content: content.trim().slice(0, 2000),
    status: 'Active',
    updatedAt: new Date().toISOString(),
  };

  const path = `users/${uid}/notes/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notes', id), {
      ownerUid: uid,
      id: entry.id,
      title: entry.title,
      content: entry.content,
      status: entry.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return entry;
}

export async function toggleNoteInDb(
  uid: string,
  note: WorkspaceNote
): Promise<'Active' | 'Done'> {
  const safeId = sanitizeDocId(note.id);
  const nextStatus: 'Active' | 'Done' = note.status === 'Done' ? 'Active' : 'Done';
  const path = `users/${uid}/notes/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notes', safeId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return nextStatus;
}

export async function deleteNoteFromDb(uid: string, noteId: string): Promise<void> {
  const safeId = sanitizeDocId(noteId);
  const path = `users/${uid}/notes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePreferencesToDb(
  uid: string,
  prefs: UserPreferences
): Promise<UserPreferences> {
  const sanitized: UserPreferences = {
    density: prefs.density === 'compact' ? 'compact' : 'comfortable',
    signature: prefs.signature.slice(0, 500),
    defaultView:
      prefs.defaultView === 'tasks' ||
      prefs.defaultView === 'wallet' ||
      prefs.defaultView === 'database' ||
      prefs.defaultView === 'contacts'
        ? prefs.defaultView
        : 'tasks',
    theme: prefs.theme === 'dark' ? 'dark' : 'light',
    autoSyncInbox: false,
  };

  const path = `users/${uid}/preferences/settings`;
  const ref = doc(db, 'users', uid, 'preferences', 'settings');
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerUid: uid,
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
  return sanitized;
}

export async function saveMailLogToDb(
  uid: string,
  payload: {
    messageId: string;
    threadId: string;
    from: string;
    to: string;
    subject: string;
    folder: string;
    starred: boolean;
    snippet: string;
    notes?: string;
  }
): Promise<MailLogEntry> {
  const safeMsgId = sanitizeDocId(payload.messageId);
  const entry: MailLogEntry = {
    messageId: safeMsgId,
    threadId: sanitizeDocId(payload.threadId || safeMsgId),
    from: payload.from.trim().slice(0, 300),
    to: payload.to.trim().slice(0, 500),
    subject: payload.subject.trim().slice(0, 500),
    folder: (payload.folder || 'Inbox').trim().slice(0, 80),
    starred: payload.starred ? 'Yes' : 'No',
    snippet: payload.snippet.trim().slice(0, 300),
    notes: (payload.notes || '').trim().slice(0, 1000),
    syncedAt: new Date().toISOString(),
  };

  const path = `users/${uid}/mailLogs/${safeMsgId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'mailLogs', safeMsgId), {
      ownerUid: uid,
      messageId: entry.messageId,
      threadId: entry.threadId,
      from: entry.from,
      to: entry.to,
      subject: entry.subject,
      folder: entry.folder,
      starred: entry.starred,
      snippet: entry.snippet,
      notes: entry.notes,
      syncedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
  return entry;
}

