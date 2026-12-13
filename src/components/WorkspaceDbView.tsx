import React, { useEffect, useState } from 'react';
import {
  Archive,
  Check,
  Database,
  Folder,
  RefreshCw,
  Settings,
  StickyNote,
  Trash2,
  Users,
} from 'lucide-react';
import {
  CustomFolder,
  UserPreferences,
  WorkspaceContact,
  WorkspaceDatabaseState,
  WorkspaceNote,
} from '../types';

interface WorkspaceDbViewProps {
  workspaceDb: WorkspaceDatabaseState | null;
  loading: boolean;
  initialTab?: 'notes' | 'contacts' | 'folders' | 'preferences' | 'saved_logs';
  onRefresh: () => void;
  onRequestAddContact: (contact: Omit<WorkspaceContact, 'id' | 'updatedAt'>) => void;
  onRequestDeleteContact: (contact: WorkspaceContact) => void;
  onRequestAddNote: (title: string, content: string) => void;
  onRequestToggleNote: (note: WorkspaceNote) => void;
  onRequestDeleteNote: (note: WorkspaceNote) => void;
  onRequestCreateFolder: (name: string, query: string, color: string) => void;
  onRequestDeleteFolder: (folder: CustomFolder) => void;
  onRequestSavePrefs: (prefs: UserPreferences) => void;
}

const FOLDER_COLORS = ['#6001D2', '#0F766E', '#B45309', '#1D4ED8', '#BE123C'];

