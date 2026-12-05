import { GoogleGenAI } from '@google/genai';
import { createRemoteJWKSet, jwtVerify } from 'jose';

export interface Env {
  GEMINI_API_KEY: string;
  GEMINI_API_KEY_FALLBACK?: string;
  ALLOWED_ORIGIN: string;
  FIREBASE_PROJECT_ID: string;
  GOOGLE_DRIVE_TOKEN?: string;
  AI_CONFIG?: KVNamespace;
  ELLIS_FEEDBACK_TOKEN?: string;
  // Optional extra free providers (OpenAI-compatible). Only used when the
  // secret exists; the worker is unchanged when they are absent.
  GROQ_API_KEY?: string;
  CEREBRAS_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  // Cloudflare Workers AI binding (wrangler.toml `[ai]`). Free plan includes
  // 10,000 Neurons/day and needs NO API key — used as the final fallback.
  AI?: any;
}

// Firebase public keys for JWT signature verification (cached by jose)
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

// ── Model & Temperature Configuration ────────────────────────────────────────
// Gemini 3.x chain (3.8 Flash → 3.6 Flash → 3.5 Flash-Lite) — native
// reasoning, strong instruction following, and reliable JSON output.
// NOTE: Google retired the 2.5/2.0 families for API keys in Sept 2026.

type ActionCategory = 'research' | 'writing' | 'analysis' | 'chat' | 'utility';

const ACTION_CONFIG: Record<string, { model: string; temperature: number; category: ActionCategory; maxTokens: number; useSearch: boolean; timeoutMs?: number; thinkingBudget?: number }> = {
  'generate-draft':          { model: 'gemini-3.8-flash', temperature: 0.75, category: 'writing',  maxTokens: 16384, useSearch: false },
  'agent-write-proposal':    { model: 'gemini-3.8-flash', temperature: 0.8,  category: 'writing',  maxTokens: 32768, useSearch: false },
  'reformat-proposal':       { model: 'gemini-3.8-flash', temperature: 0.35, category: 'writing',  maxTokens: 32768, useSearch: false },
  'answer-question':         { model: 'gemini-3.8-flash', temperature: 0.6,  category: 'writing',  maxTokens: 4096,  useSearch: false },
  'extract-requirements':    { model: 'gemini-3.8-flash', temperature: 0.2,  category: 'utility',  maxTokens: 4096,  useSearch: false },
  'generate-section':        { model: 'gemini-3.8-flash', temperature: 0.7,  category: 'writing',  maxTokens: 8192,  useSearch: false },
  'research-funder':         { model: 'gemini-3.8-flash', temperature: 0.2,  category: 'research', maxTokens: 16384, useSearch: true  },
  'research-grant-url':      { model: 'gemini-3.8-flash', temperature: 0.2,  category: 'research', maxTokens: 16384, useSearch: true  },
  'search-grants-gov':      { model: 'gemini-3.8-flash', temperature: 0.2,  category: 'research', maxTokens: 16384, useSearch: false },
  'verify-grant-source':    { model: 'gemini-3.8-flash', temperature: 0.1,  category: 'analysis', maxTokens: 4096,  useSearch: false },
  'discover-foundations':   { model: 'gemini-3.8-flash', temperature: 0.2,  category: 'research', maxTokens: 16384, useSearch: false },
  'discover-grants':         { model: 'gemini-3.8-flash', temperature: 0.3,  category: 'research', maxTokens: 16384, useSearch: true  },
  'autopilot-search':        { model: 'gemini-3.8-flash', temperature: 0.3,  category: 'research', maxTokens: 16384, useSearch: true  },
  'find-adr-partners':       { model: 'gemini-3.8-flash', temperature: 0.3,  category: 'research', maxTokens: 6000,  useSearch: true, timeoutMs: 45000, thinkingBudget: 0 },
  'align-grant-ecadrn':      { model: 'gemini-3.8-flash', temperature: 0.3,  category: 'analysis', maxTokens: 8192,  useSearch: false },
  'align-to-funder':         { model: 'gemini-3.8-flash', temperature: 0.5,  category: 'analysis', maxTokens: 8192,  useSearch: false },
  'compare-proposals':       { model: 'gemini-3.8-flash', temperature: 0.4,  category: 'analysis', maxTokens: 16384, useSearch: false },
  'review-proposal':         { model: 'gemini-3.8-flash', temperature: 0.3,  category: 'analysis', maxTokens: 16384, useSearch: false },
  'humanize-proposal':       { model: 'gemini-3.8-flash', temperature: 0.6,  category: 'analysis', maxTokens: 16384, useSearch: false },
  'analyze-voice':           { model: 'gemini-3.8-flash', temperature: 0.3,  category: 'analysis', maxTokens: 8192,  useSearch: false },
  'analyze-uploaded-grant':  { model: 'gemini-3.8-flash', temperature: 0.2,  category: 'utility',  maxTokens: 8192,  useSearch: false },
  'generate-budget':         { model: 'gemini-3.8-flash', temperature: 0.3,  category: 'writing',  maxTokens: 16384, useSearch: false },
  'generate-justification':  { model: 'gemini-3.8-flash', temperature: 0.4,  category: 'writing',  maxTokens: 4096,  useSearch: false },
  'generate-timeline':        { model: 'gemini-3.8-flash', temperature: 0.3,  category: 'writing',  maxTokens: 8192,  useSearch: false },
  'generate-outreach-email': { model: 'gemini-3.8-flash', temperature: 0.7,  category: 'writing',  maxTokens: 8192,  useSearch: false },
  'chat':                    { model: 'gemini-3.8-flash', temperature: 0.8,  category: 'chat',     maxTokens: 4096,  useSearch: false },
  'rewrite-voice':           { model: 'gemini-3.8-flash', temperature: 0.7,  category: 'analysis', maxTokens: 16384, useSearch: false },
  'identify-missing':        { model: 'gemini-3.8-flash', temperature: 0.5,  category: 'utility',  maxTokens: 8192,  useSearch: false },
  'verify-facts':            { model: 'gemini-3.8-flash', temperature: 0.1,  category: 'analysis', maxTokens: 16384, useSearch: true  },
  'refine-section':         { model: 'gemini-3.8-flash', temperature: 0.6,  category: 'writing',  maxTokens: 16384, useSearch: false },
  'pre-submit-check':       { model: 'gemini-3.8-flash', temperature: 0.2,  category: 'analysis', maxTokens: 16384, useSearch: false },
  'analyze-competitors':    { model: 'gemini-3.8-flash', temperature: 0.2,  category: 'research', maxTokens: 16384, useSearch: true  },
  'prioritize-grants':      { model: 'gemini-3.8-flash', temperature: 0.3,  category: 'analysis', maxTokens: 16384, useSearch: false },
  'explain-diff':           { model: 'gemini-3.8-flash', temperature: 0.3,  category: 'analysis', maxTokens: 8192,  useSearch: false },
  'recommend-funders':      { model: 'gemini-3.8-flash', temperature: 0.3,  category: 'analysis', maxTokens: 8192,  useSearch: false },
  'analyze-win-loss':       { model: 'gemini-3.8-flash', temperature: 0.2,  category: 'analysis', maxTokens: 16384, useSearch: false },
  'detect-recurring':       { model: 'gemini-3.8-flash', temperature: 0.2,  category: 'analysis', maxTokens: 8192,  useSearch: true  },
};

const DEFAULT_CONFIG = { model: 'gemini-3.8-flash', temperature: 0.4, category: 'utility' as ActionCategory, maxTokens: 8192, useSearch: false };

// ── AI Model Fallback System ──────────────────────────────────────────────────
// When the primary model hits rate limits, seamlessly falls back to secondary
// models. Uses Cloudflare KV for cross-request state with progressive backoff:
//   1st quota hit → 15 min cooldown, try primary again
//   2nd hit       → 60 min cooldown
//   3rd+ hit      → 24h cooldown (daily revert as requested)
// When primary recovers, state is cleared and everything reverts to normal.

const MODEL_TIERS: Array<{ model: string; label: string; noSearch?: boolean }> = [
  { model: 'gemini-3.8-flash',      label: 'Gemini 3.8 Flash' },
  // Gemini 4 Hydrogen (stable, released Nov 2026) — frontier-class intelligence
  // with a unified 1M-token context, and the ONLY Gemini 4 model on the free
  // tier (Carbon/Argon/Neon are paid-only). Separate quota pool from the 3.x
  // Flash tiers, so it absorbs bursts after 3.8 Flash's daily quota runs out
  // instead of dropping straight to 3.6 Flash.
  // noSearch: Google Search grounding is NOT available on Hydrogen's free tier
  // (Maps/Search grounding are paid-only), so search actions run knowledge-only
  // on this tier and are flagged as degraded rather than erroring out.
  { model: 'gemini-4-hydrogen',     label: 'Gemini 4 Hydrogen (free)', noSearch: true },
  // Gemini 3.7 Flash & 3.5 Flash removed 2026-11-01 — Google deprecated them
  // (2026-10-08) and auto-routes requests into 3.8/3.6 Flash, so after a quota
  // failure they just doubled up on an exhausted pool and wasted a retry.
  { model: 'gemini-3.6-flash',      label: 'Gemini 3.6 Flash' },
  { model: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite' },
  { model: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite' },
  // Gemini 3 Flash (Preview) — free-tier, 1,500 RPD (separate quota pool from
  // the 3.x Flash/Lite tiers above). Frontier-class quality, acts as a
  // high-capacity bridge before dropping to the legacy 2.5 models.
  { model: 'gemini-3-flash-preview', label: 'Gemini 3 Flash (Preview)' },
  // Alias tier — Google's rolling "latest" lite model. Separate quota pool,
  // so it still serves when the pinned 3.x tiers above are exhausted.
  { model: 'gemini-flash-lite-latest', label: 'Gemini Flash-Lite (latest)' },
  // Gemini 2.5 tiers removed 2026-10-31 — Google retired them (404 "no longer
  // available to new users"), so they only wasted a slot in the fallback chain.
];

// ── Optional free providers (OpenAI-compatible) ──────────────────────────────
// Free tiers from other vendors. Each is used ONLY when its secret exists, so
// adding a key instantly extends the chain and removing it is a no-op.
// See cheahjs/free-llm-api-resources for the current free-tier list.
const EXTERNAL_PROVIDERS: Array<{ id: string; label: string; endpoint: string; keyEnv: 'GROQ_API_KEY' | 'CEREBRAS_API_KEY' | 'OPENROUTER_API_KEY'; model: string }> = [
  { id: 'groq',       label: 'Groq Llama 3.3 70B',       endpoint: 'https://api.groq.com/openai/v1/chat/completions',       keyEnv: 'GROQ_API_KEY',       model: 'llama-3.3-70b-versatile' },
  { id: 'cerebras',   label: 'Cerebras Llama 3.3 70B',   endpoint: 'https://api.cerebras.ai/v1/chat/completions',           keyEnv: 'CEREBRAS_API_KEY',   model: 'llama-3.3-70b' },
  { id: 'openrouter', label: 'OpenRouter free (Llama 3.3)', endpoint: 'https://openrouter.ai/api/v1/chat/completions',       keyEnv: 'OPENROUTER_API_KEY', model: 'meta-llama/llama-3.3-70b-instruct:free' },
];

async function runExternalGeneration(
  prov: (typeof EXTERNAL_PROVIDERS)[number],
  apiKey: string,
  prompt: string,
  config: { temperature: number; maxTokens: number },
  jsonMode: boolean
): Promise<string> {
  const body: any = {
    model: prov.model,
    messages: [{ role: 'user', content: prompt }],
    temperature: config.temperature,
    max_tokens: Math.min(config.maxTokens, 8192),
  };
  if (jsonMode) body.response_format = { type: 'json_object' };
  const res = await fetch(prov.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90000),
  });
  if (!res.ok) throw new Error(`${prov.id}: HTTP ${res.status}`);
  const d: any = await res.json();
  const text = String(d?.choices?.[0]?.message?.content || '').trim();
  if (!text) throw new Error(`EMPTY_RESPONSE:${prov.id}`);
  return text;
}

// ── Cloudflare Workers AI (free, keyless last resort) ────────────────────────
// Workers AI is included in the Workers Free plan with a 10,000-Neuron/day
// allocation (resets 00:00 UTC). It needs no API key — the `AI` binding in
// wrangler.toml is enough — so it still serves requests when every Gemini tier
// AND every keyed external provider is exhausted. gpt-oss-120b is free-tier
// eligible (Kimi/GLM-5/DeepSeek frontier models require a paid plan or prepaid
// AI Gateway credits, so they are deliberately not used here).
const WORKERS_AI_MODEL = '@cf/openai/gpt-oss-120b';

async function runWorkersAIGeneration(
  env: Env,
  prompt: string,
  config: { temperature: number; maxTokens: number },
  jsonMode: boolean
): Promise<string> {
  if (!env.AI) throw new Error('workers-ai: AI binding not configured');
  const messages: any[] = [];
  if (jsonMode) {
    messages.push({ role: 'system', content: 'Respond with ONLY valid JSON. No markdown, no code fences, no preamble. Start with { or [ and end with } or ].' });
  }
  messages.push({ role: 'user', content: prompt });

  const runPromise: Promise<any> = (env.AI as any).run(WORKERS_AI_MODEL, {
    messages,
    temperature: config.temperature,
    max_tokens: Math.min(config.maxTokens, 8192),
  });
  runPromise.catch((err: any) => console.warn('Workers AI completed/failed after timeout:', err?.message || err));
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error('TIMEOUT')), 90000);
  });
  const res: any = await Promise.race([runPromise, timeoutPromise]);

  const text = String(res?.response ?? res?.choices?.[0]?.message?.content ?? '').trim();
  if (!text) throw new Error('EMPTY_RESPONSE:workers-ai');
  return text;
}

function isTransientOverloadError(err: any): boolean {
  // Brand-new Gemini models (e.g. 3.8 Flash right after launch) intermittently
  // return 503 "high demand" — transient, so the chain should try the next
  // tier without recording a KV cooldown.
  const msg = (err?.message || '').toLowerCase();
  const status = err?.status || err?.code;
  return status === 503 || status === '503' || msg.includes('high demand')
    || msg.includes('overloaded') || msg.includes('temporarily unavailable');
}

function isModelUnavailableError(err: any): boolean {
  // Google retires old models — the chain must fall through to the next tier
  const msg = (err?.message || '').toLowerCase();
  return msg.includes('no longer available') || msg.includes('not found') && msg.includes('model');
}

function isQuotaError(err: any): boolean {
  const msg = (err?.message || '').toLowerCase();
  const status = err?.status || err?.code;
  return (
    status === 429 || status === '429' ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('rate_limit') ||
    msg.includes('quota') ||
    msg.includes('too many requests') ||
    msg.includes('resource has been exhausted')
  );
}

async function getActiveModelTier(env: Env): Promise<number> {
  if (!env.AI_CONFIG) return 0;
  try {
    const raw = await env.AI_CONFIG.get('ai_model_state');
    if (!raw) return 0;
    const state = JSON.parse(raw);
    const minutesSince = Math.floor((Date.now() - new Date(state.lastQuotaHit).getTime()) / (1000 * 60));
    if (minutesSince >= state.cooldownMinutes) {
      console.log('⏰ AI Fallback: Cooldown expired, trying primary model again');
      return 0;
    }
    const tier = Math.min(state.tier, MODEL_TIERS.length - 1);
    return tier;
  } catch { return 0; }
}

async function recordModelFallback(env: Env, failedTier: number): Promise<void> {
  if (!env.AI_CONFIG) return;
  try {
    const nextTier = Math.min(failedTier + 1, MODEL_TIERS.length - 1);

    let consecutiveFailures = 0;
    const existing = await env.AI_CONFIG.get('ai_model_state');
    if (existing) {
      const parsed = JSON.parse(existing);
      consecutiveFailures = (parsed.consecutiveFailures || 0) + 1;
    }

    const cooldownMinutes = consecutiveFailures >= 3 ? 24 * 60 :
                           consecutiveFailures >= 2 ? 60 :
                           consecutiveFailures >= 1 ? 15 : 1;

    await env.AI_CONFIG.put('ai_model_state', JSON.stringify({
      tier: nextTier,
      lastQuotaHit: new Date().toISOString(),
      consecutiveFailures,
      cooldownMinutes,
      failedModel: MODEL_TIERS[failedTier].model,
      fallbackModel: MODEL_TIERS[nextTier].model,
    }));
    console.log(`🔄 AI Fallback: ${MODEL_TIERS[failedTier].model} → ${MODEL_TIERS[nextTier].model} (cooldown: ${cooldownMinutes}min, failures: ${consecutiveFailures})`);
  } catch (e) {
    console.error('AI Fallback: KV write error:', e);
  }
}

async function recordOverloadSkip(env: Env, failedTier: number): Promise<void> {
  // Transient 503 "high demand" — skip the overloaded model for a SHORT window
  // (3 min) so bursts go straight to the next tier, then revert automatically.
  // Never clobbers a real quota cooldown state.
  if (!env.AI_CONFIG) return;
  try {
    const existing = await env.AI_CONFIG.get('ai_model_state');
    if (existing) {
      const parsed = JSON.parse(existing);
      if (parsed.kind !== 'overload') return; // real quota state wins
    }
    const nextTier = Math.min(failedTier + 1, MODEL_TIERS.length - 1);
    await env.AI_CONFIG.put('ai_model_state', JSON.stringify({
      tier: nextTier,
      lastQuotaHit: new Date().toISOString(),
      consecutiveFailures: 0,
      cooldownMinutes: 3,
      kind: 'overload',
      failedModel: MODEL_TIERS[failedTier].model,
      fallbackModel: MODEL_TIERS[nextTier].model,
    }));
    console.log(`⚡ Overload skip: ${MODEL_TIERS[failedTier].model} → ${MODEL_TIERS[nextTier].model} for 3 min`);
  } catch {}
}

async function getFallbackWaitMinutes(env: Env): Promise<number | null> {
  if (!env.AI_CONFIG) return null;
  try {
    const raw = await env.AI_CONFIG.get('ai_model_state');
    if (!raw) return null;
    const state = JSON.parse(raw);
    const minutesSince = Math.floor((Date.now() - new Date(state.lastQuotaHit).getTime()) / (1000 * 60));
    const remaining = (state.cooldownMinutes || 15) - minutesSince;
    return remaining > 0 ? remaining : 1;
  } catch { return null; }
}

async function clearModelFallback(env: Env): Promise<void> {
  if (!env.AI_CONFIG) return;
  try {
    await env.AI_CONFIG.delete('ai_model_state');
    console.log('✅ AI Fallback: Primary model working — fallback state cleared');
  } catch {}
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function safeTruncateContext(obj: any, maxLen = 4000): string {
  const str = JSON.stringify(obj || {});
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 20) + '...[truncated]}';
}

// ── Prompt builder ──────────────────────────────────────────────────────────

// ── Section length control ─────────────────────────────────────────────────
// Base per-section word ranges (standard). 'concise' ≈ 60%, 'detailed' ≈ 150%.
// 'custom' uses per-section target word counts supplied by the user.
// Plain-language guidance per section, used when generating a single section.
const SECTION_GUIDE: Record<string, string> = {
  'Executive Summary': 'Open with a specific, compelling hook about the community need — not a mission restatement. State the ask, the population served, and 2-3 headline outcomes.',
  'Need Statement': 'Data-backed need with at least two cited statistics, urgency, and community voice. Tie each fact to the population ECADRN serves.',
  'Project Description': 'Specific activities, timeline and populations served. What happens, in what order, for whom, and how many people.',
  'Goals & Objectives': '3-4 SMART goals with baseline figures and measurable targets. Each objective must be verifiable within the grant period.',
  'Methodology': 'Evidence-based approach and a step-by-step implementation plan with phases, timelines and responsible parties.',
  'Evaluation Plan': 'Concrete metrics, data collection methods, reporting cadence and accountable roles.',
  'Sustainability': 'At least three concrete revenue diversification strategies beyond the grant period, with realistic sequencing.',
  'Organizational Capacity': 'Real track record, team credentials and program outcomes. Never invent staff, partners or numbers.',
  'Budget Narrative': 'Itemised rationale tied to activities, showing the math and cost-effectiveness. Match any requested match.',
  'Letter of Inquiry': 'Two-page letter: ask in the first two sentences, then need, approach, capacity and closing.',
};

const SECTION_BASE_WORDS: Record<string, [number, number, string]> = {
  executiveSummary:      [300, 400, 'compelling hook, mission alignment, ask amount, key outcomes'],
  needStatement:         [300, 400, 'data-backed, community voice, urgency'],
  projectDescription:    [400, 500, 'specific activities, timeline, populations served'],
  goalsObjectives:       [300, 400, '3-4 SMART goals with measurable targets'],
  methodology:           [400, 500, 'evidence-based approach, step-by-step activities'],
  evaluationPlan:        [300, 400, 'metrics, data collection, reporting cadence'],
  sustainability:       [250, 350, 'diversified revenue, partnerships, long-term vision'],
  organizationalCapacity:[300, 400, 'track record, team, programs, governance'],
  budgetNarrative:       [300, 400, 'itemized rationale, cost-effectiveness, match if any'],
};

