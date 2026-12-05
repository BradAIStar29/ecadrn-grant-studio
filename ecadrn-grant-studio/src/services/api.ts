import { auth } from '../lib/firebase';

export interface AIResponse<T = any> {
  data: T;
  error?: string;
}

const API_BASE_URL = (import.meta as any).env?.VITE_API_BASE_URL || 'https://ecadrn-grant-studio-ai.bradley-8b2.workers.dev';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };
}

// ── AI Model Status Tracking ──────────────────────────────────────────────────
// Tracks which AI model the worker is using (primary vs fallback) via response headers.
// The UI subscribes to show a status badge and notify when fallback activates.

export interface AIModelInfo {
  model: string;
  isFallback: boolean;
  tier: number;
  searchDegraded?: boolean;
}

let _aiModelInfo: AIModelInfo | null = null;
const _listeners: Array<(info: AIModelInfo | null) => void> = [];

export function getAIModelInfo(): AIModelInfo | null {
  return _aiModelInfo;
}

export function subscribeToAIModelStatus(cb: (info: AIModelInfo | null) => void): () => void {
  _listeners.push(cb);
  // Immediately push current state to new subscriber
  cb(_aiModelInfo);
  return () => {
    const idx = _listeners.indexOf(cb);
    if (idx >= 0) _listeners.splice(idx, 1);
  };
}

function _notifyAIModelInfo(info: AIModelInfo): boolean {
  const wasFallback = _aiModelInfo?.isFallback ?? false;
  const justEnteredFallback = info.isFallback && !wasFallback;
  const justReturnedToPrimary = !info.isFallback && wasFallback;

  if (justEnteredFallback || justReturnedToPrimary || !_aiModelInfo || _aiModelInfo.model !== info.model) {
    _aiModelInfo = info;
    _listeners.forEach(cb => cb(_aiModelInfo));
  }

  return justEnteredFallback;
}

export { _notifyAIModelInfo as _pushAIModelUpdate };

// ── AI Model Preference (per-user, local) ─────────────────────────────────────
// 'auto' = smart chain (worker decides + auto-fallbacks).
// Anything else must match a worker-supported model id.
const AI_MODEL_PREF_KEY = 'ecadrn_ai_model_pref';

export const AI_MODEL_OPTIONS = [
  { id: 'auto',                  label: 'Smart (auto — recommended)' },
  { id: 'gemini-3.8-flash',      label: 'Gemini 3.8 Flash — newest & sharpest' },
  { id: 'gemini-4-hydrogen',     label: 'Gemini 4 Hydrogen — 1M context, separate free quota' },
  // 3.7/3.5 Flash dropped: deprecated 2026-10-08, auto-route into 3.8/3.6.
  { id: 'gemini-3.6-flash',      label: 'Gemini 3.6 Flash — reliable backup' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite — lightest' },
  { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash (Preview) — high-capacity fallback' },
] as const;

export function getPreferredAIModel(): string {
  const v = localStorage.getItem(AI_MODEL_PREF_KEY) || 'auto';
  return AI_MODEL_OPTIONS.some(o => o.id === v) ? v : 'auto';
}

export function setPreferredAIModel(id: string) {
  localStorage.setItem(AI_MODEL_PREF_KEY, id);
}

export async function callAI<T = any>(
  action: string,
  data: any,
  opts: { timeoutMs?: number; signal?: AbortSignal } = {}
): Promise<T> {
  const headers = await getAuthHeaders();
  const timeoutMs = opts.timeoutMs ?? 150_000;
  // Combine the per-call ceiling with any caller-supplied cancel signal.
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = opts.signal ? AbortSignal.any([timeoutSignal, opts.signal]) : timeoutSignal;
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/ai/${action}`, {
      method: 'POST',
      headers,
      // Hard client-side ceiling: the worker chain has its own ~110s budget.
      signal,
      body: JSON.stringify({ ...data, model: getPreferredAIModel() }),
    });
  } catch (e: any) {
    if (e?.name === 'TimeoutError') {
      throw new Error(`The AI took too long to respond (cancelled after ${Math.round(timeoutMs / 1000)}s). Please try again.`);
    }
    if (e?.name === 'AbortError') {
      throw new Error('Search cancelled.');
    }
    throw e;
  }

  // Capture AI model status from response headers
  const aiModel = response.headers.get('X-AI-Model');
  const aiFallback = response.headers.get('X-AI-Fallback') === 'true';
  const aiTier = parseInt(response.headers.get('X-AI-Tier') || '0', 10);
  const aiSearchDegraded = response.headers.get('X-AI-Search') === 'degraded';
  if (aiModel) {
    _notifyAIModelInfo({ model: aiModel, isFallback: aiFallback, tier: aiTier, searchDegraded: aiSearchDegraded });
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || 'AI request failed');
  }

  return response.json();
}

/**
 * Check the AI model health/status from the worker.
 */
export async function checkAIHealth(): Promise<{
  status: string;
  activeModel: string;
  activeTier: number;
  isFallback: boolean;
  availableModels: Array<{ model: string; label: string }>;
  fallbackState: { activatedAt: string; cooldownMinutes: number; consecutiveFailures: number; failedModel: string; fallbackModel: string } | null;
}> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/ai/health`, { headers });
  if (!response.ok) throw new Error('AI health check failed');
  return response.json();
}

// ── Google Drive Integration ──────────────────────────────────────────────────

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
  webViewLink?: string;
  parents?: string[];
}