export const WorkspaceDbView: React.FC<WorkspaceDbViewProps> = ({
  workspaceDb,
  loading,
  initialTab = 'notes',
  onRefresh,
  onRequestAddContact,
  onRequestDeleteContact,
  onRequestAddNote,
  onRequestToggleNote,
  onRequestDeleteNote,
  onRequestCreateFolder,
  onRequestDeleteFolder,
  onRequestSavePrefs,
}) => {
  const [activeTab, setActiveTab] = useState<
    'notes' | 'contacts' | 'folders' | 'preferences' | 'saved_logs'
  >(initialTab);

  // Contact form
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactCompany, setContactCompany] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  // Note form
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  // Folder form
  const [folderName, setFolderName] = useState('');
  const [folderTag, setFolderTag] = useState('');
  const [folderColor, setFolderColor] = useState(FOLDER_COLORS[0]);

  // Prefs draft
  const [prefsDraft, setPrefsDraft] = useState<UserPreferences>(
    workspaceDb?.preferences || {
      density: 'comfortable',
      signature: 'Box Review Workspace',
      defaultView: 'portal',
      theme: 'light',
      autoSyncInbox: false,
    }
  );

  useEffect(() => {
    if (workspaceDb?.preferences) {
      setPrefsDraft(workspaceDb.preferences);
    }
  }, [workspaceDb?.preferences]);

  if (!workspaceDb) {
    return (
      <div className="min-h-[calc(100vh-64px)] flex flex-col items-center justify-center p-8 bg-[#F6F8FA] dark:bg-slate-950">
        <RefreshCw className="h-8 w-8 text-[#6001D2] animate-spin mb-3" />
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Loading your Box Review workspace database...
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Syncing your notes, contacts, custom folders, and preferences.
        </p>
      </div>
    );
  }

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim()) return;
    onRequestAddContact({
      name: contactName.trim(),
      email: contactEmail.trim(),
      company: contactCompany.trim(),
      phone: contactPhone.trim(),
      notes: '',
    });
    setContactName('');
    setContactEmail('');
    setContactCompany('');
    setContactPhone('');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    onRequestAddNote(noteTitle.trim(), noteContent.trim());
    setNoteTitle('');
    setNoteContent('');
  };

  const handleAddFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    onRequestCreateFolder(
      folderName.trim(),
      folderTag.trim() || folderName.trim().toLowerCase(),
      folderColor
    );
    setFolderName('');
    setFolderTag('');
  };

  const tabs = [
    {
      id: 'notes' as const,
      label: `Notes & Tasks (${workspaceDb.notes.length})`,
      icon: <StickyNote className="h-4 w-4" />,
    },
    {
      id: 'contacts' as const,
      label: `Contacts (${workspaceDb.contacts.length})`,
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: 'folders' as const,
      label: `Folders (${workspaceDb.customFolders.length})`,
      icon: <Folder className="h-4 w-4" />,
    },
    ...(workspaceDb.mailLogs.length > 0
      ? [
          {
            id: 'saved_logs' as const,
            label: `Archived Logs (${workspaceDb.mailLogs.length})`,
            icon: <Archive className="h-4 w-4" />,
          },
        ]
      : []),
    {
      id: 'preferences' as const,
      label: 'Preferences',
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F6F8FA] dark:bg-slate-950 py-6 px-4 sm:px-6">
      <div className="mx-auto max-w-[1320px] space-y-6">
        {/* Connected Database Header */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="h-11 w-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Database className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                  Box Review Workspace Database
                </h1>
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  Cloud Synced
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
                <span>Private Firebase Cloud Storage</span>
                <span aria-hidden="true">·</span>
                <span>
                  Last synced: {new Date(workspaceDb.lastSyncedAt).toLocaleTimeString()}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Reload Database
            </button>
          </div>
        </div>

        {/* Database Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {activeTab === 'notes' && (
            <div className="p-5 space-y-5">
              <form
                onSubmit={handleAddNote}
                className="flex flex-col sm:flex-row gap-3 pb-5 border-b border-slate-200 dark:border-slate-800"
              >
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note or task title *"
                  required
                  className="sm:w-64 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
                <input
                  type="text"
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Details..."
                  className="flex-1 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Save Note
                </button>
              </form>

              {workspaceDb.notes.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No notes saved yet. Add your first note above.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {workspaceDb.notes.map((n) => (
                    <div
                      key={n.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-semibold ${
                            n.status === 'Done'
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {n.title}
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          {n.content}
                        </p>
                        <div className="mt-2 text-[11px] text-slate-400">
                          {n.status} · Updated{' '}
                          {n.updatedAt ? new Date(n.updatedAt).toLocaleDateString() : 'recently'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRequestToggleNote(n)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title={n.status === 'Done' ? 'Mark active' : 'Mark done'}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteNote(n)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                          title="Delete note"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'contacts' && (
            <div className="p-5 space-y-5">
              <form
                onSubmit={handleAddContact}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pb-5 border-b border-slate-200 dark:border-slate-800"
              >
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Full name *"
                  required
                  className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="Email address *"
                  required
                  className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
                <input
                  type="text"
                  value={contactCompany}
                  onChange={(e) => setContactCompany(e.target.value)}
                  placeholder="Company"
                  className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
                <input
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Phone"
                  className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Add Contact
                </button>
              </form>

              {workspaceDb.contacts.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No contacts saved yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Name</th>
                        <th className="px-4 py-3 font-semibold">Email</th>
                        <th className="px-4 py-3 font-semibold">Company</th>
                        <th className="px-4 py-3 font-semibold">Phone</th>
                        <th className="px-4 py-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {workspaceDb.contacts.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                            {c.name}
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                            {c.email}
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            {c.company || '-'}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {c.phone || '-'}
                          </td>
                          <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                            <a
                              href={`mailto:${c.email}`}
                              className="text-[#6001D2] dark:text-purple-300 font-semibold hover:underline"
                            >
                              Email
                            </a>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteContact(c)}
                              className="text-red-600 dark:text-red-400 hover:underline"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'folders' && (
            <div className="p-5 space-y-5">
              <form
                onSubmit={handleAddFolder}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pb-5 border-b border-slate-200 dark:border-slate-800"
              >
                <input
                  type="text"
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  placeholder="Folder name *"
                  required
                  className="sm:w-56 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
                <input
                  type="text"
                  value={folderTag}
                  onChange={(e) => setFolderTag(e.target.value)}
                  placeholder="Category tag (optional)"
                  className="flex-1 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#6001D2]"
                />
                <div className="flex items-center gap-1.5 px-1">
                  {FOLDER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFolderColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-5 w-5 rounded-full ${
                        folderColor === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white' : ''
                      }`}
                      aria-label={`Color ${c}`}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Create Folder
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {workspaceDb.customFolders.map((cf) => (
                  <div
                    key={cf.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Folder className="h-5 w-5 shrink-0" style={{ color: cf.color }} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {cf.name}
                        </div>
                        <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                          Tag: {cf.query}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteFolder(cf)}
                      className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0"
                      title="Delete folder"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'saved_logs' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3 font-semibold">From</th>
                    <th className="px-4 py-3 font-semibold">Subject</th>
                    <th className="px-4 py-3 font-semibold">Folder</th>
                    <th className="px-4 py-3 font-semibold">Saved At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {workspaceDb.mailLogs.map((log) => (
                    <tr key={log.messageId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100 max-w-[200px] truncate">
                        {log.from}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-200 max-w-[340px] truncate">
                        {log.subject}
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                        {log.folder}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {log.syncedAt ? new Date(log.syncedAt).toLocaleString() : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'preferences' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onRequestSavePrefs(prefsDraft);
              }}
              className="p-6 max-w-xl space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  List Density
                </label>
                <select
                  value={prefsDraft.density}
                  onChange={(e) =>
                    setPrefsDraft((p) => ({
                      ...p,
                      density: e.target.value as 'comfortable' | 'compact',
                    }))
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="comfortable">Comfortable</option>
                  <option value="compact">Compact</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Appearance Theme
                </label>
                <select
                  value={prefsDraft.theme}
                  onChange={(e) =>
                    setPrefsDraft((p) => ({
                      ...p,
                      theme: e.target.value as 'light' | 'dark',
                    }))
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="light">Classic Box Review Light</option>
                  <option value="dark">Box Review Dark Mode</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Default Landing View
                </label>
                <select
                  value={prefsDraft.defaultView}
                  onChange={(e) =>
                    setPrefsDraft((p) => ({
                      ...p,
                      defaultView: e.target.value as UserPreferences['defaultView'],
                    }))
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="portal">Box Review Portal Home</option>
                  <option value="tasks">Website Tasks</option>
                  <option value="wallet">Wallet &amp; Withdrawals</option>
                  <option value="database">Workspace Database</option>
                  <option value="contacts">Contacts</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Workspace Signature / Bio
                </label>
                <textarea
                  rows={3}
                  value={prefsDraft.signature}
                  onChange={(e) => setPrefsDraft((p) => ({ ...p, signature: e.target.value }))}
                  className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white text-xs font-semibold"
              >
                Save Preferences
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