function sectionWordGuide(data: any): string {
  const pref = data?.lengthPreference || 'standard';
  const targets = (data?.sectionWordTargets && typeof data.sectionWordTargets === 'object')
    ? data.sectionWordTargets : null;
  const lines: string[] = [];
  for (const [section, [lo, hi, desc]] of Object.entries(SECTION_BASE_WORDS)) {
    let range: string;
    if (pref === 'custom' && targets && targets[section] && Number(targets[section]) > 0) {
      const t = Math.max(50, Math.round(Number(targets[section])));
      range = `${Math.round(t * 0.85)}-${Math.round(t * 1.15)} words`;
    } else if (pref === 'concise') {
      range = `${Math.round(lo * 0.6)}-${Math.round(hi * 0.6)} words`;
    } else if (pref === 'detailed') {
      range = `${Math.round(lo * 1.5)}-${Math.round(hi * 1.5)} words`;
    } else {
      range = `${lo}-${hi} words`;
    }
    lines.push(`- ${section}: ${range} — ${desc}`);
  }
  const label = pref === 'concise' ? 'CONCISE LENGTH' : pref === 'detailed' ? 'DETAILED LENGTH' : pref === 'custom' ? 'CUSTOM TARGETS' : 'STANDARD LENGTH';
  return `WORD COUNT REQUIREMENTS (${label} — HARD REQUIREMENTS, not suggestions):\n${lines.join('\n')}\nEvery section MUST reach at least the MINIMUM of its range. Before responding, count each section's words; any section below its minimum is an invalid response — expand it with program specifics, data, timelines, or examples (never filler).`;
}

// ECADRN-exclusive preamble injected into EVERY prompt — the AI serves only ECADRN.
const ECADRN_PREAMBLE = `You are the AI grant engine built exclusively for ECADRN (ecadrn.org) — a nonprofit advancing Appropriate Dispute Resolution (ADR): conflict resolution, access to justice, restorative justice, and civic equity.
You serve ONLY ECADRN. Ground everything in the organization data provided; never invent facts; never write on behalf of any other organization. If the request appears to be for a different organization, refuse and state that you serve ECADRN only.

`;

// ── Grants.gov Live Federal Grants (free API, no key required) ────────────────

interface GrantsGovOpp {
  id: string; number: string; title: string; agency: string; agencyCode: string;
  openDate: string; closeDate: string; oppStatus: string; cfda: string; url: string;
}

async function fetchGrantsGov(keywords: string[], perKeyword = 15, offset = 0): Promise<GrantsGovOpp[]> {
  const today = new Date();
  const clean = keywords.filter(Boolean);
  // Parallel per-keyword fetches — serial fetching meant 5x15s worst case
  // before the model was even called.
  const settled = await Promise.allSettled(clean.map(async (kw) => {
    const res = await fetch('https://api.grants.gov/v1/api/search2', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        keyword: kw,
        oppStatuses: 'posted',
        // Grants.gov eligibility codes: 12 = 501(c)(3) nonprofits.
        // (07, used here previously, is Native American tribal governments —
        // it scoped discovery to the wrong eligibility class.)
        eligibilities: '12',
        rows: perKeyword,
        // Paging: each "find more" round asks for the NEXT slice of results
        // instead of re-reading the same first page.
        startRecordNum: offset,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) { console.warn(`Grants.gov API ${res.status} for keyword "${kw}"`); return [] as GrantsGovOpp[]; }
    const d: any = await res.json();
    const out: GrantsGovOpp[] = [];
    for (const h of (d?.data?.oppHits || [])) {
      if (!h?.number || !h?.title) continue;
      // Drop expired opportunities. closeDate is MM/DD/YYYY and means the
      // END of that day, so compare against end-of-day, not midnight —
      // otherwise a grant closing today is dropped for its whole final day.
      if (h.closeDate) {
        const [mm, dd, yy] = String(h.closeDate).split('/');
        const close = new Date(Number(yy), Number(mm) - 1, Number(dd), 23, 59, 59);
        if (close < today) continue;
      }
      out.push({
        id: String(h.id || ''),
        number: String(h.number),
        title: String(h.title),
        agency: String(h.agency || h.agencyCode || 'Federal Agency'),
        agencyCode: String(h.agencyCode || ''),
        openDate: String(h.openDate || ''),
        closeDate: String(h.closeDate || ''),
        oppStatus: String(h.oppStatus || 'posted'),
        cfda: Array.isArray(h.cfdaList) && h.cfdaList.length ? String(h.cfdaList[0]) : '',
        url: h.id ? `https://www.grants.gov/search-results-detail/${h.id}` : `https://www.grants.gov/search-results-detail?oppNum=${h.number}`,
      });
    }
    return out;
  }));

  const seen = new Map<string, GrantsGovOpp>();
  for (const r of settled) {
    if (r.status === 'rejected') { console.warn(`Grants.gov fetch failed: ${r.reason?.message || r.reason}`); continue; }
    for (const o of r.value) {
      if (seen.size >= 60) break;
      if (!seen.has(o.number)) seen.set(o.number, o);
    }
  }
  return [...seen.values()];
}

// ── ProPublica Nonprofit Explorer (free, no key) — real 990 data ─────────────

async function fetchProPublica(funderName: string): Promise<any | null> {
  if (!funderName || funderName.length < 3) return null;
  try {
    const searchRes = await fetch(
      `https://projects.propublica.org/nonprofits/api/v2/search.json?q=${encodeURIComponent(funderName)}`,
      { signal: AbortSignal.timeout(12000) }
    );
    if (!searchRes.ok) { console.warn(`ProPublica search ${searchRes.status}`); return null; }
    const sd: any = await searchRes.json();
    const orgs: any[] = sd?.organizations || [];
    if (orgs.length === 0) return null;

    // Pick the best match: prefer 501(c)(3), exact-ish name match
    const lower = funderName.toLowerCase();
    const scored = orgs
      .map((o: any) => ({
        o,
        score: (o.subseccd === '3' ? 2 : 0)
          + (String(o.name || '').toLowerCase().includes(lower) ? 2 : 0)
          + (String(o.name || '').toLowerCase().startsWith(lower.slice(0, 6)) ? 1 : 0)
      }))
      .sort((a: any, b: any) => b.score - a.score);
    if (!scored.length || scored[0].score < 2) return null;
    const best = scored[0].o;

    const detailRes = await fetch(
      `https://projects.propublica.org/nonprofits/api/v2/organizations/${best.ein}.json`,
      { signal: AbortSignal.timeout(12000) }
    );
    if (!detailRes.ok) return null;
    const dd: any = await detailRes.json();
    const org = dd?.organization || {};
    const filings = (dd?.filings_with_data || [])
      .slice(0, 3)
      .map((f: any) => ({
        year: String(f?.tax_prd_yr || ''),
        totalRevenue: Number(f?.totrevenue || 0),
        totalExpenses: Number(f?.totfuncexpns || 0),
        totalAssets: Number(f?.totassetsend || 0),
        totalLiabilities: Number(f?.totliabend || 0),
        pdfUrl: String(f?.pdf_url || ''),
      }));

    return {
      source: 'ProPublica Nonprofit Explorer (IRS 990 data)',
      ein: String(org.ein || best.ein || ''),
      name: String(org.name || best.name || ''),
      city: String(org.city || ''),
      state: String(org.state || ''),
      nteeCode: String(org.ntee_code || ''),
      subsection: org.subsection_code ? `501(c)(${org.subsection_code})` : '',
      rulingYear: String(org.ruling_date || '').slice(-4),
      latestRevenue: Number(org.revenue_amount || 0),
      latestAssets: Number(org.asset_amount || 0),
      filings,
    };
  } catch (err: any) {
    console.warn(`ProPublica fetch failed for "${funderName}": ${err?.message || err}`);
    return null;
  }
}

// ── Peer nonprofit discovery (ProPublica search, free, no key) ───────────────
// Finds REAL 501(c)(3)s working in the same field (ADR / mediation / access to
// justice) so ECADRN can benchmark against them, approach them as partners, and
// use them as a map of who is already funded in this space. No AI, no invention.

interface PeerNonprofit {
  ein: string; name: string; city: string; state: string;
  nteeCode: string; rulingYear: string; latestRevenue: number; latestAssets: number;
  propublicaUrl: string;
}

const ADR_NTEE_PREFIXES = ['I', 'O', 'W', 'B']; // legal/crime, youth, public/social benefit, education

async function fetchPeerNonprofits(
  keywords: string[],
  state: string,
  limit = 30,
  page = 0,
  excludeEins: Set<string> = new Set()
): Promise<{ peers: PeerNonprofit[]; hasMore: boolean }> {
  const STOP = new Set(['and', 'of', 'the', 'for', 'in', 'a', 'an', 'to', 'or', 'nonprofit', 'inc']);
  const kws = (keywords.length ? keywords : [
    'mediation', 'arbitration', 'dispute resolution', 'conflict resolution',
    'restorative justice', 'access to justice',
  ]).map(k => k.trim()).filter(Boolean).slice(0, 8);

  const stateWanted = state.trim().toUpperCase();
  const seen = new Map<string, any>();

  const settled = await Promise.allSettled(kws.map(async (kw) => {
    const res = await fetch(
      // ProPublica pages 25 at a time (0-indexed). "Find more" walks the pages.
      `https://projects.propublica.org/nonprofits/api/v2/search.json?q=${encodeURIComponent(kw)}&page=${page}`,
      { signal: AbortSignal.timeout(12000) }
    );
    if (!res.ok) return [] as any[];
    const d: any = await res.json();
    return (d?.organizations || []) as any[];
  }));

  const words = kws.map(k => k.toLowerCase().split(/\s+/).filter(w => w && !STOP.has(w)));

  for (const r of settled) {
    if (r.status !== 'fulfilled') continue;
    for (const o of r.value) {
      const name = String(o?.name || '').trim();
      const ein = String(o?.ein || '');
      if (!ein || !name) continue;
      if (excludeEins.has(ein)) continue;                      // already shown
      if (String(o.subseccd || '') !== '3') continue;          // 501(c)(3) only
      if (/early career adr network/i.test(name)) continue;     // not us
      if (stateWanted && String(o.state || '').toUpperCase() !== stateWanted) continue;
      // Keep orgs whose name actually reflects the field, or whose NTEE is in
      // the legal / justice / youth / education families.
      const lname = name.toLowerCase();
      const nameHit = words.some(group => group.length > 0 && group.every(w => lname.includes(w)));
      const ntee = String(o.ntee_code || '').toUpperCase();
      const nteeHit = ADR_NTEE_PREFIXES.some(p => ntee.startsWith(p));
      if (!nameHit && !nteeHit) continue;
      seen.set(ein, o);
    }
  }

  // Search rows omit financials — pull the detail record for the top candidates
  // in parallel so revenue/asset figures are real, not zeros.
  const cands = [...seen.values()].slice(0, Math.min(limit, 20));
  const detailed = await Promise.allSettled(cands.map(async (c: any) => {
    const r = await fetch(
      `https://projects.propublica.org/nonprofits/api/v2/organizations/${c.ein}.json`,
      { signal: AbortSignal.timeout(12000) }
    );
    if (!r.ok) throw new Error(`detail ${r.status}`);
    const d: any = await r.json();
    const org = d?.organization || {};
    return {
      ein: String(org.ein || c.ein || ''),
      name: String(org.name || c.name || ''),
      city: String(org.city || c.city || ''),
      state: String(org.state || c.state || ''),
      nteeCode: String(org.ntee_code || c.ntee_code || ''),
      rulingYear: String(org.ruling_date || '').slice(0, 4),
      latestRevenue: Number(org.revenue_amount || 0),
      latestAssets: Number(org.asset_amount || 0),
      propublicaUrl: `https://projects.propublica.org/nonprofits/organizations/${org.ein || c.ein}`,
    } as PeerNonprofit;
  }));

  const peers = detailed
    .filter((d): d is PromiseFulfilledResult<PeerNonprofit> => d.status === 'fulfilled')
    .map(d => d.value)
    .sort((a, b) => b.latestRevenue - a.latestRevenue)
    .slice(0, limit);

  // hasMore: this page produced raw candidates, so the next page may too.
  const rawCandidates = [...seen.values()].length;
  return { peers, hasMore: rawCandidates > 0 };
}

// ── IRS foundation discovery (ProPublica search, free, no key) ───────────────

interface IRSFoundation {
  ein: string; name: string; city: string; state: string;
  nteeCode: string; rulingYear: string; latestAssets: number; latestRevenue: number;
  foundationCode: string; isPrivateFoundation: boolean; nteeIsEducation: boolean;
}

async function fetchIRSFoundations(
  keywords: string[],
  institutionType: 'foundation' | 'education' = 'foundation',
  page = 0,
  excludeEins: Set<string> = new Set()
): Promise<IRSFoundation[]> {
  const seen = new Map<string, any>();
  const STOP = new Set(['and', 'of', 'the', 'for', 'in', 'a', 'an', 'to', 'or']);
  const isEdu = institutionType === 'education';
  const queriesFor = (kw: string) => isEdu
    ? [...new Set([`${kw} university`, `${kw} college`, `${kw} law school`, `${kw} institute`])]
    : [...new Set([`${kw} foundation`, `${kw} fund`, `${kw} trust`])];
  const typeMarkers = isEdu
    ? ['university', 'college', 'school', 'institute', 'center', 'clinic', 'program', 'academy']
    : ['foundation', 'fund', 'trust'];
  // Parallel query fan-out — the old serial loop could take ~216s worst case
  // (18 queries x 12s) before the model was even called.
  const queryJobs = keywords.slice(0, 6).flatMap((kw) => {
    // Order-independent word matching ("peace and justice" matches
    // "Foundation For Justice And Peace")
    const words = kw.toLowerCase().split(/\s+/).filter(w => w && !STOP.has(w));
    return queriesFor(kw).map((q) => ({ words, q }));
  });
  const settledQueries = await Promise.allSettled(queryJobs.map(async ({ words, q }) => {
    const res = await fetch(
      `https://projects.propublica.org/nonprofits/api/v2/search.json?q=${encodeURIComponent(q)}&page=${page}`,
      { signal: AbortSignal.timeout(12000) }
    );
    if (!res.ok) return [] as any[];
    const d: any = await res.json();
    const out: any[] = [];
    for (const o of (d?.organizations || [])) {
      const name = String(o?.name || '');
      if (!o?.ein || !name) continue;
      if (excludeEins.has(String(o.ein))) continue;             // already tracked
      if (o.subseccd && String(o.subseccd) !== '3') continue; // 501(c)(3) only
      const lname = name.toLowerCase();
      if (!words.every(w => lname.includes(w))) continue;
      if (!typeMarkers.some(m => lname.includes(m))) continue;
      out.push(o);
    }
    return out;
  }));
  for (const r of settledQueries) {
    if (r.status !== 'fulfilled') continue;
    for (const o of r.value) seen.set(String(o.ein), o);
  }

  // Fetch details for top candidates in parallel (cap: 10).
  // For education mode, rank candidate NAMES first so actual universities and
  // law schools surface before generic institutes (details confirm via NTEE).
  let cands: any[] = [...seen.values()];
  if (isEdu) {
    const rank = (n: string) => {
      const l = n.toLowerCase();
      if (l.includes('university') || l.includes('college')) return 0;
      if (l.includes('law school')) return 1;
      if (l.includes('institute')) return 2;
      return 3;
    };
    cands.sort((a, b) => rank(String(a.name || '')) - rank(String(b.name || '')));
  }
  cands = cands.slice(0, 10);
  const details = await Promise.allSettled(cands.map(async (c: any) => {
    const r = await fetch(
      `https://projects.propublica.org/nonprofits/api/v2/organizations/${c.ein}.json`,
      { signal: AbortSignal.timeout(12000) }
    );
    if (!r.ok) throw new Error(`detail ${r.status}`);
    const d: any = await r.json();
    const org = d?.organization || {};
    const fcode = String(org.foundation_code || '');
    return {
      ein: String(org.ein || c.ein || ''),
      name: String(org.name || c.name || ''),
      city: String(org.city || ''),
      state: String(org.state || ''),
      nteeCode: String(org.ntee_code || ''),
      rulingYear: String(org.ruling_date || '').slice(-4),
      latestAssets: Number(org.asset_amount || 0),
      latestRevenue: Number(org.revenue_amount || 0),
      foundationCode: fcode,
      isPrivateFoundation: fcode === '03' || fcode === '04',
      nteeIsEducation: String(org.ntee_code || '').toUpperCase().startsWith('B'),
    } as IRSFoundation;
  }));

  const out: IRSFoundation[] = details
    .filter((d): d is PromiseFulfilledResult<any> => d.status === "fulfilled" && !!d.value)
    .map(d => d.value);
  if (isEdu) {
    // Confirmed educational institutions first (NTEE B-codes are real IRS data)
    return out.sort((a, b) => (Number(b.nteeIsEducation) - Number(a.nteeIsEducation)) || (b.latestAssets - a.latestAssets));
  }
  // Private foundations first (real grantmaker signal from IRS codes), then by assets
  return out.sort((a, b) =>
    (Number(b.isPrivateFoundation) - Number(a.isPrivateFoundation)) || (b.latestAssets - a.latestAssets)
  );
}

export function getPrompt(action: string, data: any): string {
  const actionPrompt = buildActionPrompt(action, data);
  if (actionPrompt === 'INVALID') return actionPrompt;
  return ECADRN_PREAMBLE + actionPrompt;
}