export interface DriveFolder {
  id: string;
  name: string;
}

/**
 * List files in the user's Google Drive, optionally filtered by folder or query.
 */
export async function listDriveFiles(params: {
  folderId?: string;
  query?: string;
  pageToken?: string;
  pageSize?: number;
}): Promise<{ files: DriveFile[]; nextPageToken?: string }> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/drive/files`, {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Drive list failed' }));
    throw new Error(err.error || 'Drive list failed');
  }
  return response.json();
}

/**
 * Get the text content of a Google Drive file (Docs, plain text, PDF).
 */
export async function getDriveFileContent(fileId: string): Promise<string> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/drive/file/${fileId}/content`, {
    method: 'GET',
    headers,
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'File read failed' }));
    throw new Error(err.error || 'File read failed');
  }
  // Worker streams raw file bytes (not JSON).
  const contentType = response.headers.get('Content-Type') || '';
  if (!/^text\/|json|csv|xml|javascript|markdown/i.test(contentType)) {
    throw new Error(`Unsupported file type: ${contentType || 'binary'} — only text-based documents can be read.`);
  }
  return response.text();
}

/**
 * Export a proposal as a Google Doc to Drive.
 */
export async function exportProposalToDrive(params: {
  title: string;
  funder: string;
  sections: Array<{ title: string; content: string }>;
  budget?: any[];
  folderId?: string;
}): Promise<{ fileId: string; webViewLink: string }> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/drive/export`, {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Export failed' }));
    throw new Error(err.error || 'Export to Drive failed');
  }
  return response.json();
}

/**
 * List folders in Drive (for folder picker).
 */
export async function listDriveFolders(): Promise<DriveFolder[]> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/drive/folders`, {
    method: 'GET',
    headers,
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Folder list failed' }));
    throw new Error(err.error || 'Folder list failed');
  }
  const data = await response.json();
  return data.folders;
}

// ── Per-User Gmail Integration ───────────────────────────────────────────────
import { getToken } from './googleAuth';

export interface GmailMessage {
  id: string;
  from: string;
  fromEmail: string;
  subject: string;
  date: string;
  snippet: string;
  unread: boolean;
}

export interface GmailMessageFull extends Omit<GmailMessage, 'snippet' | 'unread'> {
  body: string;
}

async function gmailHeaders(includeContentType = true): Promise<Record<string, string>> {
  const firebaseToken = await auth.currentUser?.getIdToken();
  const googleToken = getToken();
  if (!googleToken) {
    throw new Error('Google account not connected. Connect your Google account in Settings → Google Account.');
  }
  const headers: Record<string, string> = {
    Authorization: `Bearer ${firebaseToken || ''}`,
    'X-Google-Token': googleToken,
  };
  if (includeContentType) headers['Content-Type'] = 'application/json';
  return headers;
}

/** Send an email from the connected user's own Gmail. */
export async function sendGmailMessage(params: {
  to: string;
  subject: string;
  body: string;
}): Promise<{ messageId: string }> {
  const response = await fetch(`${API_BASE_URL}/gmail/send`, {
    method: 'POST',
    headers: await gmailHeaders(),
    body: JSON.stringify(params),
  });
  const data = await response.json().catch(() => ({ error: 'Gmail send failed' }));
  if (!response.ok) throw new Error(data.error || data.details || 'Gmail send failed');
  return { messageId: data.messageId };
}

/** List recent messages from the connected user's Gmail inbox. */
export async function fetchGmailInbox(params?: {
  max?: number;
  query?: string;
}): Promise<{ messages: GmailMessage[]; total: number }> {
  const qs = new URLSearchParams();
  if (params?.max) qs.set('max', String(params.max));
  if (params?.query) qs.set('q', params.query);
  const response = await fetch(`${API_BASE_URL}/gmail/inbox${qs.toString() ? `?${qs}` : ''}`, {
    headers: await gmailHeaders(false),
  });
  const data = await response.json().catch(() => ({ error: 'Gmail inbox fetch failed' }));
  if (!response.ok) throw new Error(data.error || data.details || 'Gmail inbox fetch failed');
  return { messages: Array.isArray(data.messages) ? data.messages : [], total: data.total || 0 };
}

/** Fetch the full body of a single Gmail message. */
export async function fetchGmailMessage(messageId: string): Promise<GmailMessageFull> {
  const response = await fetch(`${API_BASE_URL}/gmail/message/${encodeURIComponent(messageId)}`, {
    headers: await gmailHeaders(false),
  });
  const data = await response.json().catch(() => ({ error: 'Message fetch failed' }));
  if (!response.ok) throw new Error(data.error || data.details || 'Message fetch failed');
  return data;
}


/**
 * Send feedback (issue / recommendation / question) to Ellis, the team's AI
 * assistant. The worker authenticates the request with the same Firebase
 * token as callAI and forwards the message to Ellis's inbox.
 */
export async function sendFeedbackToEllis(payload: {
  type: 'issue' | 'recommendation' | 'question';
  subject: string;
  message: string;
  page: string;
}): Promise<{ ok: boolean; message?: string }> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/feedback`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({ error: 'Request failed' }));
  if (!response.ok) {
    throw new Error(data.error || 'Feedback delivery failed');
  }
  return data;
}
