import React, { useEffect, useState } from 'react';
import { FileEdit, Send, X } from 'lucide-react';
import { SheetContact } from '../types';

export interface ComposeDraftInput {
  to: string;
  cc: string;
  subject: string;
  body: string;
  threadId?: string;
  inReplyTo?: string;
  references?: string;
}

interface ComposeModalProps {
  isOpen: boolean;
  initialValues?: Partial<ComposeDraftInput>;
  signature: string;
  contacts: SheetContact[];
  onClose: () => void;
  onRequestSend: (draft: ComposeDraftInput) => void;
  onRequestSaveDraft: (draft: ComposeDraftInput) => void;
}

export const ComposeModal: React.FC<ComposeModalProps> = ({
  isOpen,
  initialValues,
  signature,
  contacts,
  onClose,
  onRequestSend,
  onRequestSaveDraft,
}) => {
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [showCc, setShowCc] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTo(initialValues?.to || '');
      setCc(initialValues?.cc || '');
      setShowCc(Boolean(initialValues?.cc));
      setSubject(initialValues?.subject || '');
      const baseBody = initialValues?.body || '';
      const sigBlock = signature.trim() ? `\n\n--\n${signature.trim()}` : '';
      setBody(baseBody ? `${baseBody}${sigBlock}` : sigBlock);
      setError('');
    }
  }, [isOpen, initialValues, signature]);

  if (!isOpen) return null;

  const filteredContacts = contacts
    .filter((c) => {
      const q = to.trim().toLowerCase();
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q)
      );
    })
    .slice(0, 5);

  const handleSendClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (!to.trim()) {
      setError('Please enter at least one recipient email address.');
      return;
    }
    setError('');
    onRequestSend({
      to: to.trim(),
      cc: cc.trim(),
      subject: subject.trim() || '(No Subject)',
      body,
      threadId: initialValues?.threadId,
      inReplyTo: initialValues?.inReplyTo,
      references: initialValues?.references,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:justify-end bg-slate-950/35 p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Compose message"
    >
      <form
        onSubmit={handleSendClick}
        className="w-full sm:w-[600px] h-[88vh] sm:h-[560px] flex flex-col rounded-t-xl sm:rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between bg-[#6001D2] px-4 py-3 text-white">
          <span className="text-sm font-semibold tracking-tight">New Message</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 hover:bg-white/15 transition-colors"
            aria-label="Close composer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 flex flex-col overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
          <div className="relative flex items-center gap-2 px-4 py-2.5">
            <label htmlFor="compose-to" className="text-xs font-medium text-slate-500 w-10 shrink-0">
              To
            </label>
            <input
              id="compose-to"
              type="text"
              value={to}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
              onChange={(e) => {
                setTo(e.target.value);
                setShowSuggestions(true);
              }}
              placeholder="recipient@example.com"
              className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {!showCc && (
              <button
                type="button"
                onClick={() => setShowCc(true)}
                className="text-xs font-medium text-[#6001D2] dark:text-purple-300 hover:underline px-1.5"
              >
                Cc
              </button>
            )}

            {showSuggestions && filteredContacts.length > 0 && (
              <div className="absolute left-12 right-4 top-full z-10 mt-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-lg py-1">
                <div className="px-3 py-1 text-[11px] font-medium text-slate-400">
                  From your Google Sheets Contacts
                </div>
                {filteredContacts.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onMouseDown={() => {
                      setTo(c.email);
                      setShowSuggestions(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {c.name}
                    </span>
                    <span className="text-slate-500 dark:text-slate-300 truncate font-mono">
                      {c.email}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {showCc && (
            <div className="flex items-center gap-2 px-4 py-2.5">
              <label htmlFor="compose-cc" className="text-xs font-medium text-slate-500 w-10 shrink-0">
                Cc
              </label>
              <input
                id="compose-cc"
                type="text"
                value={cc}
                onChange={(e) => setCc(e.target.value)}
                placeholder="cc@example.com"
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-center gap-2 px-4 py-2.5">
            <label htmlFor="compose-subject" className="text-xs font-medium text-slate-500 w-10 shrink-0">
              Subject
            </label>
            <input
              id="compose-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Write your subject..."
              className="flex-1 bg-transparent text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex-1 flex flex-col p-4">
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your message..."
              className="flex-1 w-full resize-none bg-transparent text-sm leading-relaxed text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="px-4 py-2 text-xs font-medium text-red-600 bg-red-50 dark:bg-red-950/40 dark:text-red-300 border-t border-red-200 dark:border-red-900">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-[#6001D2] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4E01AA] transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
            <button
              type="button"
              onClick={() =>
                onRequestSaveDraft({
                  to: to.trim(),
                  cc: cc.trim(),
                  subject: subject.trim() || '(No Subject)',
                  body,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <FileEdit className="h-3.5 w-3.5" />
              Save Draft
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 px-2 py-1"
          >
            Discard
          </button>
        </div>
      </form>
    </div>
  );
};