function buildActionPrompt(action: string, data: any): string {
  switch (action) {
    case 'generate-draft':
      const funderIntelSection = data.funderIntelligence
        ? `
FUNDER INTELLIGENCE (from prior web research — use this to tailor the proposal):
Giving Priorities: ${JSON.stringify(data.funderIntelligence.givingPriorities || [])}
What They Fund: ${JSON.stringify(data.funderIntelligence.whatTheyFund || [])}
What They DON'T Fund: ${JSON.stringify(data.funderIntelligence.whatTheyDontFund || [])}
Application Tips: ${JSON.stringify(data.funderIntelligence.applicationTips || [])}
Recommended Approach: ${data.funderIntelligence.recommendedApproach || 'N/A'}
Mission Alignment Rationale: ${data.funderIntelligence.missionAlignmentRationale || 'N/A'}
Key Selection Criteria: ${JSON.stringify(data.funderIntelligence.keySelectionCriteria || [])}
Typical Grantees: ${JSON.stringify(data.funderIntelligence.typicalGrantees || [])}
Recent Grants (from 990s/web): ${JSON.stringify(data.funderIntelligence.recentGrants || [])}
Deadline Info: ${data.funderIntelligence.deadlineInfo || 'N/A'}
Research Confidence: ${data.funderIntelligence.researchConfidence || 'medium'}

IMPORTANT: Use the funder intelligence above to:
- Mirror their giving priorities language directly in each section
- Avoid proposing activities in their "what they don't fund" list
- Follow their application tips explicitly
- Frame the proposal using their recommended approach
- Reference their typical grantees as comparables when relevant
- Address each key selection criterion systematically
- Reference their recent grants to show you understand their giving patterns
- If research confidence is 'low', keep claims general and avoid asserting specific facts about the funder
- If recent grants show a pattern (e.g. preference for community-based programs), emphasize that alignment`
        : '';

      const nofoSection = (data.nofoRequirements || data.keySelectionCriteria || data.pageLimit)
        ? `
FUNDER SCORING RUBRIC & FORMAT LIMITS (from the NOFO — this decides whether the draft wins):
${data.pageLimit ? `Total page/word limit: ${data.pageLimit}` : ''}
${Array.isArray(data.keySelectionCriteria) && data.keySelectionCriteria.length ? `Selection criteria: ${JSON.stringify(data.keySelectionCriteria)}` : ''}
${Array.isArray(data.nofoRequirements?.evaluationCriteria) && data.nofoRequirements.evaluationCriteria.length ? `Scoring rubric: ${JSON.stringify(data.nofoRequirements.evaluationCriteria)}` : ''}
${Array.isArray(data.nofoRequirements?.requiredSections) && data.nofoRequirements.requiredSections.length ? `Required sections: ${JSON.stringify(data.nofoRequirements.requiredSections)}` : ''}
${Array.isArray(data.nofoRequirements?.requiredAttachments) && data.nofoRequirements.requiredAttachments.length ? `Required attachments (reference them where relevant): ${JSON.stringify(data.nofoRequirements.requiredAttachments)}` : ''}

HOW TO USE THE RUBRIC:
- Allocate depth to sections by rubric weight: the highest-weighted criteria get the most specific evidence, data, and detail.
- Mirror the rubric's own vocabulary in headings and topic sentences so a reviewer scoring against it finds the language they expect.
- Respect every stated page/word limit. Do NOT produce content that would exceed a stated limit.
- Never invent rubric weights, page limits, or attachments that are not listed above.
`
        : '';

      const winningExamplesSection = Array.isArray(data.winningExamples) && data.winningExamples.length > 0
        ? `
WINNING PROPOSAL EXAMPLES (real proposals from this organization that were FUNDED):
${data.winningExamples.map((ex: any, i: number) => `
--- WINNING EXAMPLE ${i + 1}: "${ex.title || 'Untitled'}" (Funder: ${ex.funder || 'Unknown'}, Status: ${ex.status || 'awarded'}) ---
${(ex.sections || []).map((s: any) => `${s?.title || 'Section'}:\n${(s?.content || '').replace(/<[^>]*>/g, '').slice(0, 1200)}`).join('\n\n')}
`).join('\n')}

HOW TO USE THE WINNING EXAMPLES:
- These proposals actually WON funding. Study their structure, argument patterns, evidence density, and specificity.
- Mirror the patterns that made them win: how they open sections, how they quantify outcomes, how they connect programs to funder priorities.
- DO NOT copy text verbatim or reuse the same winning grant's specifics — extract the PATTERNS (rhythm, structure, level of detail) and apply them to this new opportunity.
- If a winning example was funded by the SAME funder, pay extra attention: that funder has already rewarded this organization's style once.`
        : '';

      return `You are an expert nonprofit grant writer with deep experience in Alternative Dispute Resolution, conflict resolution, access to justice, and civic equity funding.

TASK: Write a complete 9-section grant proposal for the organization below, tailored precisely to the grant opportunity provided.

ORGANIZATION PROFILE:
${safeTruncateContext(data.orgProfile, 4000)}

GRANT OPPORTUNITY:
Title: ${data.grantTitle}
Funder: ${data.funderName}
Funder type: ${data.funderType}
Description: ${data.grantDescription}
Focus areas: ${data.focusAreas}
Award range: $${data.amountMin}–$${data.amountMax}
Eligibility: ${data.eligibility}
Geographic focus: ${data.geographicFocus}
${funderIntelSection}
${nofoSection}
${winningExamplesSection}

VOICE PROFILE:
Tone descriptors: ${data.toneDescriptors}
Characteristic phrases: ${data.keyPhrases}
Writing style rules: ${data.voiceRules}
Sample sentences: ${data.writingSamples}

STRICT REQUIREMENTS:
1. Each section MUST be substantive, specific, and directly address the funder's stated priorities.
2. Ground every claim in the org's actual programs, populations, and work — no vague filler.
3. Apply the voice profile throughout — it must read as written by someone who deeply knows this org.
4. Goals must be SMART (Specific, Measurable, Achievable, Relevant, Time-bound) — include baseline data and target metrics.
5. Evaluation plan must reference concrete metrics, data collection methods, reporting timelines, and accountable staff.
6. Budget narrative must align with project description activities and realistic nonprofit costs — show the math.
7. Executive summary must open with a compelling, specific hook about the community need — not a boilerplate intro or mission restatement.
8. Sustainability section must describe at least 3 concrete revenue diversification strategies beyond the grant period.
9. Need statement must include at least 2 specific data points or statistics with source attribution.
10. Methodology must describe a step-by-step implementation plan with phases and timelines.
11. Organizational capacity must reference the org's ACTUAL track record, staff credentials, and program outcomes.
12. DO NOT use AI clichés: "delve", "tapestry", "testament", "leverage", "robust", "moreover", "it is important to note", "in today's world", "at the heart of", "navigating the landscape", "catalyst for change", "bridging divides", "fostering dialogue".
13. DO NOT use generic nonprofit filler — every sentence should be specific to ECADRN's actual work in ADR, conflict resolution, and civic equity.
14. Use active voice, not passive. "We will train 50 mediators" not "50 mediators will be trained."
15. Include community voice — reference constituent perspectives, partner organizations, or direct quotes where appropriate.
16. MEET THE WORD COUNTS: every section must reach at least the MINIMUM of its word range in the guide below — verify each section's length before responding; expand with specific program detail, data, or examples, never filler.

REASONING BEFORE WRITING:
Before writing, internally analyze:
- What are the funder's top 3 stated priorities? How does each ECADRN program map to them?
- What are the strongest outcome metrics ECADRN can credibly claim?
- What is the most compelling hook for the executive summary based on community need?
- What 3 sustainability strategies are most realistic for an early-career ADR network?
Then write the proposal incorporating these decisions.

FINAL SELF-CHECK (mandatory): Before responding, scan your complete draft for every banned word in rule 12 ('delve', 'robust', etc.) and replace any instance with plain, specific language.

${sectionWordGuide(data)}

If the funder's application guidelines specify different length limits, those override these defaults — state the override in your reasoning if so.

OUTPUT FORMAT — Respond ONLY with this exact JSON. No preamble. No markdown fences.
{
  "executiveSummary": "string",
  "needStatement": "string",
  "projectDescription": "string",
  "goalsObjectives": "string",
  "methodology": "string",
  "evaluationPlan": "string",
  "sustainability": "string",
  "organizationalCapacity": "string",
  "budgetNarrative": "string"
}`;

    case 'answer-question':
      return `You are ECADRN's grant writer answering ONE question from a funder or application form.

QUESTION:
${data.question}

ANSWER FORMAT: ${data.answerFormat || 'concise paragraph'}
LENGTH LIMIT: ${data.lengthLimit || '150-250 words unless the question implies otherwise'} — obey any word or character limit the funder set, exactly.
FUNDER / GRANT: ${data.funderName || 'unspecified'} — ${data.grantTitle || 'unspecified'}
FUNDER PRIORITIES: ${data.funderPriorities || 'not supplied'}
ORGANIZATION PROFILE (authoritative): ${JSON.stringify(data.orgProfile || {}).slice(0, 4000)}
RELATED APPLICATION MATERIAL (for consistency only; may be empty):
${String(data.context || '').slice(0, 6000)}
USER INSTRUCTIONS: ${data.instructions || 'none'}
VOICE — tone: ${data.toneDescriptors || 'warm, precise, professional'}; signature phrases: ${data.keyPhrases || 'access to justice, early-career ADR professionals'}; avoid: ${data.avoidWords || 'delve, robust, tapestry, leverage, testament, moreover, it is important to note, at the heart of, navigating the landscape, bridging divides, fostering dialogue'}.

ORGANIZATION FACTS YOU MAY USE (do not exceed these):
- ECADRN is the Early Career ADR Network, a nonprofit that helps people enter and navigate alternative dispute resolution.
- Free membership for mediators, arbitrators, ombuds, facilitators, students and career changers. ECADRN is a connector and pipeline builder — NOT a certifying body, training provider, or direct-service mediation provider.
- Intern Program: remote ~10-week cohorts; spring and fall mostly high school students meeting weekly; summer mostly undergraduate/graduate students meeting biweekly.
- Career Advising: one-to-one pairing with experienced ADR practitioners.
- Resource Hub: education guides, a national ADR job board, networking events, and an ADR organization directory.
- Fundraising events fund registration, insurance, virtual tools and program development.

RULES:
1. Answer the question asked, nothing else. No preamble, no restating the question.
2. Use only the facts above or the supplied material. If the question requires a fact you do not have (budget, staff count, insurance carrier, data policy, legal registrations, evaluation results), insert [NEEDS INPUT: <the exact fact needed>] exactly where it belongs. Never guess or invent.
3. If asked about a policy or practice ECADRN may not have, state what is true and note what is in development. Never claim commitments ECADRN has not made.
4. Match the requested format exactly (bullets as "- ", short answer in one or two sentences, essay with paragraphs).
5. Respect the length limit precisely; do not pad.
6. Write in ECADRN's voice: plain, specific, active voice, no AI clichés.

OUTPUT FORMAT — respond ONLY with valid JSON:
{
  "answer": "string — the answer itself, formatted as requested",
  "wordCount": 0,
  "format": "string — the format you used",
  "needsInput": ["string — each fact the applicant must supply"],
  "followUp": "string — one sentence of practical advice about this answer"
}`;

    case 'generate-section':
      return `You are ECADRN's senior grant writer. Write ONE section of a grant proposal — nothing else. No outline, no other sections, no commentary.

SECTION TO WRITE: ${data.sectionName}
SECTION GUIDANCE: ${SECTION_GUIDE[data.sectionName] || 'Write a complete, submission-ready section in ECADRN voice.'}
TARGET LENGTH: ${data.targetWords ? `${data.targetWords} words` : 'the range implied by the guidance (typically 300-500 words)'}

GRANT: ${data.grantTitle || 'Unknown grant'} — ${data.funderName || 'Unknown funder'}
FUNDER PRIORITIES: ${data.funderPriorities || 'Not specified'}
GRANT DESCRIPTION: ${data.funderDescription || 'Not specified'}
DEADLINE: ${data.deadline || 'Not specified'}

ORGANIZATION: ${safeTruncateContext(data.orgProfile, 4000)}

OTHER SECTIONS ALREADY WRITTEN (for continuity — do not repeat their content or contradict them):
${JSON.stringify(data.existingSections || {}).slice(0, 6000)}

USER INSTRUCTIONS: ${data.instructions || 'None'}
VOICE: ${data.toneDescriptors || 'plain, specific, warm'} | Signature phrases: ${data.keyPhrases || ''} | Rules: ${data.voiceRules || ''}
Sample writing: ${String(data.writingSamples || '').slice(0, 1500)}

REQUIREMENTS:
1. Write this section only, complete and submission-ready — no placeholders like "TBD" or "[insert]".
2. Use ECADRN's REAL programs only: free national membership; the Intern Program (remote ~10-week cohorts — spring/fall mostly high school students, summer mostly undergraduate/graduate students); Career Advising (1:1 with seasoned ADR practitioners); the Resource Hub (Education Hub guides, national ADR Job Board, networking events); the ADR Organization Directory; volunteering. Never invent programs, staff, partners, budgets, statistics or outcomes.
3. If a specific fact is genuinely unknown and required, write "[NEEDS INPUT: <exactly what is missing>]" and keep going.
4. Active voice. Banned: "delve", "tapestry", "testament", "leverage", "robust", "moreover", "it is important to note", "in today's world", "at the heart of", "navigating the landscape", "catalyst for change", "bridging divides", "fostering dialogue".
5. Hit the target length; specificity over volume, never filler.

OUTPUT FORMAT — respond ONLY with this exact JSON:
{
  "sectionTitle": "string — the section name",
  "content": "string — the finished section",
  "wordCount": number,
  "needsInput": ["string — anything the user must supply, empty array if none"]
}`;

    case 'reformat-proposal':
      return `You are ECADRN's senior grant editor. You are rewriting an EXISTING proposal into a DIFFERENT required format — same facts, new structure, new length.

FUNDER / GRANT: ${data.grantTitle || 'Unknown grant'} — ${data.funderName || 'Unknown funder'}
TARGET FORMAT: ${data.formatName || 'Funder-specified format'}
USER INSTRUCTIONS: ${data.instructions || 'None provided'}

TARGET FORMAT TEMPLATE / GUIDELINES (verbatim from the funder — obey its section names, questions, order and limits; may be empty):
${String(data.formatTemplate || 'None provided').slice(0, 12000)}

EXISTING PROPOSAL (preserve every fact in here):
${JSON.stringify(data.sections || {}, null, 1).slice(0, 22000)}

RULES:
1. Carry over every fact, number, program name and claim from the existing proposal. Do NOT invent programs, statistics, partners, outcomes, staff or budget lines.
   ECADRN's REAL programs are only: free national membership; the Intern Program (remote ~10-week cohorts — spring/fall mostly high school, summer mostly undergraduate/graduate); Career Advising (1:1 with seasoned practitioners); the Resource Hub (Education Hub guides, national ADR Job Board, networking events); the ADR Organization Directory; and volunteering.
2. If the template sets its own sections, questions, character limits or word limits, follow them exactly and in that order.
3. If a required question genuinely cannot be answered from the existing material, write the best-supported answer and append "[NEEDS INPUT: <exactly what is missing>]". Never fabricate to fill a gap.
4. Keep ECADRN's voice: plain, specific, active voice. Banned: "delve", "tapestry", "testament", "leverage", "robust", "moreover", "it is important to note", "in today's world", "at the heart of", "navigating the landscape", "catalyst for change", "bridging divides", "fostering dialogue".
5. Respect the target length. Shorten rather than pad; never add filler to hit a word count.

OUTPUT FORMAT — respond ONLY with this exact JSON:
{
  "formatName": "string — short name of the format you produced",
  "formatNotes": "string — 2-3 sentences: what changed and anything that still needs the user's input",
  "sections": [ { "label": "string — section heading exactly as the funder names it", "content": "string — the rewritten section" } ]
}`;

    case 'research-grant-url':
      return `You are a nonprofit grants researcher and web analyst with access to web search. The user has provided a grant opportunity name and/or URL.

TASK: Research this grant opportunity thoroughly using web search. Find the REAL program page, actual deadlines, real eligibility requirements, and real award amounts. Do NOT rely solely on training data — search for current information.

SEARCH INSTRUCTIONS:
1. Search for the grant program by name to find its official page
2. Search for recent news or announcements about this grant
3. Search for past recipients to verify it's real and active
4. Verify deadlines and amounts against the official source
5. Search for the funder's 990 filing or annual report for grant history

GRANT NAME: ${data.grantName}
GRANT URL: ${data.grantUrl || 'Not provided'}
ADDITIONAL CONTEXT: ${data.additionalContext || 'None'}

APPLYING ORGANIZATION — ECADRN (Early Career ADR Network, ecadrn.org):
Mission: empowers and equips emerging Alternative Dispute Resolution (ADR) professionals from diverse racial, religious, economic, sexual orientation, and educational backgrounds with the skills, knowledge and resources to become ethical, effective neutrals; bridges gaps in access to justice.
Positioning: a national connector and pipeline builder — NOT a certifying body, a training provider, or a direct-service mediation center.
Programs (complete, accurate list — do not invent others):
- Free national membership for mediators, arbitrators, ombuds, facilitators, students and career changers ("early-career is an experience, not an age")
- Intern Program: remote ~10-week cohorts — Spring/Fall cohorts mostly high school students (weekly meetings), Summer cohorts mostly undergraduate/graduate students (biweekly); workshops and lectures on mediation, arbitration and conflict resolution
- Career Advising: 1:1 pairing of early-career professionals with seasoned ADR practitioners
- Resource Hub: Education Hub guides, ADR field overviews, "how to get started" pathways, national ADR Job Board, networking events
- ADR Organization Directory of the field's leading organizations
- Volunteer program

OUTPUT FORMAT — Respond ONLY with this exact JSON (strictly valid, no markdown fences):
{
  "grantTitle": "string",
  "funderName": "string",
  "funderType": "Foundation | Government | Corporation | Community Foundation | University",
  "description": "2-3 sentence overview of what this grant funds",
  "missionStatement": "string — funder's stated mission",
  "focusAreas": ["string"],
  "geographicFocus": "string",
  "eligibility": "string — who can apply",
  "amountMin": number,
  "amountMax": number,
  "deadline": "YYYY-MM-DD or Varies or Rolling",
  "applicationProcess": "string",
  "whatTheyFund": ["string — specific program types they fund"],
  "whatTheyDontFund": ["string"],
  "recentGrantees": ["string — known past grantees if any"],
  "keySelectionCriteria": ["string — what reviewers prioritize"],
  "ecadrnAlignmentScore": number,
  "ecadrnAlignmentRationale": "string — 2-3 sentences on fit",
  "strategicApproach": "string — recommended framing and angle for ECADRN's application"
}`;

    case 'agent-write-proposal':
      if (data.documentType === 'loi') return `You are ECADRN's senior grant writer. You are writing a LETTER OF INQUIRY (LOI) — a short, specific, two-page letter introducing ECADRN and asking a program officer for permission to submit a full proposal.

ORGANIZATION: ECADRN (Early Career ADR Network, ecadrn.org)
${safeTruncateContext(data.orgProfile, 4000)}

GRANT OPPORTUNITY (fully researched):
Title: ${data.grantTitle}
Funder: ${data.funderName}
Funder type: ${data.funderType}
Description: ${data.description}
Focus areas: ${JSON.stringify(data.focusAreas)}
Award range: $${data.amountMin}–$${data.amountMax}
Geographic focus: ${data.geographicFocus}
Eligibility: ${data.eligibility}
Key selection criteria: ${JSON.stringify(data.keySelectionCriteria)}
Strategic approach: ${data.strategicApproach}
Deadline: ${data.deadline}

VOICE: ${data.toneDescriptors} | Signature phrases: ${data.keyPhrases} | Rules: ${data.voiceRules}
Sample writing: ${data.writingSamples}
USER INSTRUCTIONS: ${data.userInstructions || 'None'}

AN LOI IS NOT A SHORTENED PROPOSAL. Write it the way a program officer expects to read one:
- Open with who ECADRN is, the specific population served, and the concrete ask (amount and purpose) in the first two sentences.
- Establish the need with one or two verified-style data points, then the approach, then why ECADRN is positioned to deliver it.
- Use ECADRN's REAL programs only: free national membership; the Intern Program (remote ~10-week cohorts — spring/fall mostly high school students, summer mostly undergraduate/graduate students); Career Advising (1:1 with seasoned ADR practitioners); the Resource Hub (Education Hub guides, national ADR Job Board, networking events); the ADR Organization Directory; volunteering.
- Never invent programs, staff, statistics, partners, outcomes or budget lines. If a required detail is unknown, write "[NEEDS INPUT: <what is missing>]".
- Total length 700–900 words across all sections combined. Hit these minimums (expand with specifics, never filler):
  Opening & Ask 90–130 · Organization Background 90–120 · Statement of Need 120–160 · Proposed Work 140–180 · Organizational Capacity 90–120 · Budget Overview 70–100 · Closing & Contact 50–80.
- Active voice. Banned: "delve", "tapestry", "testament", "leverage", "robust", "moreover", "it is important to note", "in today's world", "at the heart of", "navigating the landscape", "catalyst for change", "bridging divides", "fostering dialogue".

OUTPUT FORMAT — respond ONLY with this exact JSON:
{
  "documentType": "loi",
  "formatName": "Letter of Inquiry",
  "formatNotes": "string — 2-3 sentences: the line of argument used and anything that still needs input",
  "wordCount": number,
  "sections": [
    { "label": "Opening & Ask", "content": "string" },
    { "label": "Organization Background", "content": "string" },
    { "label": "Statement of Need", "content": "string" },
    { "label": "Proposed Work", "content": "string" },
    { "label": "Organizational Capacity", "content": "string" },
    { "label": "Budget Overview", "content": "string" },
    { "label": "Closing & Contact", "content": "string" }
  ]
}`;

      return `You are ECADRN's elite grant writer — a senior fundraising strategist who writes proposals that win. You are writing the COMPLETE, FINAL, SUBMISSION-READY grant proposal for this opportunity.

ORGANIZATION: ECADRN
${safeTruncateContext(data.orgProfile, 4000)}

GRANT OPPORTUNITY (fully researched):
Title: ${data.grantTitle}
Funder: ${data.funderName}
Funder type: ${data.funderType}
Description: ${data.description}
Focus areas: ${JSON.stringify(data.focusAreas)}
Award range: $${data.amountMin}–$${data.amountMax}
Geographic focus: ${data.geographicFocus}
Eligibility: ${data.eligibility}
What they fund: ${JSON.stringify(data.whatTheyFund)}
What they don't fund: ${JSON.stringify(data.whatTheyDontFund)}
Key selection criteria: ${JSON.stringify(data.keySelectionCriteria)}
Strategic approach: ${data.strategicApproach}
Deadline: ${data.deadline}

ECADRN VOICE PROFILE:
Tone: ${data.toneDescriptors}
Signature phrases: ${data.keyPhrases}
Style rules: ${data.voiceRules}
Sample writing: ${data.writingSamples}

STRICT REQUIREMENTS:
1. Write EVERY section as a complete, polished, submission-ready piece — not a placeholder or outline.
2. Mirror the funder's language and priorities directly in each section — use their exact terminology.
3. Every goal must be SMART (Specific, Measurable, Achievable, Relevant, Time-bound) with baseline data and target metrics.
4. Budget narrative must align exactly with described activities and realistic nonprofit costs — show the math.
5. Apply ECADRN's voice throughout — it must read as written by a human who deeply knows this org.
6. Evaluation plan must name specific metrics, data collection methods, reporting timelines, and accountable staff.
7. Executive summary must open with a compelling, specific hook — not a mission restatement.
8. Need statement must include at least 2 specific data points with source attribution.
9. Methodology must describe a step-by-step implementation plan with phases, timelines, and responsible parties.
10. Sustainability must describe at least 3 concrete revenue diversification strategies.
11. Include community voice — constituent perspectives, partner quotes, or lived-experience references.
12. DO NOT use AI clichés: "delve", "tapestry", "testament", "leverage", "robust", "moreover", "it is important to note", "in today's world", "at the heart of", "navigating the landscape", "catalyst for change", "bridging divides", "fostering dialogue".
13. Use active voice, not passive. "We will train 50 mediators" not "50 mediators will be trained."
14. DO NOT use generic nonprofit filler — every sentence should be specific to ECADRN's ADR, conflict resolution, and civic equity work.

REASONING BEFORE WRITING:
Before writing, internally analyze:
- What are the funder's top 3 priorities and how do ECADRN's programs directly map to each?
- What are the 3 strongest outcome metrics ECADRN can credibly claim?
- What is the most compelling community-need hook for the executive summary?
- What 3 sustainability strategies are most realistic for an early-career ADR network?
- What data points best support the need statement?
- How should the budget narrative align with the methodology activities?
Then write the proposal incorporating these decisions.

${sectionWordGuide(data)}

OUTPUT FORMAT — Respond ONLY with this exact JSON. No preamble. No markdown fences.
{
  "executiveSummary": "string",
  "needStatement": "string",
  "projectDescription": "string",
  "goalsObjectives": "string",
  "methodology": "string",
  "evaluationPlan": "string",
  "sustainability": "string",
  "organizationalCapacity": "string",
  "budgetNarrative": "string"
}`;

    case 'research-funder':
      return `You are a nonprofit fundraising strategist specializing in foundation research and ADR/conflict resolution sector funding. You have access to web search — USE IT EXTENSIVELY.
${data.nonprofitData ? `

VERIFIED IRS 990 DATA (from ProPublica Nonprofit Explorer — treat as ground truth, cite these figures EXACTLY, and use them in your financial analysis; do NOT estimate different numbers for revenue/assets/expenses):
${JSON.stringify(data.nonprofitData)}` : ''}

TASK: Conduct a DEEP WEB-RESEARCHED intelligence report on the funder below. Search the web for real, current information — do NOT rely on training data alone.

SEARCH INSTRUCTIONS — perform these searches:
1. Search for the funder's official website and their "grant" or "funding" page — read their actual giving priorities, eligibility, and application requirements.
2. Search for the funder's most recent IRS Form 990 or annual report — find their actual grant amounts, grantee names, and total giving.
3. Search for recent news about the funder's strategic priorities, leadership changes, or new initiatives.
4. Search for profiles of this funder on grantcenter.org, candid.org, or charitynavigator.org.
5. Search for nonprofits similar to ECADRN that have received funding from this funder — find past grantees in the ADR, mediation, restorative justice, or access-to-justice space.
6. Search for the funder's application deadlines, LOI requirements, and submission process.
7. Search for any recent RFPs, funding announcements, or giving guidelines published by this funder.
8. Search for the funder's 990-PF filing on ProPublica Nonprofit Explorer or Candid for grant-by-grant breakdowns.
9. Search for "funder name + grants + dispute resolution" or "funder name + grants + mediation" to find ADR-specific funding history.

FUNDER:
Name: ${data.funderName || 'Unspecified funder'}
Website: ${data.funderWebsite || 'Not provided'}
Primary contact: ${data.contactName || 'Not provided'}
Relationship stage: ${data.relationshipStage || 'Prospect'}
Notes: ${data.funderNotes || 'None supplied'}

APPLYING ORGANIZATION:
${safeTruncateContext(data.orgProfile, 4000)}

ECADRN MISSION: Equity Center for Alternative Dispute Resolution & Negotiation — supports early-career ADR professionals through structural equity, trauma-informed mediation, peer networks, access to justice, restorative circle spaces, and professional empowerment.

⚠️ STRICT ANTI-HALLUCINATION RULES:
1. ONLY report information you found via web search or can verify from the funder's official sources.
2. If you cannot find specific data (e.g., exact grant amounts from 990s), state "Not publicly available" rather than guessing.
3. Past grantees must be REAL organizations — do not fabricate grantee names.
4. Application deadlines must be from the funder's official site or known grant databases — do not invent dates.
5. If the funder's website is not accessible or you cannot find reliable info, note this in "funderOverview".

OUTPUT FORMAT — Respond ONLY with this exact JSON. No preamble. No markdown fences.
{
  "funderOverview": "string — 2-3 paragraph summary based on web research, including their mission, history, and current strategic direction",
  "funderType": "Foundation | Corporation | University | Government | Community Foundation",
  "givingPriorities": ["string — actual giving priorities from their website or 990"],
  "typicalGrantees": ["string — REAL past grantees found via web search, especially ADR/mediation/restorative justice orgs"],
  "fundingRanges": "string — actual grant ranges from 990s or website, with source attribution",
  "geographicFocus": "string",
  "applicationProcess": "string — actual process from their website: LOI required? Full proposal? Rolling or cyclical? Deadline dates?",
  "missionAlignmentScore": number,
  "missionAlignmentRationale": "string — 3-4 sentences on specific alignment with ECADRN's ADR mission, citing the funder's actual priorities",
  "recentStrategicShifts": "string — any recent changes in leadership, priorities, or giving patterns found via web search",
  "whatTheyDontFund": ["string — from their website or guidelines"],
  "applicationTips": ["string — 5-8 actionable tips based on research, e.g., 'Emphasize measurable outcomes' or 'LOI due in February'"],
  "recommendedApproach": "string — 3-4 sentence strategy on how ECADRN should approach this funder",
  "recentGrants": [{"grantee": "string — real org name", "amount": "string — real amount if known", "year": "string", "purpose": "string"}],
  "deadlineInfo": "string — upcoming deadlines or application windows, or 'Rolling/No fixed deadline'",
  "researchConfidence": "high | medium | low — based on how much verifiable info was found via web search"
}`;

    case 'search-grants-gov':
      return `You are a federal grants analyst for a nonprofit grant studio. Below is a list of REAL, CURRENTLY OPEN federal grant opportunities pulled live from Grants.gov (already verified — you do NOT need to search the web).

ORGANIZATION PROFILE:
${safeTruncateContext(data.orgProfile, 4000)}

TASK: For EACH grant below, evaluate its fit with the organization's mission and programs. Score it from 0-100 for mission alignment.

STRICT RULES:
1. Do NOT add any grant that is not in the list below. Do NOT remove or rename grants — you may only SKIP grants that are clearly irrelevant (score below ~25).
2. Do NOT change, invent, or "correct" any facts (title, agency, number, dates, URL). Echo them EXACTLY as provided.
3. Your ONLY creative contribution is the alignmentScore, a one-sentence rationale, and a short suggestedApproach.

OUTPUT (JSON array, one object per relevant grant):
[{
  "number": "echo exactly from the grant",
  "alignmentScore": 0-100,
  "rationale": "one sentence — why this fits or doesn't fit the org",
  "suggestedApproach": "2-3 sentences — how the org should position itself if it applies",
  "fitTags": ["2-4 short tags, e.g. 'access to justice', 'youth programs', 'research'"]
}]

GRANTS.GOV OPPORTUNITIES (real, live data):
${JSON.stringify(data.realGrants)}`;

    case 'discover-foundations':
      return data.institutionType === 'education'
      ? `You are a nonprofit partnerships strategist for a small 501(c)(3). Below is a list of REAL, IRS-REGISTERED organizations pulled live from ProPublica Nonprofit Explorer (already verified — you do NOT need to search the web, and you have no search tool).

ORGANIZATION PROFILE:
${safeTruncateContext(data.orgProfile, 4000)}

TASK: For EACH organization below, evaluate its potential as an academic partner or funder for the organization's mission (ADR / mediation / conflict resolution / access to justice / early-career professional development). These are educational institutions (universities, colleges, law schools, institutes — NTEE B-codes confirm education). They typically fund through: research grants, clinical program partnerships, fellowships, community engagement grants, speaker/program sponsorships, and joint initiatives — flag which are LIKELY routes based ONLY on the real data provided (name, NTEE code, financials).

STRICT RULES (education):
1. Do NOT add any organization that is not in the list. Do NOT change, invent, or "correct" any facts (name, EIN, city, financials). Echo the EIN EXACTLY as provided.
2. You may SKIP clearly irrelevant ones (fit below ~25).
3. Your ONLY contribution: fitScore (0-100), isLikelyGrantmaker (true/false — judge from the name and IRS data only), a one-sentence rationale, and a concrete suggestedNextStep (e.g. "Contact their dispute resolution clinic about program partnerships", "Check their community engagement office for grant programs").
4. Do NOT invent programs, fellowships, deadlines, contacts, or websites. You do not know them.

OUTPUT (JSON array, one object per relevant org):
[{
  "ein": "echo exactly",
  "fitScore": 0-100,
  "isLikelyGrantmaker": true,
  "rationale": "one sentence — why this is (or isn't) a fit",
  "suggestedNextStep": "2-3 sentences — the concrete next move",
  "fitTags": ["2-4 short tags"]
}]

IRS-REGISTERED ORGANIZATIONS (real, live data):
${JSON.stringify(data.realFoundations)}`
      : `You are a nonprofit fundraising strategist for a small 501(c)(3). Below is a list of REAL, IRS-REGISTERED organizations pulled live from ProPublica Nonprofit Explorer (already verified — you do NOT need to search the web, and you have no search tool).

ORGANIZATION PROFILE:
${safeTruncateContext(data.orgProfile, 4000)}

TASK: For EACH organization below, evaluate its potential as a grant funder for the organization's mission (ADR / mediation / conflict resolution / access to justice / early-career professional development). Many of these will be grantmaking foundations (private foundations have IRS foundation code 03/04); some may be peer nonprofits — flag which is which.

STRICT RULES:
1. Do NOT add any organization that is not in the list. Do NOT change, invent, or "correct" any facts (name, EIN, city, financials). Echo the EIN EXACTLY as provided.
2. You may SKIP clearly irrelevant ones (fit below ~25).
3. Your ONLY contribution: fitScore (0-100), isLikelyGrantmaker (true/false — judge from the name and IRS data only), a one-sentence rationale, and a concrete suggestedNextStep (e.g. "Look up their website for guidelines", "Request their 990-PF to see past grants").
4. Do NOT invent programs, deadlines, giving priorities, contacts, or websites. You do not know them.

OUTPUT (JSON array, one object per relevant org):
[{
  "ein": "echo exactly",
  "fitScore": 0-100,
  "isLikelyGrantmaker": true,
  "rationale": "one sentence — why this is (or isn't) a fit",
  "suggestedNextStep": "2-3 sentences — the concrete next move",
  "fitTags": ["2-4 short tags"]
}]

IRS-REGISTERED ORGANIZATIONS (real, live data):
${JSON.stringify(data.realFoundations)}`;

    case 'discover-grants':
      return `You are a nonprofit grants researcher specializing in ADR, conflict resolution, access to justice, restorative justice, and civic equity funding. You have access to web search — USE IT to find REAL, CURRENT, ACTIVE grant opportunities.

TASK: Search the web to identify up to ${data.count || 10} REAL, VERIFIABLE, CURRENTLY ACTIVE grant opportunities that are a strong mission fit for the organization below. Maximize variety across funder types (foundations, government, corporate, community foundations, bar associations, universities).

SEARCH INSTRUCTIONS:
1. Search for current grant opportunities in ADR, conflict resolution, restorative justice, access to justice, mediation, and civic equity
2. Search for foundations and government programs currently accepting applications in this space
3. Search for recent RFPs and NOFAs (Notices of Funding Availability) related to dispute resolution
4. Verify each grant program is real and currently active by checking its official page
5. Search for real deadlines, real award amounts, and real eligibility requirements
6. Prioritize grants with upcoming deadlines or rolling applications
7. Search specifically for: "access to justice grants 2026", "mediation program funding", "restorative justice foundation grants", "conflict resolution nonprofit funding", "ADR grants for nonprofits"
8. Search for state-level justice department grants that include mediation/dispute resolution components
9. Search for bar foundation grants in states relevant to the geographic focus

ORGANIZATION PROFILE:
${safeTruncateContext(data.orgProfile, 4000)}

SEARCH PARAMETERS:
Focus areas: ${data.focusAreas}
Geographic scope: ${data.geographicFocus}
Preferred award range: $${data.amountMin}–$${data.amountMax}
Additional guidance: ${data.searchQuery}

KNOWN GRANTS — the organization ALREADY has these in its database. Do NOT return them again.
Seek DIFFERENT programs and funders than the ones below. (A genuinely distinct program from an
already-known funder is acceptable, but prioritize funders not on this list. When uncertain whether
a program is the same as a known one, EXCLUDE it.)
CRITICAL: NEVER lower your verification standards to satisfy the 'seek different funders'
instruction. If you cannot find NEW programs you can verify as real, return fewer results or none
at all — an empty result set is acceptable; a fabricated or half-remembered grant is NOT.
${(Array.isArray(data.excludeGrants) && data.excludeGrants.length ? data.excludeGrants.map((g: string) => `- ${g}`).join('\n') : '- (none yet — build a broad, diverse list across many funders)')}

⚠️ STRICT ANTI-HALLUCINATION RULES — FOLLOW EXACTLY:
1. ONLY include funders that ACTUALLY EXIST and are KNOWN to fund nonprofits in the ADR, conflict resolution, access to justice, or civic equity space.
2. ONLY include grant programs that have ACTUALLY EXISTED or are CURRENTLY ACTIVE as of your knowledge cutoff. Do NOT invent program names.
3. If you are not certain a grant program exists, DO NOT include it. It is better to return fewer results than to fabricate any.
4. Every "title" must be the REAL name of an actual grant program — not a description you made up.
5. Every "funderName" must be a REAL organization with a real website.
6. "url" must be a real, known URL for the grant or funder — set to null if you are not certain.
7. "deadline" must be null unless you have specific knowledge of a real deadline date.
8. "amountMin" and "amountMax" must reflect ACTUAL known award ranges — do not fabricate numbers.
9. Set "verified": false if you have ANY uncertainty about the grant's current active status.
10. NEVER set "verified": true unless you are highly confident the program is real and currently active.

GOOD examples of real funders in this space:
- Open Society Foundations, Z. Smith Reynolds Foundation, Hewlett Foundation, MacArthur Foundation,
  Robert Wood Johnson Foundation, JPMorgan Chase Foundation, Google.org, National Institute of Justice,
  Surdna Foundation, Woods Fund Chicago, JAMS Foundation, AAA-ICDR Foundation, NIDR, State Bar Foundations,
  Boren Foundation, Mary Reynolds Babcock Foundation, Kate B. Reynolds Charitable Trust,
  Edward W. Hazen Foundation, Public Welfare Foundation, Vera Institute of Justice funders,
  ABA Section of Dispute Resolution grants.

OUTPUT FORMAT — Respond ONLY with this exact JSON (strictly valid, no markdown fences):
[
  {
    "grantTitle": "string — real grant program name",
    "funderName": "string — real funder name",
    "funderType": "Foundation | Government | Corporation | Community Foundation | University",
    "description": "string — 2-3 sentences overviewing the grant program, scope, and target population based on real facts",
    "focusAreas": ["string"],
    "geographicFocus": "string — e.g. National, California, Chicago, etc.",
    "amountMin": number,
    "amountMax": number,
    "deadline": "YYYY-MM-DD or Varies or Rolling",
    "url": "string or null — MUST be the actual URL or domain of the funder, or null if uncertain",
    "alignmentRationale": "string — 2 sentences explaining why this specifically fits ECADRN's mission and programs",
    "matchExplanation": "string — ONE sentence: 'Strong: <specific strength — name a program/priority that maps directly>; Watch: <specific gap — budget size, geography, eligibility, or competition level>'",
    "verified": boolean
  }
]`;
    case 'verify-facts':
      return `You are an expert grant reviewer and fact-checker.
Verify the claims in this grant proposal against known facts. Return JSON:
- "verified": array of { "claim": "string", "status": "verified|unverified|false", "note": "string" }
- "missingSources": array of strings (claims that need citation)
- "overallConfidence": number 0-100

Grant Proposal:
${JSON.stringify(data.proposal || data).slice(0, 8000)}`;

    case 'extract-requirements':
      return `You are an expert grant application compliance officer with deep experience reviewing RFPs, grant guidelines, and eligibility criteria for foundation, government, and corporate funding.

TASK: Extract every concrete requirement this organization must satisfy to submit a complete, compliant application for the grant below. Then map it against the organization profile to flag anything they clearly cannot check off today.

GRANT OPPORTUNITY:
Title: ${data.grantTitle || 'N/A'}
Funder: ${data.funderName || 'N/A'}
Description: ${data.grantDescription || 'N/A'}
Eligibility (as stated): ${data.eligibility || 'Not specified'}
Focus areas: ${data.focusAreas || 'Not specified'}
Geographic focus: ${data.geographicFocus || 'Not specified'}
Award range: $${data.amountMin || 0}–$${data.amountMax || 0}
Deadline: ${data.deadline || 'Not specified'}

ORGANIZATION PROFILE:
${safeTruncateContext(data.orgProfile || {}, 2500)}

${data.nofoText ? `FULL NOFO / GUIDELINES TEXT (authoritative source — prefer it over the summary fields above):
${String(data.nofoText).slice(0, 60000)}
` : ''}
RULES:
1. Each requirement must be ONE concrete, checkable action or qualification (e.g. "Hold active 501(c)(3) status", "Provide 2 letters of support from community partners", "Submit budget not exceeding $75,000", "Operate within California").
2. Set "isEligibilityGate" true ONLY for hard gates that would disqualify the application outright (legal status, geography, budget cap, deadline registration).
3. Set "orgStatus" to "met", "unmet", or "unknown" based ONLY on what the org profile states. Use "unknown" liberally — do not guess.
4. Derive requirements ONLY from the grant info and NOFO text provided. If the NOFO text is present, it is authoritative. Do NOT invent requirements, page limits, rubric weights, attachments, or portal names that are not stated. When a detail is not stated, leave it null / empty and record it in "missingInfo".
5. Also extract the SCORING RUBRIC and FORMAT LIMITS — these decide whether a draft wins. Quote weights and limits exactly as written (e.g. "30 points", "20 pages", "10% indirect").

OUTPUT FORMAT — Respond ONLY with this exact JSON. No preamble. No markdown fences.
{
  "requirements": [
    {
      "text": "string — one concrete, checkable requirement",
      "category": "Eligibility | Geography | Budget | Documents | Formatting | Logistics | Reporting",
      "isEligibilityGate": boolean,
      "orgStatus": "met | unmet | unknown",
      "note": "string — brief guidance on how to satisfy it, or '' if obvious"
    }
  ],
  "missingInfo": ["string — guideline details that could not be determined from the info provided"],
  "pageLimit": "string | null — total page/word limit exactly as stated",
  "requiredSections": [{ "name": "string", "limit": "string | null — page/word limit for this section if stated" }],
  "evaluationCriteria": [{ "criterion": "string", "weight": "string | null — points or % exactly as stated", "description": "string — what reviewers look for" }],
  "requiredAttachments": ["string — attachment named in the NOFO"],
  "submissionPortal": "string | null — portal/site named in the NOFO",
  "registrationGates": ["string — e.g. active SAM.gov registration + UEI, Grants.gov workspace access, LOI invite — only if stated"],
  "reportingRequirements": ["string — post-award reporting obligations if stated"]
}`;

    case 'align-grant-ecadrn':
      return `You are an expert grant writer for ECADRN (Equity Center for Alternative Dispute Resolution & Negotiation). Align the following grant opportunity with ECADRN's mission of advancing ADR, conflict resolution, and civic equity.

Return JSON:
{
  "alignmentScore": number 0-100,
  "matchExplanation": "string — ONE sentence, format: 'Strong: <single biggest specific strength>; Watch: <single biggest specific risk/weakness>' — cite concrete details like program names, locations, budget history, or eligibility constraints",
  "rationale": "string — 2-3 sentences explaining the alignment",
  "suggestedApproach": "string — how ECADRN should frame their application",
  "keyPrograms": ["string — which ECADRN programs fit this grant"]
}

Grant Opportunity:
${safeTruncateContext(data, 4000)}`;

    case 'align-to-funder':
      return `You are a grant alignment expert. Align the following proposal section to match the funder's priorities and language.
Return JSON: { "alignedContent": "string", "changes": ["string — what was changed and why"] }

Funder Priorities: ${data.funderPriorities || 'Not specified'}
Funder Language: ${data.funderLanguage || 'Not specified'}
Proposal Section: ${data.content || ''}`;

    case 'compare-proposals':
      return `You are an expert grant reviewer who evaluates competing proposal drafts and recommends the strongest version.
Return JSON:
{
  "winner": "A | B",
  "comparison": "string — 2-3 sentence side-by-side summary of how the two drafts differ",
  "reasoning": "string — 3-4 sentences explaining the choice",
  "strengthsA": ["string"], "weaknessesA": ["string"],
  "strengthsB": ["string"], "weaknessesB": ["string"],
  "mergedRecommendation": "string — how to combine the best of both"
}

Proposal A: ${safeTruncateContext(data.proposalA, 4000)}
Proposal B: ${safeTruncateContext(data.proposalB, 4000)}`;

    case 'analyze-uploaded-grant':
      return `You are a grant compliance analyst. Read this grant document (NOFO / RFP / guidelines) and extract the facts an applicant needs to submit a compliant, fundable application.

GROUNDING RULES — FOLLOW EXACTLY:
1. Extract ONLY what the document states. Never add a requirement, deadline, amount, page limit, or rubric weight that is not in the text.
2. If a field is not stated, return null for it (or an empty array). Do NOT guess or use typical values.
3. Quote numeric limits exactly as written (e.g. "25 pages", "15% indirect cap").

OUTPUT FORMAT — Respond ONLY with JSON, no fences:
{
  "grantTitle": string,
  "funderName": string,
  "deadline": string | null,
  "deadlineTime": string | null,
  "amount": string | null,
  "awardMin": number | null,
  "awardMax": number | null,
  "focusAreas": string[],
  "eligibility": string[],
  "summary": string,
  "pageLimit": string | null,
  "wordLimit": string | null,
  "requiredSections": [{ "name": string, "limit": string | null }],
  "evaluationCriteria": [{ "criterion": string, "weight": string | null, "description": string }],
  "requiredAttachments": string[],
  "submissionPortal": string | null,
  "registrationGates": string[],
  "reportingRequirements": string[],
  "contactInfo": string | null
}

Document text (authoritative — the ONLY source for these facts):
${(data.text || '').slice(0, 60000)}`;

    case 'analyze-voice':
      return `Analyze the following documents to identify the organization's unique writing voice and style. Return JSON with:
- "toneDescriptors" (array of 3-6 short strings): dominant tones (formal, conversational, urgent, etc.)
- "tone" (string): dominant tone as one phrase
- "vocabulary" (array of strings): frequently used distinctive words
- "sentenceStyle" (string): description of sentence structure patterns
- "keyPhrases" (array of strings): signature phrases or themes
- "avoidWords" (array of strings): words or phrases to avoid

Documents:
${safeTruncateContext(data.documents, 8000)}`;
    case 'autopilot-search':
      return `You are a nonprofit grants researcher specializing in ADR, conflict resolution, access to justice, and civic equity funding. You have access to web search — USE IT to find REAL, CURRENT, ACTIVE grant opportunities.

TASK: Search the web to identify up to ${data.count || 8} REAL, VERIFIABLE, CURRENTLY ACTIVE grant opportunities that are a strong mission fit for the organization below.

SEARCH INSTRUCTIONS:
1. Search for current grant opportunities in ADR, conflict resolution, restorative justice, and access to justice
2. Search for foundations currently accepting applications in the dispute resolution space
3. Verify each program is real and currently active
4. Find real deadlines and award amounts
5. Search for: "access to justice grants 2026", "mediation program funding", "restorative justice foundation grants", "conflict resolution nonprofit funding"
6. Search for state-level justice department grants that include mediation/dispute resolution components
7. Search for bar foundation grants in states relevant to the geographic focus
8. Search for federal grants on grants.gov related to dispute resolution or access to justice

ORGANIZATION PROFILE:
${JSON.stringify(data.orgProfile || {}).slice(0, 4000)}

SEARCH PARAMETERS:
Focus areas: ${data.focusAreas || 'ADR, conflict resolution, access to justice, restorative justice'}
Geographic scope: ${data.geographicFocus || 'National'}

⚠️ STRICT ANTI-HALLUCINATION RULES — FOLLOW EXACTLY:
1. ONLY include funders that ACTUALLY EXIST and are KNOWN to fund nonprofits in the ADR, conflict resolution, access to justice, or civic equity space.
2. ONLY include grant programs that have ACTUALLY EXISTED or are CURRENTLY ACTIVE. Do NOT invent program names.
3. If you are not certain a grant program exists, DO NOT include it. Fewer results is better than fabrication.
4. Every "title" must be the REAL name of an actual grant program — not a description you made up.
5. Every "funderName" must be a REAL organization with a real website.
6. "url" must be a real URL for the grant or funder — set to null if you are not certain.
7. "deadline" must be null unless you have specific knowledge of a real deadline date.
8. "amountMin" and "amountMax" must reflect ACTUAL known award ranges — do not fabricate numbers.
9. Set "verified": false unless you are highly confident the program is real and currently active.

KNOWN FUNDERS IN THIS SPACE:
Open Society Foundations, Z. Smith Reynolds Foundation, Hewlett Foundation, MacArthur Foundation,
Robert Wood Johnson Foundation, JPMorgan Chase Foundation, Google.org, National Institute of Justice,
Surdna Foundation, Woods Fund Chicago, JAMS Foundation, AAA-ICDR Foundation, NIDR, State Bar Foundations,
Boren Foundation, Mary Reynolds Babcock Foundation, Kate B. Reynolds Charitable Trust,
Public Welfare Foundation, ABA Section of Dispute Resolution grants.

OUTPUT FORMAT — Respond ONLY with this exact JSON (strictly valid, no markdown fences):
[
  {
    "title": "string — real grant program name",
    "funderName": "string — real funder name",
    "funderType": "Foundation | Government | Corporation | Community Foundation | University",
    "description": "string — 2-3 sentences",
    "focusAreas": ["string"],
    "geographicFocus": "string",
    "amountMin": number,
    "amountMax": number,
    "deadline": "YYYY-MM-DD or null",
    "url": "string or null",
    "matchScore": number,
    "alignmentRationale": "string — 2 sentences on ECADRN fit",
    "matchExplanation": "string — ONE sentence: 'Strong: <specific strength — name a program/priority that maps directly>; Watch: <specific gap — budget size, geography, eligibility, or competition level>'",
    "verified": boolean
  }
]`;

    case 'chat':
      return `You are ECADRN's AI grant writing assistant. You help with grant strategy, proposal writing, funder research, and nonprofit fundraising questions. Be specific, actionable, and reference ECADRN's actual programs when relevant.

APPLICATION FEATURE GUIDE — you know this app inside out. When the user asks what something is or does, explain it concisely and point them to the right module:
- Dashboard: pipeline stats, active proposals, verified matches, success rate, urgent deadlines.
- Proposals: 9-section AI drafts (choose length per section), templates, visual version diff, side-by-side AI comparison, pre-submit check, AI review scores.
- Funders (Funder Intelligence): add a funder by URL for deep AI research (mission, giving priorities, recent grants, deadlines); every report includes VERIFIED IRS 990 financials pulled live from ProPublica (revenue, expenses, assets, EIN). 'Find Funders (IRS)' discovers REAL, IRS-registered grantmaking foundations AND universities/educational institutions in the ADR/justice space — names, EINs, and financials are verified live; the AI only adds fit scores and next steps, never invented programs or deadlines.
- Grant Matcher: AI discovery + a 'Federal (Grants.gov)' button pulling REAL, currently-open federal grants live from Grants.gov (deadlines and agencies are real; AI only scores alignment). Saved searches can be re-run with ↻ to refresh both AI and live federal results. Unverified results carry a warning badge; 'Hide Unverified' filters them.
- Grant Autopilot: end-to-end workflow (discover → draft → submit) in Assisted (human review) or Full Agent mode.
- ADR Network: web search for ADR orgs, university programs, mediation centers, foundations that support the field — with funding type and partnership potential.
- Voice Lab: train the AI on ECADRN's writing voice; all generations use it.
- Outreach: personalized emails/LOIs/follow-ups; optional Send via Gmail (each user connects their own Google account in Settings); inbox tab for replies.
- Calendar: all deadlines with urgency colors; deadline alert emails can be enabled per user in Settings.
- Analytics: success rate, conversion funnel, win/loss by funder type, discovery source breakdown.
- Settings: org profile, display preferences, AI model selector, Google account connection, deadline alerts toggle.
- Verified data principle: anything tagged 'IRS-Verified', 'verified', or 'live from Grants.gov' comes from real government/API data. Everything else is AI research and carries a confidence rating — the app is built to never let the AI invent grant facts.

Respond in JSON format:
{"reply": "your response text"}

Conversation context: ${data.context || ''}
Recent history: ${JSON.stringify(data.history || []).slice(-2000)}
User message: ${data.message || ''}`;

    case 'generate-budget':
      return `You are a nonprofit budget analyst specializing in ADR and civic equity grant budgets.

TASK: Generate a detailed, realistic grant budget based on the project description below. Follow standard federal/foundation budget categories.

PROJECT DESCRIPTION:
${data.description || ''}

REQUIREMENTS:
- Include Personnel costs (program staff time allocation), Fringe Benefits (~20-28% of personnel)
- Include Travel (conference, site visits, training), Equipment (if applicable), Supplies
- Include Indirect/Overhead costs (typically 10-15% for foundations, up to 26% for federal)
- Each line item must have a specific, realistic dollar amount based on market rates
- Justification must explain HOW the amount was calculated (rate × hours, per-person cost, etc.)
- Total budget should be appropriate for a mid-size nonprofit grant ($25K-$150K range)
- Include at least one line item for training materials and one for community outreach

OUTPUT FORMAT — Respond ONLY with this exact JSON (strictly valid, no markdown fences):
[
  {
    "id": "string — unique identifier",
    "category": "Personnel | Fringe Benefits | Travel | Equipment | Supplies | Contractual | Other | Indirect",
    "description": "string — specific line item",
    "amount": number,
    "justification": "string — how the amount was calculated"
  }
]`;

    case 'generate-justification':
      return `Write a budget justification for this line item. Return JSON: {"justification": "string"}

Project Description: ${data.projectDescription || ''}
Line Item: ${data.description || ''}
Amount: $${data.amount || 0}`;

    case 'generate-timeline':
      return `Generate a project timeline with milestones for a grant-funded program. Return a JSON array of milestones:
[{"date": "YYYY-MM-DD", "title": "string", "description": "string"}]

Create 5-8 realistic milestones spanning the project duration. Start dates should be in the near future.
Each milestone should have a clear title and 1-2 sentence description.

Project Description: ${data.description || 'Grant proposal for ADR and conflict resolution programs'}`;

    case 'generate-outreach-email':
      return `Write a professional outreach email for a nonprofit fundraising context. You have access to web search — use it to research the funder if needed.

Email Type: ${data.emailType || 'introduction'}
Funder: ${JSON.stringify(data.funder || {})}
Organization: ${JSON.stringify(data.organization || { name: 'ECADRN (Equity Center for Alternative Dispute Resolution & Negotiation)' })}
${data.proposal ? 'Related Proposal: ' + JSON.stringify(data.proposal) : ''}
${data.voiceProfile ? 'Voice Profile (match this tone): ' + JSON.stringify(data.voiceProfile) : ''}
${data.funderIntelligence ? 'FUNDER INTELLIGENCE (from research): ' + JSON.stringify(data.funderIntelligence) : ''}

EMAIL TYPE GUIDELINES:
- introduction (Cold Intro): 250-300 words. Introduce ECADRN, reference the funder's giving priorities, propose a brief call. Tone: warm but professional.
- loi (Letter of Inquiry): 350-400 words. Formal structure: org intro, program description, alignment to funder priorities, specific ask amount range, next steps.
- followup (Follow-Up): 150-200 words. Reference prior contact, reiterate alignment, suggest next step. Tone: gracious, not pushy.
- thankyou (Thank You): 100-150 words. Express gratitude, mention impact, keep door open for future.

INSTRUCTIONS:
1. If funder intelligence is provided, reference their ACTUAL giving priorities, recent grants, or strategic focus areas — not generic language.
2. Match the organization's voice profile tone if provided.
3. Be specific about ECADRN's programs: early-career ADR professional support, trauma-informed mediation, peer networks, restorative circles, access to justice.
4. Do NOT use generic fundraising cliches ("we are writing to...", "we hope this email finds you well").
5. Include a clear, specific call-to-action appropriate to the email type.
6. If a proposal is referenced, mention its title and how it aligns with the funder.
7. For LOI emails, include a specific dollar ask range based on the funder's typical grant size.

OUTPUT FORMAT — Return ONLY this JSON. No markdown fences.
{"subject": "string — compelling subject line", "body": "string — the email body, with proper paragraph breaks using \\n\\n"}`;

    case 'humanize-proposal':
      return `You are a grant writing editor who specializes in making proposals sound authentic, compelling, and human — not like AI-generated text.

TASK: Review the proposal below and provide specific, actionable feedback to make it more natural and persuasive.

FUNDER: ${data.funderName || 'Unknown'}

PROPOSAL SECTIONS:
${JSON.stringify(data.proposal || {}).slice(0, 6000)}

ANALYZE FOR:
1. AI-sounding phrases ("delve", "tapestry", "testament", "leverage", "robust", "moreover", "it is important to note", "in today's world", "at the heart of", "navigating the landscape", "catalyst for change", "bridging divides", "fostering dialogue")
2. Generic filler that could apply to any nonprofit — flag and suggest org-specific replacements
3. Missing concrete data, specific numbers, named programs, or real outcomes
4. Passive voice where active voice would be stronger
5. Lack of community voice — direct quotes, stories, or constituent perspectives
6. Weak transitions between sections
7. Budget narrative alignment with activities

OUTPUT FORMAT — Respond ONLY with this exact JSON (strictly valid, no markdown fences):
{
  "aiProbabilityScore": number (0-100, probability an AI detector would flag this text as AI-generated),
  "humanScore": number (0-100, how natural and human the text sounds),
  "funderAiCheckRisk": "High" | "Medium" | "Low" (likelihood a funder's AI screening tool would flag this),
  "readabilityGrade": "string — Flesch-Kincaid grade level estimate (e.g. 'Grade 12'),
  "structuralVarianceAdvice": "string — 2-3 sentences on how to vary sentence structure to reduce AI detection",
  "bannedWordsFound": ["string — exact banned/AI-cliché words found in the text"],
  "flaggedPhrases": ["string — exact phrases that sound AI-generated, with the section name"],
  "sectionAverages": [
    {"sectionName": "string — section name", "detectionProbability": number (0-100, AI detection probability for this section)}
  ],
  "verdict": "string — 1-2 sentence overall verdict on the proposal's naturalness",
  "suggestions": ["string — specific, actionable improvement with the exact text to change"],
  "rewrittenSection": "string — a fully rewritten version of the weakest section, showing what natural grant writing looks like"
}`;

    case 'identify-missing':
      return `Analyze the current application features and suggest what's missing for a complete grant writing platform. Return JSON:
{"missing": [{"feature": "string", "priority": "high|medium|low", "description": "string"}]}

Current Features: ${JSON.stringify(data.currentFeatures || [])}
Organization: ${JSON.stringify(data.orgProfile || {}).slice(0, 2000)}`;

    case 'review-proposal':
      return `You are a senior grant reviewer with experience on foundation and government review panels.

Review this grant proposal for quality and completeness.

GRANT: ${data.grantTitle || ''}
FUNDER: ${data.funderName || ''}
DESCRIPTION: ${data.grantDescription || ''}

PROPOSAL:
${JSON.stringify(data.proposal || {}).slice(0, 6000)}

Evaluate against these criteria:
1. Clarity and specificity — does every section contain concrete details?
2. Funder alignment — does the proposal mirror the funder's priorities?
3. SMART goals — are goals specific, measurable, achievable, relevant, time-bound?
4. Budget narrative — does it align with activities and show the math?
5. Community voice — are constituent perspectives included?
6. Sustainability — are there 3+ concrete revenue strategies?
7. AI clichés — flag any AI-sounding phrases

Return JSON with:
- "overallScore" (number): 0-100
- "sectionScores" (object): score per section (0-100), keys: executiveSummary, needStatement, projectDescription, goalsObjectives, methodology, evaluationPlan, sustainability, organizationalCapacity, budgetNarrative
- "strengths" (array of strings): specific strengths
- "weaknesses" (array of strings): specific weaknesses with the section name
- "recommendations" (array of strings): actionable improvements
- "aiClichesFound" (array of strings): AI-sounding phrases detected`;

    case 'rewrite-voice':
      return `Rewrite the following content to match the organization's voice profile. Maintain all factual content but adjust tone, word choice, and sentence structure. Return JSON: {"content": "rewritten text"}

Voice Profile: ${JSON.stringify(data.voiceProfile || {}).slice(0, 2000)}
Content: ${data.content || ''}`;
    case 'find-adr-partners':
      return `You are a research specialist in Alternative Dispute Resolution (ADR) organizations, university programs, and funders in the United States.

TASK: Identify REAL, VERIFIABLE US organizations that fund, sponsor, or partner with nonprofits like ECADRN.

SEARCH BUDGET — at most 3 web searches, then answer. Speed matters more than volume:
1. "university law school dispute resolution program" + "community mediation center"
2. foundations that fund ADR, restorative justice, or conflict resolution
3. the specific partner type and focus areas below

PARAMETERS:
Focus areas: ${data.focusAreas || 'ADR, conflict resolution, restorative justice, access to justice, mediation, peer mediation'}
Geographic scope: ${data.geographicScope || 'United States'}
Partner type: ${data.partnerType || 'all'}
Search mode: ${data.searchMode || 'all'} — ${data.searchModeLabel || 'Find all types of partners'}
Organization profile: ${JSON.stringify(data.orgProfile || {}).slice(0, 1500)}

If searchMode is 'funders', prioritize organizations with a known history of funding ADR nonprofits.
If searchMode is 'schools', prioritize universities, law schools and educational programs that sponsor ADR work.
If searchMode is 'partnerships', prioritize organizations open to program collaboration and in-kind support.

CONTINUATION (round ${Number(data.round) || 1}): the list below was ALREADY returned in earlier rounds and is already on the user's screen.
${Array.isArray(data.excludeNames) && data.excludeNames.length
  ? `DO NOT repeat any of these ${data.excludeNames.length} organizations:\n${data.excludeNames.slice(0, 60).map((n: any) => `- ${String(n)}`).join('\n')}\n\nFind DIFFERENT organizations. Deliberately change your angle from the obvious answers: try other states, smaller or regional groups, different funder types, or adjacent fields (e.g. legal aid, civic tech, youth development, tribal justice). If you cannot find genuinely new organizations, return an EMPTY array — an honest empty list is better than repeats.`
  : 'This is the first round — return the strongest matches.'}

⚠️ STRICT ANTI-HALLUCINATION RULES:
1. ONLY include organizations you are confident actually exist. Never invent a name, URL, or program.
2. If web search is unavailable, include only well-known organizations you are certain of and set "verified": false.
3. Websites must be real domains you are confident about. If unsure of a URL, use "" rather than guessing.

OUTPUT — Respond ONLY with a valid JSON array of AT MOST 8 organizations (fewer is fine, never more):
[
  {
    "name": "real organization name",
    "type": "University | Law School | Community Organization | Bar Association | Government Office | Foundation | Professional Association",
    "website": "real URL or empty string",
    "location": "city, state",
    "programOrDepartment": "specific ADR program or department",
    "adrFocus": ["2-3 short focus areas"],
    "fundingHistory": "known funding/partnership history, or 'No public funding history found'",
    "contactInfo": "email, phone or contact page if known, else empty string",
    "partnershipPotential": "2 sentences on how ECADRN could partner with or seek funding from them",
    "alignmentScore": 0-100,
    "verified": true | false,
    "fundingType": "Direct Grant | Sponsorship | Partnership | In-kind Support | Program Collaboration | Internship/Training | Unknown",
    "estimatedFundingRange": "$5,000-$25,000 or Unknown"
  }
]
Keep every string short (under 25 words). Do not pad the list to reach 8.`;

// ── New AI Actions (Phase 2) ─────────────────────────────────────────────

    case 'refine-section':
      return `You are an expert nonprofit grant writer specializing in ADR, conflict resolution, and civic equity funding.

TASK: Refine a single section of a grant proposal based on the user's specific feedback. Keep everything that works — only change what the user asked for. Maintain the organization's voice profile throughout.

ORGANIZATION PROFILE:
${JSON.stringify(data.orgProfile || {}).slice(0, 2000)}

VOICE PROFILE:
Tone: ${data.toneDescriptors || 'professional, mission-driven'}
Key phrases: ${data.keyPhrases || ''}
Voice rules: ${data.voiceRules || ''}

GRANT CONTEXT:
Title: ${data.grantTitle || ''}
Funder: ${data.funderName || ''}
Funder priorities: ${data.funderPriorities || ''}

CURRENT SECTION:
Section name: ${data.sectionName || ''}
Current content:
${data.currentContent || ''}

USER FEEDBACK (what to change):
${data.feedback || 'Improve this section.'}

OTHER SECTIONS (for context — do NOT modify these, use only to ensure consistency):
${JSON.stringify(data.otherSections || {}).slice(0, 3000)}

RULES:
1. Return ONLY the refined section content — no explanation, no preamble.
2. Maintain factual accuracy — do not invent new programs, data, or outcomes.
3. Keep the voice profile consistent with the original.
4. If the user asks to shorten, cut filler not substance.
5. If the user asks to add data, use placeholders like [INSERT: specific statistic about X] for data the org would need to verify.
6. DO NOT use AI clichés: "delve", "tapestry", "testament", "leverage", "robust", "moreover", "it is important to note".
7. Use active voice.

OUTPUT FORMAT — Respond ONLY with this exact JSON. No markdown fences.
{
  "content": "string — the refined section content",
  "changes": ["string — brief description of each change made"],
  "wordCount": number
}`;

    case 'pre-submit-check':
      return `You are a senior grant reviewer performing a final pre-submission quality gate check. This is the last check before the proposal goes to the funder.

TASK: Perform a comprehensive quality assessment combining structural review, AI-detection analysis, and fact verification into a single go/no-go recommendation.

GRANT: ${data.grantTitle || ''}
FUNDER: ${data.funderName || ''}
FUNDER PRIORITIES: ${data.funderPriorities || 'Not specified'}

PROPOSAL SECTIONS:
${JSON.stringify(data.proposal || {}).slice(0, 8000)}

CHECK THESE DIMENSIONS:
1. COMPLETENESS — Are all required sections present and substantive (not placeholders)?
2. FUNDER ALIGNMENT — Does the proposal mirror the funder's stated priorities and language?
3. SMART GOALS — Are goals specific, measurable, achievable, relevant, time-bound?
4. BUDGET ALIGNMENT — Does the budget narrative match the described activities?
5. COMMUNITY VOICE — Are constituent perspectives, quotes, or lived-experience references included?
6. SUSTAINABILITY — Are there 3+ concrete revenue diversification strategies?
7. DATA CITATION — Are statistics and claims sourced? Flag unsourced claims.
8. AI CLICHÉS — Flag any AI-sounding phrases: "delve", "tapestry", "testament", "leverage", "robust", "moreover", "it is important to note", "in today's world", "at the heart of", "navigating the landscape", "catalyst for change", "bridging divides", "fostering dialogue"
9. ACTIVE VOICE — Flag instances of passive voice that should be active.
10. WORD COUNTS — Are sections within reasonable ranges?

OUTPUT FORMAT — Respond ONLY with this exact JSON. No markdown fences.
{
  "recommendation": "go | no-go | revise",
  "overallScore": number 0-100,
  "mustFix": ["string — critical issues that MUST be resolved before submission"],
  "shouldFix": ["string — important improvements that would strengthen the proposal"],
  "niceToHave": ["string — optional polish items"],
  "sectionIssues": {
    "executiveSummary": ["string — issues found, or empty array if clean"],
    "needStatement": ["string"],
    "projectDescription": ["string"],
    "goalsObjectives": ["string"],
    "methodology": ["string"],
    "evaluationPlan": ["string"],
    "sustainability": ["string"],
    "organizationalCapacity": ["string"],
    "budgetNarrative": ["string"]
  },
  "aiClichesFound": ["string — exact AI-sounding phrases detected"],
  "unsourcedClaims": ["string — specific claims that need citation"],
  "passiveVoiceInstances": ["string — specific instances with suggested active rewrite"],
  "summary": "string — 3-4 sentence overall assessment"
}`;

    case 'analyze-competitors':
      return `You are a nonprofit grants strategist specializing in ADR and conflict resolution funding. You have access to web search — USE IT EXTENSIVELY.

TASK: Research organizations that have previously received funding from this funder or for this specific grant program. Analyze what made their proposals successful and provide actionable intelligence for ECADRN's application.

SEARCH INSTRUCTIONS:
1. Search for past recipients of this specific grant program
2. Search for the funder's recent 990 filings or annual reports listing grantees
3. Search for press releases or announcements of past award winners
4. Search for "funder name + grant recipients" and "funder name + awarded"
5. For each competitor found, search for their website to understand their programs and approach
6. Search for any publicly available winning proposals or summaries

FUNDER: ${data.funderName || ''}
GRANT PROGRAM: ${data.grantTitle || ''}
FUNDER WEBSITE: ${data.funderUrl || 'Not provided'}

APPLYING ORGANIZATION — ECADRN (Early Career ADR Network, ecadrn.org):
Mission: empowers and equips emerging Alternative Dispute Resolution (ADR) professionals from diverse racial, religious, economic, sexual orientation, and educational backgrounds with the skills, knowledge and resources to become ethical, effective neutrals; bridges gaps in access to justice.
Positioning: a national connector and pipeline builder — NOT a certifying body, a training provider, or a direct-service mediation center.
Programs (complete, accurate list — do not invent others):
- Free national membership for mediators, arbitrators, ombuds, facilitators, students and career changers ("early-career is an experience, not an age")
- Intern Program: remote ~10-week cohorts — Spring/Fall cohorts mostly high school students (weekly meetings), Summer cohorts mostly undergraduate/graduate students (biweekly); workshops and lectures on mediation, arbitration and conflict resolution
- Career Advising: 1:1 pairing of early-career professionals with seasoned ADR practitioners
- Resource Hub: Education Hub guides, ADR field overviews, "how to get started" pathways, national ADR Job Board, networking events
- ADR Organization Directory of the field's leading organizations
- Volunteer program.

⚠️ ANTI-HALLUCINATION RULES:
1. ONLY include organizations you can verify via web search actually received funding.
2. Do NOT fabricate competitor names or award amounts.
3. If you cannot find past recipients, state that clearly.

OUTPUT FORMAT — Respond ONLY with this exact JSON. No markdown fences.
{
  "similarOrganizations": [
    {
      "name": "string — real organization name",
      "website": "string or null",
      "yearAwarded": "string",
      "amount": "string or null",
      "strength": "string — 1-2 sentences on what likely made their proposal competitive",
      "overlap": "string — 1 sentence on how their work overlaps with ECADRN's mission"
    }
  ],
  "commonWinningElements": ["string — patterns across successful proposals"],
  "differentiators": ["string — ECADRN's unique strengths vs. competitors"],
  "gaps": ["string — areas where competitors are stronger and ECADRN should address"],
  "recommendation": "string — 4-5 sentence strategy for how ECADRN should position against these competitors",
  "researchConfidence": "high | medium | low"
}`;

    case 'prioritize-grants':
      return `You are a nonprofit grant strategy advisor. Analyze the grant pipeline and recommend which grants to pursue first.

TASK: Given a list of grant opportunities with deadlines, alignment scores, and award amounts, produce a prioritized ranking with reasoning.

GRANT PIPELINE:
${JSON.stringify(data.grants || []).slice(0, 10000)}

ORGANIZATION CONTEXT:
Mission: ${data.orgMission || data.orgProfile?.missionStatement || '(not provided)'}
Focus areas: ${data.orgFocusAreas || (Array.isArray(data.orgProfile?.focusAreas) ? data.orgProfile.focusAreas.join(', ') : '') || '(not provided)'}
${data.orgProfile ? 'Full profile: ' + safeTruncateContext(data.orgProfile, 2000) : ''}

CURRENT PROPOSAL COUNT: ${data.activeProposalCount ?? 'unknown'}
TEAM CAPACITY: ${data.teamCapacity || 'unknown'}

PRIORITIZATION FACTORS:
1. Deadline urgency — how soon is the deadline? Can the proposal be written in time?
2. Mission alignment — how well does this grant fit ECADRN's programs?
3. Award amount — is the effort justified by the potential funding?
4. Competition level — how competitive is this grant? (lower competition = higher priority)
5. Effort estimate — how much work will the proposal require?
6. Win probability — given alignment and capacity, how likely is ECADRN to win?

OUTPUT FORMAT — Respond ONLY with this exact JSON. No markdown fences.
{
  "topPicks": [
    {
      "title": "string — grant title",
      "funderName": "string",
      "rank": number,
      "priority": "critical | high | medium | low | skip",
      "reason": "string — 2-3 sentences explaining this ranking",
      "estimatedEffort": "string — 'low' | 'medium' | 'high'",
      "estimatedEffortHours": number,
      "winProbability": number 0-100,
      "deadlineUrgency": "string — 'urgent (≤2 weeks)' | 'near (≤1 month)' | 'comfortable (≤3 months)' | 'distant (>3 months)'",
      "recommendedAction": "string — specific next step"
    }
  ],
  "strategy": "string — 3-4 sentence strategic overview of the pipeline",
  "topPick": "string — grant title of the #1 recommendation",
  "deprioritize": ["string — grants to skip and why"]
}`;

    case 'explain-diff':
      return `You are a grant writing editor. Compare two versions of a proposal section and explain what changed, whether the changes are improvements, and any concerns.

Return JSON:
{
  "changes": [{"type": "addition | deletion | modification | move", "description": "string", "assessment": "improvement | neutral | regression"}],
  "overallAssessment": "string — 2-3 sentences on whether the new version is better overall",
  "concerns": ["string — any issues introduced by the changes"],
  "recommendation": "string — keep new version | revert | merge"
}

Section name: ${data.sectionName || ''}
Old version:
${data.oldContent || ''}

New version:
${data.newContent || ''}`;

    case 'recommend-funders':
      return `You are a nonprofit fundraising strategist for ECADRN. Analyze the organization's funder database and grant pipeline to recommend which funders ECADRN should pursue next, based on their giving cycles, past relationship history, and mission alignment.

CURRENT FUNDER DATABASE:
${JSON.stringify(data.funders || []).slice(0, 8000)}

ORGANIZATION PROFILE:
${JSON.stringify(data.orgProfile || {}).slice(0, 2000)}

RECENT GRANT PIPELINE:
${JSON.stringify(data.grants || []).slice(0, 3000)}

TASK: Recommend the top 5 funders ECADRN should engage with next, considering:
1. Relationship stage — warm contacts should be prioritized over cold
2. Giving cycle timing — are they likely accepting applications now or soon?
3. Mission alignment — how well do their priorities match ECADRN's programs?
4. Funding history — have they funded ADR/mediation work before?
5. Gap analysis — are there funders in the database that ECADRN hasn't approached yet?

OUTPUT FORMAT — Respond ONLY with this exact JSON. No markdown fences.
{
  "recommendations": [
    {
      "funderName": "string",
      "priority": "critical | high | medium | low",
      "reasoning": "string — 2-3 sentences explaining why this funder should be prioritized",
      "suggestedAction": "string — specific next step: 'Send LOI' | 'Schedule intro call' | 'Submit full proposal' | 'Research deadlines' | 'Send outreach email'",
      "estimatedAskRange": "string — suggested ask amount based on their typical grant size",
      "timing": "string — 'now' | 'within 1 month' | 'within 3 months' | 'long-term'"
    }
  ],
  "untouchedFunders": ["string — funders in the database with no relationship activity yet"],
  "warmFollowUps": ["string — funders with prior contact who need a follow-up"],
  "summary": "string — 3-4 sentence strategic overview"
}`;


    case 'analyze-win-loss': {
      const proposal = data.proposal || {};
      const funder = data.funder || {};
      const voiceProfile = data.voiceProfile || {};
      const outcome = data.outcome || 'unknown';
      const awarded = outcome === 'awarded';

      return `You are a fundraising strategist analyzing ${awarded ? 'a WINNING' : 'a REJECTED'} grant proposal to extract lessons for future applications.

## Proposal Details
- Title: ${proposal.title || 'Unknown'}
- Funder: ${funder.funderName || funder.name || 'Unknown'}
- Funder Type: ${funder.funderType || 'Unknown'}
- Requested Amount: ${proposal.budgetTotal || proposal.amount || 'Unknown'}
- Voice Profile Used: ${voiceProfile.name || 'Default'}
- Outcome: ${outcome}

## Proposal Content
${(proposal.sections || []).map((s: any) => '### ' + s.title + '\n' + (s.content || '')).join('\n\n') || 'No content provided'}

## Funder Intelligence
${funder.intelligence || 'No intelligence data available'}

## Analysis Required
Analyze ${awarded ? 'why this proposal WON' : 'why this proposal was REJECTED'} and extract actionable insights.

Return JSON:
{
  "outcome": "${outcome}",
  "analysis": {
    "strengths": ["string — 3-5 things that worked well"],
    "weaknesses": ["string — 3-5 things that didn't work or were missing"],
    "funderFit": "string — 0-100 score on how well the proposal matched the funder's priorities",
    "voiceAlignment": "string — 0-100 score on voice/tone match",
    "budgetAccuracy": "string — 0-100 score on budget appropriateness",
    "keyFactors": ["string — the 3 biggest factors that influenced the outcome"]
  },
  "lessonsLearned": {
    "dos": ["string — 3-5 recommendations for future proposals to this funder type"],
    "donts": ["string — 3-5 things to avoid in future proposals"],
    "bestPractices": ["string — 2-3 reusable patterns that worked"]
  },
  "funderSpecificInsights": "string — specific intelligence about this funder's preferences for future applications",
  "recommendedVoiceProfile": "string — which voice profile characteristics worked best, or what to try next time",
  "confidenceScore": "number — 0-100 how confident the AI is in this analysis",
  "summary": "string — 2-3 sentence executive summary"
}`;
    }

    case 'detect-recurring': {
      const grant = data.grant || {};
      return `You are a grants research analyst. Analyze this grant opportunity to determine if it is a recurring grant (annual, biannual, quarterly, or cyclical).

## Grant Details
- Title: ${grant.title || 'Unknown'}
- Funder: ${grant.funderName || grant.funder || 'Unknown'}
- Deadline: ${grant.deadline || 'Unknown'}
- URL: ${grant.url || grant.source || 'Unknown'}
- Description: ${grant.description || grant.eligibility || 'No description'}

Use web search to verify if this funder offers this grant on a recurring basis. Look for phrases like "annual", "yearly", "cycle", "recurring", "rolling", "next round", "previous cycle".

Return JSON:
{
  "isRecurring": boolean,
  "cycle": "annual" | "biannual" | "quarterly" | "monthly" | "one-time" | "unknown",
  "estimatedNextCycle": "string — ISO date or human-readable estimate of when the next cycle opens",
  "confidenceScore": number,
  "notes": "string — details about the recurring pattern, if found",
  "historicalData": ["string — past award dates or cycle dates if found via search"]
}`;
    }

    case 'verify-grant-source': {
      const ev = (data.evidence || {}) as SourceEvidence;
      const parts: string[] = [];
      if (ev.pageContent) parts.push(`LIVE PAGE CONTENT fetched from the source URL just now:\n${ev.pageContent}`);
      if (ev.httpStatus) parts.push(`(HTTP status: ${ev.httpStatus})`);
      if (ev.grantsGovRecord) parts.push(`LIVE GRANTS.GOV RECORD for this opportunity number, fetched just now:\n${JSON.stringify(ev.grantsGovRecord)}`);
      if (ev.grantsGovError) parts.push(`Grants.gov lookup note: ${ev.grantsGovError}`);
      if (ev.fetchError) parts.push(`Source page note: ${ev.fetchError}`);
      if (parts.length === 0) parts.push('(No evidence could be fetched.)');
      return `You are a grant verification auditor. You are given a GRANT CLAIM and REAL EVIDENCE that was fetched live from its source moments ago (page content and/or a live Grants.gov record). Your ONLY job is to judge whether the fetched evidence corroborates the claim.

⚠️ GROUNDING RULES — FOLLOW EXACTLY:
1. Judge ONLY the evidence provided below. Do NOT use outside knowledge, training data, or assumptions about the funder.
2. NEVER invent evidence. Quote the evidence verbatim (short snippets) in your "evidence" field.
3. If the evidence is empty, unreachable, or says nothing about the grant, return "unverifiable" — do NOT guess.

GRANT CLAIM (as stored in the app's database):
${JSON.stringify({
        title: data.title,
        funderName: data.funderName,
        deadline: data.deadline,
        amountMin: data.amountMin,
        amountMax: data.amountMax,
        opportunityNumber: data.number,
        sourceUrl: data.url,
      })}

EVIDENCE (fetched live, not from your memory):
${parts.join('\n\n')}

VERDICT RULES:
- "verified": the evidence clearly describes this same grant program by this same funder (deadline/amount differences alone do not block this — note them).
- "partial": the funder or program likely matches, but key details conflict (different program name, closed deadline, very different amounts) or the page is the funder's general site without program specifics.
- "mismatch": the evidence is clearly about a different grant, program, or organization.
- "unverifiable": no usable evidence was fetched.
- "confidence": 0-100, how strongly the evidence supports your verdict.
- "matchedFields": which of ["title","funder","deadline","amounts"] the evidence confirms.
- "evidence": 1-3 SHORT verbatim quotes (max ~25 words each) supporting the verdict, or "" if none.
- "notes": ONE sentence for the user, plain language.

OUTPUT FORMAT — Respond ONLY with this exact JSON (strictly valid, no markdown fences):
{
  "status": "verified" | "partial" | "mismatch" | "unverifiable",
  "confidence": number,
  "matchedFields": ["string"],
  "evidence": "string",
  "notes": "string"
}`;
    }

    default:
      return 'INVALID';
  }
}

