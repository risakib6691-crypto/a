import {
  GmailAttachmentMeta,
  GmailLabelInfo,
  GmailMessageDetail,
  GmailMessageSummary,
  GmailProfileInfo,
} from '../types';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

export class GmailUnauthorizedError extends Error {
  constructor(message = 'Gmail session expired or permission missing. Please reconnect Gmail.') {
    super(message);
    this.name = 'GmailUnauthorizedError';
  }
}

interface RawGmailHeader {
  name?: string;
  value?: string;
}

interface RawGmailPart {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: RawGmailHeader[];
  body?: {
    size?: number;
    data?: string;
    attachmentId?: string;
  };
  parts?: RawGmailPart[];
}

interface RawGmailMessage {
  id: string;
  threadId?: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: RawGmailPart;
}

function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(input, 'text/html');
    return doc.documentElement.textContent || input;
  }
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function decodeBase64UrlUtf8(data?: string): string {
  if (!data) return '';
  try {
    const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4;
    const padded = pad ? base64 + '='.repeat(4 - pad) : base64;
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return '';
  }
}

function htmlToReadableText(html: string): string {
  if (!html) return '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('script, style, noscript').forEach((el) => el.remove());
    doc.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
    doc.querySelectorAll('p, div, tr, li, h1, h2, h3, h4').forEach((block) => {
      block.append('\n');
    });
    const text = doc.body?.textContent || '';
    return text.replace(/\n{3,}/g, '\n\n').trim();
  }
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function getHeader(headers: RawGmailHeader[] | undefined, targetName: string): string {
  if (!headers) return '';
  const match = headers.find((h) => h.name?.toLowerCase() === targetName.toLowerCase());
  return match?.value?.trim() || '';
}

function parseSummary(raw: RawGmailMessage): GmailMessageSummary {
  const headers = raw.payload?.headers;
  const labelIds = raw.labelIds || [];
  const internalDateMs = Number(raw.internalDate || 0) || Date.now();
  return {
    id: raw.id,
    threadId: raw.threadId || raw.id,
    from: getHeader(headers, 'From') || 'Unknown sender',
    to: getHeader(headers, 'To') || '',
    subject: getHeader(headers, 'Subject') || '(No subject)',
    date: getHeader(headers, 'Date') || new Date(internalDateMs).toLocaleString(),
    internalDateMs,
    snippet: decodeHtmlEntities(raw.snippet || ''),
    labelIds,
    isUnread: labelIds.includes('UNREAD'),
    isStarred: labelIds.includes('STARRED'),
  };
}

function extractBodyAndAttachments(part: RawGmailPart | undefined): {
  plainParts: string[];
  htmlParts: string[];
  attachments: GmailAttachmentMeta[];
} {
  const plainParts: string[] = [];
  const htmlParts: string[] = [];
  const attachments: GmailAttachmentMeta[] = [];

  const walk = (node?: RawGmailPart) => {
    if (!node) return;
    const mime = (node.mimeType || '').toLowerCase();
    if (node.filename && node.filename.trim()) {
      attachments.push({
        filename: node.filename.trim(),
        mimeType: node.mimeType || 'application/octet-stream',
        size: Number(node.body?.size || 0),
      });
    } else if (mime === 'text/plain' && node.body?.data) {
      const decoded = decodeBase64UrlUtf8(node.body.data);
      if (decoded.trim()) plainParts.push(decoded);
    } else if (mime === 'text/html' && node.body?.data) {
      const decoded = decodeBase64UrlUtf8(node.body.data);
      if (decoded.trim()) htmlParts.push(decoded);
    }

    if (Array.isArray(node.parts)) {
      for (const child of node.parts) {
        walk(child);
      }
    }
  };

  walk(part);
  return { plainParts, htmlParts, attachments };
}

