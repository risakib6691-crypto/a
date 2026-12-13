import { EmailAttachment, EmailMessage, FolderCounts, MailFolderId } from '../types';

export class AuthExpiredError extends Error {
  constructor(message = 'Google session expired. Please reconnect your Google account.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1/users/me';

async function gmailFetch<T>(
  path: string,
  accessToken: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${GMAIL_API}${path}`, {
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
    let message = `Gmail request failed (${res.status})`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.error?.message) {
        message = parsed.error.message;
      }
    } catch {
      // Keep default message
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return {} as T;
  }

  return res.json() as Promise<T>;
}

function decodeBase64Url(data?: string): string {
  if (!data) return '';
  try {
    const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function parseFromHeader(fromRaw: string): { name: string; email: string } {
  const match = fromRaw.match(/^(?:"?([^"]*)"?\s)?<?([^<>@\s]+@[^<>@\s]+)>?$/);
  if (match) {
    const name = (match[1] || '').trim() || match[2];
    const email = match[2].trim();
    return { name, email };
  }
  return { name: fromRaw || 'Unknown Sender', email: '' };
}

function getHeader(
  headers: Array<{ name: string; value: string }> | undefined,
  name: string
): string {
  if (!headers) return '';
  const found = headers.find((h) => h.name.toLowerCase() === name.toLowerCase());
  return found?.value || '';
}

interface GmailPart {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: Array<{ name: string; value: string }>;
  body?: { attachmentId?: string; size?: number; data?: string };
  parts?: GmailPart[];
}

function extractBodyAndAttachments(payload?: GmailPart): {
  htmlBody: string;
  textBody: string;
  attachments: EmailAttachment[];
} {
  let htmlBody = '';
  let textBody = '';
  const attachments: EmailAttachment[] = [];

  const walk = (part?: GmailPart) => {
    if (!part) return;

    if (part.filename && part.body?.attachmentId) {
      attachments.push({
        filename: part.filename,
        mimeType: part.mimeType || 'application/octet-stream',
        size: part.body.size || 0,
        attachmentId: part.body.attachmentId,
      });
    }

    if (part.mimeType === 'text/html' && part.body?.data && !htmlBody) {
      htmlBody = decodeBase64Url(part.body.data);
    } else if (part.mimeType === 'text/plain' && part.body?.data && !textBody) {
      textBody = decodeBase64Url(part.body.data);
    }

    if (part.parts && part.parts.length > 0) {
      for (const child of part.parts) {
        walk(child);
      }
    }
  };

  walk(payload);
  return { htmlBody, textBody, attachments };
}

function parseGmailMessage(raw: {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: GmailPart;
}): EmailMessage {
  const headers = raw.payload?.headers;
  const fromRaw = getHeader(headers, 'From');
  const { name, email } = parseFromHeader(fromRaw);
  const to = getHeader(headers, 'To');
  const cc = getHeader(headers, 'Cc');
  const subject = getHeader(headers, 'Subject') || '(No Subject)';
  const date = getHeader(headers, 'Date');
  const messageIdHeader = getHeader(headers, 'Message-ID');
  const labelIds = raw.labelIds || [];
  const timestamp = raw.internalDate ? Number(raw.internalDate) : Date.parse(date) || Date.now();
  const { htmlBody, textBody, attachments } = extractBodyAndAttachments(raw.payload);

  return {
    id: raw.id,
    threadId: raw.threadId,
    labelIds,
    snippet: raw.snippet || '',
    from: fromRaw,
    fromName: name,
    fromEmail: email,
    to,
    cc,
    subject,
    date,
    timestamp,
    isUnread: labelIds.includes('UNREAD'),
    isStarred: labelIds.includes('STARRED'),
    hasAttachment: attachments.length > 0,
    htmlBody,
    textBody,
    attachments,
    messageIdHeader,
  };
}

export async function fetchFolderCounts(accessToken: string): Promise<FolderCounts> {
  const [inbox, starred, drafts, trash] = await Promise.all([
    gmailFetch<{ messagesUnread?: number; messagesTotal?: number }>('/labels/INBOX', accessToken).catch(
      () => ({ messagesUnread: 0, messagesTotal: 0 })
    ),
    gmailFetch<{ messagesTotal?: number }>('/labels/STARRED', accessToken).catch(() => ({
      messagesTotal: 0,
    })),
    gmailFetch<{ messagesTotal?: number }>('/labels/DRAFT', accessToken).catch(() => ({
      messagesTotal: 0,
    })),
    gmailFetch<{ messagesTotal?: number }>('/labels/TRASH', accessToken).catch(() => ({
      messagesTotal: 0,
    })),
  ]);

  return {
    inboxUnread: inbox.messagesUnread ?? 0,
    inboxTotal: inbox.messagesTotal ?? 0,
    starred: starred.messagesTotal ?? 0,
    drafts: drafts.messagesTotal ?? 0,
    trash: trash.messagesTotal ?? 0,
  };
}

export async function fetchMessages(
  accessToken: string,
  folder: MailFolderId,
  searchQuery = '',
  customQuery = '',
  maxResults = 25,
  pageToken?: string
): Promise<{ messages: EmailMessage[]; nextPageToken?: string }> {
  const params = new URLSearchParams();
  params.set('maxResults', String(maxResults));
  if (pageToken) params.set('pageToken', pageToken);

  const qParts: string[] = [];
  if (searchQuery.trim()) {
    qParts.push(searchQuery.trim());
  }

  switch (folder) {
    case 'INBOX':
      params.append('labelIds', 'INBOX');
      break;
    case 'UNREAD':
      params.append('labelIds', 'INBOX');
      params.append('labelIds', 'UNREAD');
      break;
    case 'STARRED':
      params.append('labelIds', 'STARRED');
      break;
    case 'SENT':
      params.append('labelIds', 'SENT');
      break;
    case 'DRAFTS':
      params.append('labelIds', 'DRAFT');
      break;
    case 'TRASH':
      params.append('labelIds', 'TRASH');
      break;
    case 'ARCHIVE':
      qParts.push('-in:inbox -in:trash -in:spam -in:drafts');
      break;
    case 'ATTACHMENTS':
      qParts.push('has:attachment');
      break;
    default:
      if (customQuery.trim()) {
        qParts.push(customQuery.trim());
      }
      break;
  }

  if (qParts.length > 0) {
    params.set('q', qParts.join(' '));
  }

  const list = await gmailFetch<{
    messages?: Array<{ id: string; threadId: string }>;
    nextPageToken?: string;
  }>(`/messages?${params.toString()}`, accessToken);

  if (!list.messages || list.messages.length === 0) {
    return { messages: [], nextPageToken: undefined };
  }

  // Fetch details in chunks of 8 to stay responsive and avoid rate bursts
  const results: EmailMessage[] = [];
  const ids = list.messages.map((m) => m.id);
  for (let i = 0; i < ids.length; i += 8) {
    const chunk = ids.slice(i, i + 8);
    const fetched = await Promise.all(
      chunk.map((id) =>
        gmailFetch<{
          id: string;
          threadId: string;
          labelIds?: string[];
          snippet?: string;
          internalDate?: string;
          payload?: GmailPart;
        }>(`/messages/${id}?format=full`, accessToken)
      )
    );
    results.push(...fetched.map(parseGmailMessage));
  }

  return {
    messages: results,
    nextPageToken: list.nextPageToken,
  };
}

export async function modifyMessageLabels(
  accessToken: string,
  messageIds: string[],
  addLabelIds: string[],
  removeLabelIds: string[]
): Promise<void> {
  if (messageIds.length === 0) return;

  if (messageIds.length === 1) {
    await gmailFetch(`/messages/${messageIds[0]}/modify`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ addLabelIds, removeLabelIds }),
    });
    return;
  }

  await gmailFetch('/messages/batchModify', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      ids: messageIds,
      addLabelIds,
      removeLabelIds,
    }),
  });
}

export async function trashMessages(accessToken: string, messageIds: string[]): Promise<void> {
  await Promise.all(
    messageIds.map((id) =>
      gmailFetch(`/messages/${id}/trash`, accessToken, {
        method: 'POST',
      })
    )
  );
}

export async function untrashMessages(accessToken: string, messageIds: string[]): Promise<void> {
  await Promise.all(
    messageIds.map((id) =>
      gmailFetch(`/messages/${id}/untrash`, accessToken, {
        method: 'POST',
      })
    )
  );
}

function encodeMimeHeader(value: string): string {
  // Encode non-ASCII subjects cleanly using RFC 2047 UTF-8 Base64
  if (/^[\x20-\x7E]*$/.test(value)) {
    return value;
  }
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

function buildRawMimeMessage(params: {
  to: string;
  cc?: string;
  subject: string;
  body: string;
  inReplyTo?: string;
  references?: string;
}): string {
  const lines = [
    `To: ${params.to}`,
    params.cc?.trim() ? `Cc: ${params.cc.trim()}` : null,
    `Subject: ${encodeMimeHeader(params.subject)}`,
    params.inReplyTo ? `In-Reply-To: ${params.inReplyTo}` : null,
    params.references ? `References: ${params.references}` : null,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    params.body,
  ].filter((line): line is string => line !== null);

  return encodeBase64Url(lines.join('\r\n'));
}

export async function sendEmail(
  accessToken: string,
  params: {
    to: string;
    cc?: string;
    subject: string;
    body: string;
    threadId?: string;
    inReplyTo?: string;
    references?: string;
  }
): Promise<void> {
  const raw = buildRawMimeMessage(params);
  await gmailFetch('/messages/send', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      raw,
      ...(params.threadId ? { threadId: params.threadId } : {}),
    }),
  });
}

export async function saveDraft(
  accessToken: string,
  params: {
    to: string;
    cc?: string;
    subject: string;
    body: string;
  }
): Promise<void> {
  const raw = buildRawMimeMessage(params);
  await gmailFetch('/drafts', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      message: { raw },
    }),
  });
}

export async function fetchAttachmentBlobUrl(
  accessToken: string,
  messageId: string,
  attachmentId: string,
  mimeType: string
): Promise<string> {
  const data = await gmailFetch<{ data: string }>(
    `/messages/${messageId}/attachments/${attachmentId}`,
    accessToken
  );
  const base64 = data.data.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}