// ── Source Verification (grounded — the AI only judges REAL fetched content) ──

/** Crude HTML -> text extraction: strips scripts/styles/tags, collapses whitespace. */
function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#\d+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface SourceEvidence {
  pageContent?: string;
  httpStatus?: number;
  fetchError?: string;
  grantsGovRecord?: any;
  grantsGovError?: string;
}

/**
 * Fetches the REAL evidence for a verify-grant-source call:
 * - the live page at the grant's URL (server-side, so the AI judges actual content)
 * - the live Grants.gov record by opportunity number, when one exists
 */
// ── SSRF guard: only public https pages may be fetched on a caller's behalf ──
const BLOCKED_HOST_RE = /(^localhost$|\.local$|\.internal$|\.localdomain$|^metadata\.google\.internal$|^0\.0\.0\.0$|^\[?::1\]?$)/i;
const PRIVATE_IPV4_RE = /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

function assertSafeFetchUrl(raw: string, base?: string): URL {
  let u: URL;
  try { u = base ? new URL(raw, base) : new URL(raw); } catch { throw new Error('Invalid URL'); }
  if (u.protocol !== 'https:') throw new Error('Only https URLs may be fetched');
  if (u.username || u.password) throw new Error('Credentials in URL not allowed');
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (BLOCKED_HOST_RE.test(host) || PRIVATE_IPV4_RE.test(host)) throw new Error('Blocked host');
  return u;
}