async function gmailFetch<T>(accessToken: string, pathAndQuery: string): Promise<T> {
  const res = await fetch(`${GMAIL_API_BASE}${pathAndQuery}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    throw new GmailUnauthorizedError();
  }

  if (!res.ok) {
    let errText = `Gmail API error (${res.status})`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) {
        errText = errJson.error.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(errText);
  }

  return (await res.json()) as T;
}

export async function fetchGmailProfile(accessToken: string): Promise<GmailProfileInfo> {
  const data = await gmailFetch<{
    emailAddress?: string;
    messagesTotal?: number;
    threadsTotal?: number;
  }>(accessToken, '/profile');
  return {
    emailAddress: data.emailAddress || '',
    messagesTotal: Number(data.messagesTotal || 0),
    threadsTotal: Number(data.threadsTotal || 0),
  };
}

export async function fetchGmailLabels(accessToken: string): Promise<GmailLabelInfo[]> {
  const data = await gmailFetch<{
    labels?: Array<{
      id?: string;
      name?: string;
      type?: string;
      messagesTotal?: number;
      messagesUnread?: number;
    }>;
  }>(accessToken, '/labels');

  const rawList = data.labels || [];
  // Fetch unread counts only for key system labels + up to 8 user labels
  const importantIds = new Set(['INBOX', 'STARRED', 'IMPORTANT', 'SENT', 'DRAFT', 'TRASH', 'SPAM']);
  const userLabels = rawList.filter((l) => l.type === 'user').slice(0, 8);
  const targets = [
    ...rawList.filter((l) => l.id && importantIds.has(l.id)),
    ...userLabels,
  ];

  const detailed: Array<GmailLabelInfo | null> = await Promise.all(
    targets.map(async (label): Promise<GmailLabelInfo | null> => {
      if (!label.id) return null;
      try {
        const info = await gmailFetch<{
          id: string;
          name: string;
          type?: string;
          messagesTotal?: number;
          messagesUnread?: number;
        }>(accessToken, `/labels/${encodeURIComponent(label.id)}`);
        return {
          id: info.id,
          name: info.name,
          type: info.type === 'user' ? 'user' : 'system',
          messagesTotal: Number(info.messagesTotal || 0),
          messagesUnread: Number(info.messagesUnread || 0),
        };
      } catch (err) {
        if (err instanceof GmailUnauthorizedError) throw err;
        return {
          id: label.id,
          name: label.name || label.id,
          type: label.type === 'user' ? 'user' : 'system',
        };
      }
    })
  );

  return detailed.filter((item): item is GmailLabelInfo => item !== null);
}

export async function fetchGmailInboxPage(options: {
  accessToken: string;
  labelId?: string;
  query?: string;
  pageToken?: string;
  maxResults?: number;
}): Promise<{
  messages: GmailMessageSummary[];
  nextPageToken: string | null;
  resultSizeEstimate: number;
}> {
  const params = new URLSearchParams();
  params.set('maxResults', String(options.maxResults ?? 20));
  if (options.labelId && options.labelId !== 'ALL') {
    params.append('labelIds', options.labelId);
  }
  if (options.query?.trim()) {
    params.set('q', options.query.trim());
  }
  if (options.pageToken) {
    params.set('pageToken', options.pageToken);
  }

  const listRes = await gmailFetch<{
    messages?: Array<{ id: string; threadId: string }>;
    nextPageToken?: string;
    resultSizeEstimate?: number;
  }>(options.accessToken, `/messages?${params.toString()}`);

  const refs = listRes.messages || [];
  if (refs.length === 0) {
    return {
      messages: [],
      nextPageToken: listRes.nextPageToken || null,
      resultSizeEstimate: Number(listRes.resultSizeEstimate || 0),
    };
  }

  // Fetch metadata in small batches of 5 to keep API usage smooth
  const summaries: GmailMessageSummary[] = [];
  for (let i = 0; i < refs.length; i += 5) {
    const chunk = refs.slice(i, i + 5);
    const chunkResults = await Promise.all(
      chunk.map((ref) =>
        gmailFetch<RawGmailMessage>(
          options.accessToken,
          `/messages/${encodeURIComponent(ref.id)}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`
        ).then(parseSummary)
      )
    );
    summaries.push(...chunkResults);
  }

  return {
    messages: summaries,
    nextPageToken: listRes.nextPageToken || null,
    resultSizeEstimate: Number(listRes.resultSizeEstimate || summaries.length),
  };
}

export async function fetchGmailMessageDetail(
  accessToken: string,
  messageId: string
): Promise<GmailMessageDetail> {
  const raw = await gmailFetch<RawGmailMessage>(
    accessToken,
    `/messages/${encodeURIComponent(messageId)}?format=full`
  );
  const summary = parseSummary(raw);
  const { plainParts, htmlParts, attachments } = extractBodyAndAttachments(raw.payload);

  let bodyText = '';
  if (plainParts.length > 0) {
    bodyText = plainParts.join('\n\n').trim();
  } else if (htmlParts.length > 0) {
    bodyText = htmlToReadableText(htmlParts.join('\n'));
  } else if (raw.payload?.body?.data) {
    const decoded = decodeBase64UrlUtf8(raw.payload.body.data);
    bodyText =
      raw.payload.mimeType?.toLowerCase() === 'text/html'
        ? htmlToReadableText(decoded)
        : decoded.trim();
  }

  if (!bodyText) {
    bodyText = summary.snippet || '(No readable message body)';
  }

  return {
    ...summary,
    bodyText,
    attachments,
  };
}
