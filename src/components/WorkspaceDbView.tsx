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

const FOLDER_COLORS = ['#3390EC', '#0F766E', '#B45309', '#2563EB', '#BE123C'];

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
      defaultView: 'tasks',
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
      <div className="min-h-[calc(100vh-64px)] flex flex-col items-center justify-center p-8 bg-[#F1F4F7] dark:bg-[#0E1621]">
        <RefreshCw className="h-8 w-8 text-[#3390EC] animate-spin mb-3" />
        <div className="text-sm font-semibold text-[#1C2733] dark:text-[#F5F5F5]">
          Loading your Saved Messages &amp; Cloud Workspace...
        </div>
        <p className="mt-1 text-xs text-[#707579] dark:text-[#7F91A4]">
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
      label: `Saved Notes (${workspaceDb.notes.length})`,
      icon: <StickyNote className="h-4 w-4" />,
    },
    {
      id: 'contacts' as const,
      label: `Contacts (${workspaceDb.contacts.length})`,
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: 'folders' as const,
      label: `Chat Folders (${workspaceDb.customFolders.length})`,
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
      label: 'Settings',
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F1F4F7] dark:bg-[#0E1621] py-6 px-4 sm:px-6">
      <div className="mx-auto max-w-[1320px] space-y-5">
        {/* Saved Messages / Cloud Header */}
        <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-[#2AABEE] to-[#229ED9] text-white flex items-center justify-center shrink-0">
              <Database className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold text-[#1C2733] dark:text-[#F5F5F5] truncate">
                  Saved Cloud Workspace
                </h1>
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  Cloud Synced
                </span>
              </div>
              <div className="mt-0.5 text-xs text-[#707579] dark:text-[#7F91A4] flex items-center gap-2 flex-wrap">
                <span>Private Firebase Cloud Storage</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] hover:bg-[#E7EBF0] dark:hover:bg-[#2B3948] whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Reload Database
            </button>
          </div>
        </div>

        {/* Telegram Folder Tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#E4E9F0] dark:bg-[#17212B] border border-transparent dark:border-[#232E3C] rounded-2xl overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-[#242F3D] text-[#3390EC] dark:text-[#6AB2F2] shadow-xs'
                  : 'text-[#707579] dark:text-[#7F91A4] hover:text-[#1C2733] dark:hover:text-[#F5F5F5]'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="rounded-2xl border border-[#DFE5EC] dark:border-[#232E3C] bg-white dark:bg-[#17212B] overflow-hidden">
          {activeTab === 'notes' && (
            <div className="p-5 space-y-5">
              <form
                onSubmit={handleAddNote}
                className="flex flex-col sm:flex-row gap-3 pb-5 border-b border-[#DFE5EC] dark:border-[#232E3C]"
              >
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Saved note title *"
                  required
                  className="sm:w-64 h-10 px-4 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <input
                  type="text"
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Write a note message..."
                  className="flex-1 h-10 px-4 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <button
                  type="submit"
                  className="h-10 px-5 rounded-full bg-[#3390EC] hover:bg-[#277ED6] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Save Note
                </button>
              </form>

              {workspaceDb.notes.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                  No notes saved yet. Add your first note above.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {workspaceDb.notes.map((n) => (
                    <div
                      key={n.id}
                      className="p-4 rounded-2xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F8FAFC] dark:bg-[#202B36] flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-semibold ${
                            n.status === 'Done'
                              ? 'line-through text-[#707579] dark:text-[#7F91A4]'
                              : 'text-[#1C2733] dark:text-[#F5F5F5]'
                          }`}
                        >
                          {n.title}
                        </div>
                        <p className="mt-1 text-xs text-[#35404D] dark:text-[#C8D4E0]">
                          {n.content}
                        </p>
                        <div className="mt-2 text-[11px] font-mono tabular-nums text-[#707579] dark:text-[#7F91A4]">
                          {n.status} · Updated{' '}
                          {n.updatedAt ? new Date(n.updatedAt).toLocaleDateString() : 'recently'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRequestToggleNote(n)}
                          className="p-1.5 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] text-[#3390EC] dark:text-[#6AB2F2] hover:bg-white dark:hover:bg-[#242F3D]"
                          title={n.status === 'Done' ? 'Mark active' : 'Mark done'}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteNote(n)}
                          className="p-1.5 rounded-full border border-[#DFE5EC] dark:border-[#2B3948] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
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
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pb-5 border-b border-[#DFE5EC] dark:border-[#232E3C]"
              >
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Full name *"
                  required
                  className="h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="Email address *"
                  required
                  className="h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <input
                  type="text"
                  value={contactCompany}
                  onChange={(e) => setContactCompany(e.target.value)}
                  placeholder="Company"
                  className="h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <input
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Phone"
                  className="h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#3390EC] hover:bg-[#277ED6] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Add Contact
                </button>
              </form>

              {workspaceDb.contacts.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#707579] dark:text-[#7F91A4]">
                  No contacts saved yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8FAFC] dark:bg-[#1E2A38] text-[#707579] dark:text-[#7F91A4] border-b border-[#DFE5EC] dark:border-[#232E3C]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Name</th>
                        <th className="px-4 py-3 font-semibold">Email</th>
                        <th className="px-4 py-3 font-semibold">Company</th>
                        <th className="px-4 py-3 font-semibold">Phone</th>
                        <th className="px-4 py-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFE5EC]/60 dark:divide-[#232E3C]">
                      {workspaceDb.contacts.map((c) => (
                        <tr key={c.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#202B36]">
                          <td className="px-4 py-3 font-semibold text-[#1C2733] dark:text-[#F5F5F5]">
                            {c.name}
                          </td>
                          <td className="px-4 py-3 font-mono text-[#35404D] dark:text-[#C8D4E0]">
                            {c.email}
                          </td>
                          <td className="px-4 py-3 text-[#707579] dark:text-[#AAB8C5]">
                            {c.company || '-'}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-[#707579] dark:text-[#AAB8C5]">
                            {c.phone || '-'}
                          </td>
                          <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                            <a
                              href={`mailto:${c.email}`}
                              className="text-[#3390EC] dark:text-[#6AB2F2] font-semibold hover:underline"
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
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pb-5 border-b border-[#DFE5EC] dark:border-[#232E3C]"
              >
                <input
                  type="text"
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  placeholder="Folder name *"
                  required
                  className="sm:w-56 h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <input
                  type="text"
                  value={folderTag}
                  onChange={(e) => setFolderTag(e.target.value)}
                  placeholder="Category tag (optional)"
                  className="flex-1 h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5] focus:outline-none focus:border-[#3390EC]"
                />
                <div className="flex items-center gap-1.5 px-1">
                  {FOLDER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFolderColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-5 w-5 rounded-full ${
                        folderColor === c
                          ? 'ring-2 ring-offset-2 ring-[#1C2733] dark:ring-white'
                          : ''
                      }`}
                      aria-label={`Color ${c}`}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#3390EC] hover:bg-[#277ED6] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Create Folder
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {workspaceDb.customFolders.map((cf) => (
                  <div
                    key={cf.id}
                    className="p-4 rounded-2xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F8FAFC] dark:bg-[#202B36] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Folder className="h-5 w-5 shrink-0" style={{ color: cf.color }} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#1C2733] dark:text-[#F5F5F5] truncate">
                          {cf.name}
                        </div>
                        <div className="text-xs font-mono text-[#707579] dark:text-[#7F91A4] truncate">
                          Tag: {cf.query}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteFolder(cf)}
                      className="p-1.5 rounded-full text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0"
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
                <thead className="bg-[#F8FAFC] dark:bg-[#1E2A38] text-[#707579] dark:text-[#7F91A4] border-b border-[#DFE5EC] dark:border-[#232E3C]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">From</th>
                    <th className="px-4 py-3 font-semibold">Subject</th>
                    <th className="px-4 py-3 font-semibold">Folder</th>
                    <th className="px-4 py-3 font-semibold">Saved At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE5EC]/60 dark:divide-[#232E3C]">
                  {workspaceDb.mailLogs.map((log) => (
                    <tr key={log.messageId} className="hover:bg-[#F8FAFC] dark:hover:bg-[#202B36]">
                      <td className="px-4 py-3 font-medium text-[#1C2733] dark:text-[#F5F5F5] max-w-[200px] truncate">
                        {log.from}
                      </td>
                      <td className="px-4 py-3 text-[#35404D] dark:text-[#C8D4E0] max-w-[340px] truncate">
                        {log.subject}
                      </td>
                      <td className="px-4 py-3 text-[#707579] dark:text-[#7F91A4]">
                        {log.folder}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-[#707579] dark:text-[#7F91A4] whitespace-nowrap">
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
                <label className="block text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] mb-1.5">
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
                  className="w-full h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5]"
                >
                  <option value="comfortable">Comfortable</option>
                  <option value="compact">Compact</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] mb-1.5">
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
                  className="w-full h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5]"
                >
                  <option value="light">Telegram Day Light</option>
                  <option value="dark">Telegram Night Mode</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] mb-1.5">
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
                  className="w-full h-10 px-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5]"
                >
                  <option value="tasks">Website Tasks</option>
                  <option value="wallet">USDT Wallet &amp; Withdrawals</option>
                  <option value="database">Saved Cloud Workspace</option>
                  <option value="contacts">Contacts</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C2733] dark:text-[#F5F5F5] mb-1.5">
                  Workspace Signature / Bio
                </label>
                <textarea
                  rows={3}
                  value={prefsDraft.signature}
                  onChange={(e) => setPrefsDraft((p) => ({ ...p, signature: e.target.value }))}
                  className="w-full p-3.5 rounded-xl border border-[#DFE5EC] dark:border-[#2B3948] bg-[#F4F4F5] dark:bg-[#242F3D] text-xs text-[#1C2733] dark:text-[#F5F5F5]"
                />
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-[#3390EC] hover:bg-[#277ED6] text-white text-xs font-semibold"
              >
                Save Settings
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