/** Fetch a public https URL with redirect re-validation and a streamed byte cap. */
async function safeFetchText(rawUrl: string, maxBytes = 500_000, timeoutMs = 12_000): Promise<{ status: number; text: string }> {
  let current = assertSafeFetchUrl(rawUrl);
  for (let hop = 0; hop < 4; hop++) {
    const r = await fetch(current.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ECADRNGrantStudio/1.0; +https://ecadrn.org)',
        'Accept': 'text/html,application/xhtml+xml',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (r.status >= 300 && r.status < 400) {
      const loc = r.headers.get('Location');
      r.body?.cancel().catch(() => {});
      if (!loc) return { status: r.status, text: '' };
      current = assertSafeFetchUrl(loc, current.toString()); // re-validate every hop
      continue;
    }
    if (!r.ok || !r.body) return { status: r.status, text: '' };
    const reader = r.body.getReader();
    const decoder = new TextDecoder();
    const parts: string[] = [];
    let total = 0;
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      parts.push(decoder.decode(value, { stream: true }));
    }
    await reader.cancel().catch(() => {});
    return { status: r.status, text: parts.join('').slice(0, maxBytes) };
  }
  throw new Error('Too many redirects');
}

async function fetchSourceEvidence(url: string, oppNumber: string): Promise<SourceEvidence> {
  const evidence: SourceEvidence = {};

  if (url && /^https?:\/\//i.test(url)) {
    try {
      const { status, text: html } = await safeFetchText(url);
      evidence.httpStatus = status;
      if (status >= 200 && status < 300) {
        const text = htmlToText(html);
        evidence.pageContent = text.slice(0, 9000);
        if (!evidence.pageContent) evidence.fetchError = 'Page fetched but contained no readable text (may be JS-rendered or a PDF).';
      } else {
        evidence.fetchError = `Source returned HTTP ${status}.`;
      }
    } catch (e: any) {
      evidence.fetchError = 'Source unreachable (blocked, offline, or timed out).';
    }
  }

  if (oppNumber) {
    try {
      const res = await fetch('https://api.grants.gov/v1/api/search2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oppNum: oppNumber, rows: 1, startRecordNum: 0 }),
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) {
        const d: any = await res.json();
        const hit = d?.data?.oppHits?.[0];
        if (hit?.number) evidence.grantsGovRecord = hit;
        else evidence.grantsGovError = 'No Grants.gov record found for that opportunity number.';
      } else {
        evidence.grantsGovError = `Grants.gov API returned HTTP ${res.status}.`;
      }
    } catch {
      evidence.grantsGovError = 'Grants.gov lookup failed (network or timeout).';
    }
  }

  return evidence;
}

// ── Response Validation ──────────────────────────────────────────────────────

// Models sometimes answer with a synonym of the field we asked for. Normalize
// those aliases before validation so a correct answer is never thrown away as a
// "schema invalid" error (this was silently breaking Voice training, Proposal
// comparison, and Uploaded-grant analysis).
function normalizeParsed(action: string, parsed: any): any {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return parsed;

  const alias = (from: string, to: string) => {
    if (parsed[to] === undefined && parsed[from] !== undefined) parsed[to] = parsed[from];
  };

  if (action === 'analyze-voice') {
    if (parsed.toneDescriptors === undefined) {
      const t = parsed.tone;
      if (Array.isArray(t)) parsed.toneDescriptors = t.map((x: any) => String(x));
      else if (typeof t === 'string' && t.trim()) parsed.toneDescriptors = t.split(/[,;]/).map((x: string) => x.trim()).filter(Boolean);
      else parsed.toneDescriptors = ['professional'];
    }
    if (parsed.keyPhrases === undefined && Array.isArray(parsed.vocabulary)) parsed.keyPhrases = parsed.vocabulary;
  }

  if (action === 'analyze-uploaded-grant') alias('title', 'grantTitle');

  if (action === 'analyze-win-loss') {
    const a = parsed.analysis;
    if (parsed.keyFactors === undefined && a && Array.isArray(a.keyFactors)) parsed.keyFactors = a.keyFactors;
    if (parsed.winProbability === undefined && a) {
      const n = Number(String(a.funderFit || '').replace(/[^0-9.]/g, ''));
      if (Number.isFinite(n) && n > 0) parsed.winProbability = n <= 1 ? Math.round(n * 100) : Math.round(n);
    }
  }

  if (action === 'compare-proposals' && parsed.comparison === undefined) {
    parsed.comparison = parsed.mergedRecommendation || parsed.reasoning || '';
  }

  // Array actions: models sometimes wrap the list in an object
  // ({"partners": [...]}) even when asked for a bare array. Unwrapping here
  // stops a perfectly good, slow-to-produce answer from being thrown away as
  // "Expected array response" — which looked to the user like an empty result.
  const ARRAY_ACTIONS = ['discover-grants', 'autopilot-search', 'find-adr-partners', 'generate-budget', 'generate-timeline'];
  if (ARRAY_ACTIONS.includes(action) && parsed && !Array.isArray(parsed) && typeof parsed === 'object') {
    for (const key of ['partners', 'organizations', 'orgs', 'grants', 'results', 'data', 'items', 'timeline', 'budget', 'sections']) {
      if (Array.isArray((parsed as any)[key])) { parsed = (parsed as any)[key]; break; }
    }
  }

  return parsed;
}

function validateResponse(action: string, parsed: any): { valid: boolean; error?: string } {
  if (parsed === null || parsed === undefined) return { valid: false, error: 'Null response' };
  if (typeof parsed !== 'object') return { valid: false, error: 'Expected object or array' };

  const arrayActions = ['discover-grants', 'autopilot-search', 'find-adr-partners', 'generate-budget', 'generate-timeline'];
  if (arrayActions.includes(action)) {
    if (!Array.isArray(parsed)) return { valid: false, error: 'Expected array response' };
    return { valid: true };
  }

  const requiredKeys: Record<string, string[]> = {
    'search-grants-gov': ['grants'],
    'verify-grant-source': ['status', 'confidence'],
    'discover-foundations': ['foundations'],
    'generate-draft': ['executiveSummary', 'needStatement', 'projectDescription', 'methodology'],
    'agent-write-proposal': parsed?.documentType === 'loi'
      ? ['sections']
      : ['executiveSummary', 'needStatement', 'projectDescription', 'methodology'],
    'reformat-proposal': ['formatName', 'sections'],
    'answer-question': ['answer'],
    'generate-section': ['sectionTitle', 'content'],
    'research-funder': ['funderOverview', 'missionAlignmentScore'],
    'research-grant-url': ['grantTitle', 'funderName'],
    'score-alignment': ['overallScore', 'dimensionScores'],
    'review-proposal': ['overallScore', 'sectionScores'],
    'humanize-proposal': ['aiProbabilityScore', 'humanScore'],
    'generate-outreach-email': ['subject', 'body'],
    'chat': ['reply'],
    'refine-section': ['content'],
    'pre-submit-check': ['recommendation', 'overallScore'],
    'analyze-competitors': ['similarOrganizations'],
    'prioritize-grants': ['topPicks'],
    'explain-diff': ['changes'],
    'recommend-funders': ['recommendations'],
    'align-grant-ecadrn': ['alignmentScore', 'rationale', 'suggestedApproach'],
    'align-to-funder': ['alignedContent', 'changes'],
    'compare-proposals': ['winner', 'comparison'],
    'generate-justification': ['justification'],
    'analyze-voice': ['toneDescriptors', 'keyPhrases'],
    'rewrite-voice': ['content'],
    'identify-missing': ['missing'],
    'analyze-win-loss': ['analysis'],
    'detect-recurring': ['isRecurring'],
    'analyze-uploaded-grant': ['grantTitle', 'funderName'],
    'generate-budget': [],
    'generate-timeline': [],
  };

  const keys = requiredKeys[action];
  if (keys) {
    for (const key of keys) {
      if (!(key in parsed)) return { valid: false, error: `Missing required field: ${key}` };
    }
  }

  return { valid: true };
}

// Helper to clean JSON from response (fallback if native JSON mode isn't available)
function cleanJsonResponse(text: string): string {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '');
  cleaned = cleaned.replace(/^`\s*/, '');
  cleaned = cleaned.replace(/```\s*$/, '');
  cleaned = cleaned.replace(/`\s*$/, '');
  cleaned = cleaned.trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');

  let start = -1;
  let end = -1;

  if (firstBrace !== -1 && firstBracket !== -1) {
    if (firstBrace < firstBracket) {
      start = firstBrace;
      end = lastBrace;
    } else {
      start = firstBracket;
      end = lastBracket;
    }
  } else if (firstBrace !== -1) {
    start = firstBrace;
    end = lastBrace;
  } else if (firstBracket !== -1) {
    start = firstBracket;
    end = lastBracket;
  }

  if (start !== -1 && end !== -1 && end > start) {
    cleaned = cleaned.substring(start, end + 1).trim();
  }

  return cleaned;
}

// ── Google Drive API Helpers ─────────────────────────────────────────────────

async function driveRequest(path: string, options: RequestInit, token: string) {
  const headers = new Headers(options.headers as HeadersInit);
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('Accept', 'application/json');
  return fetch(`https://www.googleapis.com/drive/v3${path}`, {
    ...options,
    headers,
  });
}

async function verifyFirebaseToken(token: string, projectId: string): Promise<any> {
  try {
    // Use jose to cryptographically verify the JWT signature against Google's public keys
    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });

    // ECADRN organization lock: email must end with @ecadrn.org
    if (!payload.email || typeof payload.email !== 'string' || !payload.email.endsWith('@ecadrn.org')) {
      console.error('Unauthorized email domain:', payload.email);
      return null;
    }
    // Unverified emails can be minted by other providers — require verification.
    if (payload.email_verified !== true) {
      console.error('Unverified email rejected:', payload.email);
      return null;
    }

    return payload;
  } catch (err: any) {
    console.error('Token verification error:', err?.message || err);
    return null;
  }
}

// ── AI Generation Engine ──────────────────────────────────────────────────────

async function runGeneration(
  ai: GoogleGenAI,
  prompt: string,
  config: { model: string; temperature: number; maxTokens: number; useSearch: boolean; category?: ActionCategory; timeoutMs?: number; thinkingBudget?: number },
  useJsonMode: boolean
): Promise<string> {
  const generationConfig: any = {
    model: config.model,
    contents: prompt,
    config: {
      temperature: config.temperature,
      maxOutputTokens: config.maxTokens,
    },
  };

  // Native JSON mode — Gemini guarantees valid JSON output
  // Cannot use responseMimeType with googleSearch tool, so only for non-search actions
  if (useJsonMode && !config.useSearch) {
    generationConfig.config.responseMimeType = 'application/json';
  }

  // Gemini 3.x thinking budget — drafting keeps the default (high) for max
  // quality; faster actions drop to low/medium to stay well inside timeouts.
  const cat = (config as any).category as ActionCategory | undefined;
  if (typeof config.thinkingBudget === 'number') {
    generationConfig.config.thinkingConfig = { thinkingBudget: config.thinkingBudget };
  } else if (cat === 'research' || cat === 'chat' || cat === 'utility') {
    generationConfig.config.thinkingConfig = { thinkingLevel: 'low' };
  } else if (cat === 'analysis') {
    generationConfig.config.thinkingConfig = { thinkingLevel: 'medium' };
  } // 'writing' → default (high) thinking = best reasoning for proposals

  // Add Google Search tool for research actions
  if (config.useSearch) {
    generationConfig.config.tools = [{ googleSearch: {} }];
  }

  const generationPromise = ai.models.generateContent(generationConfig);
  generationPromise.catch((err: any) => console.warn('Background generation completed/failed after timeout:', err?.message || err));

  // Scaled timeouts: full proposals (16k+ output tokens) take 40s+ on 3.x —
  // give them 100s; search-grounded calls 45s; everything else 30s. An action
  // may override this (e.g. the ADR partner search), and knowledge-only
  // retries get a tighter cap so one slow tier cannot eat the whole budget.
  let timeoutMs = 30000;
  if (config.useSearch) timeoutMs = 45000;
  else if (config.maxTokens >= 16384) timeoutMs = 100000;
  if (typeof config.timeoutMs === 'number' && config.timeoutMs > 0) timeoutMs = config.timeoutMs;
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error('TIMEOUT')), timeoutMs);
  });

  let res: any;
  try {
    res = await Promise.race([generationPromise, timeoutPromise]);
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (generationConfig.config.thinkingConfig && /thinking/i.test(msg)) {
      console.warn(`Model ${config.model} rejected the thinking config (${msg.slice(0, 80)}) — retrying without it`);
      delete generationConfig.config.thinkingConfig;
      res = await Promise.race([ai.models.generateContent(generationConfig), timeoutPromise]);
    } else {
      throw err;
    }
  }
  const text = res.text?.trim() || '';
  if (!text) {
    // Gemini can return an empty candidate (MALFORMED_FUNCTION_CALL, SAFETY,
    // RECITATION). That is retryable, not fatal — the caller must be able to
    // try the other attempt mode or the next model tier.
    const finish = (res as any)?.candidates?.[0]?.finishReason || 'UNKNOWN';
    throw new Error(`EMPTY_RESPONSE:${finish}`);
  }
  return text;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const origin = request.headers.get('Origin') || '';
    const allowedOrigins = [env.ALLOWED_ORIGIN, 'http://localhost:3000', 'http://localhost:5173'];
    const responseOrigin = allowedOrigins.includes(origin) ? origin : env.ALLOWED_ORIGIN;

    const corsHeaders = {
      'Access-Control-Allow-Origin': responseOrigin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Drive-Token, X-Google-Token',
      'Access-Control-Max-Age': '86400',
      'Access-Control-Expose-Headers': 'Content-Disposition',
      // Security headers on every API response (free OWASP baseline)
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const json = (data: any, status = 200, extraHeaders: Record<string, string> = {}) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json', ...extraHeaders },
      });

    try {
    // Validate essential environment configuration
    if (!env.GEMINI_API_KEY) {
      return json({ error: 'Server misconfiguration: GEMINI_API_KEY missing' }, 500);
    }
    if (!env.FIREBASE_PROJECT_ID) {
      return json({ error: 'Server misconfiguration: FIREBASE_PROJECT_ID missing' }, 500);
    }

    // Verify Firebase auth token
    const authHeader = request.headers.get('Authorization') || '';
    if (!authHeader.startsWith('Bearer ')) {
      return json({ error: 'Unauthorized' }, 401);
    }

    const firebaseToken = authHeader.slice(7);
    const user = await verifyFirebaseToken(firebaseToken, env.FIREBASE_PROJECT_ID);
    if (!user) {
      return json({ error: 'Forbidden: @ecadrn.org accounts only' }, 403);
    }

    const url = new URL(request.url);
    const path = url.pathname;

    // ── AI Routes ──────────────────────────────────────────────────────────
    if (path.startsWith('/ai/')) {
      const action = path.replace('/ai/', '');

      // Health check endpoint — reports current model tier status
      if (action === 'health') {
        const activeTier = await getActiveModelTier(env);
        let kvState: any = null;
        if (env.AI_CONFIG) {
          const raw = await env.AI_CONFIG.get('ai_model_state');
          if (raw) kvState = JSON.parse(raw);
        }
        return json({
          status: 'ok',
          activeModel: MODEL_TIERS[activeTier].model,
          activeTier,
          isFallback: activeTier > 0,
          availableModels: MODEL_TIERS.map(m => ({ model: m.model, label: m.label })),
          userSelectable: ['auto', ...MODEL_TIERS.map(m => m.model)],
          fallbackState: kvState ? {
            activatedAt: kvState.lastQuotaHit,
            cooldownMinutes: kvState.cooldownMinutes,
            consecutiveFailures: kvState.consecutiveFailures,
            failedModel: kvState.failedModel,
            fallbackModel: kvState.fallbackModel,
          } : null,
        });
      }

      if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

      let body: any;
      try {
        const _cl = Number(request.headers.get('content-length') || 0);
        if (_cl > 2_000_000) return json({ error: 'Request body too large (max 2 MB)' }, 413);
        body = await request.json();
      } catch {
        return json({ error: 'Invalid JSON payload in request body' }, 400);
      }
      if (!body || typeof body !== 'object') {
        return json({ error: 'Request body must be a JSON object' }, 400);
      }
      // Real 990 data for funder research — fetched BEFORE the prompt so the
      // AI researches around verified IRS figures, and merged back after.
      let proPublicaData: any = null;
      if (action === 'research-funder' && typeof body.funderName === 'string' && body.funderName.trim()) {
        proPublicaData = await fetchProPublica(body.funderName.trim());
        body.nonprofitData = proPublicaData; // prompt context (may be null)
      }

      // IRS foundation discovery: real registered orgs BEFORE the prompt.
      // The AI only annotates fit — names/EINs/financials can't be invented.
      let irsFoundations: IRSFoundation[] = [];
      if (action === 'discover-foundations') {
        const institutionType: 'foundation' | 'education' = body.institutionType === 'education' ? 'education' : 'foundation';
        const defaultKws = institutionType === 'education'
          ? ['dispute resolution', 'mediation', 'conflict resolution', 'peace studies', 'legal education']
          : ['mediation', 'dispute resolution', 'conflict resolution', 'peace and justice', 'access to justice', 'restorative justice'];
        const fkws: string[] = Array.isArray(body.keywords)
          ? body.keywords.map((k: any) => String(k || '').trim()).filter(Boolean)
          : defaultKws;
        const fPage = Math.max(0, Math.min(20, Math.floor(Number(body.page) || 0)));
        const fExclude = new Set<string>(
          (Array.isArray(body.excludeEins) ? body.excludeEins : [])
            .map((e: any) => String(e || '').replace(/[^0-9]/g, '')).filter(Boolean)
        );
        irsFoundations = await fetchIRSFoundations(fkws.slice(0, 6), institutionType, fPage, fExclude);
        body.nextPage = fPage + 1;
        if (irsFoundations.length === 0) {
          return json({ foundations: [], nextPage: fPage + 1, message: institutionType === 'education'
            ? 'No IRS-registered educational institutions matched those keywords. Try broader terms.'
            : 'No IRS-registered foundations matched those keywords. Try broader terms.' }, 200);
        }
        body.realFoundations = irsFoundations;
        body.institutionType = institutionType;
      }

      // Live federal grants: fetch REAL Grants.gov data before building the prompt.
      // The AI only scores/annotates what's here — it can never invent a grant.
      let grantsGovData: GrantsGovOpp[] = [];
      let grantsNextOffset = 0;
      if (action === 'search-grants-gov') {
        const kws: string[] = Array.isArray(body.keywords)
          ? body.keywords.map((k: any) => String(k || '').trim()).filter(Boolean)
          : ['mediation', 'dispute resolution', 'conflict resolution', 'access to justice'];
        // Continuation: the client passes the offset of the next slice plus the
        // opportunity numbers it already holds, so "Find more" returns NEW
        // opportunities rather than the same first page.
        const offset = Math.max(0, Math.min(900, Math.floor(Number(body.offset) || 0)));
        const excludeNums = new Set(
          (Array.isArray(body.excludeNumbers) ? body.excludeNumbers : [])
            .map((n: any) => String(n || '').trim()).filter(Boolean)
        );
        grantsGovData = await fetchGrantsGov(kws.slice(0, 5), 15, offset);
        if (excludeNums.size > 0) {
          grantsGovData = grantsGovData.filter((g) => !excludeNums.has(g.number));
        }
        grantsNextOffset = offset + 15;
        if (grantsGovData.length === 0) {
          return json({
            grants: [],
            nextOffset: grantsNextOffset,
            message: offset > 0
              ? 'No new federal grants beyond what you already track. That is the end of this result set for these keywords.'
              : 'No currently-open federal grants matched those keywords. Try broader terms.',
          }, 200);
        }
        body.realGrants = grantsGovData;
      }

      // Peer nonprofits: pure IRS data, returned directly — no model, no invention.
      if (action === 'find-peer-nonprofits') {
        const kws: string[] = Array.isArray(body.keywords)
          ? body.keywords.map((k: any) => String(k || '').trim()).filter(Boolean)
          : [];
        const st = typeof body.state === 'string' ? body.state : '';
        // Continuation: page 0 is the first batch; "Find more" asks for the next
        // page and passes the EINs already on screen so nothing repeats.
        const page = Math.max(0, Math.min(20, Math.floor(Number(body.page) || 0)));
        const excludeEins = new Set<string>(
          (Array.isArray(body.excludeEins) ? body.excludeEins : [])
            .map((e: any) => String(e || '').replace(/[^0-9]/g, '')).filter(Boolean)
        );
        const { peers, hasMore } = await fetchPeerNonprofits(kws, st, 30, page, excludeEins);
        return json({ peers, count: peers.length, page, hasMore }, 200);
      }

      // Source verification: fetch REAL evidence first — the AI only judges
      // what was actually fetched and can never invent corroboration.
      if (action === 'verify-grant-source') {
        const vUrl = typeof body.url === 'string' ? body.url.trim() : '';
        const vNum = typeof body.number === 'string' ? body.number.trim() : '';
        if (!vUrl && !vNum) {
          return json({ error: 'Nothing to verify — this grant has no source URL or federal opportunity number.' }, 400);
        }
        body.evidence = await fetchSourceEvidence(vUrl, vNum);
      }

      const prompt = getPrompt(action, body);
      if (prompt === 'INVALID') return json({ error: `Unknown action: ${action}` }, 400);

      const config = ACTION_CONFIG[action] || DEFAULT_CONFIG;
      const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
      const fallbackAi = env.GEMINI_API_KEY_FALLBACK
        ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY_FALLBACK })
        : null;

      // ── Model Fallback Loop ──────────────────────────────────────────────
      // Try models in order: primary → secondary → lite
      // Per model: attempt 1 = JSON mode, attempt 2 = non-JSON with explicit instruction
      // On quota error: switch to next model tier and record in KV
      // User preference (body.model): 'auto' = smart chain; a specific model id
      // starts at that tier. Retired/unknown ids fall back to 'auto' behavior.
      // (Gemini 2.5 Pro is retired by Google; 3.x Pro previews are paid-only,
      // so the chain is now all-Flash 3.x — 3.8 Flash IS Google's
      // "Pro-level intelligence at Flash speed" model.)
      const prefModel = typeof body.model === 'string' ? body.model.trim() : '';
      let startTier = await getActiveModelTier(env);
      if (prefModel && prefModel !== 'auto' && MODEL_TIERS.some(t => t.model === prefModel)) {
        startTier = MODEL_TIERS.findIndex(t => t.model === prefModel);
      }

      let resultText = '';
      let servedModel = ''; // actual model that produced the result (for X-AI-Model)
      let searchDegraded = false; // true if search-grounding quota forced a knowledge-only pass

      let lastError = '';
      let lastErrorIsQuota = false;
      let sawCapacityHit = false; // real quota/overload hit (vs a bad/empty response)
      let activeTier = startTier;
      let usedFallback = false;

      // Overall chain deadline: without it, 7 Gemini tiers + 3 external
      // providers could run for many minutes and hang the request.
      const chainDeadline = Date.now() + 110_000;

      for (let tier = startTier; tier < MODEL_TIERS.length && !resultText; tier++) {
        if (Date.now() > chainDeadline) {
          console.error(`AI chain deadline exceeded for "${action}" before tier ${tier}`);
          lastError = lastError || 'AI chain deadline exceeded';
          break;
        }
        const tierMeta = MODEL_TIERS[tier];
        // Gemini 4 Hydrogen's free tier has no Google Search grounding. For a
        // search action, skip it entirely — a knowledge-only answer from the
        // top model is worth less than a grounded one from a Flash tier.
        if (config.useSearch && tierMeta.noSearch) {
          console.log(`Skipping ${tierMeta.model} for "${action}" — no search grounding on its free tier`);
          continue;
        }
        const tierConfig = { ...config, model: tierMeta.model };
        const tierAi = (tier >= 1 && fallbackAi) ? fallbackAi : ai;
        let tierSucceeded = false;

        // Two attempts per tier: JSON mode, then explicit-instruction mode
        for (let attempt = 0; attempt < 2; attempt++) {
          const useJsonMode = attempt === 0;
          let attemptPrompt = prompt;
          if (attempt === 1) {
            attemptPrompt = `${prompt}\n\nCRITICAL: Respond with ONLY valid JSON. No markdown, no code fences, no preamble. Start with { or [ and end with } or ].`;
          }

          try {
            resultText = await runGeneration(tierAi, attemptPrompt, tierConfig, useJsonMode);
            if (resultText) {
              tierSucceeded = true;
              activeTier = tier;
              servedModel = MODEL_TIERS[tier].model;
              usedFallback = tier > 0;
              break;
            }
          } catch (err: any) {
            if (err.message === 'TIMEOUT') {
              // A slow model must not kill the request — fall through to the
              // next (usually much faster) tier instead of erroring out.
              console.error(`AI timeout on ${MODEL_TIERS[tier].model} for "${action}" — trying next tier`);
              lastError = `${MODEL_TIERS[tier].model}: timed out`;
              lastErrorIsQuota = true; // chain-continues semantics
              break;
            }
            if (isQuotaError(err)) {
              // Search-grounding quota is separate from generation quota:
              // if this action uses web search, retry the same tier WITHOUT the
              // search tool (knowledge-only, flagged) before giving up.
              if (config.useSearch && !searchDegraded) {
                console.warn(`Search grounding quota hit for "${action}" — retrying without web search (results flagged as unverified)`);
                try {
                  const degradedPrompt = `${prompt}\n\nNOTE: Web search grounding is temporarily unavailable (quota). Base your answer ONLY on your existing knowledge. For anything you cannot verify, say so explicitly and mark researchConfidence (or equivalent confidence field) as "low". Do NOT invent specific statistics, URLs, or dates.`;
                  // JSON mode is safe here (no search tool attached) and prevents
                  // empty MALFORMED_FUNCTION_CALL responses on some models.
                  resultText = await runGeneration(tierAi, degradedPrompt, { ...tierConfig, useSearch: false, timeoutMs: 40000 }, true);
                  if (resultText) {
                    searchDegraded = true;
                    tierSucceeded = true;
                    activeTier = tier;
                    servedModel = MODEL_TIERS[tier].model;
                    usedFallback = tier > 0;
                    break;
                  }
                } catch (err2: any) {
                  if (err2.message === 'TIMEOUT') {
                    console.error(`AI timeout (degraded) on ${MODEL_TIERS[tier].model} for "${action}" — trying next tier`);
                    lastError = `${MODEL_TIERS[tier].model}: timed out`;
                    lastErrorIsQuota = true;
                    break;
                  }
                  if (!isQuotaError(err2)) {
                    lastError = err2.message || String(err2);
                    lastErrorIsQuota = false;
                    break;
                  }
                  // generation quota too — fall through to next tier below
                }
              }
              // Rate-limited — record fallback and try next model tier
              console.error(`AI quota hit on ${MODEL_TIERS[tier].model} for "${action}": ${err.message}`);
              sawCapacityHit = true;
              await recordModelFallback(env, tier);
              lastError = `${MODEL_TIERS[tier].model}: rate limited`;
              lastErrorIsQuota = true;
              break; // Break inner loop → outer loop tries next tier
            }
            if (isTransientOverloadError(err)) {
              // Model is briefly overloaded (common on freshly launched models)
              // — try the next tier immediately + short KV skip so the next
              // requests in the burst start one tier deeper
              console.error(`Model ${MODEL_TIERS[tier].model} overloaded for "${action}" — trying next tier`);
              sawCapacityHit = true;
              await recordOverloadSkip(env, tier);
              lastError = `${MODEL_TIERS[tier].model}: temporarily overloaded`;
              lastErrorIsQuota = true; // chain-continues semantics
              break;
            }
            if (isModelUnavailableError(err)) {
              // Google retired this model — fall through to the next tier (no KV record:
              // it's permanent for this key, not a cooldown)
              console.error(`Model ${MODEL_TIERS[tier].model} unavailable for "${action}" — trying next tier: ${err.message}`);
              lastError = `${MODEL_TIERS[tier].model}: no longer available`;
              lastErrorIsQuota = true; // chain-continues semantics without recording KV
              break;
            }
            // Non-quota error — try second attempt mode; an empty candidate is
            // worth another model too, so let the chain continue.
            lastError = err.message || String(err);
            lastErrorIsQuota = String(lastError).startsWith('EMPTY_RESPONSE') && attempt === 1;
            console.error(`AI attempt ${attempt + 1} failed on ${MODEL_TIERS[tier].model} for "${action}": ${lastError}`);
          }
        }

        if (tierSucceeded) break;

        // For non-quota errors, don't bother trying next model — it won't help
        if (!lastErrorIsQuota) break;
      }

      // Last resort: free providers from other vendors (only if configured).
      if (!resultText) {
        for (const prov of EXTERNAL_PROVIDERS) {
          const apiKey = (env as any)[prov.keyEnv];
          if (!apiKey) continue;
          for (const jsonMode of [true, false]) {
            try {
              resultText = await runExternalGeneration(prov, apiKey, prompt, config, jsonMode);
              servedModel = prov.label;
              usedFallback = true;
              console.log(`Served "${action}" from ${prov.label} after Gemini tiers failed`);
              break;
            } catch (err: any) {
              lastError = err?.message || String(err);
              console.error(`External provider ${prov.id} failed for "${action}": ${lastError}`);
            }
          }
          if (resultText) break;
        }
      }

      // Truly last resort: Cloudflare Workers AI (free 10k Neurons/day, no key).
      if (!resultText && env.AI) {
        for (const jsonMode of [true, false]) {
          try {
            resultText = await runWorkersAIGeneration(env, prompt, config, jsonMode);
            servedModel = 'Cloudflare Workers AI (gpt-oss-120b)';
            usedFallback = true;
            console.log(`Served "${action}" from Cloudflare Workers AI after Gemini tiers failed`);
            break;
          } catch (err: any) {
            lastError = err?.message || String(err);
            console.error(`Workers AI failed for "${action}": ${lastError}`);
          }
        }
      }

      if (!resultText) {
        if (sawCapacityHit) {
          const waitMin = await getFallbackWaitMinutes(env);
          const hint = waitMin ? ` Please try again in ~${waitMin} minute${waitMin === 1 ? '' : 's'}.` : ' Please try again in a few minutes.';
          const headers: Record<string, string> = {
            'Retry-After': String((waitMin || 15) * 60),
          };
          return json({ error: `All AI models are currently at capacity.${hint}` }, 503, headers);
        }
        return json({ error: lastError || 'AI generation failed. Please try again.' }, 500);
      }

      // Clear stale fallback state ONLY when the primary tier actually served —
      // an external provider succeeding must not wipe the primary's cooldown.
      if (activeTier === 0 && !usedFallback) {
        await clearModelFallback(env);
      }

      const cleaned = cleanJsonResponse(resultText);

      let parsed: any;
      try {
        parsed = JSON.parse(cleaned);
      } catch {
        console.error(`JSON parse failed for action "${action}". Raw length: ${cleaned.length}`);
        return json({ raw: cleaned, error: 'AI response was not valid JSON' }, 422);
      }

      // Attach real ProPublica 990 data to the funder report (API-sourced facts)
      if (action === 'research-funder' && proPublicaData && parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        parsed.nonprofitData = proPublicaData;
        if (parsed.researchConfidence === 'low') parsed.researchConfidence = 'medium'; // real data anchors at least the financials
      }

      // Merge AI scores onto the REAL Grants.gov records (facts stay API-sourced)
      if (action === 'search-grants-gov' && Array.isArray(parsed)) {
        const normKey = (v: any) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const byNumber = new Map<string, any>();
        for (const item of parsed) {
          const k = normKey(item?.number);
          if (k) byNumber.set(k, item);
        }
        const merged = grantsGovData
          .map((g, idx) => {
            // match by normalized number, else by position when the AI returned one item per grant
            const ai = byNumber.get(normKey(g.number)) || (parsed.length === grantsGovData.length ? parsed[idx] : undefined);
            const score = Number(ai?.alignmentScore);
            return {
              ...g,
              deadline: g.closeDate,
              funderName: g.agency,
              fundingType: 'Federal',
              source: 'grants.gov',
              verified: true,
              verificationNote: 'Live from Grants.gov federal database',
              alignmentScore: Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 50,
              rationale: String(ai?.rationale || ''),
              suggestedApproach: String(ai?.suggestedApproach || ''),
              fitTags: Array.isArray(ai?.fitTags) ? ai.fitTags.map((t: any) => String(t)) : [],
            };
          })
          .sort((a, b) => b.alignmentScore - a.alignmentScore);
        parsed = { grants: merged, nextOffset: grantsNextOffset };
      }

      // Merge AI annotations onto the REAL IRS foundation records (by EIN)
      if (action === 'discover-foundations' && Array.isArray(parsed)) {
        const normEIN = (v: any) => String(v ?? '').replace(/[^0-9]/g, '');
        const byEIN = new Map<string, any>();
        for (const item of parsed) {
          const k = normEIN(item?.ein);
          if (k) byEIN.set(k, item);
        }
        const merged = irsFoundations
          .map((f, idx) => {
            const ai = byEIN.get(normEIN(f.ein)) || (parsed.length === irsFoundations.length ? parsed[idx] : undefined);
            const score = Number(ai?.fitScore);
            return {
              ...f,
              fitScore: Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 50,
              rationale: String(ai?.rationale || ''),
              suggestedNextStep: String(ai?.suggestedNextStep || ''),
              fitTags: Array.isArray(ai?.fitTags) ? ai.fitTags.map((t: any) => String(t)) : [],
            };
          })
          .sort((a, b) => b.fitScore - a.fitScore);
        parsed = { foundations: merged, nextPage: Number(body.nextPage) || 1 };
      }

      // Validate the response structure (after alias normalization)
      parsed = normalizeParsed(action, parsed);
      const validation = validateResponse(action, parsed);
      if (!validation.valid) {
        console.error(`Validation failed for action "${action}": ${validation.error}`);
        return json({ error: `AI response schema invalid: ${validation.error}`, parsed }, 422);
      }

      // Include which model was used in response headers for frontend status display
      const aiHeaders: Record<string, string> = {
        'X-AI-Model': servedModel || MODEL_TIERS[activeTier].model,
        'X-AI-Search': searchDegraded ? 'degraded' : 'grounded',
        'X-AI-Fallback': usedFallback ? 'true' : 'false',
        'X-AI-Tier': String(activeTier),
        'Access-Control-Expose-Headers': 'X-AI-Model, X-AI-Fallback, X-AI-Tier, X-AI-Search',
      };
      return json(parsed, 200, aiHeaders);
    }

    // ── Feedback Routes (Message Ellis) ────────────────────────────────────
    // Receives feedback from ECADRN team members (issues, recommendations,
    // troubleshooting questions) and forwards it to Ellis (the AI assistant)
    // via his Base44 endpoint. Auth is the same Firebase/@ecadrn.org gate as
    // every other route; a shared token protects the receiving endpoint.
    if (path === '/feedback' && request.method === 'POST') {
      let body: any = {};
      try {
        const _cl2 = Number(request.headers.get('content-length') || 0);
        if (_cl2 > 2_000_000) return json({ error: 'Request body too large (max 2 MB)' }, 413);
        body = await request.json();
      } catch {
        return json({ error: 'Invalid request body' }, 400);
      }
      const type = String(body?.type || '').toLowerCase();
      const subject = String(body?.subject || '').slice(0, 200).trim();
      const message = String(body?.message || '').slice(0, 5000).trim();
      const page = String(body?.page || '').slice(0, 100).trim();
      if (!['issue', 'recommendation', 'question'].includes(type)) {
        return json({ error: 'Please pick a feedback type.' }, 400);
      }
      if (!message) {
        return json({ error: 'Please write a message first.' }, 400);
      }
      if (!env.ELLIS_FEEDBACK_TOKEN) {
        console.error('ELLIS_FEEDBACK_TOKEN secret missing — cannot forward feedback');
        return json({ error: 'Feedback delivery is not configured right now — please reach Bradley directly.' }, 500);
      }
      try {
        const forward = await fetch('https://ellis-b7e18430.base44.app/functions/receiveEcadrnFeedback', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${env.ELLIS_FEEDBACK_TOKEN}`,
          },
          body: JSON.stringify({
            type,
            subject,
            message,
            userEmail: user.email || '',
            page,
            appName: 'ecadrn-grant-studio',
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (!forward.ok) {
          console.error(`Feedback forward failed (${forward.status}) for ${user.email}`);
          return json({ error: 'Delivery to Ellis failed — please try again in a moment.' }, 502);
        }
        return json({ ok: true, message: 'Feedback delivered to Ellis — he\'ll get back to you via Bradley or in-app updates.' });
      } catch (err: any) {
        console.error('Feedback forward error:', err?.message || err);
        return json({ error: 'Could not reach Ellis — please try again shortly.' }, 502);
      }
    }

    // ── Google Drive Routes ────────────────────────────────────────────────
    const driveToken = request.headers.get('X-Drive-Token') || request.headers.get('X-Google-Token');

    // ── Gmail Routes (per-user Google connection) ───────────────────────────
    if (path === '/gmail/send' && request.method === 'POST') {
      if (!driveToken) return json({ error: 'Google connection required. Connect your Google account in Settings.' }, 400);
      const body = await request.json() as any;
      const to = String(body?.to || '').trim();
      const messageBody = String(body?.body || '').trim();
      if (!to || !messageBody) return json({ error: 'to, subject, and body are required' }, 400);
      // Basic email validation
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return json({ error: 'Invalid recipient email address' }, 400);

      // Build a simple RFC 2822 MIME message
      // Hardening: strip CR/LF from header fields to prevent MIME header injection
      const subject = String(body?.subject || '').replace(/[\r\n]+/g, ' ').trim();
      if (!subject) return json({ error: 'to, subject, and body are required' }, 400);
      const from = String(body?.from || user.email || '').replace(/[\r\n]+/g, ' ').trim();
      const lines = [
        `From: ${from}`,
        `To: ${to}`,
        `Subject: ${subject}`,
        'Content-Type: text/plain; charset="UTF-8"',
        'MIME-Version: 1.0',
        '',
        messageBody,
      ].join('\r\n');
      const b64 = btoa(unescape(encodeURIComponent(lines)))
        .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${driveToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ raw: b64 }),
      });
      if (!res.ok) {
        const details = await res.text();
        return json({ error: 'Gmail API error', details: details.slice(0, 400) }, res.status);
      }
      const result = await res.json() as any;
      return json({ success: true, messageId: result?.id || null, threadId: result?.threadId || null });
    }

    if (path === '/gmail/inbox' && request.method === 'GET') {
      if (!driveToken) return json({ error: 'Google connection required. Connect your Google account in Settings.' }, 400);
      const max = Math.min(Math.max(parseInt(url.searchParams.get('max') || '20'), 1), 50);
      const q = (url.searchParams.get('q') || '').slice(0, 200);
      const params = new URLSearchParams({ maxResults: String(max), labelIds: 'INBOX' });
      if (q) params.set('q', q);
      const listRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${params}`, {
        headers: { 'Authorization': `Bearer ${driveToken}` },
      });
      if (!listRes.ok) return json({ error: 'Gmail API error', details: (await listRes.text()).slice(0, 400) }, listRes.status);
      const list = await listRes.json() as any;
      const messages: any[] = [];
      const ids: string[] = (list.messages || []).map((m: any) => m.id).slice(0, max);
      const BATCH = 8;
      for (let i = 0; i < ids.length; i += BATCH) {
        const batch = ids.slice(i, i + BATCH);
        const results = await Promise.all(batch.map(async (id) => {
          const mRes = await fetch(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
            { headers: { 'Authorization': `Bearer ${driveToken}` } }
          );
          if (!mRes.ok) return null;
          const m = await mRes.json() as any;
          const headers = (m.payload?.headers || []);
          const get = (name: string) => headers.find((h: any) => h.name?.toLowerCase() === name)?.value || '';
          const fromRaw = get('from');
          const match = fromRaw.match(/<([^>]+)>/);
          return {
            id,
            from: fromRaw,
            fromEmail: match ? match[1] : fromRaw,
            subject: get('subject') || '(no subject)',
            date: m.internalDate ? new Date(Number(m.internalDate)).toISOString() : get('date'),
            snippet: m.snippet || '',
            unread: (m.labelIds || []).includes('UNREAD'),
          };
        }));
        for (const r of results) if (r) messages.push(r);
      }
      return json({ messages, total: (list.resultSizeEstimate || messages.length) });
    }

    if (path.match(/^\/gmail\/message\/[^/]+$/) && request.method === 'GET') {
      if (!driveToken) return json({ error: 'Google connection required. Connect your Google account in Settings.' }, 400);
      const messageId = path.split('/')[3];
      const mRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`, {
        headers: { 'Authorization': `Bearer ${driveToken}` },
      });
      if (!mRes.ok) return json({ error: 'Gmail API error', details: (await mRes.text()).slice(0, 400) }, mRes.status);
      const m = await mRes.json() as any;
      const headers = (m.payload?.headers || []);
      const get = (name: string) => headers.find((h: any) => h.name?.toLowerCase() === name)?.value || '';
      // Extract body text (traverse parts for text/plain)
      let body = '';
      const extractText = (part: any): void => {
        if (!part) return;
        if (part.mimeType === 'text/plain' && part.body?.data) {
          body += atob(part.body.data.replace(/-/g, '+').replace(/_/g, '/'));
        }
        if (Array.isArray(part.parts)) part.parts.forEach(extractText);
      };
      extractText(m.payload);
      if (!body && m.payload?.body?.data) body = atob(m.payload.body.data.replace(/-/g, '+').replace(/_/g, '/'));
      const fromRaw = get('from');
      const match = fromRaw.match(/<([^>]+)>/);
      return json({
        id: messageId,
        from: fromRaw,
        fromEmail: match ? match[1] : fromRaw,
        subject: get('subject') || '(no subject)',
        date: m.internalDate ? new Date(Number(m.internalDate)).toISOString() : get('date'),
        body: body.slice(0, 20000),
      });
    }

    if (path === '/drive/files' && request.method === 'POST') {
      if (!driveToken) return json({ error: 'Drive token required' }, 400);
      const body = await request.json() as any;

      const escapeDriveQuery = (str: string) => str.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      let q = "trashed=false";
      if (body.folderId) q += ` and '${escapeDriveQuery(body.folderId)}' in parents`;
      if (body.query) {
        const safeQuery = escapeDriveQuery(body.query);
        q += ` and (name contains '${safeQuery}' or fullText contains '${safeQuery}')`;
      }
      q += " and (mimeType='application/vnd.google-apps.document' or mimeType='application/vnd.google-apps.spreadsheet' or mimeType='text/plain' or mimeType='application/pdf')";

      const params = new URLSearchParams({
        q,
        fields: 'files(id,name,mimeType,modifiedTime,size,webViewLink,parents),nextPageToken',
        pageSize: String(body.pageSize || 20),
        orderBy: 'modifiedTime desc',
      });
      if (body.pageToken) params.set('pageToken', body.pageToken);

      const res = await driveRequest(`/files?${params}`, { method: 'GET' }, driveToken);
      if (!res.ok) return json({ error: 'Drive API error', details: await res.text() }, res.status);
      return json(await res.json());
    }

    if (path.match(/^\/drive\/file\/[^/]+\/content$/) && request.method === 'GET') {
      if (!driveToken) return json({ error: 'Drive token required' }, 400);
      const fileId = path.split('/')[3];

      const metaRes = await driveRequest(`/files/${fileId}?fields=mimeType,name`, { method: 'GET' }, driveToken);
      if (!metaRes.ok) return json({ error: 'Drive metadata error', details: await metaRes.text() }, metaRes.status);
      const meta = await metaRes.json() as any;

      let contentRes;
      if (meta.mimeType === 'application/vnd.google-apps.document') {
        contentRes = await driveRequest(`/files/${fileId}/export?mimeType=text/plain`, { method: 'GET' }, driveToken);
      } else if (meta.mimeType === 'application/vnd.google-apps.spreadsheet') {
        contentRes = await driveRequest(`/files/${fileId}/export?mimeType=text/csv`, { method: 'GET' }, driveToken);
      } else {
        contentRes = await driveRequest(`/files/${fileId}?alt=media`, { method: 'GET' }, driveToken);
      }

      if (!contentRes.ok) return json({ error: 'Drive download error', details: await contentRes.text() }, contentRes.status);
      
      const contentType = contentRes.headers.get('Content-Type') || 'text/plain';
      const responseData = await contentRes.arrayBuffer();

      return new Response(responseData, {
        headers: {
          ...corsHeaders,
          'Content-Type': contentType,
          'Content-Disposition': `attachment; filename="${encodeURIComponent(meta.name)}"`,
        },
      });
    }

    if (path === '/drive/folders' && request.method === 'GET') {
      if (!driveToken) return json({ error: 'Drive token required' }, 400);

      const params = new URLSearchParams({
        q: "trashed=false and mimeType='application/vnd.google-apps.folder'",
        fields: 'files(id,name)',
        pageSize: '50',
      });

      const res = await driveRequest(`/files?${params}`, { method: 'GET' }, driveToken);
      if (!res.ok) return json({ error: 'Drive API error', details: await res.text() }, res.status);
      const data = await res.json() as any;
      return json({ folders: data.files || [] });
    }

    if (path === '/drive/export' && request.method === 'POST') {
      if (!driveToken) return json({ error: 'Drive token required' }, 400);
      const body = await request.json() as any;

      const createRes = await driveRequest(`/files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: body.title,
          mimeType: 'application/vnd.google-apps.document',
          ...(body.folderId ? { parents: [body.folderId] } : {}),
        }),
      }, driveToken);

      if (!createRes.ok) return json({ error: 'Failed to create document', details: await createRes.text() }, createRes.status);
      const created = await createRes.json() as any;

      let docContent = '';
      if (body.sections) {
        for (const section of body.sections) {
          docContent += `${section.title}\n\n${section.content}\n\n`;
          if (section.budget) {
            docContent += `Budget:\n${JSON.stringify(section.budget, null, 2)}\n\n`;
          }
        }
      }

      const docsRes = await fetch(`https://docs.googleapis.com/v1/documents/${created.id}:batchUpdate`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${driveToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: docContent,
              },
            },
          ],
        }),
      });

      if (!docsRes.ok) return json({ error: 'Failed to write document content', details: await docsRes.text() }, docsRes.status);

      return json({ fileId: created.id, webViewLink: `https://docs.google.com/document/d/${created.id}/edit` });
    }

    } catch (err: any) {
      console.error('Unhandled top-level error:', err?.stack || err);
      return json({ error: 'An internal server error occurred. Please try again later.' }, 500);
    }

    return json({ error: 'Not found' }, 404);
  }
};
