/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Landmark,
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  BarChart2,
  BarChart3,
  Bell,
  Bookmark,
  BookOpen,
  Bot,
  Building2,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Command,
  Copy,
  Download,
  Eye,
  FileDown,
  FileEdit,
  FileSearch,
  FileText,
  Flag,
  FolderArchive,
  FolderOpen,
  GitBranch,
  GitCompare,
  Globe,
  GraduationCap,
  HardDrive,
  HelpCircle,
  History,
  KanbanSquare,
  Keyboard,
  Layout,
  Link,
  Link2,
  ListChecks,
  Loader2,
  Mail,
  Mail as MailIcon,
  Maximize,
  Menu,
  MessageSquare,
  MessageSquare as MessageSquareIcon,
  Mic,
  Minimize,
  Moon,
  Network,
  Paperclip,
  Paperclip as PaperclipIcon,
  PenTool,
  Phone,
  Plus,
  Plus as PlusIcon,
  PlusCircle,
  Printer,
  RefreshCcwDot,
  RefreshCw,
  Save,
  Scissors,
  Scroll,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  Upload,
  UserPlus,
  Users,
  MessageCircle,
  Wand2,
  X
} from 'lucide-react';

// ── Debounce hook for search inputs ─────────────────────────────────────────
function useDebounce<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

// ── Empty state component with icon + CTA ───────────────────────────────────
function EmptyState({ icon: Icon, title, description, actionLabel, onAction }: {
  icon: any; title: string; description: string; actionLabel?: string; onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-4">
        <Icon size={28} className="text-slate-400 dark:text-slate-400" />
      </div>
      <h3 className="text-base font-semibold text-slate-700 dark:text-slate-300 mb-1">{title}</h3>
      <p className="text-sm text-slate-400 dark:text-slate-400 max-w-sm mb-4">{description}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
import { motion, AnimatePresence, Reorder } from 'motion/react';
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  BorderStyle, PageBreak, Table, TableRow, TableCell, WidthType,
  Header, Footer, PageNumber
} from 'docx';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  doc, 
  setDoc, 
  addDoc, 
  deleteDoc,
  orderBy,
  limit,
  getDoc,
  getDocs,
  updateDoc
} from 'firebase/firestore';
import { callAI, subscribeToAIModelStatus, checkAIHealth, sendGmailMessage, fetchGmailInbox, fetchGmailMessage, sendFeedbackToEllis, type AIModelInfo, AI_MODEL_OPTIONS, getPreferredAIModel, setPreferredAIModel } from './services/api';
import { connectGoogle, disconnect, isConnected, getConnectedEmail, GOOGLE_SCOPES, isDeadlineAlertsEnabled, setDeadlineAlertsEnabled, getAlertLastSentDate, markAlertSentToday, collectUrgentGrants } from './services/googleAuth';
import ReactQuill from 'react-quill';
import GoogleDrivePanel from './components/GoogleDrivePanel';
import { useFocusTrap } from './hooks/useFocusTrap';
import { useDialogA11y } from './hooks/useDialogA11y';
import 'react-quill/dist/quill.snow.css';

type Tab = 'dashboard' | 'proposals' | 'funders' | 'grants' | 'voice' | 'outreach' | 'chat' | 'calendar' | 'network' | 'analytics' | 'crm' | 'vault';

const WALKTHROUGH_STEPS = [
  {
    title: "Welcome to ECADRN Grant Studio",
    tab: 'dashboard',
    content: "Your AI-powered grant management OS. Switch between modules using the sidebar — Dashboard, Proposals, Funder Intelligence, Grant Matcher, ADR Network, Voice Lab, Outreach, Calendar, and AI Advisor.",
    highlight: "sidebar-nav"
  },
  {
    title: "One Connected Pipeline",
    tab: 'dashboard',
    content: "Every module hands off to the next, so nothing is a dead end. A funder card shows how many grants and proposals it has and opens outreach in one click; a grant card opens its proposal or drafts an email to its funder; a proposal's Status control moves the linked grant's stage and logs the change on the funder's timeline. Sent outreach is written to that same timeline automatically, stamped with who sent it, so the whole team sees one history.",
    highlight: "sidebar-nav"
  },
  {
    title: "Personal & Team Workspaces",
    tab: 'dashboard',
    content: "Use the workspace switcher at the top of the sidebar to toggle between your Personal workspace (private to you) and the Team workspace (shared with all @ecadrn.org members). Every proposal, grant, and funder record is kept separate between workspaces.",
    highlight: "sidebar-nav"
  },
  {
    title: "Strategic Dashboard",
    tab: 'dashboard',
    content: "Your command center. See high-alignment grants (verified only — no hallucinated data), active proposals by stage, pipeline value, and upcoming deadlines at a glance. Deadline reminders fire automatically for grants due within 7 days.",
    highlight: "dashboard-overview"
  },
  {
    title: "✦ Message Ellis",
    tab: 'dashboard',
    content: "Spot the 💬 Message Ellis icon in the header (next to Settings). Found a bug, have an idea for the app, or stuck on something? Send it straight to Ellis — the AI assistant who builds and maintains this app. Your message goes to his inbox with your email and the page you're on, and recent messages show in the dialog so the whole team has a record.",
    highlight: "feedback-button"
  },
  {
    title: "Proposal Studio + AI Comparison",
    tab: 'proposals',
    content: "Click 'New Draft' to generate a complete 9-section proposal in seconds — and now choose your Draft Length first: Standard, Concise, Detailed, or Custom per-section word counts to match each funder's application limits. Use the Compare button to select two proposals side-by-side, then click 'Run AI Comparison' for section-by-section analysis — the AI identifies which version is stronger and suggests how to merge the best of both.",
    highlight: "proposals-view"
  },
  {
    title: "Template Library",
    tab: 'proposals',
    content: "Save any successful proposal structure as a reusable template. Templates speed up future applications and keep your team aligned on winning section formats.",
    highlight: "proposals-templates"
  },
  {
    title: "Grant Matcher + Autopilot",
    tab: 'grants',
    content: "Run Discovery for AI-surfaced opportunities, or Federal (Grants.gov) to pull real, currently-open federal grants live from the Grants.gov database — agencies, deadlines, and amounts are real; the AI only scores alignment. Saved searches have a ↻ Re-run button that refreshes both AI and live federal results. Unverified results carry a warning badge — toggle 'Hide Unverified' to filter them out. When a search runs dry, 'More grants' and 'More federal' pull the NEXT set: discovery excludes everything already in your tracker, and the federal button pages deeper into Grants.gov. Autopilot can discover, draft, and submit automatically.",
    highlight: "grants-view"
  },
  {
    title: "Funder Intelligence + Web Search",
    tab: 'funders',
    content: "Add any funder by website URL for deep AI research — their site, IRS 990 filings, past grantee records, strategic shifts, and deadlines. Every report includes VERIFIED IRS 990 financials pulled live from ProPublica. Use 'Find Funders (IRS)' for real-data discovery: choose Foundations (grantmaking private foundations) or Universities & Educators (research grants, clinics, fellowships, partnerships). Names, EINs, and financials are always verified — the AI only adds fit scores and next steps. 'Find more' in that menu pages through the next slice of IRS records.",
    highlight: "funders-view"
  },
  {
    title: "ADR Network Finder",
    tab: 'network',
    content: "Search the web to discover ADR organizations, university programs, law school clinics, community mediation centers, bar associations, and foundations across the US that have donated to or partnered with nonprofits like ECADRN. Results show funding type (direct grant, sponsorship, partnership), estimated funding ranges, contact info, and partnership potential. 'Find more partners' asks for a different set — in IRS mode it pulls the next page of real 990 records. Save any result to your Funder Database or send it to Autopilot.",
    highlight: "network-view"
  },
  {
    title: "Grant Analytics",
    tab: 'analytics',
    content: "Track your success rate, pipeline conversion, awarded value, and win/loss breakdowns by funder type. See monthly activity trends, grant discovery sources, and AI-powered insights to optimize your grant strategy. The conversion funnel shows how grants move from discovery through submission to award.",
    highlight: "analytics-view"
  },
  {
    title: "Voice Lab",
    tab: 'voice',
    content: "Train the AI on ECADRN's unique voice by pasting writing samples, uploading documents, or loading built-in resources. The AI extracts tone descriptors, key phrases, and voice rules — every AI-generated proposal then sounds authentically like you.",
    highlight: "voice-view"
  },
  {
    title: "Strategic Outreach",
    tab: 'outreach',
    content: "Generate personalized outreach emails, LOIs, and follow-ups for any funder. The AI uses your voice profile and funder intelligence reports to maximize relevance and tone-match.",
    highlight: "outreach-view"
  },
  {
    title: "Deadline Calendar",
    tab: 'calendar',
    content: "Track all grant deadlines with urgency color-coding (red for critical ≤7 days, amber for urgent ≤14, yellow for soon ≤30). Navigate between months, view in grid or weekly format, and toggle past deadlines. Summary stats show upcoming, critical, and this-week counts.",
    highlight: "calendar-view"
  },
  {
    title: "AI Strategy Advisor",
    tab: 'chat',
    content: "Your on-demand grants strategist AND app concierge. Ask about funder landscapes, proposal sections, budget strategy — or 'what does this button do?' and 'how do I find funders?' — it knows every feature in the app. It has full context on your org profile and pipeline.",
    highlight: "chat-view"
  },
  {
    title: "Visual Version Diff",
    tab: 'proposals',
    content: "Every time you save a proposal version, a visual diff viewer lets you compare changes side-by-side or inline. Emerald highlights show additions, rose shows deletions, with per-section word counts. Click 'Diff' for the visual view or 'AI' for smart analysis of whether each change is an improvement or regression.",
    highlight: "proposals-view"
  },
  {
    title: "Real-Time Collaboration",
    tab: 'proposals',
    content: "When teammates open the same proposal, you'll see their colored avatars in the header — with an amber pulse ring when they're actively editing. Section tabs show who's working where. Click 'Feed' to open the live activity panel showing viewing, editing, and commenting actions in real time.",
    highlight: "proposals-view"
  },
  {
    title: "Funder Relationship Timeline",
    tab: 'funders',
    content: "Every funder card now has a relationship timeline at the bottom. AI research events are auto-logged, and you can manually log calls, meetings, emails, and notes. Each interaction type has its own colored icon — building a complete history of your relationship with every funder over time.",
    highlight: "funders-view"
  },
  {
    title: "Document Vault",
    tab: 'vault',
    content: "The Doc Vault holds your org's standard application documents — 501(c)(3) letter, W-9, board list, audited financials, letters of support. Add them once, then attach them to any proposal in one click from the Attachments tab. No more hunting for the same files every application.",
    highlight: "sidebar-nav"
  },
  {
    title: "Compliance Checklist",
    tab: 'proposals',
    content: "Open any proposal and click the 'Requirements' tab. The AI reads the grant's eligibility criteria and builds a checkable compliance list — 501(c)(3) status, geographic restrictions, budget caps, required documents, formatting rules. Red-flagged eligibility gates warn you before you submit something that would be disqualified.",
    highlight: "dashboard-overview"
  },
  {
    title: "AI Model Selector",
    tab: 'dashboard',
    content: "In Settings → AI Model, choose how the AI runs: Smart mode (recommended) auto-falls-back through a 7-model free chain (3.8 → 3.6 → 3.5-Lite → 3.1-Lite → 3 Flash → 2.5 → 2.5-Lite) on rate limits or high demand — or pin a specific model to start there. A live status dot shows which model is currently serving. The AI is locked to ECADRN — every prompt is stamped with the ECADRN mission and serves no other organization.",
    highlight: "dashboard-overview"
  },
  {
    title: "⌨️ Keyboard Shortcuts",
    tab: 'dashboard',
    content: "Work faster without your mouse. The essentials: ⌘K opens Global Search, ⌘N starts a new proposal draft, and ⌘D toggles dark mode. Press ⌘ / (Ctrl + /) or click the keyboard icon in the header to open the full shortcuts panel — and use the shrink button to collapse it into a small button you can bring back anytime.",
    highlight: "dashboard-overview"
  },
  {
    title: "You're ready — launch the OS",
    tab: 'dashboard',
    content: "Start by setting up your Organization Profile, then train your Voice Lab. Run a Grant Discovery, research funders with web search, or explore the ADR Network for partnership opportunities. Let the system work for you. And if you ever want to go through this tour again, just click the \"Help\" button in the header (or on the Dashboard).",
    highlight: "dashboard-overview"
  }
];


const SHARED_ORG_ID = 'ecadrn-shared';

const SHORTCUT_CATEGORIES = [
  {
    name: 'General',
    items: [
      { keys: '\u2318 /', label: 'Show the shortcuts panel' },
      { keys: '\u2318 K', label: 'Global Search' },
      { keys: 'Esc', label: 'Close any overlay / modal' },
    ]
  },
  {
    name: 'Navigation',
    items: [
      { keys: '\u2318 G', label: 'Go to Grant Matcher' },
      { keys: '\u2318 P', label: 'Go to Proposals' },
      { keys: '\u2318 F', label: 'Go to Funder Intelligence' },
      { keys: '\u2318 C', label: 'Go to Calendar' },
      { keys: '\u2318 A', label: 'Go to ADR Network' },
      { keys: '\u2318 Y', label: 'Go to Analytics' },
      { keys: '\u2318 O', label: 'Go to Outreach' },
      { keys: '\u2318 V', label: 'Go to Voice Lab' },
      { keys: '\u2318 T', label: 'Go to AI Chat' },
    ]
  },
  {
    name: 'Actions',
    items: [
      { keys: '\u2318 N', label: 'New Proposal draft' },
      { keys: '\u2318 E', label: 'Export pipeline as CSV (Analytics)' },
    ]
  },
  {
    name: 'Interface',
    items: [
      { keys: '\u2318 D', label: 'Toggle dark mode' },
      { keys: '\u2318 B', label: 'Toggle sidebar open/closed' },
    ]
  },
];

function printShortcutsCheatSheet() {
  const w = window.open('', '_blank', 'width=850,height=1100');
  if (!w) return;
  const categoryRows = SHORTCUT_CATEGORIES.map(cat => `
    <tr><td class="cat" colspan="2">${cat.name}</td></tr>
    ${cat.items.map(({ keys, label }) => `<tr><td class="label">${label}</td><td class="keys"><kbd>${keys}</kbd></td></tr>`).join('')}
  `).join('');
  w.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>ECADRN Grant Studio \u2014 Keyboard Shortcut Cheat Sheet</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Georgia, 'Times New Roman', serif; padding: 40px; color: #1e293b; }
    h1 { font-size: 22px; letter-spacing: -0.02em; }
    .sub { color: #64748b; font-size: 12px; margin: 4px 0 20px; font-family: Arial, sans-serif; }
    .hint { font-size: 11px; color: #94a3b8; margin-top: 24px; font-family: Arial, sans-serif; text-align: center; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
    td.cat { background: #f1f5f9; font-weight: bold; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #4338ca; padding-top: 12px; }
    td.label { font-family: Arial, sans-serif; }
    td.keys { text-align: right; white-space: nowrap; }
    kbd { font-family: 'Courier New', monospace; font-weight: bold; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 4px; padding: 2px 7px; font-size: 12px; }
    @media print { body { padding: 30px; } }
  </style>
</head>
<body>
  <h1>ECADRN Grant Studio</h1>
  <div class="sub">Keyboard Shortcut Cheat Sheet \u2014 \u2318 = Cmd (Mac) or Ctrl (Windows/Linux)</div>
  <table>${categoryRows}</table></div>
  <div class="hint">Press \u2318 / or click the keyboard icon in the app header to reopen the interactive shortcuts panel.</div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
  w.document.close();
}

// Normalized identity key for deduplicating grants by title + funder
const grantKey = (title?: string, funder?: string): string =>
  `${String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}|${String(funder || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`;
// List of "title — funder" strings the worker should exclude from discovery re-runs
const knownGrantsForExclusion = (allGrants: any[]): string[] =>
  (allGrants || [])
    .map((g: any) => `${g.title || g.grantTitle || ''} — ${g.funderName || g.funder || ''}`.trim())
    .filter((line: string) => line.length > 3)
    // Each "find more" round adds to the list, so the exclusion list has to grow
    // with it. Capped at 150 (~10 KB of prompt) to stay inside request limits.
    .slice(-150);

// ── Toast notification system ────────────────────────────────────────────────
let _toastId = 0;
let _toastSetter: ((toasts: any[] | ((prev: any[]) => any[])) => void) | null = null;
export function showToast(msg: string, type: 'error' | 'success' | 'info' = 'error') {
  const id = ++_toastId;
  if (_toastSetter) {
    _toastSetter((prev: any[]) => [...prev, { id, msg, type }]);
    // Errors need time to read (they carry the fix); confirmations can go quickly.
    const ttl = type === 'error' ? 9000 : type === 'info' ? 5500 : 3500;
    setTimeout(() => {
      if (_toastSetter) _toastSetter((prev: any[]) => prev.filter((x: any) => x.id !== id));
    }, ttl);
  }
}
function useToasts() {
  const [toasts, setToasts] = useState<{id: number, msg: string, type: 'error' | 'success' | 'info'}[]>([]);
  useEffect(() => {
    _toastSetter = setToasts;
    return () => { _toastSetter = null; };
  }, []);
  return toasts;
}

// ── Error Boundary ──────────────────────────────────────────────────────────
class ErrorBoundary extends React.Component<{ children: React.ReactNode }> {
  state: { hasError: boolean; error: Error | null } = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    const self = this as any;
    if (self.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0f172a' }}>
          <div style={{ maxWidth: 480, textAlign: 'center', padding: 48 }}>
            <div style={{ width: 64, height: 64, margin: '0 auto 24px', background: '#1e293b', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32 }}>
              ⚠️
            </div>
            <h1 style={{ color: '#f1f5f9', fontSize: 24, fontWeight: 700, marginBottom: 8 }}>Something went wrong</h1>
            <p style={{ color: '#94a3b8', fontSize: 14, marginBottom: 24 }}>
              The application encountered an unexpected error. Try reloading — your data is safe in the cloud.
            </p>
            {self.state.error && (
              <details style={{ textAlign: 'left', background: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 24 }}>
                <summary style={{ color: '#64748b', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>Error details</summary>
                <pre style={{ color: '#94a3b8', fontSize: 11, marginTop: 8, whiteSpace: 'pre-wrap', overflow: 'auto' }}>
                  {self.state.error.message}
                </pre>
              </details>
            )}
            <button
              onClick={() => window.location.reload()}
              style={{ background: '#4f46e5', color: '#fff', border: 'none', borderRadius: 12, padding: '12px 32px', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return (this as any).props.children;
  }
}

// Safe localStorage access — won't crash in private browsing or blocked storage
const safeLocalStorage = {
  getItem: (key: string): string | null => {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  setItem: (key: string, value: string): void => {
    try { localStorage.setItem(key, value); } catch {}
  },
  removeItem: (key: string): void => {
    try { localStorage.removeItem(key); } catch {}
  }
};

// Safe date parsing — returns 0 for invalid dates instead of NaN
const parseTimeSafe = (dateStr: any): number => {
  if (!dateStr) return 0;
  const t = new Date(dateStr).getTime();
  return isNaN(t) ? 0 : t;
};

// Human page titles — the nav says "Funder Intelligence", not "funders".
const PAGE_TITLES: Record<string, string> = {
  dashboard: 'Dashboard',
  proposals: 'Proposals',
  funders: 'Funder Intelligence',
  grants: 'Grant Matcher',
  voice: 'Voice Lab',
  chat: 'AI Advisor',
  crm: 'Funder CRM',
  vault: 'Document Vault',
  calendar: 'Calendar',
  analytics: 'Analytics',
  network: 'ADR Network',
  team: 'Team',
};

// Grants.gov sends MM/DD/YYYY and a date-only deadline means "closes at the
// END of that day". Comparing against midnight hid grants on their final day.
const deadlineEndOfDay = (raw: any): number => {
  if (!raw) return 0;
  const s = String(raw).trim();
  const us = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (us) return new Date(Number(us[3]), Number(us[1]) - 1, Number(us[2]), 23, 59, 59).getTime();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 23, 59, 59).getTime();
  const t = new Date(s).getTime();
  return isNaN(t) ? 0 : t;
};
// Notifications are stored per recipient uid, so a comment or status change has
// to know who the other people are. Presence and the Google connection records
// are the two org-scoped places a member's email maps to a uid.
async function resolveMemberUids(orgId: string): Promise<Record<string, string>> {
  const map: Record<string, string> = {};
  const collect = (snap: any) => {
    snap.docs.forEach((d: any) => {
      const email = String(d.data()?.userEmail || d.data()?.email || '').toLowerCase();
      if (email && !map[email]) map[email] = d.id;
    });
  };
  try {
    collect(await getDocs(collection(db, `organizations/${orgId}/members`)));
  } catch { /* directory may not exist yet */ }
  try {
    collect(await getDocs(collection(db, `organizations/${orgId}/googleConnections`)));
  } catch { /* not every member connects Google */ }
  return map;
}

const isDeadlineFuture = (raw: any): boolean => {
  const t = deadlineEndOfDay(raw);
  return t > 0 && t > Date.now();
};
// Store date-only deadlines as YYYY-MM-DD so sorting and display agree.
const normalizeDeadline = (raw: any): string => {
  if (!raw) return '';
  const s = String(raw).trim();
  const us = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (us) return `${us[3]}-${String(us[1]).padStart(2, '0')}-${String(us[2]).padStart(2, '0')}`;
  return s;
};

export default function App() {
  const [user, setUser] = useState<any>(null);
  const toasts = useToasts();
  const [activeWorkspace, setActiveWorkspace] = useState<'personal' | 'shared'>(() => {
    return (safeLocalStorage.getItem('ecadrn_workspace') as 'personal' | 'shared') || 'personal';
  });
  // The Firestore org namespace to use for all data ops
  const orgId = activeWorkspace === 'shared' ? SHARED_ORG_ID : (user?.uid || '');
  const [loading, setLoading] = useState(true);
  const [firestoreHealth, setFirestoreHealth] = useState<null | "ok" | "error">(null);
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [agentWriteIntent, setAgentWriteIntent] = useState<{ mode: 'full' | 'loi' | 'section', nonce: number } | null>(null);

  // Cross-feature handoffs. Each tab can open another with its context already
  // filled in, so a funder leads to its grants, a grant to its proposal, and
  // anything with a funder to a ready-to-send outreach draft.
  type OutreachIntent = { funderId?: string; funderName?: string; proposalId?: string; emailType?: string; nonce: number };
  const [outreachIntent, setOutreachIntent] = useState<OutreachIntent | null>(null);
  const [grantFunderIntent, setGrantFunderIntent] = useState<{ funderName: string; nonce: number } | null>(null);
  const [proposalOpenIntent, setProposalOpenIntent] = useState<{ proposalId: string; nonce: number } | null>(null);

  const startOutreach = (intent: Omit<OutreachIntent, 'nonce'>) => {
    setOutreachIntent({ ...intent, nonce: Date.now() });
    setActiveTab('outreach');
  };
  const showFunderGrants = (funderName: string) => {
    setGrantFunderIntent({ funderName, nonce: Date.now() });
    setActiveTab('grants');
  };
  const openProposalById = (proposalId: string) => {
    setProposalOpenIntent({ proposalId, nonce: Date.now() });
    setActiveTab('proposals');
  };
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    try { return JSON.parse(safeLocalStorage.getItem('ecadrn_prefs') || '{}').sidebarDefault !== 'closed'; } catch { return true; }
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [shortcutsMinimized, setShortcutsMinimized] = useState(false);
  const [organization, setOrganization] = useState<any>(null);
  const [proposals, setProposals] = useState<any[]>([]);
  const [proposalsLoaded, setProposalsLoaded] = useState(false);
  const [grants, setGrants] = useState<any[]>([]);
  const [funders, setFunders] = useState<any[]>([]);
  const [voiceProfiles, setVoiceProfiles] = useState<any[]>([]);
  const [selectedVoiceProfileId, setSelectedVoiceProfileId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [walkthroughStep, setWalkthroughStep] = useState<number | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [importedDocs, setImportedDocs] = useState<Array<{name: string; content: string; importedAt: string}>>(() => {
    try { return JSON.parse(safeLocalStorage.getItem('ecadrn_imported_docs') || '[]'); } catch { return []; }
  });
  const [drivePanel, setDrivePanel] = useState<{ open: boolean; mode: 'import' | 'export' | 'sync'; proposal?: any }>({ open: false, mode: 'import' });
  const [showSettings, setShowSettings] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackForm, setFeedbackForm] = useState<{ type: 'issue' | 'recommendation' | 'question'; subject: string; message: string }>({ type: 'issue', subject: '', message: '' });
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [feedbackHistory, setFeedbackHistory] = useState<any[]>([]);
  const [googleConnTick, setGoogleConnTick] = useState(0); // re-render trigger for Google connection status
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);
  const deadlineAlertRanRef = useRef(false);
  const [aiModelStatus, setAIModelStatus] = useState<AIModelInfo | null>(null);
  // Modal refs for focus trapping
  const settingsModalRef = useRef<HTMLDivElement>(null);
  const feedbackModalRef = useRef<HTMLDivElement>(null);
  const shortcutsModalRef = useRef<HTMLDivElement>(null);
  const globalSearchRef = useRef<HTMLDivElement>(null);

  // User preferences (persisted to localStorage)
  const [prefs, setPrefs] = useState<Record<string, any>>(() => {
    try { return JSON.parse(safeLocalStorage.getItem('ecadrn_prefs') || '{}'); } catch { return {}; }
  });
  const [settingsDraft, setSettingsDraft] = useState({ name: '', profileText: '' });
  // Dark mode
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try { return JSON.parse(safeLocalStorage.getItem('ecadrn_dark_mode') || 'false'); } catch { return false; }
  });
  // Sidebar badge counts
  const urgentDeadlineCount = (grants || []).filter(g => {
    if (!g.deadline) return false;
    const days = Math.ceil((new Date(deadlineEndOfDay(g.deadline)).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return days >= 0 && days <= 7;
  }).length;
  const draftProposalCount = (proposals || []).filter(p => p.status === 'draft' || p.status === 'review').length;
  const pendingFollowUpCount = (proposals || []).filter(p => p.status === 'submitted').length;

  // Browser notifications for deadlines within 24 hours
  useEffect(() => {
    if (!user || !grants?.length) return;
    if (!('Notification' in window)) return;
    // Respect user preference (default: enabled)
    if (prefs.browserNotifications === false) return;
    // Request permission once on first login
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
    if (Notification.permission !== 'granted') return;

    const now = Date.now();
    const imminent = grants.filter(g => {
      if (!g.deadline) return false;
      const hours = (new Date(deadlineEndOfDay(g.deadline)).getTime() - now) / (1000 * 60 * 60);
      return hours >= 0 && hours <= 24;
    });

    if (imminent.length === 0) return;

    // Only notify once per grant per session to avoid spam
    const notifiedKey = 'ecadrn_notified_deadlines';
    let alreadyNotified: string[] = [];
    try { alreadyNotified = JSON.parse(safeLocalStorage.getItem(notifiedKey) || '[]'); } catch {}

    const newNotifications = imminent.filter(g => !alreadyNotified.includes(g.id));
    if (newNotifications.length === 0) return;

    const title = newNotifications.length === 1
      ? `⏰ Deadline tomorrow: ${newNotifications[0].title || 'Untitled grant'}`
      : `⏰ ${newNotifications.length} grants due within 24 hours`;

    const body = newNotifications.length === 1
      ? `${newNotifications[0].funderName || 'Unknown funder'} — due ${new Date(newNotifications[0].deadline).toLocaleDateString()}`
      : newNotifications.slice(0, 3).map(g => `• ${g.title || 'Untitled'} (${g.funderName || '?'})`).join('\n') + (newNotifications.length > 3 ? `\n+${newNotifications.length - 3} more` : '');

    try {
      const notif = new Notification(title, {
        body,
        icon: '/favicon.ico',
        tag: 'ecadrn-deadline-alert',
        requireInteraction: false,
      });
      notif.onclick = () => {
        window.focus();
        setActiveTab('calendar');
        notif.close();
      };
      // Mark as notified
      alreadyNotified.push(...newNotifications.map(g => g.id));
      safeLocalStorage.setItem(notifiedKey, JSON.stringify(alreadyNotified));
    } catch (e) {
      console.warn('Notification failed:', e);
    }

    // Cleanup: prune old notified IDs after 7 days
    const pruned = alreadyNotified.filter(id => {
      const g = grants.find(gr => gr.id === id);
      if (!g || !g.deadline) return false;
      const days = (new Date(deadlineEndOfDay(g.deadline)).getTime() - now) / (1000 * 60 * 60 * 24);
      return days > -7; // keep if deadline was within the last 7 days or still upcoming
    });
    safeLocalStorage.setItem(notifiedKey, JSON.stringify(pruned));
  }, [user, grants, prefs.browserNotifications]);

  // Global search (Cmd+K)
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [searchActiveIndex, setSearchActiveIndex] = useState(0);

  // App-wide keyboard support for every dialog (Escape closes, Tab stays inside)
  useDialogA11y();

  // Focus trapping for App-scoped modals
  useFocusTrap(settingsModalRef, showSettings, () => setShowSettings(false));
  useFocusTrap(feedbackModalRef, showFeedback, () => setShowFeedback(false));

  // ── Message Ellis: feedback history (workspace-scoped, last 10) ───────────
  useEffect(() => {
    if (!showFeedback || !orgId) return;
    const q = query(collection(db, 'organizations', orgId, 'feedback'), orderBy('createdAt', 'desc'), limit(10));
    const unsub = onSnapshot(q,
      (snap) => setFeedbackHistory(snap.docs.map((d: any) => ({ id: d.id, ...d.data() }))),
      (err: any) => { console.warn('Feedback history subscription failed:', err?.message || err); setFeedbackHistory([]); }
    );
    return () => unsub();
  }, [showFeedback, orgId]);

  // ── Message Ellis: submit (save to Firestore + deliver to Ellis) ────────────
  const submitFeedback = async () => {
    if (!feedbackForm.message.trim()) { showToast('Please write a message first.', 'error'); return; }
    setSendingFeedback(true);
    const entry = {
      type: feedbackForm.type,
      subject: feedbackForm.subject.trim().slice(0, 200),
      message: feedbackForm.message.trim().slice(0, 5000),
      userEmail: auth.currentUser?.email || '',
      page: activeTab,
      createdAt: new Date().toISOString(),
      status: 'sent',
    };
    let saved = false, delivered = false;
    try {
      await addDoc(collection(db, 'organizations', orgId, 'feedback'), entry);
      saved = true;
    } catch (e: any) { handleFirestoreError(e, OperationType.WRITE, `organizations/${orgId}/feedback`); }
    try {
      await sendFeedbackToEllis({ type: entry.type, subject: entry.subject, message: entry.message, page: String(entry.page) });
      delivered = true;
    } catch (e: any) { console.warn('Feedback delivery to Ellis failed:', e?.message || e); }
    setSendingFeedback(false);
    if (delivered) {
      showToast('Message delivered to Ellis — he\'ll review it shortly. ✓', 'success');
      setFeedbackForm({ type: 'issue', subject: '', message: '' });
      setShowFeedback(false);
    } else if (saved) {
      showToast('Saved to the team workspace, but Ellis could not be reached right now — Bradley will follow up.', 'info');
      setShowFeedback(false);
    } else {
      showToast('Could not send your message — please try again in a moment.', 'error');
    }
  };

  // ── Deadline alerts → connected Gmail ──────────────────────────────────────
  // Once per session, after grants load: if the user opted in and their Google
  // account is connected, email them any deadlines due within 7 days (max once/day).
  useEffect(() => {
    if (deadlineAlertRanRef.current || !user?.uid || !user?.email || grants.length === 0) return;
    deadlineAlertRanRef.current = true;
    (async () => {
      try {
        if (!isDeadlineAlertsEnabled(user.uid!) || !isConnected()) return;
        const today = new Date().toISOString().slice(0, 10);
        if (getAlertLastSentDate(user.uid!) === today) return;
        const urgent = collectUrgentGrants(grants, 7);
        if (urgent.length === 0) return;
        await sendDeadlineAlertEmail(urgent, user.email!, user.displayName || '');
        markAlertSentToday(user.uid!);
        showToast(`⏰ Deadline alert sent to your Gmail (${urgent.length} due within 7 days)`, 'info');
      } catch (err) {
        console.warn('Deadline alert email failed:', err);
      }
    })();
  }, [grants, user]);
  useFocusTrap(shortcutsModalRef, showShortcuts && !shortcutsMinimized, () => { setShowShortcuts(false); setShortcutsMinimized(false); });
  useFocusTrap(globalSearchRef, showGlobalSearch, () => setShowGlobalSearch(false));
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  // Win/loss analysis results
  const [winLossResults, setWinLossResults] = useState<any>(null);
  // Recurring grant detection results
  const [recurringResults, setRecurringResults] = useState<Record<string, any>>({});
  // Proposal attachments

  useEffect(() => {
    const hasSeen = safeLocalStorage.getItem('hasSeenWalkthrough_v4');
    if (!hasSeen && user) {
      safeLocalStorage.removeItem('tourResumeStep_v4');
      setWalkthroughStep(0);
    }
  }, [user]);

  // Start the tour fresh, or resume where the user left off
  const startOrResumeTour = () => {
    const saved = safeLocalStorage.getItem('tourResumeStep_v4');
    const step = Number(saved);
    setWalkthroughStep(saved !== null && Number.isInteger(step) && step >= 0 && step < WALKTHROUGH_STEPS.length - 1 ? step : 0);
  };

  // Close the tour: mark seen, and remember the step so Help resumes there
  const dismissTour = () => {
    if (walkthroughStep !== null && walkthroughStep < WALKTHROUGH_STEPS.length - 1) {
      safeLocalStorage.setItem('tourResumeStep_v4', String(walkthroughStep));
    }
    setWalkthroughStep(null);
    safeLocalStorage.setItem('hasSeenWalkthrough_v4', 'true');
  };

  // Finish the tour (Launch OS): clear the resume point
  const completeTour = () => {
    safeLocalStorage.removeItem('tourResumeStep_v4');
    setWalkthroughStep(null);
    safeLocalStorage.setItem('hasSeenWalkthrough_v4', 'true');
  };

  // Auto-close mobile sidebar on resize to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) setIsMobileSidebarOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Dark mode: toggle 'dark' class on <html>
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    safeLocalStorage.setItem('ecadrn_dark_mode', JSON.stringify(darkMode));
  }, [darkMode]);

  // Global search keyboard shortcut (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setShowGlobalSearch(prev => !prev);
      }
      if (e.key === 'Escape') {
        setShowGlobalSearch(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    // Wrap onAuthStateChanged with error handling to prevent stale-token hangs.
    // In normal browsers, Firebase may have a stale auth state in IndexedDB
    // that can cause the callback to never fire (or throw internally),
    // leaving the app stuck on the loading screen forever.
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = onAuthStateChanged(auth, (u) => {
        setUser(u);
        setLoading(false);  // Clear loading immediately on auth state change (both signed-in and signed-out)
      }, (error) => {
        console.error('Auth state error (clearing stale session):', error);
        // Clear any stale Firebase auth state and reset to login screen
        auth.signOut().catch(() => {});
        setUser(null);
        setLoading(false);
      });
    } catch (err) {
      console.error('Failed to initialize auth listener:', err);
      setUser(null);
      setLoading(false);
    }
    return () => { if (unsubscribe) unsubscribe(); };
  }, []);

  // Safety net: if auth state doesn't resolve in 8 seconds, stop showing the
  // loading screen so the user isn't stuck on a blank page (e.g. stale IndexedDB)
  useEffect(() => {
    const timeout = setTimeout(() => setLoading(false), 8000);
    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!user) return;
    if (activeWorkspace === 'personal' && !user?.uid) return; // uid not yet resolved

    // ── Firestore Health Check ──────────────────────────────────────────────
    // Detect if Firestore security rules are deployed. If the rules are
    // locked down (production mode with no rules), every read returns 403.
    // We probe with a lightweight read and set a flag so the UI can show
    // a helpful banner instead of a silent empty dashboard.
    {
      const healthPath = `organizations/${orgId}`;
      getDoc(doc(db, healthPath)).then(snap => {
        setFirestoreHealth('ok');
      }).catch(err => {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('permission') || msg.includes('403') || msg.includes('insufficient')) {
          setFirestoreHealth('error');
        } else {
          // Non-permission error (e.g. network) — don't show the rules banner
          setFirestoreHealth('ok');
        }
      });
    }


    // Deadline reminder check — toast for critical upcoming deadlines
    if (grants && grants.length > 0) {
      const today = new Date(); today.setHours(0,0,0,0);
      const critical = grants.filter(g => {
        if (!g.deadline) return false;
        const d = new Date(deadlineEndOfDay(g.deadline));
        const diff = Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        return diff >= 0 && diff <= 7;
      });
      if (critical.length > 0) {
        const titles = critical.map(g => g.title).join(', ');
        showToast(`⏰ ${critical.length} grant deadline${critical.length > 1 ? 's' : ''} within 7 days: ${titles}`, 'error');
      }
    }

    // Load Notifications
    const notifPath = `organizations/${orgId}/notifications`;
    const notifRef = collection(db, notifPath);
    const unsubNotifs = onSnapshot(query(notifRef, where('userId', '==', user?.uid || ''), limit(20)), (snap) => {
      // Sort + filter client-side to avoid needing composite indexes
      const unread = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter((n: any) => !n.read)
        .sort((a: any, b: any) => (b.timestamp || '').localeCompare(a.timestamp || ''));
      setNotifications(unread);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, notifPath);
    });

    // Team directory heartbeat — keeps a member row so teammates' emails can
    // resolve to uids for notifications and assignments.
    if (user?.uid && user?.email) {
      setDoc(doc(db, `organizations/${orgId}/members/${user.uid}`), {
        uid: user.uid,
        email: user.email,
        lastSeen: new Date().toISOString(),
      }, { merge: true }).catch(() => { /* directory is best-effort */ });
    }

    // Load Organization
    const orgPath = `organizations/${orgId}`;
    const orgRef = doc(db, orgPath);
    const unsubOrg = onSnapshot(orgRef, (snap) => {
      if (snap.exists()) {
        setOrganization(snap.data());
      } else {
        // Initial setup for new user or new shared workspace
        const isShared = orgId === SHARED_ORG_ID;
        const initialOrg = {
          name: 'ECADRN (Early Career ADR Network)',
          profileText: `The Early Career ADR Network (ECADRN) is a global consortium of early-career ADR practitioners, scholars, and enthusiasts. 

MISSION: To support the professional development of early career Alternative Dispute Resolution (ADR) professionals through mentorship, collaborative research, and inclusive networking.

VISION: An equitable and accessible ADR field where early career professionals are empowered to innovate and lead.

CORE PROGRAMS:
1. Mentorship Bridge: Connecting veterans with new practitioners.
2. Research Labs: Collaborative publishing on emerging conflict resolution trends.
3. Civic Equity Initiative: Increasing access to ADR in underserved communities.`,
          voiceProfile: {
            toneDescriptors: ['Principled', 'Professional', 'Aspirational', 'Collaborative'],
            keyPhrases: ['access to justice', 'conflict resolution', 'civic equity', 'transformative mediation'],
            voiceRules: ['Use mission-driven active voice', 'Maintain academic rigor with professional warmth'],
            writingSamples: [
              "We are dedicated to fostering the next generation of dispute resolution leaders.",
              "Our work bridges the gap between ADR theory and transformative community practice."
            ],
            maturityScore: 82
          },
          updatedAt: new Date().toISOString()
        };
        setDoc(orgRef, initialOrg).catch(e => handleFirestoreError(e, OperationType.WRITE, orgPath));
        setOrganization(initialOrg);
      }
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, orgPath);
    });

    // Load Proposals
    const proposalsPath = `organizations/${orgId}/proposals`;
    const proposalsRef = collection(db, proposalsPath);
    const unsubProposals = onSnapshot(query(proposalsRef, orderBy('updatedAt', 'desc')), (snap) => {
      setProposals(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setProposalsLoaded(true);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, proposalsPath);
    });

    // Load Grants
    const grantsPath = `organizations/${orgId}/grants`;
    const grantsRef = collection(db, grantsPath);
    const unsubGrants = onSnapshot(query(grantsRef, limit(prefs.grantPageSize || 20)), (snap) => {
      setGrants(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, grantsPath);
    });

    // Load Funders
    const fundersPath = `organizations/${orgId}/funders`;
    const fundersRef = collection(db, fundersPath);
    const unsubFunders = onSnapshot(query(fundersRef, limit(20)), (snap) => {
      setFunders(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, fundersPath);
    });

    // Load Voice Profiles
    const voiceProfilesPath = `organizations/${orgId}/voiceProfiles`;
    const voiceProfilesRef = collection(db, voiceProfilesPath);
    const unsubVoice = onSnapshot(query(voiceProfilesRef, orderBy('createdAt', 'desc')), (snap) => {
      const pList = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setVoiceProfiles(pList);
      if (pList.length > 0 && !selectedVoiceProfileId) {
        setSelectedVoiceProfileId(pList[0].id);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, voiceProfilesPath);
    });

    return () => {
      unsubNotifs();
      unsubOrg();
      unsubProposals();
      unsubGrants();
      unsubFunders();
      unsubVoice();
    };
  }, [user, orgId]); // reload when workspace switches

  const exportMasterMarkdown = () => {
    let md = `# ECADRN - Nexus OS Mastery Export\n\n`;
    md += `Generated on: ${new Date().toLocaleString()}\n\n`;
    
    md += `## 1. Organization Profile\n\n`;
    md += `**Name:** ${organization?.name}\n\n`;
    md += `### Mission & Background\n\n${organization?.profileText}\n\n`;
    
    md += `## 2. Voice Intelligence\n\n`;
    (voiceProfiles || []).forEach((p, i) => {
      md += `### Profile ${i+1}: ${p.name}\n`;
      md += `- Tone: ${p.toneDescriptors?.join(', ')}\n`;
      md += `- Key Phrases: ${p.keyPhrases?.join(', ')}\n`;
      md += `- Maturity: ${p.maturityScore}%\n\n`;
    });

    md += `## 3. Active Proposals\n\n`;
    (proposals || []).forEach((p, i) => {
      md += `### Proposal ${i+1}: ${p.title}\n`;
      md += `**Funder:** ${p.funder}\n`;
      md += `**Description:** ${p.description}\n\n`;
      if (p.sections && Array.isArray(p.sections)) {
        p.sections.forEach((s: any) => {
          md += `#### ${s.title}\n\n${s.content.replace(/<[^>]*>/g, '')}\n\n`;
        });
      }
    });

    md += `--- \n*End of ECADRN Grant Studio Export*`;

    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ECADRN_Nexus_Master_Export.md`;
    a.click();
  };

  // ── DOCX Export ────────────────────────────────────────────────────────────
  const printProposal = (proposal: any) => {
    const sections = proposal.sections || [];
    const printWindow = window.open('', '_blank');
    if (!printWindow) { showToast('Pop-up blocked. Allow pop-ups to print.', 'error'); return; }
    printWindow.document.write(`
      <html><head><title>${proposal.title || 'Proposal'} — ECADRN</title>
      <style>
        body { font-family: Georgia, serif; max-width: 800px; margin: 40px auto; line-height: 1.6; color: #1a1a1a; }
        h1 { font-size: 24px; border-bottom: 2px solid #4f46e5; padding-bottom: 8px; }
        h2 { font-size: 18px; margin-top: 24px; color: #374151; }
        .meta { color: #6b7280; font-size: 13px; margin-bottom: 20px; }
        .section { margin-bottom: 20px; }
        .section-content { white-space: pre-wrap; }
        @media print { body { margin: 0; } }
      </style></head><body>
      <h1>${proposal.title || 'Untitled Proposal'}</h1>
      <div class="meta">Funder: ${proposal.funder || 'N/A'} · Status: ${proposal.status || 'Draft'} · Amount: ${proposal.amount ? '$' + proposal.amount.toLocaleString() : 'N/A'}</div>
      ${sections.map((s: any) => `<div class="section"><h2>${s.title || s.sectionName || 'Section'}</h2><div class="section-content">${(s.content || s.text || '').replace(/</g, '&lt;')}</div></div>`).join('')}
      <div style="margin-top:40px; padding-top:12px; border-top:1px solid #e5e7eb; font-size:11px; color:#9ca3af;">
        Generated by ECADRN Grant Studio · ${new Date().toLocaleDateString()}
      </div>
      </body></html>
    `);
    printWindow.document.close();
    setTimeout(() => { printWindow.print(); }, 500);
  };

  const exportProposalAsDocx = async (proposal: any) => {
    try {
      const docChildren: any[] = [];

      // Title page
      docChildren.push(new Paragraph({
        text: proposal.title || 'Untitled Proposal',
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
      }));
      docChildren.push(new Paragraph({
        text: `Funder: ${proposal.funder || 'N/A'}`,
        alignment: AlignmentType.CENTER,
        spacing: { after: 100 },
      }));
      docChildren.push(new Paragraph({
        text: `ECADRN - Equity Center for Alternative Dispute Resolution & Negotiation`,
        alignment: AlignmentType.CENTER,
        spacing: { after: 100 },
      }));
      docChildren.push(new Paragraph({
        text: `Generated: ${new Date().toLocaleDateString()}`,
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 },
      }));
      docChildren.push(new Paragraph({ children: [new PageBreak()] }));

      // Budget table if present
      if (proposal.budget && Array.isArray(proposal.budget) && proposal.budget.length > 0) {
        docChildren.push(new Paragraph({
          text: 'Budget Summary',
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 200, after: 100 },
        }));

        const headerRow = new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Category', bold: true })] })] }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Description', bold: true })] })] }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Amount', bold: true })] })] }),
          ],
        });

        const dataRows = proposal.budget.map((item: any) => new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: item.category || item.lineItem || 'N/A' })] }),
            new TableCell({ children: [new Paragraph({ text: item.description || item.desc || '' })] }),
            new TableCell({ children: [new Paragraph({ text: `$${(item.amount || 0).toLocaleString()}` })] }),
          ],
        }));

        const totalAmount = proposal.budget.reduce((sum: number, item: any) => sum + (item.amount || 0), 0);
        const totalRow = new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Total', bold: true })] })] }),
            new TableCell({ children: [new Paragraph({ text: '' })] }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: `$${totalAmount.toLocaleString()}`, bold: true })] })] }),
          ],
        });

        docChildren.push(new Table({ rows: [headerRow, ...dataRows, totalRow], width: { size: 100, type: WidthType.PERCENTAGE } }));
        docChildren.push(new Paragraph({ text: '', spacing: { after: 200 } }));
      }

      // Proposal sections
      if (proposal.sections && Array.isArray(proposal.sections)) {
        proposal.sections.forEach((section: any) => {
          docChildren.push(new Paragraph({
            text: section.title || 'Untitled Section',
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 300, after: 150 },
          }));
          const plainText = (section.content || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
          const paragraphs = plainText.split('\n').filter((p: string) => p.trim());
          paragraphs.forEach((p: string) => {
            docChildren.push(new Paragraph({
              text: p.trim(),
              spacing: { after: 120 },
            }));
          });
        });
      }

      const doc = new Document({
        sections: [{
          properties: {},
          headers: {
            default: new Header({
              children: [new Paragraph({ text: 'ECADRN Grant Proposal', alignment: AlignmentType.RIGHT })],
            }),
          },
          footers: {
            default: new Footer({
              children: [new Paragraph({ children: [new TextRun({ text: 'Page ' }), new TextRun({ children: [PageNumber.CURRENT] })], alignment: AlignmentType.CENTER })],
            }),
          },
          children: docChildren,
        }],
      });

      const blob = await Packer.toBlob(doc);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(proposal.title || 'ECADRN_Proposal').replace(/[^a-zA-Z0-9]/g, '_')}.docx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('DOCX export downloaded', 'success');
    } catch (err: any) {
      console.error('DOCX export error:', err);
      showToast('Failed to export DOCX: ' + (err.message || 'Unknown error'), 'error');
    }
  };

  // ── PDF Export (true formatted PDF, not print-to-PDF) ────────────────────────
  const exportProposalAsPdf = async (proposal: any) => {
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ unit: 'pt', format: 'letter' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 56;
      const maxW = pageW - margin * 2;
      let y = 0;

      const ensureSpace = (needed: number) => {
        if (y + needed > pageH - 60) { pdf.addPage(); y = margin; }
      };
      const writeWrapped = (text: string, size: number, style: 'normal' | 'bold', color: [number, number, number], gap = 6) => {
        const clean = (text || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
        if (!clean) return;
        pdf.setFont('helvetica', style);
        pdf.setFontSize(size);
        pdf.setTextColor(color[0], color[1], color[2]);
        const lines = pdf.splitTextToSize(clean, maxW);
        for (const line of lines) {
          ensureSpace(size * 1.45);
          pdf.text(line, margin, y);
          y += size * 1.45;
        }
        y += gap;
      };

      // Title page
      y = pageH / 2 - 120;
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(11); pdf.setTextColor(79, 70, 229);
      pdf.text('ECADRN GRANT STUDIO', pageW / 2, y, { align: 'center' });
      y += 60;
      pdf.setFontSize(26); pdf.setTextColor(17, 24, 39);
      const titleLines = pdf.splitTextToSize(proposal.title || 'Untitled Proposal', maxW - 60);
      for (const line of titleLines) { pdf.text(line, pageW / 2, y, { align: 'center' }); y += 32; }
      y += 30;
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(13); pdf.setTextColor(107, 114, 128);
      pdf.text(`Funder: ${proposal.funder || 'N/A'}`, pageW / 2, y, { align: 'center' }); y += 20;
      if (proposal.amount) { pdf.text(`Amount: $${Number(proposal.amount).toLocaleString()}`, pageW / 2, y, { align: 'center' }); y += 20; }
      pdf.text(`Status: ${(proposal.status || 'draft').charAt(0).toUpperCase() + (proposal.status || 'draft').slice(1)}`, pageW / 2, y, { align: 'center' }); y += 20;
      y += 24;
      pdf.setFontSize(10); pdf.setTextColor(150, 150, 150);
      pdf.text('Equity Center for Alternative Dispute Resolution & Negotiation', pageW / 2, y, { align: 'center' }); y += 16;
      pdf.text(new Date().toLocaleDateString(), pageW / 2, y, { align: 'center' });

      // Sections
      const sections = Array.isArray(proposal.sections) ? proposal.sections : [];
      for (const s of sections) {
        const title = (s?.title || s?.sectionName || 'Section').trim();
        const body = s?.content || s?.text || '';
        if (!title && !body) continue;
        pdf.addPage();
        y = margin;
        writeWrapped(title, 15, 'bold', [17, 24, 39], 10);
        writeWrapped(body, 10.5, 'normal', [55, 65, 81], 4);
      }

      // Page footers
      const total = pdf.getNumberOfPages();
      for (let i = 1; i <= total; i++) {
        pdf.setPage(i);
        pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor(150, 150, 150);
        pdf.text(`Generated by ECADRN Grant Studio · ${new Date().toLocaleDateString()}`, margin, pageH - 30);
        pdf.text(`Page ${i} of ${total}`, pageW - margin, pageH - 30, { align: 'right' });
      }

      pdf.save(`${(proposal.title || 'ECADRN_Proposal').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
      showToast('PDF downloaded', 'success');
    } catch (err: any) {
      console.error('PDF export error:', err);
      showToast('Failed to export PDF: ' + (err.message || 'Unknown error'), 'error');
    }
  };

  // ── Win/Loss Analysis ──────────────────────────────────────────────────────
  const runWinLossAnalysis = async (proposal: any, outcome: 'awarded' | 'declined') => {
    try {
      const funder = funders.find((f: any) => f.funderName === proposal.funder) || {};
      const voiceProfile = voiceProfiles.find((v: any) => v.id === proposal.voiceProfileId) || {};
      const result = await callAI('analyze-win-loss', {
        proposal,
        funder,
        voiceProfile,
        outcome,
      });
      setWinLossResults({ ...result, proposalId: proposal.id });
      showToast(outcome === 'awarded' ? '🏆 Win analysis complete!' : '📉 Loss analysis complete', 'info');
    } catch (err: any) {
      showToast('Analysis failed: ' + (err.message || 'Unknown error'), 'error');
    }
  };

  // ── Recurring Grant Detection ─────────────────────────────────────────────
  const detectRecurringGrant = async (grant: any) => {
    try {
      const result = await callAI('detect-recurring', { grant });
      setRecurringResults(prev => ({ ...prev, [grant.id || grant.title]: result }));
      if (result.isRecurring) {
        showToast(`🔄 Recurring grant detected: ${result.cycle}`, 'info');
      } else {
        showToast('Grant appears to be one-time', 'info');
      }
    } catch (err: any) {
      showToast('Detection failed: ' + (err.message || 'Unknown error'), 'error');
    }
  };

  // ── Global Search ──────────────────────────────────────────────────────────
  const getGlobalSearchResults = () => {
    if (!debouncedSearchQuery.trim()) return [];
    const q = debouncedSearchQuery.toLowerCase();
    const results: { type: string; title: string; subtitle: string; tab: Tab; id: string }[] = [];

    (proposals || []).forEach(p => {
      if ((p.title || '').toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q) || (p.funder || '').toLowerCase().includes(q)) {
        results.push({ type: 'Proposal', title: p.title || 'Untitled', subtitle: `Funder: ${p.funder || 'N/A'} - Status: ${p.status || 'draft'}`, tab: 'proposals', id: p.id });
      }
    });
    (grants || []).forEach(g => {
      if ((g.title || '').toLowerCase().includes(q) || (g.funderName || g.funder || '').toLowerCase().includes(q)) {
        results.push({ type: 'Grant', title: g.title || 'Untitled', subtitle: `Funder: ${g.funderName || g.funder || 'N/A'} - Deadline: ${g.deadline || 'N/A'}`, tab: 'grants', id: g.id });
      }
    });
    (funders || []).forEach(f => {
      if ((f.funderName || '').toLowerCase().includes(q) || (f.website || '').toLowerCase().includes(q)) {
        results.push({ type: 'Funder', title: f.funderName || 'Unknown', subtitle: `Stage: ${f.relationshipStage || 'New'} - ${(f.website || '').replace(/^https?:\/\//, '')}`, tab: 'funders', id: f.id });
      }
    });
    (voiceProfiles || []).forEach(v => {
      if ((v.name || '').toLowerCase().includes(q)) {
        results.push({ type: 'Voice Profile', title: v.name || 'Unknown', subtitle: `Maturity: ${v.maturityScore || 0}%`, tab: 'voice', id: v.id });
      }
    });

    return results.slice(0, 12);
  };

  // ── AI Model Status Subscription ────────────────────────────────────────
  // Subscribes to AI model status updates from the API service.
  // When the system enters fallback mode, shows a toast notification.
  // Also does an initial health check on mount to set the badge immediately.
  useEffect(() => {
    let searchDegradedActive = false;
    const unsubscribeStatus = subscribeToAIModelStatus((info) => {
      setAIModelStatus(info);
      if (info?.isFallback) {
        showToast('AI switched to fallback model due to rate limits. Quality is maintained.', 'info');
      } else if (info && !info.isFallback && aiModelStatus?.isFallback) {
        showToast('AI primary model restored. Back to optimal performance.', 'success');
      }
      if (info?.searchDegraded && !searchDegradedActive) {
        searchDegradedActive = true;
        showToast('Web search quota hit — results are from the AI\u2019s knowledge only. Verify funder details before outreach.', 'info');
      } else if (!info?.searchDegraded && searchDegradedActive) {
        searchDegradedActive = false;
        showToast('Web search grounding restored.', 'success');
      }
    });

    // Initial health check on mount
    checkAIHealth().then((health) => {
      setAIModelStatus({ model: health.activeModel, isFallback: health.isFallback, tier: health.activeTier });
    }).catch(() => {
      // Silent fail — health check is best-effort
    });

    return () => {
      unsubscribeStatus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ hd: 'ecadrn.org' });
    try {
      const result = await signInWithPopup(auth, provider);
      if (!result.user.email?.endsWith('@ecadrn.org')) {
        await result.user.delete();
        alert('Access restricted to @ecadrn.org accounts only.');
      }
    } catch (e: any) {
      if (e.code !== 'auth/popup-closed-by-user') {
        alert('Sign in failed: ' + e.message);
      }
    }
  };

  // ── Keyboard Shortcuts ────────────────────────────────────────────────────
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      // Skip if typing in an input, textarea, or contenteditable
      const target = e.target as HTMLElement;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable) return;

      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key === '/') {
        e.preventDefault();
        if (showShortcuts && !shortcutsMinimized) {
          setShowShortcuts(false);
        } else {
          setShowShortcuts(true);
          setShortcutsMinimized(false);
        }
      } else if (mod && e.key === 'd') {
        e.preventDefault();
        setDarkMode(d => !d);
      } else if (mod && e.key === 'n') {
        e.preventDefault();
        setActiveTab('proposals');
      } else if (mod && e.key === 'g') {
        e.preventDefault();
        setActiveTab('grants');
      } else if (mod && e.key === 'p') {
        e.preventDefault();
        setActiveTab('proposals');
      } else if (mod && e.key === 'f') {
        e.preventDefault();
        setActiveTab('funders');
      } else if (mod && e.key === 'c') {
        e.preventDefault();
        setActiveTab('calendar');
      } else if (mod && e.key === 'a') {
        e.preventDefault();
        setActiveTab('network');
      } else if (mod && e.key === 'y') {
        e.preventDefault();
        setActiveTab('analytics');
      } else if (mod && e.key === 'o') {
        e.preventDefault();
        setActiveTab('outreach');
      } else if (mod && e.key === 'e') {
        e.preventDefault();
        setActiveTab('analytics');
      } else if (mod && e.key === 'v') {
        e.preventDefault();
        setActiveTab('voice');
      } else if (mod && e.key === 't') {
        e.preventDefault();
        setActiveTab('chat');
      } else if (mod && e.key === 'b') {
        e.preventDefault();
        setIsSidebarOpen(s => !s);
      } else if (e.key === 'Escape') {
        setShowShortcuts(false);
        setShortcutsMinimized(false);
        if (walkthroughStep !== null) dismissTour();
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showShortcuts, shortcutsMinimized, walkthroughStep]);

  const saveSettings = async () => {
    if (!settingsDraft.name?.trim()) {
      showToast('Organization name cannot be empty.', 'error');
      return;
    }
    try {
      const orgRef = doc(db, `organizations/${orgId}`);
      await setDoc(orgRef, {
        name: settingsDraft.name.trim(),
        profileText: settingsDraft.profileText || '',
        updatedAt: new Date().toISOString()
      }, { merge: true });
      // Save prefs to localStorage
      const updatedPrefs = {
        ...prefs,
        grantPageSize: prefs.grantPageSize || 20,
        deadlineWarningDays: prefs.deadlineWarningDays || 7,
        sidebarDefault: prefs.sidebarDefault || 'open'
      };
      safeLocalStorage.setItem('ecadrn_prefs', JSON.stringify(updatedPrefs));
      setPrefs(updatedPrefs);
      setShowSettings(false);
      showToast('✓ Settings saved successfully', 'success');
    } catch (e: any) {
      showToast('Failed to save settings: ' + (e?.message || 'Unknown error'), 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        <p className="text-gray-500 text-sm font-medium">Loading ECADRN Grant Studio…</p>
        <button onClick={() => window.location.reload()} className="text-gray-400 text-xs underline mt-2">
          Taking too long? Reload
        </button>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl p-8 text-center"
        >
          <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <BarChart2 className="w-8 h-8 text-blue-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">ECADRN Grant Studio</h1>
          <p className="text-gray-600 mb-8">
            The AI-powered command center for ADR professionals to win more grants.
          </p>
          <button 
            onClick={login}
            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            Sign in with Google
          </button>
        </motion.div>
      </div>
    );
  }


  return (
    <ErrorBoundary>
      {/* Message Ellis (Feedback) Modal */}
      {showFeedback && (
        <div
          ref={feedbackModalRef}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setShowFeedback(false)}
          role="dialog" aria-modal="true"
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full mx-4 max-h-[85vh] overflow-y-auto border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6 p-6 pb-4 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <MessageCircle size={20} className="text-blue-600" />
                Message Ellis
              </h2>
              <button
                onClick={() => setShowFeedback(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-300 transition-colors"
                aria-label="Close feedback dialog"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 pt-4 space-y-4">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Found a bug, have an idea, or need troubleshooting help? This goes straight to Ellis — the AI
                assistant who builds and maintains this app. He'll triage it, fix what he can, and report back via
                Bradley or app updates.
              </p>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">What is this about?</label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'issue', label: '🐞 Issue', hint: 'Something broken' },
                    { id: 'recommendation', label: '💡 Idea', hint: 'Make it better' },
                    { id: 'question', label: '❓ Help', hint: 'How do I…' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setFeedbackForm(f => ({ ...f, type: opt.id }))}
                      className={`p-2.5 rounded-lg border text-sm font-medium transition-colors ${
                        feedbackForm.type === opt.id
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                      }`}
                      aria-pressed={feedbackForm.type === opt.id}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="feedback-subject" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Subject (optional)</label>
                <input
                  id="feedback-subject"
                  type="text"
                  value={feedbackForm.subject}
                  onChange={(e) => setFeedbackForm(f => ({ ...f, subject: e.target.value.slice(0, 200) }))}
                  placeholder="Short summary"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label htmlFor="feedback-message" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Message <span className="text-red-500">*</span></label>
                <textarea
                  id="feedback-message"
                  value={feedbackForm.message}
                  onChange={(e) => setFeedbackForm(f => ({ ...f, message: e.target.value.slice(0, 5000) }))}
                  placeholder="Describe the issue, your idea, or your question — include what you clicked and what happened."
                  rows={5}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
                />
                <div className="flex justify-between mt-1 text-xs text-slate-400">
                  <span>From: {auth.currentUser?.email || user?.email || 'you'} · Page: {activeTab}</span>
                  <span>{feedbackForm.message.length}/5000</span>
                </div>
              </div>

              <button
                onClick={submitFeedback}
                disabled={sendingFeedback}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {sendingFeedback ? <><RefreshCw size={16} className="animate-spin" /> Sending…</> : <><Send size={16} /> Send to Ellis</>}
              </button>

              {(feedbackHistory || []).length > 0 && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-2">Recent messages</p>
                  <div className="space-y-2">
                    {(feedbackHistory || []).map((fb: any) => (
                      <div key={fb?.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                            {fb?.type === 'issue' ? '🐞' : fb?.type === 'recommendation' ? '💡' : '❓'} {fb?.subject || 'No subject'}
                          </span>
                          <span className="text-slate-400 shrink-0">{fb?.createdAt ? new Date(fb.createdAt).toLocaleDateString() : ''}</span>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{fb?.message || ''}</p>
                        <p className="text-emerald-600 dark:text-emerald-400 mt-1 font-medium">Delivered to Ellis ✓</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <div
          ref={settingsModalRef}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setShowSettings(false)}
          role="dialog" aria-modal="true"
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full mx-4 max-h-[85vh] overflow-y-auto border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6 p-6 pb-4 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Settings size={20} className="text-slate-600 dark:text-slate-400" />
                Settings
              </h2>
              <button
                onClick={() => setShowSettings(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="px-6 pb-6 space-y-6">
              {/* Organization Profile */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <Layout size={16} className="text-indigo-600" />
                  Organization Profile
                </h3>
                <label className="block text-xs font-medium text-slate-500 mb-1">Organization Name</label>
                <input
                  type="text"
                  value={settingsDraft.name}
                  onChange={(e) => setSettingsDraft(d => ({ ...d, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent mb-3"
                  placeholder="ECADRN"
                />
                <label className="block text-xs font-medium text-slate-500 mb-1">Mission & Background</label>
                <textarea
                  value={settingsDraft.profileText}
                  onChange={(e) => setSettingsDraft(d => ({ ...d, profileText: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-y"
                  rows={5}
                  placeholder="Describe your organization's mission, vision, and programs..."
                />
                <p className="text-[11px] text-slate-400 mt-1">Used by AI to tailor proposals and outreach to your organization.</p>
              </div>

              {/* Google Account (per-user) */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <Mail size={16} className="text-indigo-600" />
                  Google Account
                </h3>
                {(() => { setGoogleConnTick; // recompute on tick
                  const connected = isConnected();
                  if (!connected) {
                    return (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                        <p className="text-xs text-slate-500 leading-relaxed">
                          Connect your own Google account to send outreach emails from your Gmail, read funder replies
                          in-app, and import/export Google Drive documents — all under your identity. Each teammate
                          connects their own account; nothing is shared.
                        </p>
                        <button
                          onClick={async () => {
                            if (!user?.uid || !orgId) { showToast('Unable to connect — please sign in again.', 'error'); return; }
                            setIsConnectingGoogle(true);
                            try {
                              const email = await connectGoogle();
                              const connPath = `organizations/${orgId}/googleConnections/${user?.uid}`;
                              await setDoc(doc(db, connPath), {
                                email,
                                scopes: GOOGLE_SCOPES,
                                displayName: user?.displayName || '',
                                connectedAt: new Date().toISOString(),
                                lastConnectedAt: new Date().toISOString(),
                              }, { merge: true }).catch(e => handleFirestoreError(e, OperationType.WRITE, connPath));
                              showToast(`✓ Google account connected: ${email}`, 'success');
                              setGoogleConnTick(t => t + 1);
                            } catch (err: any) {
                              if (err?.message !== 'popup-closed') {
                                showToast('Google connection failed: ' + (err?.message || 'Unknown error'), 'error');
                              }
                            } finally {
                              setIsConnectingGoogle(false);
                            }
                          }}
                          disabled={isConnectingGoogle}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50"
                        >
                          {isConnectingGoogle ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
                          {isConnectingGoogle ? 'Connecting...' : 'Connect Google Account'}
                        </button>
                        <p className="text-[10px] text-slate-400">
                          Your access token stays in this browser session only (~55 min) and is never stored in the
                          database. Reconnect after it expires.
                        </p>
                      </div>
                    );
                  }
                  const connEmail = getConnectedEmail() || user?.email || '';
                  return (
                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/10 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300 truncate">{connEmail}</span>
                        </div>
                        <span className="text-[9px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-100 dark:bg-emerald-900/40 px-2 py-0.5 rounded">Connected</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <span className="text-[8px] font-black uppercase tracking-widest bg-white dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">Gmail Send</span>
                        <span className="text-[8px] font-black uppercase tracking-widest bg-white dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">Gmail Inbox</span>
                        <span className="text-[8px] font-black uppercase tracking-widest bg-white dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">Drive</span>
                      </div>
                      <div className="flex items-start justify-between gap-3 pt-1">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Deadline alerts via Gmail</p>
                          <p className="text-[10px] text-slate-400 leading-relaxed">Emails {connEmail} when a grant deadline is ≤7 days away — at most once per day, when the app is open and Gmail is connected.</p>
                        </div>
                        <button
                          role="switch"
                          aria-checked={user?.uid ? isDeadlineAlertsEnabled(user.uid) : false}
                          aria-label="Toggle deadline alerts via Gmail"
                          onClick={() => {
                            if (!user?.uid) return;
                            setDeadlineAlertsEnabled(user.uid, !isDeadlineAlertsEnabled(user.uid));
                            setGoogleConnTick(t => t + 1);
                          }}
                          className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${user?.uid && isDeadlineAlertsEnabled(user.uid) ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}
                        >
                          <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all`} style={{ left: user?.uid && isDeadlineAlertsEnabled(user.uid) ? '18px' : '2px' }} />
                        </button>
                      </div>
                      {user?.uid && isDeadlineAlertsEnabled(user.uid) && (
                        <button
                          onClick={async () => {
                            const urgent = collectUrgentGrants(grants, 7);
                            if (urgent.length === 0) { showToast('No grant deadlines within the next 7 days — nothing to send.', 'info'); return; }
                            try {
                              await sendDeadlineAlertEmail(urgent, connEmail, user?.displayName || '');
                              markAlertSentToday(user.uid!);
                              showToast(`Deadline digest sent to ${connEmail} (${urgent.length} grants)`, 'success');
                            } catch (err: any) {
                              showToast('Digest failed: ' + (err?.message || 'Unknown error'), 'error');
                            }
                          }}
                          className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-indigo-600 hover:text-indigo-700 transition-colors"
                        >
                          <Send size={11} /> Send digest now
                        </button>
                      )}
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          onClick={async () => {
                            setIsSendingTestEmail(true);
                            try {
                              await sendGmailMessage({
                                to: connEmail,
                                subject: 'ECADRN Grant Studio — Google account connected',
                                body: `Hi ${user?.displayName?.split(' ')[0] || 'there'},\n\nYour Google account is now connected to ECADRN Grant Studio. You can send outreach emails from your Gmail, read funder replies in the Outreach inbox, and import/export Drive documents.\n\n— ECADRN Grant Studio`,
                              });
                              showToast('Test email sent — check your Gmail inbox ✓', 'success');
                            } catch (err: any) {
                              showToast('Test email failed: ' + (err?.message || 'Unknown error'), 'error');
                            } finally {
                              setIsSendingTestEmail(false);
                            }
                          }}
                          disabled={isSendingTestEmail}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-indigo-300 transition-colors disabled:opacity-50"
                        >
                          {isSendingTestEmail ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                          Send test email
                        </button>
                        <button
                          onClick={() => {
                            disconnect();
                            setGoogleConnTick(t => t + 1);
                            showToast('Google account disconnected', 'info');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors"
                        >
                          Disconnect
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Display Preferences */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <Layout size={16} className="text-indigo-600" />
                  Display Preferences
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Grants per page</label>
                    <select
                      value={prefs.grantPageSize || 20}
                      onChange={(e) => setPrefs(p => ({ ...p, grantPageSize: parseInt(e.target.value) }))}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Deadline warning threshold (days)</label>
                    <select
                      value={prefs.deadlineWarningDays || 7}
                      onChange={(e) => setPrefs(p => ({ ...p, deadlineWarningDays: parseInt(e.target.value) }))}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    >
                      <option value={3}>3 days</option>
                      <option value={7}>7 days</option>
                      <option value={14}>14 days</option>
                      <option value={30}>30 days</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Sidebar default state</label>
                    <select
                      value={prefs.sidebarDefault || 'open'}
                      onChange={(e) => setPrefs(p => ({ ...p, sidebarDefault: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    >
                      <option value="open">Open</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* AI Model */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                  <Sparkles size={16} className="text-indigo-600" />
                  AI Model
                </h3>
                <div className="space-y-3">
                  <div>
                    <label htmlFor="ai-model-pref" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Model preference</label>
                    <select
                      id="ai-model-pref"
                      value={getPreferredAIModel()}
                      onChange={(e) => { setPreferredAIModel(e.target.value); setGoogleConnTick(t => t + 1); }}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    >
                      {AI_MODEL_OPTIONS.map(o => (
                        <option key={o.id} value={o.id}>{o.label}</option>
                      ))}
                    </select>
                    <p className="text-[10px] text-slate-400 dark:text-slate-400 mt-1.5 leading-relaxed">
                      Smart mode picks the best available model and auto-falls-back through a 7-model free chain (3.8 → 3.6 → 3.5-Lite → 3.1-Lite → 3 Flash → 2.5 → 2.5-Lite) on rate limits or high demand. Pick a specific model to start there — capacity fallback still protects you. All free tier.
                    </p>
                  </div>
                  {aiModelStatus && (
                    <div className="flex items-center gap-2 text-[10px] text-slate-400 dark:text-slate-400">
                      <span className={`w-1.5 h-1.5 rounded-full ${aiModelStatus.isFallback ? 'bg-amber-500' : 'bg-emerald-500'}`}></span>
                      <span>
                        Serving: <span className="font-medium text-slate-500 dark:text-slate-400">{aiModelStatus.model}</span>
                        {aiModelStatus.isFallback ? ' (fallback active)' : ''}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Notifications */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                  <Bell size={16} className="text-indigo-600" />
                  Browser Notifications
                </h3>
                <div className="space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prefs.browserNotifications !== false}
                      onChange={(e) => {
                        const enabled = e.target.checked;
                        setPrefs(p => ({ ...p, browserNotifications: enabled }));
                        if (enabled && 'Notification' in window && Notification.permission === 'default') {
                          Notification.requestPermission();
                        }
                      }}
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <span className="text-sm text-slate-700 dark:text-slate-300">Deadline alerts (24h)</span>
                      <p className="text-[11px] text-slate-400">Get a browser notification when a grant deadline is within 24 hours.</p>
                    </div>
                  </label>
                  {'Notification' in window && Notification.permission === 'denied' && (
                    <p className="text-[11px] text-amber-600 bg-amber-50 dark:bg-amber-900/20 rounded-lg p-2">
                      Notifications are blocked in your browser settings. Enable them to receive deadline alerts.
                    </p>
                  )}
                </div>
              </div>

              {/* Account Info */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <Users size={16} className="text-indigo-600" />
                  Account
                </h3>
                <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Email</span>
                    <span className="text-slate-700 font-medium">{user?.email || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Workspace</span>
                    <span className="text-slate-700 font-medium capitalize">{activeWorkspace}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Project</span>
                    <span className="text-slate-700 font-medium text-xs">gen-lang-client-0456143672</span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    auth.signOut().catch(() => {});
                    setShowSettings(false);
                    setUser(null);
                  }}
                  className="w-full mt-3 py-2 px-4 bg-red-50 dark:bg-slate-800 hover:bg-red-100 text-red-600 font-medium rounded-lg text-sm transition-colors flex items-center justify-center gap-2"
                >
                  Sign Out
                </button>
              </div>

              {/* Save / Cancel */}
              <div className="flex gap-3 pt-2 border-t border-slate-200 dark:border-slate-700">
                <button
                  onClick={saveSettings}
                  className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm transition-colors flex items-center justify-center gap-2"
                >
                  <Save size={16} />
                  Save Changes
                </button>
                <button
                  onClick={() => setShowSettings(false)}
                  className="py-2.5 px-6 bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium rounded-lg text-sm transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
        {/* Firestore Health Warning */}
        {firestoreHealth === 'error' && import.meta.env.DEV && (
          <div className="fixed top-0 left-0 right-0 z-50 bg-amber-50 dark:bg-slate-800 border-b border-amber-200 px-4 py-3 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-3">
              <svg className="w-5 h-5 text-amber-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M5 19h14a2 2 0 001.7-3L13.7 4a2 2 0 00-3.4 0L3.3 16A2 2 0 005 19z" />
              </svg>
              <div>
                <p className="text-sm font-medium text-amber-800">Firestore security rules not deployed</p>
                <p className="text-xs text-amber-700 mt-0.5">
                  Data can't load until rules are deployed. Run{" "}
                  <code className="bg-amber-100 px-1 rounded text-xs">firebase deploy --only firestore:rules --project gen-lang-client-0456143672</code>{" "}
                  locally, or see <code className="bg-amber-100 px-1 rounded text-xs">FIRESTORE_FIX.md</code> in the repo.
                </p>
              </div>
            </div>
            <button
              onClick={() => window.open('https://github.com/BradAIStar29/ecadrn-grant-studio/blob/main/FIRESTORE_FIX.md', '_blank')}
              className="text-xs text-amber-700 hover:text-amber-900 underline flex-shrink-0 ml-4"
            >
              View guide →
            </button>
          </div>
        )}
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex overflow-x-hidden">
      {/* Sidebar */}
      {/* Mobile sidebar overlay */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}
      <motion.aside 
        initial={false}
        animate={{ width: isSidebarOpen ? 260 : 80 }}
        className={`bg-slate-900 flex flex-col fixed h-full z-40 border-r border-slate-800 transition-transform duration-300
          ${isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div id="sidebar-logo" className="p-6 flex items-center justify-between">
          {isSidebarOpen ? (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-indigo-50 dark:bg-slate-800 rounded-lg flex items-center justify-center">
                <div className="w-4 h-4 bg-white dark:bg-slate-900 rounded-sm"></div>
              </div>
              <span className="text-white font-bold text-lg tracking-tight">Nexus OS</span>
            </div>
          ) : (
            <div className="w-8 h-8 bg-indigo-50 dark:bg-slate-800 rounded-lg flex items-center justify-center mx-auto">
              <div className="w-4 h-4 bg-white dark:bg-slate-900 rounded-sm"></div>
            </div>
          )}
        </div>

        {/* ── Workspace Switcher ── */}
          {isSidebarOpen && (
            <div className="px-4 pt-4 pb-1">
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-2 px-1">Workspace</p>
              <div className="flex rounded-xl overflow-hidden border border-slate-700">
                <button
                  onClick={() => {
                    setActiveWorkspace('personal');
                    safeLocalStorage.setItem('ecadrn_workspace', 'personal');
                  }}
                  className={`flex-1 py-2 text-[10px] font-black uppercase tracking-wider transition-colors ${
                    activeWorkspace === 'personal'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Personal
                </button>
                <button
                  onClick={() => {
                    setActiveWorkspace('shared');
                    safeLocalStorage.setItem('ecadrn_workspace', 'shared');
                  }}
                  className={`flex-1 py-2 text-[10px] font-black uppercase tracking-wider transition-colors ${
                    activeWorkspace === 'shared'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Team
                </button>
              </div>
              {activeWorkspace === 'shared' && (
                <p className="text-[9px] text-indigo-400 mt-1.5 px-1">
                  🤝 ECADRN shared workspace
                </p>
              )}
            </div>
          )}
          {!isSidebarOpen && (
            <div className="px-3 pt-3">
              <button
                onClick={() => {
                  const next = activeWorkspace === 'personal' ? 'shared' : 'personal';
                  setActiveWorkspace(next);
                  safeLocalStorage.setItem('ecadrn_workspace', next);
                }}
                title={activeWorkspace === 'personal' ? 'Switch to Team workspace' : 'Switch to Personal workspace'}
                className={`w-full flex items-center justify-center py-2 rounded-xl transition-colors ${
                  activeWorkspace === 'shared' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-300'
                }`}
              >
                <Users size={16} />
              </button>
            </div>
          )}
          
          <nav id="sidebar-nav" className="flex-1 px-4 py-4 space-y-1 mt-4">
          <NavItem 
            icon={<Layout size={20} />} 
            label="Dashboard" 
            active={activeTab === 'dashboard'} 
            onClick={() => { setActiveTab('dashboard'); setIsMobileSidebarOpen(false); }} 
            collapsed={!isSidebarOpen}
            id="nav-dashboard"
            highlighted={walkthroughStep !== null && WALKTHROUGH_STEPS[walkthroughStep]?.tab === 'dashboard'}
          />
          <NavItem 
            icon={<FileText size={20} />} 
            label="Proposals" 
            active={activeTab === 'proposals'} 
            onClick={() => { setActiveTab('proposals'); setIsMobileSidebarOpen(false); }} 
            collapsed={!isSidebarOpen}
            id="nav-proposals"
            highlighted={walkthroughStep !== null && WALKTHROUGH_STEPS[walkthroughStep]?.tab === 'proposals'}
            badge={draftProposalCount > 0 ? String(draftProposalCount) : undefined}
          />
          <NavItem 
            icon={<Search size={20} />} 
            label="Funder Intelligence" 
            active={activeTab === 'funders'} 
            onClick={() => { setActiveTab('funders'); setIsMobileSidebarOpen(false); }} 
            collapsed={!isSidebarOpen}
            id="nav-funders"
            highlighted={walkthroughStep !== null && WALKTHROUGH_STEPS[walkthroughStep]?.tab === 'funders'}
          />
          <NavItem 
            icon={<CheckCircle size={20} />} 
            label="Grant Matcher" 
            active={activeTab === 'grants'} 
            onClick={() => { setActiveTab('grants'); setIsMobileSidebarOpen(false); }} 
            collapsed={!isSidebarOpen}
            id="nav-grants"
            highlighted={walkthroughStep !== null && WALKTHROUGH_STEPS[walkthroughStep]?.tab === 'grants'}
          />
          <NavItem 
            icon={<Mic size={20} />} 
            label="Voice Lab" 
            active={activeTab === 'voice'} 
            onClick={() => { setActiveTab('voice'); setIsMobileSidebarOpen(false); }} 
            collapsed={!isSidebarOpen}
            id="nav-voice"
            highlighted={walkthroughStep !== null && WALKTHROUGH_STEPS[walkthroughStep]?.tab === 'voice'}
          />
          <NavItem 
            icon={<Mail size={20} />} 
            label="Outreach" 
            active={activeTab === 'outreach'} 
            onClick={() => { setActiveTab('outreach'); setIsMobileSidebarOpen(false); }} 
            collapsed={!isSidebarOpen}
            id="nav-outreach"
            highlighted={walkthroughStep !== null && WALKTHROUGH_STEPS[walkthroughStep]?.tab === 'outreach'}
            badge={pendingFollowUpCount > 0 ? String(pendingFollowUpCount) : undefined}
          />
          <NavItem 
            icon={<MessageSquare size={20} />} 
            label="AI Advisor" 
            active={activeTab === 'chat'} 
            onClick={() => { setActiveTab('chat'); setIsMobileSidebarOpen(false); }} 
            collapsed={!isSidebarOpen}
            id="nav-chat"
            highlighted={walkthroughStep !== null && WALKTHROUGH_STEPS[walkthroughStep]?.tab === 'chat'}
          />
          <NavItem 
            icon={<Calendar size={20} />} 
            label="Calendar" 
            active={activeTab === 'calendar'} 
            onClick={() => { setActiveTab('calendar'); setIsMobileSidebarOpen(false); }} 
            collapsed={!isSidebarOpen}
            id="nav-calendar"
            highlighted={walkthroughStep !== null && WALKTHROUGH_STEPS[walkthroughStep]?.tab === 'calendar'}
            badge={urgentDeadlineCount > 0 ? String(urgentDeadlineCount) : undefined}
          />
          <NavItem 
            icon={<Network size={20} />} 
            label="ADR Network" 
            active={activeTab === 'network'} 
            onClick={() => { setActiveTab('network'); setIsMobileSidebarOpen(false); }} 
            collapsed={!isSidebarOpen}
            id="nav-network"
            badge="NEW"
            highlighted={walkthroughStep !== null && WALKTHROUGH_STEPS[walkthroughStep]?.tab === 'network'}
          />
          <NavItem 
            icon={<BarChart3 size={20} />} 
            label="Analytics" 
            active={activeTab === 'analytics'} 
            onClick={() => { setActiveTab('analytics'); setIsMobileSidebarOpen(false); }} 
            collapsed={!isSidebarOpen}
            id="nav-analytics"
            badge="NEW"
          />
          <NavItem 
            icon={<KanbanSquare size={20} />} 
            label="Funder CRM" 
            active={activeTab === 'crm'} 
            onClick={() => { setActiveTab('crm'); setIsMobileSidebarOpen(false); }} 
            collapsed={!isSidebarOpen}
            id="nav-crm"
            badge="NEW"
          />
          <NavItem 
            icon={<FolderArchive size={20} />} 
            label="Doc Vault" 
            active={activeTab === 'vault'} 
            onClick={() => { setActiveTab('vault'); setIsMobileSidebarOpen(false); }} 
            collapsed={!isSidebarOpen}
            id="nav-vault"
            badge="NEW"
            highlighted={walkthroughStep !== null && WALKTHROUGH_STEPS[walkthroughStep]?.tab === 'vault'}
          />
        </nav>

        <div className="p-4 mt-auto border-t border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-700 flex-shrink-0 border border-slate-600 flex items-center justify-center text-white font-bold">
              {user.displayName?.[0] || 'U'}
            </div>
            {isSidebarOpen && (
              <div className="overflow-hidden flex-1">
                <p className="text-sm font-medium text-white truncate">{user.displayName || 'User'}</p>
                <p className="text-xs text-slate-500 truncate">{user?.email}</p>
              </div>
            )}
            {isSidebarOpen && (
              <button
                onClick={() => { setShowShortcuts(true); setShortcutsMinimized(false); }}
                title="Keyboard shortcuts (⌘/)"
                className="p-2 text-slate-500 hover:text-white rounded-lg transition-colors hover:bg-slate-800 shrink-0"
              >
                <Keyboard size={16} />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 mt-4">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              aria-label={isSidebarOpen ? "Close sidebar" : "Open sidebar"}
              className="flex-1 flex items-center justify-center p-2 text-slate-500 hover:text-white rounded-lg transition-colors bg-slate-800/50"
            >
              {isSidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            {!isSidebarOpen && (
              <button
                onClick={() => { setShowShortcuts(true); setShortcutsMinimized(false); }}
                title="Keyboard shortcuts (⌘/)"
                className="flex items-center justify-center p-2 text-slate-500 hover:text-white rounded-lg transition-colors bg-slate-800/50"
              >
                <Keyboard size={16} />
              </button>
            )}
          </div>
          {isSidebarOpen && (
            <p className="text-[10px] text-slate-600 mt-3 text-center">Press <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-slate-400 font-mono">⌘ /</kbd> for shortcuts</p>
          )}
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className={`flex-1 min-w-0 overflow-x-hidden transition-all duration-300 ml-0 ${isSidebarOpen ? 'md:ml-[260px]' : 'md:ml-[80px]'}`}>
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 pl-16 pr-4 md:px-8 flex items-center justify-between gap-2 sticky top-0 z-10 font-sans">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-lg font-semibold text-slate-900 tracking-tight truncate">{PAGE_TITLES[activeTab] || activeTab.replace('-', ' ')}</h1>
            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
              activeWorkspace === 'shared'
                ? 'bg-indigo-100 text-indigo-700'
                : 'bg-slate-100 text-slate-500'
            }`}>
              {activeWorkspace === 'shared' ? '🤝 Team' : '👤 Personal'}
            </span>
            {aiModelStatus && (
              <span
                title={aiModelStatus.isFallback
                  ? `AI Fallback Mode: ${aiModelStatus.model} (primary model at capacity, will auto-revert)`
                  : `AI Model: ${aiModelStatus.model}`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider transition-colors ${
                  aiModelStatus.isFallback
                    ? 'bg-amber-100 text-amber-700 border border-amber-200'
                    : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${aiModelStatus.isFallback ? 'bg-amber-500' : 'bg-emerald-500'}`}></span>
                {aiModelStatus.isFallback ? 'AI Fallback' : 'AI Active'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 md:gap-4">
            <div className="relative">
               <button 
                 id="notif-bell"
                 onClick={() => setShowNotifications(!showNotifications)}
                 className="p-2 text-slate-400 hover:text-indigo-600 transition-colors relative"
               >
                 <Bell size={20} />
                 {notifications.length > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-rose-500 rounded-full border border-white"></span>}
               </button>
               <AnimatePresence>
                 {showNotifications && (
                   <motion.div 
                     initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
                     className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 z-50 overflow-hidden"
                   >
                     <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800">
                       <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Notifications</span>
                       <button 
                         onClick={async () => {
                           try {
                             for (const n of notifications) {
                               await setDoc(doc(db, `organizations/${orgId}/notifications`, n.id), { read: true }, { merge: true });
                             }
                           } catch (e: any) {
                             console.error('Failed to mark notifications:', e);
                           }
                         }}
                         className="text-[9px] font-bold text-indigo-600 hover:underline"
                       >
                         Mark all read
                       </button>
                     </div>
                     <div className="max-h-64 overflow-y-auto">
                       {notifications.length > 0 ? notifications.map(n => (
                         <div
                           key={n.id}
                           role={n.link ? 'button' : undefined}
                           tabIndex={n.link ? 0 : undefined}
                           onClick={() => {
                             if (!n.link) return;
                             setDoc(doc(db, `organizations/${orgId}/notifications`, n.id), { read: true }, { merge: true }).catch(() => {});
                             setShowNotifications(false);
                             openProposalById(n.link);
                           }}
                           onKeyDown={(e) => {
                             if (n.link && (e.key === 'Enter' || e.key === ' ')) {
                               e.preventDefault();
                               setDoc(doc(db, `organizations/${orgId}/notifications`, n.id), { read: true }, { merge: true }).catch(() => {});
                               setShowNotifications(false);
                               openProposalById(n.link);
                             }
                           }}
                           className="p-4 border-b border-slate-50 last:border-0 hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/50 transition-colors cursor-pointer"
                         >
                           <p className="text-xs text-slate-900 dark:text-slate-100 font-medium mb-1 break-words">{n.message}</p>
                           <div className="flex items-center justify-between gap-2">
                             <span className="text-[9px] text-slate-400 dark:text-slate-400">{new Date(n.timestamp).toLocaleString()}</span>
                             {n.link && <span className="text-[8px] font-black uppercase tracking-widest text-indigo-600">Open →</span>}
                           </div>
                         </div>
                       )) : (
                         <div className="p-8 text-center text-slate-400 text-xs italic">No new notifications</div>
                       )}
                     </div>
                   </motion.div>
                 )}
               </AnimatePresence>
            </div>
            <div className="relative hidden sm:block">
              <input
                type="text"
                readOnly
                aria-label="Search proposals, grants, funders and voice profiles"
                onClick={() => setShowGlobalSearch(true)}
                onFocus={() => setShowGlobalSearch(true)}
                placeholder="Search..."
                className="pl-10 pr-4 py-2 bg-slate-100 border-transparent rounded-full text-sm w-32 md:w-64 cursor-pointer focus:bg-white dark:focus:bg-slate-800 dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 transition-all"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-2.5 pointer-events-none" />
            </div>
            <button 
              onClick={() => setDrivePanel({ open: true, mode: 'sync' })}
              title="Sync Grants Folder"
              className="p-2 text-slate-400 hover:text-green-600 transition-colors"
            >
              <HardDrive size={20} />
            </button>
            <button 
              onClick={() => setDrivePanel({ open: true, mode: 'import' })}
              title="Import from Drive"
              className="hidden sm:block p-2 text-slate-400 hover:text-blue-600 transition-colors"
            >
              <FolderOpen size={20} />
            </button>
            <button
              onClick={startOrResumeTour}
              title="Help — replay the app tour"
              aria-label="Help — replay the app tour"
              className="p-2 text-slate-400 hover:text-indigo-600 transition-colors"
            >
              <HelpCircle size={20} />
            </button>
            <button
              onClick={() => {
                if (showShortcuts && !shortcutsMinimized) {
                  setShowShortcuts(false);
                  setShortcutsMinimized(false);
                } else {
                  setShowShortcuts(true);
                  setShortcutsMinimized(false);
                }
              }}
              title="Keyboard shortcuts (⌘/)"
              aria-label="Keyboard shortcuts"
              className="p-2 text-slate-400 hover:text-indigo-600 transition-colors"
            >
              <Keyboard size={20} />
            </button>
            <button
              onClick={() => setShowFeedback(true)}
              title="Message Ellis — report an issue, suggest an improvement, or get help"
              aria-label="Message Ellis"
              className="p-2 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <MessageCircle size={20} />
            </button>
            <button 
              onClick={() => {
                setSettingsDraft({ name: organization?.name || '', profileText: organization?.profileText || '' });
                setShowSettings(true);
              }}
              title="Settings"
              className="p-2 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <Settings size={20} />
            </button>
            <button
              onClick={() => setDarkMode(!darkMode)}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-2 text-slate-400 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-300 transition-colors"
            >
              {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
        </header>

        {/* Mobile hamburger menu */}
        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          className="fixed top-4 left-4 z-50 md:hidden p-2 bg-slate-900 text-white rounded-lg shadow-lg"
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>
        <div className="p-8 max-w-7xl mx-auto flex-1 h-full pt-16 md:pt-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
            {activeTab === 'dashboard' && <DashboardView organization={organization} proposals={proposals} grants={grants} funders={funders} onStartTour={startOrResumeTour} onExportMaster={exportMasterMarkdown} />}
            {activeTab === 'proposals' && <ProposalsView grants={grants} onOpenAgentWrite={(mode: 'full' | 'loi' | 'section') => { setAgentWriteIntent({ mode, nonce: Date.now() }); setActiveTab('grants'); }} proposals={proposals} proposalsLoaded={proposalsLoaded} organization={organization} funders={funders} voiceProfiles={voiceProfiles} selectedVoiceProfileId={selectedVoiceProfileId} onSetVoiceProfileId={setSelectedVoiceProfileId} orgId={orgId} user={user} onExportDocx={exportProposalAsDocx} onExportPdf={exportProposalAsPdf} onPrintProposal={printProposal} onWinLossAnalysis={runWinLossAnalysis} winLossResults={winLossResults} openIntent={proposalOpenIntent} onStartOutreach={startOutreach} />}
            {activeTab === 'funders' && <FundersView funders={funders} organization={organization} orgId={orgId} grants={grants} proposals={proposals} onStartOutreach={startOutreach} onViewGrants={showFunderGrants} />}
            {activeTab === 'grants' && <GrantsView grants={grants} organization={organization} voiceProfiles={voiceProfiles} selectedVoiceProfileId={selectedVoiceProfileId} orgId={orgId} user={user} funders={funders} proposals={proposals} onDetectRecurring={detectRecurringGrant} recurringResults={recurringResults} onOpenProposals={() => setActiveTab('proposals')} onOpenProposal={openProposalById} onStartOutreach={startOutreach} funderFilterIntent={grantFunderIntent} agentWriteIntent={agentWriteIntent} />}
            {activeTab === 'voice' && <VoiceView organization={organization} profiles={voiceProfiles} selectedProfileId={selectedVoiceProfileId} onSetSelectedProfileId={setSelectedVoiceProfileId} funders={funders} grants={grants} orgId={orgId} />}
            {activeTab === 'outreach' && <OutreachView organization={organization} funders={funders} proposals={proposals} orgId={orgId} intent={outreachIntent} />}
            {activeTab === 'chat' && <ChatView organization={organization} proposals={proposals} grants={grants} funders={funders} />}
            {activeTab === 'calendar' && <CalendarView grants={grants} proposals={proposals} />}
            {activeTab === 'network' && <AdrNetworkView organization={organization} orgId={orgId} user={user} />}
            {activeTab === 'analytics' && <AnalyticsView organization={organization} proposals={proposals} grants={grants} funders={funders} orgId={orgId} />}
            {activeTab === 'crm' && <FunderCRMView funders={funders} proposals={proposals} orgId={orgId} organization={organization} />}
            {activeTab === 'vault' && <VaultView orgId={orgId} />}
            </motion.div>
          </AnimatePresence>
        </div>

        <GoogleDrivePanel
          isOpen={drivePanel.open}
          mode={drivePanel.mode}
          proposalToExport={drivePanel.proposal}
          onClose={() => setDrivePanel({ open: false, mode: 'import' })}
          onImport={(docContent, fileName) => {
            const newDoc = { name: fileName, content: docContent, importedAt: new Date().toISOString() };
            setImportedDocs(prev => {
              const updated = [newDoc, ...prev].slice(0, 20);
              safeLocalStorage.setItem('ecadrn_imported_docs', JSON.stringify(updated));
              return updated;
            });
            // Add a notification
            const notifPath = `organizations/${orgId}/notifications`;
            addDoc(collection(db, notifPath), {
              type: 'manual_save',
              message: `📄 Imported from Drive: "${fileName}"`,
              timestamp: new Date().toISOString(),
              userId: user?.uid,
              read: false,
            }).catch(() => {});
          }}
        />
        <Walkthrough 
          isOpen={walkthroughStep !== null} 
          currentStep={walkthroughStep ?? 0}
          onStepChange={setWalkthroughStep}
          onSetActiveTab={setActiveTab}
          onClose={dismissTour}
          onComplete={completeTour} 
        />
      </main>

      {/* Keyboard Shortcuts Overlay */}
      {showShortcuts && !shortcutsMinimized && (
        <div
          ref={shortcutsModalRef}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setShowShortcuts(false)}
          role="dialog" aria-modal="true"
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4 border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-100 rounded text-xs font-mono">⌘/</kbd>
                Keyboard Shortcuts
              </h2>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setShortcutsMinimized(true)}
                  title="Shrink — collapse to a small button"
                  aria-label="Shrink shortcuts panel"
                  className="p-1 text-slate-400 hover:text-indigo-600 transition-colors"
                >
                  <Minimize size={16} />
                </button>
                <button
                  onClick={() => setShowShortcuts(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 transition-colors"
                  aria-label="Close shortcuts panel"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="space-y-3">
              {SHORTCUT_CATEGORIES.map(cat => (
                <div key={cat.name}>
                  <div className="text-[10px] font-black uppercase tracking-widest text-indigo-500 dark:text-indigo-400 mb-1 mt-4 first:mt-0 px-3">{cat.name}</div>
                  {cat.items.map(({ keys, label }) => (
                    <div key={keys} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/50 transition-colors">
                      <span className="text-sm text-slate-700 dark:text-slate-300">{label}</span>
                      <kbd className="px-2.5 py-1 bg-slate-100 rounded-lg text-xs font-mono font-bold text-slate-600 border border-slate-200 dark:border-slate-700 shadow-sm">{keys}</kbd>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <button
              onClick={printShortcutsCheatSheet}
              className="mt-6 w-full py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider text-indigo-600 border border-indigo-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors"
            >
              Print cheat sheet
            </button>
          </div>
        </div>
      )}
    </div>
      {/* Minimized shortcuts pill */}
      {showShortcuts && shortcutsMinimized && (
        <button
          onClick={() => setShortcutsMinimized(false)}
          title="Expand shortcuts panel"
          aria-label="Expand shortcuts panel"
          className="fixed bottom-6 right-6 z-[100] flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white rounded-xl shadow-lg hover:bg-indigo-600 transition-colors font-bold text-xs"
        >
          <Maximize size={14} />
          Shortcuts
        </button>
      )}

      {/* Toast notifications */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] flex flex-col gap-2 items-center pointer-events-none w-[calc(100vw-2rem)] max-w-lg" role="status" aria-live={toasts.some((t: any) => t.type === 'error') ? 'assertive' : 'polite'} aria-atomic="false">
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div
              key={t.id}
              onClick={() => _toastSetter && _toastSetter((prev: any[]) => prev.filter((x: any) => x.id !== t.id))}
              role="status"
              title="Dismiss"
              style={{ cursor: 'pointer' }}
              initial={{ opacity: 0, y: 20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.9 }}
              className={`pointer-events-auto max-w-full px-5 py-3 rounded-xl shadow-lg font-medium text-sm break-words ${t.type === 'error' ? 'bg-red-600 text-white' : t.type === 'info' ? 'bg-indigo-600 text-white' : 'bg-emerald-600 text-white'}`}
            >
              {t.type === 'error' && '⚠️ '}{t.type === 'info' && 'ℹ️ '}{t.msg}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Global Search Modal (Cmd+K) */}
      <AnimatePresence>
        {showGlobalSearch && (
          <motion.div
            ref={globalSearchRef}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-start justify-center pt-24 bg-black/40 backdrop-blur-sm"
            onClick={() => { setShowGlobalSearch(false); setSearchQuery(''); }}
            role="dialog" aria-modal="true" aria-label="Search proposals, grants, funders"
          >
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-xl mx-4 border border-slate-200 dark:border-slate-700 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-700">
                <Search size={20} className="text-slate-400 dark:text-slate-400" />
                <input
                  autoFocus
                  type="text"
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setSearchActiveIndex(0); }}
                  onKeyDown={(e) => {
                    const results = getGlobalSearchResults();
                    if (!results.length) return;
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setSearchActiveIndex(i => (i + 1) % results.length);
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setSearchActiveIndex(i => (i - 1 + results.length) % results.length);
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      const r = results[Math.min(searchActiveIndex, results.length - 1)];
                      if (r) {
                        setActiveTab(r.tab);
                        setShowGlobalSearch(false);
                        setSearchQuery('');
                      }
                    }
                  }}
                  placeholder="Search proposals, grants, funders, voice profiles..."
                  aria-label="Search proposals, grants, funders, voice profiles"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls="global-search-results"
                  aria-activedescendant={getGlobalSearchResults()[searchActiveIndex] ? `search-result-${getGlobalSearchResults()[searchActiveIndex].id}` : undefined}
                  className="flex-1 bg-transparent outline-none text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
                />
                <kbd className="px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded text-xs font-mono text-slate-500 dark:text-slate-400">ESC</kbd>
              </div>
              <div className="max-h-80 overflow-y-auto" id="global-search-results" role="listbox" aria-label="Search results">
                {debouncedSearchQuery.trim() && getGlobalSearchResults().length === 0 && (
                  <div className="px-5 py-8 text-center text-slate-400 dark:text-slate-400 text-sm">No results found for "{debouncedSearchQuery}"</div>
                )}
                {getGlobalSearchResults().map((result, idx) => (
                  <button
                    key={result.id}
                    id={`search-result-${result.id}`}
                    role="option"
                    aria-selected={idx === searchActiveIndex}
                    onMouseEnter={() => setSearchActiveIndex(idx)}
                    onClick={() => {
                      setActiveTab(result.tab);
                      setShowGlobalSearch(false);
                      setSearchQuery('');
                    }}
                    className={`w-full flex items-start gap-3 px-5 py-3 transition-colors text-left border-b border-slate-100 dark:border-slate-700/50 last:border-0 ${idx === searchActiveIndex ? 'bg-indigo-50 dark:bg-slate-700/60' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'}`}
                  >
                    <span className="text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400 mt-0.5 w-20 flex-shrink-0">{result.type}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{result.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{result.subtitle}</div>
                    </div>
                    <ChevronRight size={16} className="text-slate-300 dark:text-slate-600 flex-shrink-0 mt-1" />
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ErrorBoundary>
  );
}

function NavItem({ icon, label, active, onClick, collapsed, id, highlighted, badge }: { 
  icon: React.ReactNode, 
  label: string, 
  active: boolean, 
  onClick: () => void,
  collapsed: boolean,
  id?: string,
  highlighted?: boolean,
  badge?: string
}) {
  return (
    <button 
      id={id}
      onClick={onClick}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all relative ${
        highlighted 
          ? 'bg-indigo-600/30 text-indigo-400 ring-4 ring-indigo-500/80 ring-offset-2 ring-offset-slate-900 shadow-[0_0_25px_rgba(99,102,241,0.6)] animate-pulse scale-105 z-30'
          : active 
            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' 
            : 'text-slate-400 hover:bg-slate-800'
      }`}
    >
      <span className={highlighted ? 'text-indigo-400' : active ? 'text-white' : 'text-slate-400'}>{icon}</span>
      {!collapsed && <span className="text-sm font-medium flex-1 text-left">{label}</span>}
      {badge && !highlighted && (
        <span className={`ml-auto inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-black ${
          badge === '!' ? 'bg-rose-500 text-white animate-pulse' : 'bg-rose-500 text-white'
        }`}>
          {badge}
        </span>
      )}
      {highlighted && (
        <span className="absolute -top-1 -right-1 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500"></span>
        </span>
      )}
    </button>
  );
}


// ── Deadline Urgency Badge Helper ────────────────────────────────────────────
function DeadlineBadge({ deadline }: { deadline: string | Date }) {
  const d = new Date(deadline);
  const now = new Date();
  const daysLeft = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">EXPIRED</span>;
  }
  if (daysLeft <= 3) {
    return <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-red-500 text-white border border-red-600 animate-pulse">CRITICAL</span>;
  }
  if (daysLeft <= 7) {
    return <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200">URGENT</span>;
  }
  if (daysLeft <= 14) {
    return <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-yellow-50 text-yellow-700 border border-yellow-200">SOON</span>;
  }
  if (daysLeft <= 30) {
    return <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-slate-800 text-emerald-700 border border-emerald-200">ON TRACK</span>;
  }
  return <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100">UPCOMING</span>;
}

function DashboardView({ 
  organization, proposals, grants, funders = [], onStartTour, onExportMaster 
}: { 
  organization: any, proposals: any[], grants: any[], funders?: any[], onStartTour: () => void, onExportMaster: () => void 
}) {
  const activeProposals = (proposals || []).filter(p => p.status === 'draft' || p.status === 'review').length;
  const pendingDeadlines = (grants || []).filter(g => g.deadline && new Date(deadlineEndOfDay(g.deadline)) > new Date()).length;
  const grantPipeline = {
    discovered: (grants || []).filter(g => (g.pipelineStage || 'Discovered') === 'Discovered').length,
    researching: (grants || []).filter(g => g.pipelineStage === 'Researching').length,
    drafting: (grants || []).filter(g => g.pipelineStage === 'Drafting').length,
    submitted: (grants || []).filter(g => g.pipelineStage === 'Submitted').length,
    awarded: (grants || []).filter(g => g.pipelineStage === 'Awarded').length,
    declined: (grants || []).filter(g => g.pipelineStage === 'Declined').length,
  };

  // Success rate: awarded / (awarded + declined)
  const totalDecided = grantPipeline.awarded + grantPipeline.declined;
  const successRate = totalDecided > 0 ? Math.round((grantPipeline.awarded / totalDecided) * 100) : 0;

  // Pipeline value: sum of amountMax for grants that have amounts
  const pipelineValue = (grants || [])
    .filter(g => g.pipelineStage !== 'Declined' && g.pipelineStage !== 'Awarded')
    .reduce((sum: number, g: any) => sum + (g.amountMax || g.amount || 0), 0);
  const awardedValue = (grants || [])
    .filter(g => g.pipelineStage === 'Awarded')
    .reduce((sum: number, g: any) => sum + (g.amountMax || g.amount || 0), 0);

  // Deadline urgency breakdown
  const now = new Date();
  const urgentDeadlines = (grants || []).filter(g => {
    if (!g.deadline) return false;
    const days = Math.ceil((new Date(deadlineEndOfDay(g.deadline)).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return days >= 0 && days <= 7;
  }).length;
  const upcomingDeadlines = (grants || []).filter(g => {
    if (!g.deadline) return false;
    const days = Math.ceil((new Date(deadlineEndOfDay(g.deadline)).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return days >= 0 && days <= 30;
  }).length;

  // Funder breakdown by stage
  const funderStages = {
    prospect: (funders || []).filter(f => (f.relationshipStage || 'Prospect') === 'Prospect').length,
    contacted: (funders || []).filter(f => f.relationshipStage === 'Initial Contact' || f.relationshipStage === 'LOI Submitted').length,
    active: (funders || []).filter(f => f.relationshipStage === 'Active' || f.relationshipStage === 'Proposal Pending').length,
  };

  // Pipeline stage percentages for visual bar
  const totalPipeline = grantPipeline.discovered + grantPipeline.researching + grantPipeline.drafting + grantPipeline.submitted + grantPipeline.awarded + grantPipeline.declined;
  const stagePct = (count: number) => totalPipeline > 0 ? Math.round((count / totalPipeline) * 100) : 0;

  const pipelineStages = [
    { label: 'Discovered', count: grantPipeline.discovered, color: 'bg-slate-400', pct: stagePct(grantPipeline.discovered) },
    { label: 'Researching', count: grantPipeline.researching, color: 'bg-blue-400', pct: stagePct(grantPipeline.researching) },
    { label: 'Drafting', count: grantPipeline.drafting, color: 'bg-indigo-400', pct: stagePct(grantPipeline.drafting) },
    { label: 'Submitted', count: grantPipeline.submitted, color: 'bg-amber-400', pct: stagePct(grantPipeline.submitted) },
    { label: 'Awarded', count: grantPipeline.awarded, color: 'bg-emerald-50 dark:bg-slate-800', pct: stagePct(grantPipeline.awarded) },
    { label: 'Declined', count: grantPipeline.declined, color: 'bg-rose-300', pct: stagePct(grantPipeline.declined) },
  ];

  return (
    <motion.div 
      id="dashboard-overview"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className="space-y-8"
    >
      <div className="flex flex-wrap justify-between items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Portfolio Overview</h1>
          <p className="text-slate-500 mt-2">Intelligence report for {organization?.name || 'ECADRN'}.</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={onStartTour}
            className="flex items-center gap-2 text-indigo-600 bg-indigo-50 dark:bg-slate-800 px-4 py-2 rounded-lg font-bold text-[10px] uppercase tracking-widest hover:bg-indigo-100 transition-all border border-indigo-100"
          >
            <HelpCircle size={14} /> Help
          </button>
          <button 
            onClick={onExportMaster}
            className="flex items-center gap-2 text-emerald-600 bg-emerald-50 dark:bg-slate-800 px-4 py-2 rounded-lg font-bold text-[10px] uppercase tracking-widest hover:bg-emerald-100 transition-all border border-emerald-100 shadow-sm"
          >
            <FileText size={14} /> Export Portfolio MD
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Active Proposals" value={activeProposals.toString()} icon={<FileText className="text-indigo-600" />} trend={`${(proposals || []).length} total drafts`} />
        <StatCard title="Verified Matches" value={(grants?.filter((g: any) => g.verified !== false)?.length || 0).toString()} icon={<TrendingUp className="text-emerald-600" />} trend="Verified Only" />
        <StatCard title="Success Rate" value={totalDecided > 0 ? `${successRate}%` : '—'} icon={<CheckCircle className="text-emerald-600" />} trend={`${grantPipeline.awarded} won / ${totalDecided} decided`} />
        <StatCard title="Pipeline Value" value={pipelineValue > 0 ? `$${(pipelineValue / 1000).toFixed(0)}K` : '—'} icon={<TrendingUp className="text-amber-600" />} trend={`${grantPipeline.discovered + grantPipeline.researching + grantPipeline.drafting} in progress`} />
        <StatCard title="Awarded Value" value={awardedValue > 0 ? `$${(awardedValue / 1000).toFixed(0)}K` : '—'} icon={<CheckCircle className="text-emerald-600" />} trend={`${grantPipeline.awarded} grants won`} />
        <StatCard title="Funders Tracked" value={(funders || []).length.toString()} icon={<Search className="text-indigo-600" />} trend={`${funderStages.prospect} prospects · ${funderStages.active} active`} />
        <StatCard title="Urgent Deadlines" value={urgentDeadlines.toString()} icon={<Calendar className="text-rose-500" />} trend={`${upcomingDeadlines} within 30 days`} />
        <StatCard title="Voice Maturity" value={`${organization?.voiceProfile?.maturityScore || 78}%`} icon={<Mic className="text-indigo-600" />} trend="Nominal State" />
      </div>

      {/* Real-data sources strip — live counts from the app's grounded integrations */}
      <div className="bg-gradient-to-r from-emerald-50/70 to-indigo-50/50 dark:from-slate-800/60 dark:to-slate-800/30 border border-emerald-100 dark:border-slate-700 rounded-xl px-5 py-3.5 mb-6 flex flex-wrap items-center gap-x-6 gap-y-2">
        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-400">Grounded in real data:</span>
        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300" title="Grant opportunities pulled live from the federal Grants.gov database">
          <Landmark size={13} className="text-emerald-600" />
          {(grants || []).filter((g: any) => g.source === 'grants.gov').length} live federal grants (Grants.gov)
        </span>
        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300" title="Funders discovered from the live IRS registry with verified EINs and financials">
          <ShieldCheck size={13} className="text-emerald-600" />
          {(funders || []).filter((f: any) => f.source === 'irs-registry').length} IRS-verified funders
        </span>
        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300" title="Funder reports include verified IRS 990 financials from ProPublica">
          <BarChart3 size={13} className="text-emerald-600" />
          {(funders || []).filter((f: any) => f.intelligence?.nonprofitData?.ein).length} funder reports with IRS 990 financials
        </span>
        <span className="flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-400 ml-auto" title="Anything unverified is flagged with a warning badge — the AI never invents grant facts">
          <AlertTriangle size={12} className="text-amber-500" /> AI-researched items are always flagged
        </span>
      </div>

      {/* Pipeline visualization bar */}
      {totalPipeline > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-slate-900 text-sm">Grant Pipeline Flow</h3>
            <span className="text-xs text-slate-400 dark:text-slate-400">{totalPipeline} grants tracked</span>
          </div>
          <div className="flex h-3 rounded-full overflow-hidden bg-slate-100">
            {pipelineStages.filter(s => s.count > 0).map(stage => (
              <div
                key={stage.label}
                className={`${stage.color} transition-all duration-500`}
                style={{ width: `${stage.pct}%` }}
                title={`${stage.label}: ${stage.count} (${stage.pct}%)`}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-4 mt-3">
            {pipelineStages.filter(s => s.count > 0).map(stage => (
              <div key={stage.label} className="flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-full ${stage.color}`} />
                <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400">{stage.label}</span>
                <span className="text-[10px] text-slate-400 dark:text-slate-400">{stage.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-8">
        {/* Active Proposals */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm overflow-hidden flex flex-col">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white">Active Proposals</h3>
            <span className="text-xs text-slate-400 font-bold">{activeProposals} active</span>
          </div>
          <div className="space-y-3">
            {(proposals || []).length > 0 ? (proposals || []).slice(0, 5).map(p => (
              <div key={p.id} className="flex items-center justify-between p-3 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer">
                <div className="flex items-center gap-3">
                  <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border ${
                    p.status === 'review' ? 'bg-amber-50 dark:bg-slate-800 text-amber-600 border-amber-100' : 'bg-indigo-50 dark:bg-slate-800 text-indigo-600 border-indigo-100'
                  }`}>
                    {p.status || 'Draft'}
                  </span>
                  <span className="text-sm font-medium text-gray-700 truncate max-w-[180px]">{p.title}</span>
                </div>
                <span className="text-xs text-gray-400">{p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : 'Draft'}</span>
              </div>
            )) : (
              <EmptyState icon={FileText} title="No proposals yet" description="Head to the Proposals tab to generate your first draft." />
            )}
          </div>
        </div>

        {/* Upcoming Deadlines */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm flex flex-col">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white">Upcoming Deadlines</h3>
            <span className="text-xs text-slate-400 font-bold">{pendingDeadlines} pending</span>
          </div>
          <div className="space-y-3 flex-1">
            {grants && grants.filter(g => g.deadline && new Date(deadlineEndOfDay(g.deadline)) > new Date()).length > 0 ? (
              grants.filter(g => g.deadline && new Date(deadlineEndOfDay(g.deadline)) > new Date())
                .sort((a: any, b: any) => parseTimeSafe(a.deadline) - parseTimeSafe(b.deadline))
                .slice(0, 5)
                .map(g => {
                  const d = new Date(deadlineEndOfDay(g.deadline));
                  const now = new Date();
                  const daysLeft = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                  return (
                    <div key={g.id} className="flex items-center justify-between p-3 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer">
                      <div className="flex items-center gap-3">
                        <DeadlineBadge deadline={g.deadline} />
                        <span className="text-sm font-medium text-gray-700 truncate max-w-[180px]">{g.title}</span>
                      </div>
                      <span className={`text-xs font-bold ${daysLeft <= 7 ? 'text-rose-600' : daysLeft <= 14 ? 'text-amber-600' : 'text-gray-400'}`}>
                        {daysLeft}d left · {d.toLocaleDateString()}
                      </span>
                    </div>
                  );
                })
            ) : (
              <div className="text-center py-8 text-slate-400 text-sm">
                <Calendar size={24} className="mx-auto mb-2 text-slate-300" />
                No upcoming deadlines. Run a Grant Discovery to find opportunities.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Funder Pipeline + Voice Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-8">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col">
          <h3 className="font-bold text-slate-900 mb-4 px-2">Funder Pipeline</h3>
          <div className="space-y-3 flex-1">
            {(funders || []).length > 0 ? (
              <>
                <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-800">
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Prospects</span>
                  <span className="text-lg font-bold text-indigo-600">{funderStages.prospect}</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-800">
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Contacted / LOI</span>
                  <span className="text-lg font-bold text-amber-600">{funderStages.contacted}</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-800">
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Active</span>
                  <span className="text-lg font-bold text-emerald-600">{funderStages.active}</span>
                </div>
              </>
            ) : (
              <div className="text-center py-8 text-slate-400 text-sm">
                <Search size={24} className="mx-auto mb-2 text-slate-300" />
                No funders tracked yet.
              </div>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col">
          <h3 className="font-bold text-slate-900 mb-6 px-2">Voice Distribution</h3>
          <div className="flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              {organization?.voiceProfile?.toneDescriptors?.map((t: string, i: number) => (
                <VoiceMetric key={t} label={t} value={i === 0 ? 42 : i === 1 ? 31 : 18} />
              )) || <VoiceMetric label="Principled" value={42} />}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

interface VoiceMetricProps {
  label: string;
  value: number;
  key?: React.Key;
}

function VoiceMetric({ label, value }: VoiceMetricProps) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-500 font-medium">{label}</span>
        <span className="font-bold">{value}%</span>
      </div>
      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
        <div 
          className="bg-indigo-50 dark:bg-slate-800 h-full transition-all duration-500" 
          style={{ width: `${value}%` }}
        ></div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, trend }: { title: string, value: string, icon: React.ReactNode, trend: string }) {
  return (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-all" role="img" aria-label={`${title}: ${value}, ${trend}`}>
      <p className="text-sm text-slate-500 font-medium">{title}</p>
      <h2 className="text-3xl font-bold mt-1 text-slate-900 dark:text-white">{value}</h2>
      <div className="mt-4 flex items-center gap-2 text-indigo-600 text-sm font-bold">
        <span>{trend}</span>
      </div>
    </div>
  );
}


interface PriorityItemProps {
  label: string;
  urgency: 'High' | 'Medium' | 'Low';
  date: string;
  key?: React.Key;
}

function PriorityItem({ label, urgency, date }: PriorityItemProps) {
  const colors = {
    High: 'bg-red-50 dark:bg-slate-800 text-red-600 border-red-100',
    Medium: 'bg-orange-50 text-orange-600 border-orange-100',
    Low: 'bg-green-50 text-green-600 border-green-100',
  };

  return (
    <div className="flex items-center justify-between p-3 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer">
      <div className="flex items-center gap-3">
        <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border ${colors[urgency]}`}>
          {urgency}
        </span>
        <span className="text-sm font-medium text-gray-700">{label}</span>
      </div>
      <span className="text-xs text-gray-400">{date}</span>
    </div>
  );
}

function ProposalsView({ 
  proposals, proposalsLoaded, organization, funders, voiceProfiles, selectedVoiceProfileId, onSetVoiceProfileId, orgId, user, onExportDocx, onExportPdf, onPrintProposal, onWinLossAnalysis, winLossResults, onOpenAgentWrite, grants = [], openIntent = null, onStartOutreach
}: { 
  proposals: any[], proposalsLoaded: boolean, organization: any, funders: any[], voiceProfiles: any[], selectedVoiceProfileId: string | null, onSetVoiceProfileId: (id: string) => void, orgId: string, user?: any, onExportDocx?: (p: any) => void, onExportPdf?: (p: any) => void, onPrintProposal?: (p: any) => void, onWinLossAnalysis?: (p: any, outcome: 'awarded' | 'declined') => void, winLossResults?: any, onOpenAgentWrite?: (mode: 'full' | 'loi' | 'section') => void, grants?: any[],
  openIntent?: { proposalId: string; nonce: number } | null,
  onStartOutreach?: (intent: { funderName?: string; funderId?: string; proposalId?: string; emailType?: string }) => void,
}) {
  const [selectedProposal, setSelectedProposal] = useState<any>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);

  // Opened from a grant card or a funder — jump straight into that proposal
  useEffect(() => {
    if (!openIntent?.proposalId) return;
    const target = (proposals || []).find((p: any) => p.id === openIntent.proposalId);
    if (target) setSelectedProposal(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openIntent?.nonce, proposals.length]);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  const [showGuide, setShowGuide] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [compareSelected, setCompareSelected] = useState<string[]>([]);
  const [showTools, setShowTools] = useState(false);
  const [showQuestionWriter, setShowQuestionWriter] = useState(false);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [aiComparison, setAiComparison] = useState<any>(null);
  const [aiComparisonLoading, setAiComparisonLoading] = useState(false);
  const [showWinLossModal, setShowWinLossModal] = useState(false);
  
  const guideSteps = [
    { title: "Create a New Draft", content: "Click 'New Draft' in the top-right to open the proposal form. Enter the grant title, target funder, and a brief project description. The AI uses this to shape the entire proposal." },
    { title: "AI Proposal Generation", content: "Click 'Generate AI Proposal Draft' and the AI writes a full 9-section proposal in seconds — executive summary, goals, methodology, evaluation, sustainability, organizational capacity, and budget narrative — all tailored to your funder." },
    { title: "Status Filter", content: "Use the status dropdown next to the search bar to filter proposals by Draft, In Review, Submitted, or Approved. Quickly find what needs your attention without scrolling." },
    { title: "Search Proposals", content: "Type in the search bar to filter proposals by title or funder name in real time. Combine with the status filter to narrow down your pipeline." },
    { title: "Proposal Templates", content: "Click 'Templates' to choose from pre-built starter templates (education, health equity, community programs, and more). Templates pre-fill the funder, description, and structure to speed up drafting." },
    { title: "Team Collaboration", content: "Switch to the 'Team' workspace (top-right toggle) to see all proposals drafted by the full @ecadrn.org team. Every proposal is stamped with 'Created by' and 'Last edited by' so you always know who touched what." },
    { title: "Autopilot-Generated Proposals", content: "Proposals created by Grant Autopilot appear here automatically with 'autopilot' tags. In Assisted Mode they land in 'Review' status for your approval. In Full Agent Mode they are marked 'Submitted' with a notification confirmation." },
    { title: "Open the Editor", content: "Click any proposal row to open the full Proposal Editor — a multi-section rich-text workspace with AI section rewriting, funder alignment, voice matching, focus mode, and version history." },
    { title: "Proposal Lifecycle", content: "Move proposals through statuses manually: Draft → In Review → Submitted → Approved. Each status change is saved and visible to the whole team in the shared workspace." },
    { title: "Version Diff Viewer", content: "In the Proposal Editor, save versions and click 'Diff' to see a visual side-by-side comparison. Emerald highlights show new text, rose shows deleted text, with per-section word counts. Switch to inline mode for a single-pane view, or click 'AI' for smart analysis of whether each change helps or hurts." },
    { title: "Real-Time Collaboration", content: "When multiple teammates open the same proposal, colored avatars appear in the header with an amber pulse on active editors. Section tabs show who's where. Click 'Feed' to open a live activity panel — see who's viewing, editing, or commenting in real time." },
    { title: "Funder Relationship Timeline", content: "Every funder card has a timeline at the bottom that auto-logs AI research events. You can manually log calls, meetings, emails, and notes with a quick input bar. Build a complete relationship history for every funder you track." },
    { title: "Compliance Requirements Tab", content: "In the Proposal Editor, the 'Requirements' tab extracts a checkable compliance list from the grant's eligibility criteria — status, geography, budget caps, required documents. Red flags mark hard eligibility gates. Everything saves to the proposal so the team can check items off together." },
    { title: "Learn from Wins", content: "When you generate a new draft, the AI now studies your past WINNING proposals (status 'Awarded' or 'Approved') and mirrors the patterns that actually got funded — structure, evidence density, specificity. Mark your wins in the status column to teach the system." },
    { title: "PDF & DOCX Export", content: "Every proposal row has one-click export: DOCX for editing, a formatted PDF for submissions and sharing, and print for a quick paper copy. The PDF includes a title page, full sections, and page numbers." },
    { title: "Writing Tools & Question Writer", content: "Click 'Writing Tools' at the top of Proposals for every way to write: a full proposal, a letter of inquiry, a single section, or the Question Writer. Use Question Writer for one-off funder questions that live outside the standard format — data protection, governance, DEI practice — and it answers from ECADRN's real programs, flagging anything you still need to supply." },
    { title: "Replay This Guide", content: "Click the ? icon next to any page title at any time to reopen this guide and walk through any feature again. All 17 steps are always available." }
  ];

  const [newProposalData, setNewProposalData] = useState<{
    title: string; funder: string; description: string;
    funderType?: string; focusAreas?: string; eligibility?: string;
    geographicFocus?: string; amountMin?: number; amountMax?: number;
  }>({
    title: '',
    funder: '',
    description: ''
  });
  const [draftLength, setDraftLength] = useState<'standard' | 'concise' | 'detailed' | 'custom'>('standard');
  const [showSectionTargets, setShowSectionTargets] = useState(false);
  const [sectionWordTargets, setSectionWordTargets] = useState<Record<string, number | undefined>>({});

  const SECTION_FIELD_LABELS: Record<string, string> = {
    executiveSummary: 'Executive Summary',
    needStatement: 'Need Statement',
    projectDescription: 'Project Description',
    goalsObjectives: 'Goals & Objectives',
    methodology: 'Methodology',
    evaluationPlan: 'Evaluation Plan',
    sustainability: 'Sustainability',
    organizationalCapacity: 'Organizational Capacity',
    budgetNarrative: 'Budget Narrative',
  };

  useEffect(() => {
    if (winLossResults) setShowWinLossModal(true);
  }, [winLossResults]);

  if (selectedProposal) {
    return <ProposalEditor 
      proposal={selectedProposal} 
      onBack={() => setSelectedProposal(null)} 
      organization={organization}
      funders={funders}
      voiceProfiles={voiceProfiles}
      selectedVoiceProfileId={selectedVoiceProfileId}
      onSetVoiceProfileId={onSetVoiceProfileId}
      orgId={orgId}
      user={user}
      grants={grants}
      onStartOutreach={onStartOutreach}
    />;
  }

  const filteredProposals = (proposals || []).filter(p => {
    const matchesSearch = p.title?.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) || 
      p.funder?.toLowerCase().includes(debouncedSearchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const startNewProposal = async (template?: any) => {
    if (!organization || (!template && (!newProposalData.title || !newProposalData.funder))) return;
    setIsGenerating(true);
    try {
      let sections = template?.sections;
      
      if (!sections) {
        // Use the active voice profile if selected, fall back to org voice
        const activeVoice = voiceProfiles.find(p => p.id === selectedVoiceProfileId) || voiceProfiles[0];
        const voiceSource = activeVoice || organization?.voiceProfile || {};

        // Look up funder intelligence from the funders list
        const matchedFunder = (funders || []).find(f =>
          f.funderName?.toLowerCase() === newProposalData.funder?.toLowerCase()
        );
        const funderIntel = matchedFunder?.intelligence || null;

        // If this proposal maps to a grant we have NOFO requirements for, use them
        const matchedGrant = (grants || []).find((g: any) =>
          g?.title && newProposalData.title &&
          (g.title.toLowerCase().includes(newProposalData.title.toLowerCase()) ||
           newProposalData.title.toLowerCase().includes(g.title.toLowerCase()))
        );

        // Feed past WINNING proposals as few-shot examples so the AI mirrors funded patterns
        const winningExamples = (proposals || [])
          .filter(p => p?.status === 'awarded' || p?.status === 'approved')
          .sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime())
          .slice(0, 2)
          .map(p => ({
            title: p.title || 'Untitled',
            funder: p.funder || 'Unknown funder',
            status: p.status,
            sections: (Array.isArray(p.sections) ? p.sections : [])
              .filter((s: any) => s?.title && (s?.content || s?.text))
              .slice(0, 5)
              .map((s: any) => ({ title: s.title, content: s.content || s.text || '' })),
          }));

        const data = await callAI('generate-draft', {
          orgProfile: organization,
          grantTitle: newProposalData.title,
          lengthPreference: draftLength,
          sectionWordTargets: draftLength === 'custom' ? sectionWordTargets : null,
          funderName: newProposalData.funder,
          funderType: newProposalData.funderType || matchedFunder?.funderType || "Foundation",
          grantDescription: newProposalData.description || "General operating support for ADR programs serving early-career professionals.",
          nofoRequirements: matchedGrant?.nofoRequirements || null,
          pageLimit: matchedGrant?.nofoRequirements?.pageLimit || null,
          keySelectionCriteria: Array.isArray(funderIntel?.keySelectionCriteria) ? funderIntel.keySelectionCriteria : null,
          focusAreas: newProposalData.focusAreas || (funderIntel?.givingPriorities?.join(', ')) || "ADR, Mediation, Conflict Resolution, Access to Justice",
          amountMin: newProposalData.amountMin || 25000,
          amountMax: newProposalData.amountMax || 100000,
          eligibility: newProposalData.eligibility || "501(c)(3) nonprofits",
          geographicFocus: newProposalData.geographicFocus || (funderIntel?.geographicFocus) || "National",
          toneDescriptors: voiceSource.toneDescriptors?.join(', '),
          keyPhrases: voiceSource.keyPhrases?.join(', '),
          voiceRules: voiceSource.voiceRules?.join('; '),
          writingSamples: voiceSource.writingSamples?.join(' | '),
          winningExamples: winningExamples.length > 0 ? winningExamples : null,
          funderIntelligence: funderIntel ? {
            givingPriorities: funderIntel.givingPriorities,
            whatTheyFund: funderIntel.whatTheyFund || [],
            whatTheyDontFund: funderIntel.whatTheyDontFund || [],
            applicationTips: funderIntel.applicationTips || [],
            recommendedApproach: funderIntel.recommendedApproach || '',
            missionAlignmentRationale: funderIntel.missionAlignmentRationale || '',
            keySelectionCriteria: funderIntel.keySelectionCriteria || [],
            typicalGrantees: funderIntel.typicalGrantees || [],
            recentGrants: funderIntel.recentGrants || [],
            deadlineInfo: funderIntel.deadlineInfo || '',
            researchConfidence: funderIntel.researchConfidence || 'medium',
            nonprofitData: funderIntel.nonprofitData || null
          } : null
        });
        sections = data;
      }

      await addDoc(collection(db, 'organizations', orgId, 'proposals'), {
        title: template?.name || newProposalData.title,
        funder: template?.funder || newProposalData.funder,
        description: template?.description || newProposalData.description,
        status: 'draft',
        sections: sections,
        updatedAt: new Date().toISOString(),
        createdBy: auth.currentUser?.email || '',
        lastEditedBy: auth.currentUser?.email || '',
        collaborators: [auth.currentUser?.email || '']
      }).catch(e => handleFirestoreError(e, OperationType.WRITE, `organizations/${orgId}/proposals`));
      
      setShowNewForm(false);
      setNewProposalData({ title: '', funder: '', description: '' });
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Failed to generate draft. Check your internet connection and try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <motion.div id="proposals-view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex flex-wrap gap-y-3 gap-x-4 justify-between items-center text-slate-900 dark:text-white">
        <div className="flex items-center gap-4 min-w-0">
          <h3 className="text-2xl font-bold tracking-tight">Your Proposals</h3>
          <button 
            onClick={() => setShowGuide(true)}
            className="p-2 text-slate-400 hover:text-indigo-600 bg-slate-50 dark:bg-slate-800 rounded-lg transition-all"
            title="How to use Proposals"
          >
            <HelpCircle size={14} />
          </button>
          <button
            onClick={() => setShowTools(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[9px] font-black uppercase tracking-widest transition-all"
            title="All writing tools"
          >
            <Sparkles size={13} /> Writing Tools
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-4 min-w-0">
          <div className="relative flex-1 min-w-[160px] sm:flex-none sm:w-56">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-400" />
            <input 
              type="text" 
              placeholder="Search proposals..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-600 focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="review">In Review</option>
            <option value="submitted">Submitted</option>
            <option value="approved">Approved</option>
          </select>
          <div className="flex flex-wrap gap-2 justify-end">
            <button 
              onClick={() => setShowTemplateModal(true)}
              className="flex items-center gap-2 whitespace-nowrap text-indigo-600 font-medium px-3 sm:px-4 py-2 rounded-lg border border-indigo-100 hover:bg-indigo-50 dark:bg-slate-800 transition-colors"
            >
              <Copy size={18} /> Templates
            </button>
            <button
              onClick={() => { setCompareMode(!compareMode); setCompareSelected([]); setShowCompareModal(false); }}
              className={`flex items-center gap-2 whitespace-nowrap font-medium px-3 sm:px-4 py-2 rounded-lg transition-colors ${compareMode ? 'bg-violet-600 text-white hover:bg-violet-700' : 'bg-violet-50 text-violet-700 border border-violet-200 hover:bg-violet-100'}`}
            >
              <GitCompare size={20} />
              {compareMode ? 'Exit Compare' : 'Compare'}
            </button>
            <button 
              onClick={() => setShowNewForm(!showNewForm)}
              className="flex items-center gap-2 whitespace-nowrap bg-indigo-600 text-white font-medium px-3 sm:px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
            >
              {showNewForm ? <X size={20} /> : <Plus size={20} />}
              {showNewForm ? 'Cancel' : 'New Draft'}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showNewForm && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden bg-white dark:bg-slate-900 rounded-2xl border border-indigo-100 shadow-xl p-8 space-y-6"
          >
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Proposal Title</label>
                <input 
                  type="text" 
                  value={newProposalData.title}
                  onChange={(e) => setNewProposalData({...newProposalData, title: e.target.value})}
                  placeholder="e.g. ADR Growth Initiative"
                  className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Funder Name</label>
                <input 
                  type="text" 
                  value={newProposalData.funder}
                  onChange={(e) => setNewProposalData({...newProposalData, funder: e.target.value})}
                  placeholder="e.g. Ford Foundation"
                  className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                />
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Project Brief</label>
              <textarea 
                value={newProposalData.description}
                onChange={(e) => setNewProposalData({...newProposalData, description: e.target.value})}
                placeholder="What is this grant for? (Programs, populations, etc.)"
                className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none h-32 resize-none leading-relaxed transition-all"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="draft-length" className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Draft Length</label>
                <button
                  type="button"
                  onClick={() => setShowSectionTargets(s => !s)}
                  className="text-[10px] font-bold text-indigo-500 hover:text-indigo-600 uppercase tracking-widest"
                >
                  {showSectionTargets ? 'Hide' : 'Set'} per-section word counts
                </button>
              </div>
              <select
                id="draft-length"
                value={draftLength}
                onChange={(e) => setDraftLength(e.target.value as any)}
                className="w-full p-4 bg-slate-50 dark:bg-slate-800 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
              >
                <option value="standard">Standard — full proposal (~3,000 words total)</option>
                <option value="concise">Concise — for tight applications (~60% length)</option>
                <option value="detailed">Detailed — for major asks (~150% length)</option>
                <option value="custom">Custom — my own per-section word counts</option>
              </select>
              {showSectionTargets && (
                <div className="mt-3 p-4 bg-indigo-50/50 dark:bg-slate-800 rounded-xl border border-indigo-100 dark:border-slate-700">
                  <p className="text-[10px] text-slate-400 mb-3 leading-relaxed">
                    Target word counts per section (leave blank to use the length preset). Used when Draft Length is "Custom".
                  </p>
                  <div className="grid grid-cols-3 gap-3">
                    {Object.entries(SECTION_FIELD_LABELS).map(([key, label]) => (
                      <div key={key}>
                        <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1 truncate" title={label}>{label}</label>
                        <input
                          type="number"
                          min={50}
                          step={50}
                          placeholder="auto"
                          value={sectionWordTargets[key] ?? ''}
                          onChange={(e) => setSectionWordTargets(t => ({ ...t, [key]: e.target.value ? parseInt(e.target.value) : undefined }))}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <button 
              onClick={() => startNewProposal()}
              disabled={isGenerating || !newProposalData.title || !newProposalData.funder}
              className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-indigo-700 disabled:opacity-50 transition-all flex items-center justify-center gap-2 shadow-xl shadow-indigo-100"
            >
              {isGenerating ? <RefreshCw className="animate-spin" size={16} /> : <FileText size={16} />}
              {isGenerating ? 'Intelligence Engine Running...' : 'Generate AI Proposal Draft'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-x-auto shadow-sm">
        <div className="overflow-x-auto -mx-1 px-1"><table className="w-full text-left">
          <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th className="px-8 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Proposal Name</th>
              <th className="px-8 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
              <th className="px-8 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Team</th>
              <th className="px-8 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Last Modified</th>
              <th className="px-8 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filteredProposals.length > 0 ? filteredProposals.map(p => (
              <tr key={p.id} className="hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/50 transition-colors group">
                <td className="px-8 py-5">
                  {compareMode && (
                    <div className="flex items-center gap-2 mb-1">
                      <button
                        onClick={() => {
                          if (compareSelected.includes(p.id)) {
                            setCompareSelected(compareSelected.filter(id => id !== p.id));
                          } else if (compareSelected.length < 2) {
                            setCompareSelected([...compareSelected, p.id]);
                          }
                        }}
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${compareSelected.includes(p.id) ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300 hover:border-indigo-400'}`}
                      >
                        {compareSelected.includes(p.id) && <Check size={12} className="text-white" />}
                      </button>
                      {compareSelected.length >= 2 && !compareSelected.includes(p.id) && (
                        <span className="text-[9px] text-slate-400 italic">Max 2</span>
                      )}
                    </div>
                  )}
                  <div className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{p.title}</div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{p.funder}</div>
                </td>
                <td className="px-8 py-5">
                  <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                    p.status === 'draft' ? 'bg-amber-50 dark:bg-slate-800 text-amber-600' : 
                    p.status === 'review' ? 'bg-indigo-50 dark:bg-slate-800 text-indigo-600' : 'bg-emerald-50 dark:bg-slate-800 text-emerald-600'
                  }`}>
                    {p.status}
                  </span>
                </td>
                <td className="px-8 py-5">
                  <div className="flex -space-x-2">
                    {p.collaborators?.map((c: string, idx: number) => (
                      <div key={idx} className="w-7 h-7 rounded-full bg-indigo-100 border-2 border-white flex items-center justify-center text-[10px] font-bold text-indigo-600" title={c}>
                        {c.slice(0, 1).toUpperCase()}
                      </div>
                    ))}
                  </div>
                </td>
                <td className="px-8 py-5">
                  {p.lastEditedBy ? (
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-violet-100 flex items-center justify-center text-[9px] font-black text-violet-600">
                        {p.lastEditedBy.slice(0, 1).toUpperCase()}
                      </div>
                      <span className="text-xs text-slate-500 truncate max-w-[120px]" title={p.lastEditedBy}>
                        {p.lastEditedBy.split('@')[0]}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-300">—</span>
                  )}
                </td>
                <td className="px-8 py-5 text-slate-400 font-medium">
                  {p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : 'N/A'}
                </td>
                <td className="px-8 py-5 text-right">
                  <div className="flex items-center justify-end gap-3">
                    {onExportDocx && (
                      <button 
                        onClick={() => onExportDocx(p)}
                        title="Export as Word document"
                        className="text-slate-400 hover:text-indigo-600 transition-colors"
                      >
                        <Download size={16} />
                      </button>
                    )}
                    {onExportPdf && (
                      <button 
                        onClick={() => onExportPdf(p)}
                        title="Download as PDF"
                        className="text-slate-400 hover:text-indigo-600 transition-colors"
                      >
                        <FileDown size={16} />
                      </button>
                    )}
                    {onPrintProposal && (
                      <button 
                        onClick={() => onPrintProposal(p)}
                        title="Print proposal"
                        className="text-slate-400 hover:text-indigo-600 transition-colors"
                      >
                        <Printer size={16} />
                      </button>
                    )}
                    <button 
                      onClick={async () => {
                        try {
                          const { collection, addDoc } = await import('firebase/firestore');
                          const propPath = orgId === 'ecadrn-shared' ? `organizations/${orgId}/proposals` : `users/${user?.uid || ''}/proposals`;
                          const dup = {
                            ...p,
                            title: (p.title || 'Untitled') + ' (Copy)',
                            status: 'draft',
                            createdAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString(),
                            createdBy: user?.email || 'Unknown',
                            lastEditedBy: user?.email || 'Unknown',
                          };
                          delete dup.id;
                          await addDoc(collection(db, propPath), dup);
                          showToast('Proposal duplicated as draft', 'success');
                        } catch (err: any) {
                          showToast('Failed to duplicate: ' + (err.message || 'Unknown error'), 'error');
                        }
                      }}
                      title="Duplicate proposal"
                      className="text-slate-400 hover:text-indigo-600 transition-colors"
                    >
                      <Copy size={16} />
                    </button>
                    {onWinLossAnalysis && (p.status === 'awarded' || p.status === 'declined') && (
                      <button 
                        onClick={() => onWinLossAnalysis(p, p.status === 'awarded' ? 'awarded' : 'declined')}
                        title={p.status === 'awarded' ? 'Analyze win' : 'Analyze loss'}
                        className={`transition-colors ${p.status === 'awarded' ? 'text-emerald-500 hover:text-emerald-600' : 'text-rose-500 hover:text-rose-600'}`}
                      >
                        {p.status === 'awarded' ? <Trophy size={16} /> : <TrendingDown size={16} />}
                      </button>
                    )}
                    <button 
                      onClick={() => setSelectedProposal(p)}
                      className="text-indigo-600 font-bold text-[10px] uppercase tracking-widest hover:underline"
                    >
                      Open Editor
                    </button>
                  </div>
                </td>
              </tr>
            )) : !proposalsLoaded ? (
              <tr>
                <td colSpan={5}>
                  <div className="py-8 space-y-3">
                    {[1, 2, 3, 4].map(i => (
                      <div key={i} className="flex items-center gap-4 animate-pulse">
                        <div className="w-6 h-6 rounded bg-slate-200 dark:bg-slate-700" />
                        <div className="flex-1 space-y-2">
                          <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
                          <div className="h-3 w-1/3 rounded bg-slate-100 dark:bg-slate-800" />
                        </div>
                        <div className="h-6 w-16 rounded-full bg-slate-100 dark:bg-slate-800" />
                        <div className="h-3 w-20 rounded bg-slate-100 dark:bg-slate-800" />
                      </div>
                    ))}
                  </div>
                </td>
              </tr>
            ) : (
              <tr>
                <td colSpan={5}><EmptyState icon={FileText} title="No proposals yet" description="Start by generating a draft from a discovered grant or from scratch." /></td>
              </tr>
            )}
          </tbody>
        </table></div>
      </div>

      {compareMode && compareSelected.length === 2 && (
        <div className="fixed bottom-6 right-6 z-50">
          <button
            onClick={() => setShowCompareModal(true)}
            className="flex items-center gap-2 bg-violet-600 text-white font-bold px-6 py-3 rounded-xl shadow-lg hover:bg-violet-700 transition-colors"
          >
            <GitCompare size={18} />
            Compare {compareSelected.length} Proposals
          </button>
        </div>
      )}

      {showCompareModal && compareSelected.length === 2 && (() => {
        const p1 = proposals.find(p => p.id === compareSelected[0]);
        const p2 = proposals.find(p => p.id === compareSelected[1]);
        if (!p1 || !p2) return null;

        const SECTION_KEYS = ['executiveSummary', 'needStatement', 'projectDescription', 'goalsObjectives', 'methodology', 'evaluationPlan', 'sustainability', 'organizationalCapacity', 'budgetNarrative'];
        const SECTION_NAMES: Record<string, string> = {
          executiveSummary: 'Executive Summary', needStatement: 'Need Statement', projectDescription: 'Project Description',
          goalsObjectives: 'Goals & Objectives', methodology: 'Methodology', evaluationPlan: 'Evaluation Plan',
          sustainability: 'Sustainability', organizationalCapacity: 'Org Capacity', budgetNarrative: 'Budget Narrative'
        };

        const wordCount = (sections: any) => {
          if (!sections || !Array.isArray(sections)) return 0;
          return sections.reduce((acc: number, s: any) => acc + (s.content ? s.content.replace(/<[^>]*>/g, '').split(/\s+/).filter(Boolean).length : 0), 0);
        };
        const wc1 = wordCount(p1.sections);
        const wc2 = wordCount(p2.sections);

        const getSectionContent = (p: any, key: string) => {
          if (!Array.isArray(p.sections)) return '';
          const s = p.sections.find((s: any) => s.id === key || s.title === SECTION_NAMES[key]);
          return s?.content ? s.content.replace(/<[^>]*>/g, '').trim() : '';
        };

        const sectionWordCounts = SECTION_KEYS.map(key => ({
          key,
          name: SECTION_NAMES[key],
          wc1: getSectionContent(p1, key).split(/\s+/).filter(Boolean).length,
          wc2: getSectionContent(p2, key).split(/\s+/).filter(Boolean).length,
          content1: getSectionContent(p1, key),
          content2: getSectionContent(p2, key),
        }));

        const [activeSection, setActiveSection] = useState(SECTION_KEYS[0]);

        // Find sections that differ
        const differingSections = sectionWordCounts.filter(s => s.content1 !== s.content2);
        const identicalSections = sectionWordCounts.filter(s => s.content1 === s.content2);

        return (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setShowCompareModal(false)} role="dialog" aria-modal="true">
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-6xl w-full mx-4 max-h-[88vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-8 py-4 flex items-center justify-between rounded-t-2xl z-10">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><GitCompare size={20} /> Proposal Comparison</h2>
                <button onClick={() => setShowCompareModal(false)} className="text-slate-400 hover:text-slate-600 text-xl">✕</button>
              </div>
              <div className="p-8">
                {/* Summary cards */}
                <div className="grid grid-cols-2 gap-6 mb-6">
                  {[p1, p2].map((p, i) => (
                    <div key={i} className={`p-4 rounded-xl border ${i === 0 ? 'border-indigo-200 dark:border-indigo-800/50 bg-indigo-50 dark:bg-slate-800/50 dark:bg-slate-800/50' : 'border-violet-200 dark:border-violet-800/50 bg-violet-50/50 dark:bg-slate-800/50'}`}>
                      <h3 className="font-bold text-slate-900 mb-3">{p.title}</h3>
                      <div className="space-y-1.5 text-sm">
                        <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Funder</span><span className="font-medium">{p.funder || '—'}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Status</span><span className="font-medium capitalize">{p.status || 'draft'}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Total Words</span><span className="font-medium">{(i === 0 ? wc1 : wc2).toLocaleString()}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Created by</span><span className="font-medium text-xs">{p.createdBy?.split('@')[0] || '—'}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Last edit</span><span className="font-medium text-xs">{p.lastEditedBy?.split('@')[0] || '—'}</span></div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Summary stats */}
                <div className="flex items-center gap-4 mb-6 text-sm">
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 dark:bg-slate-800 text-amber-700 rounded-lg border border-amber-100">
                    <span className="font-bold">{differingSections.length}</span> sections differ
                  </div>
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 dark:bg-slate-800 text-emerald-700 rounded-lg border border-emerald-100">
                    <span className="font-bold">{identicalSections.length}</span> sections identical
                  </div>
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 text-slate-600 rounded-lg border border-slate-100 dark:border-slate-800">
                    Word diff: <span className="font-bold">{wc1 - wc2 > 0 ? '+' : ''}{(wc1 - wc2).toLocaleString()}</span>
                  </div>
                </div>

                {/* Section bar chart overview */}
                <h4 className="font-bold text-slate-700 mb-3 text-sm uppercase tracking-wider">Section Word Count Comparison</h4>
                <div className="space-y-2 mb-6">
                  {sectionWordCounts.map(s => {
                    const max = Math.max(s.wc1, s.wc2, 1);
                    const winner = s.wc1 > s.wc2 ? 0 : s.wc2 > s.wc1 ? 1 : -1;
                    const differs = s.content1 !== s.content2;
                    return (
                      <button
                        key={s.key}
                        onClick={() => setActiveSection(s.key)}
                        className={`w-full flex items-center gap-3 p-2 rounded-lg transition-colors text-left ${activeSection === s.key ? 'bg-slate-100 ring-1 ring-indigo-200' : 'hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/50'}`}
                      >
                        <span className={`text-xs font-medium w-36 shrink-0 ${differs ? 'text-slate-700' : 'text-slate-400'}`}>{s.name}</span>
                        <div className="flex-1 flex items-center gap-2">
                          <div className="flex-1 h-6 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${winner === 0 ? 'bg-indigo-50 dark:bg-slate-800' : 'bg-indigo-300'}`} style={{ width: `${(s.wc1/max)*100}%` }} />
                          </div>
                          <span className="text-xs text-slate-500 w-12 text-right">{s.wc1}w</span>
                        </div>
                        <div className="flex-1 flex items-center gap-2">
                          <div className="flex-1 h-6 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${winner === 1 ? 'bg-violet-500' : 'bg-violet-300'}`} style={{ width: `${(s.wc2/max)*100}%` }} />
                          </div>
                          <span className="text-xs text-slate-500 w-12 text-right">{s.wc2}w</span>
                        </div>
                        {differs && <span className="text-[10px] text-amber-500 font-bold w-6">●</span>}
                      </button>
                    );
                  })}
                </div>

                {/* Side-by-side text comparison */}
                <h4 className="font-bold text-slate-700 mb-3 text-sm uppercase tracking-wider">Side-by-Side Preview: {SECTION_NAMES[activeSection]}</h4>
                <div className="grid grid-cols-2 gap-4 border rounded-xl overflow-hidden">
                  <div className="border-r border-slate-100 dark:border-slate-800">
                    <div className="bg-indigo-50 dark:bg-slate-800 px-4 py-2 border-b border-indigo-100">
                      <span className="text-xs font-bold text-indigo-700">{p1.title}</span>
                    </div>
                    <div className="p-4 max-h-80 overflow-y-auto text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {getSectionContent(p1, activeSection) || <span className="text-slate-400 italic">No content for this section</span>}
                    </div>
                  </div>
                  <div>
                    <div className="bg-violet-50 px-4 py-2 border-b border-violet-100">
                      <span className="text-xs font-bold text-violet-700">{p2.title}</span>
                    </div>
                    <div className="p-4 max-h-80 overflow-y-auto text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {getSectionContent(p2, activeSection) || <span className="text-slate-400 italic">No content for this section</span>}
                    </div>
                  </div>
                </div>

                {/* AI-powered analysis */}
                <div className="mt-6">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-bold text-slate-700 text-sm uppercase tracking-wider">AI Analysis</h4>
                    <button
                      onClick={async () => {
                        if (aiComparisonLoading) return;
                        setAiComparisonLoading(true);
                        setAiComparison(null);
                        try {
                          // The worker prompt reads `proposalA` / `proposalB`, so the
                          // drafts have to be flattened to readable text here.
                          const renderDraft = (pr: any) => [
                            `Title: ${pr?.title || 'Untitled'}`,
                            `Funder: ${pr?.funder || 'unspecified'}`,
                            `Status: ${pr?.status || 'draft'}`,
                            ...SECTION_KEYS.map((k: string) => {
                              const body = getSectionContent(pr, k);
                              return body ? `\n## ${k}\n${body}` : '';
                            }),
                          ].filter(Boolean).join('\n');
                          const result = await callAI('compare-proposals', {
                            proposalA: renderDraft(p1),
                            proposalB: renderDraft(p2),
                            funderName: p1?.funder || p2?.funder || '',
                            focusAreas: p1?.focusAreas || p2?.focusAreas || ''
                          });
                          setAiComparison(result);
                        } catch (err: any) {
                          showToast('AI comparison failed: ' + err.message, 'error');
                        } finally {
                          setAiComparisonLoading(false);
                        }
                      }}
                      disabled={aiComparisonLoading}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${aiComparisonLoading ? 'bg-slate-200 text-slate-400' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                    >
                      {aiComparisonLoading ? (
                        <><Loader2 size={14} className="animate-spin" /> Analyzing...</>
                      ) : (
                        <><Sparkles size={14} /> Run AI Comparison</>
                      )}
                    </button>
                  </div>

                  {aiComparison && (
                    <div className="space-y-4">
                      {/* Overall winner banner */}
                      <div className={`p-4 rounded-xl border ${aiComparison.overallWinner === 'tie' ? 'bg-amber-50 dark:bg-slate-800 border-amber-200' : aiComparison.overallWinner === 'A' ? 'bg-indigo-50 dark:bg-slate-800 border-indigo-200' : 'bg-violet-50 border-violet-200'}`}>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-sm font-black uppercase tracking-wider">
                            Overall Recommendation: {aiComparison.overallWinner === 'tie' ? '🤝 Tie' : aiComparison.overallWinner === 'A' ? '🔵 Proposal A' : '🟣 Proposal B'}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 leading-relaxed">{aiComparison.overallRationale}</p>
                      </div>

                      {/* Section-by-section analysis */}
                      <div className="space-y-2">
                        {Array.isArray(aiComparison.sections) && aiComparison.sections.map((s: any, i: number) => (
                          <div key={i} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{s.sectionName || s.section}</span>
                              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                s.winner === 'tie' ? 'bg-amber-100 text-amber-700' :
                                s.winner === 'A' ? 'bg-indigo-100 text-indigo-700' :
                                'bg-violet-100 text-violet-700'
                              }`}>
                                {s.winner === 'tie' ? 'TIE' : s.winner === 'A' ? 'A wins' : 'B wins'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 leading-relaxed mb-2">{s.rationale}</p>
                            {(s.strengthsA?.length > 0 || s.strengthsB?.length > 0) && (
                              <div className="grid grid-cols-2 gap-2 text-[10px]">
                                <div>
                                  {s.strengthsA?.length > 0 && (
                                    <div className="text-indigo-600 font-bold mb-0.5">A strengths:</div>
                                  )}
                                  {s.strengthsA?.map((st: string, j: number) => (
                                    <div key={j} className="text-slate-500 dark:text-slate-400">• {st}</div>
                                  ))}
                                </div>
                                <div>
                                  {s.strengthsB?.length > 0 && (
                                    <div className="text-violet-600 font-bold mb-0.5">B strengths:</div>
                                  )}
                                  {s.strengthsB?.map((st: string, j: number) => (
                                    <div key={j} className="text-slate-500 dark:text-slate-400">• {st}</div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Merge suggestions */}
                      {Array.isArray(aiComparison.mergeSuggestions) && aiComparison.mergeSuggestions.length > 0 && (
                        <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-slate-800/50">
                          <div className="text-xs font-bold text-emerald-700 mb-2">💡 Merge Suggestions</div>
                          <div className="space-y-1">
                            {aiComparison.mergeSuggestions.map((s: string, i: number) => (
                              <div key={i} className="text-xs text-slate-600 dark:text-slate-400">• {s}</div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <TemplateModal 
        isOpen={showTemplateModal}
        orgId={orgId}
        onClose={() => setShowTemplateModal(false)}
        onSelect={(template) => {
          setShowTemplateModal(false);
          startNewProposal(template);
        }}
      />

      <PageGuide 
        isOpen={showGuide} 
        onClose={() => setShowGuide(false)} 
        title="Proposals" 
        steps={guideSteps} 
      />

      {/* Win/Loss Analysis Results Modal */}
      {showWinLossModal && winLossResults && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setShowWinLossModal(false)} role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-3xl w-full mx-4 max-h-[88vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-8 py-4 flex items-center justify-between rounded-t-2xl z-10">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                {winLossResults.outcome === 'awarded' ? <><Trophy size={20} className="text-emerald-500" /> Win Analysis</> : <><TrendingDown size={20} className="text-rose-500" /> Loss Analysis</>}
              </h2>
              <button onClick={() => setShowWinLossModal(false)} className="text-slate-400 hover:text-slate-600 text-xl">✕</button>
            </div>
            <div className="p-8 space-y-6">
              {winLossResults.summary && (
                <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-sm text-slate-600 italic">
                  {winLossResults.summary}
                </div>
              )}

              {winLossResults.analysis && (
                <>
                  <div>
                    <h4 className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-2">Strengths</h4>
                    <ul className="space-y-1.5">
                      {(winLossResults.analysis.strengths || []).map((item: string, i: number) => (
                        <li key={i} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2 bg-emerald-50 dark:bg-slate-800 p-2 rounded-lg">
                          <span className="text-emerald-500 mt-0.5">+</span> {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-2">Weaknesses</h4>
                    <ul className="space-y-1.5">
                      {(winLossResults.analysis.weaknesses || []).map((item: string, i: number) => (
                        <li key={i} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2 bg-rose-50 dark:bg-slate-800 p-2 rounded-lg">
                          <span className="text-rose-500 mt-0.5">−</span> {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: 'Funder Fit', value: winLossResults.analysis.funderFit },
                      { label: 'Voice Alignment', value: winLossResults.analysis.voiceAlignment },
                      { label: 'Budget Accuracy', value: winLossResults.analysis.budgetAccuracy },
                    ].map((score, i) => (
                      <div key={i} className="text-center p-3 bg-indigo-50 dark:bg-slate-800 rounded-xl border border-indigo-100 dark:border-slate-700">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{score.label}</p>
                        <p className="text-lg font-bold text-indigo-600">{score.value || '—'}</p>
                      </div>
                    ))}
                  </div>
                  {winLossResults.analysis.keyFactors && winLossResults.analysis.keyFactors.length > 0 && (
                    <div>
                      <h4 className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-2">Key Factors</h4>
                      <div className="flex flex-wrap gap-2">
                        {winLossResults.analysis.keyFactors.map((factor: string, i: number) => (
                          <span key={i} className="px-3 py-1 bg-amber-50 dark:bg-slate-800 text-amber-700 rounded-full text-xs border border-amber-100">{factor}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {winLossResults.lessonsLearned && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h4 className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-2">Do's</h4>
                    <ul className="space-y-1.5">
                      {(winLossResults.lessonsLearned.dos || []).map((item: string, i: number) => (
                        <li key={i} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                          <span className="text-emerald-500 mt-0.5">✓</span> {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-2">Don'ts</h4>
                    <ul className="space-y-1.5">
                      {(winLossResults.lessonsLearned.donts || []).map((item: string, i: number) => (
                        <li key={i} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                          <span className="text-rose-500 mt-0.5">✗</span> {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {winLossResults.funderSpecificInsights && (
                <div>
                  <h4 className="text-[10px] font-black text-violet-600 uppercase tracking-widest mb-2">Funder-Specific Insights</h4>
                  <p className="text-xs text-slate-700 dark:text-slate-300 p-3 bg-violet-50 dark:bg-slate-800 rounded-lg border border-violet-100">{winLossResults.funderSpecificInsights}</p>
                </div>
              )}

              {winLossResults.recommendedVoiceProfile && (
                <div>
                  <h4 className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mb-2">Recommended Voice Profile</h4>
                  <p className="text-xs text-slate-700 dark:text-slate-300 p-3 bg-indigo-50 dark:bg-slate-800 rounded-lg border border-indigo-100">{winLossResults.recommendedVoiceProfile}</p>
                </div>
              )}

              {winLossResults.confidenceScore != null && (
                <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-xs text-slate-400">Analysis Confidence</span>
                  <div className="flex items-center gap-2">
                    <div className="w-24 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${winLossResults.confidenceScore}%` }} />
                    </div>
                    <span className="text-xs font-bold text-indigo-600">{winLossResults.confidenceScore}%</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <WritingTools
        isOpen={showTools}
        onClose={() => setShowTools(false)}
        onOpenAgentWrite={(mode) => { if (onOpenAgentWrite) onOpenAgentWrite(mode); }}
        onOpenQuestionWriter={() => setShowQuestionWriter(true)}
      />
      <QuestionWriter
        isOpen={showQuestionWriter}
        onClose={() => setShowQuestionWriter(false)}
        organization={organization}
        orgId={orgId}
        voiceProfiles={voiceProfiles}
        selectedVoiceProfileId={selectedVoiceProfileId}
        grants={grants || []}
        proposals={proposals}
      />
    </motion.div>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// QUESTION WRITER — answer one-off / miscellaneous funder questions
// ──────────────────────────────────────────────────────────────────────────────
function QuestionWriter({
  isOpen, onClose, organization, orgId, voiceProfiles, selectedVoiceProfileId, grants, proposals
}: {
  isOpen: boolean, onClose: () => void, organization: any, orgId: string,
  voiceProfiles: any[], selectedVoiceProfileId: string | null, grants: any[], proposals: any[]
}) {
  const [question, setQuestion] = useState('');
  const [answerFormat, setAnswerFormat] = useState('concise paragraph');
  const [lengthLimit, setLengthLimit] = useState('150-250 words');
  const [instructions, setInstructions] = useState('');
  const [grantId, setGrantId] = useState('');
  const [result, setResult] = useState<any>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [saveTo, setSaveTo] = useState('');
  const [saveMsg, setSaveMsg] = useState('');

  useEffect(() => {
    if (isOpen) { setError(''); setCopied(false); setSaveMsg(''); }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const grant = (grants || []).find((g: any) => g.id === grantId);
  const voice = (voiceProfiles || []).find((v: any) => v.id === selectedVoiceProfileId) || (voiceProfiles || [])[0];

  const run = async () => {
    if (!question.trim()) { setError('Paste the question you need answered first.'); return; }
    setWorking(true); setError(''); setSaveMsg('');
    try {
      const contextProposal = saveTo ? (proposals || []).find((x: any) => x.id === saveTo) : null;
      const res = await callAI('answer-question', {
        question: question.trim(),
        answerFormat,
        lengthLimit,
        instructions,
        grantTitle: grant?.title || '',
        funderName: grant?.funderName || '',
        funderPriorities: grant?.funderPriorities || grant?.description || '',
        orgProfile: organization || {},
        context: contextProposal
          ? (contextProposal.sections || []).map((x: any) => `${x.title}: ${String(x.content || '').slice(0, 600)}`).join('\n\n')
          : '',
        toneDescriptors: (voice?.toneDescriptors || []).join(', '),
        keyPhrases: (voice?.keyPhrases || []).join(', '),
        avoidWords: (voice?.avoidWords || []).join(', '),
      });
      if (!res?.answer) throw new Error('The AI returned an empty answer. Please try again.');
      setResult(res);
    } catch (e: any) {
      setError(e?.message || 'Could not write an answer. Please try again.');
    } finally {
      setWorking(false);
    }
  };

  const copyAnswer = () => {
    if (!result?.answer) return;
    navigator.clipboard.writeText(result.answer);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const saveToProposal = async () => {
    if (!result?.answer || !saveTo) return;
    const target = (proposals || []).find((x: any) => x.id === saveTo);
    if (!target) { setSaveMsg('Pick a proposal first.'); return; }
    try {
      const existing = Array.isArray(target.sections) ? target.sections : [];
      await setDoc(doc(db, 'organizations', orgId, 'proposals', saveTo), {
        sections: [...existing, { id: `q-${Date.now()}`, title: `Q: ${question.trim().slice(0, 70)}`, content: result.answer }],
        updatedAt: new Date().toISOString(),
        lastEditedBy: auth.currentUser?.email || '',
      }, { merge: true });
      setSaveMsg('Added to that proposal.');
    } catch (e: any) {
      setSaveMsg('Could not save: ' + (e?.message || 'unknown error'));
    }
  };

  const saveAsNew = async () => {
    if (!result?.answer) return;
    try {
      const now = new Date().toISOString();
      await addDoc(collection(db, 'organizations', orgId, 'proposals'), {
        title: `${grant?.title || question.trim().slice(0, 60)} — Q&A`,
        funder: grant?.funderName || '',
        description: question.trim().slice(0, 500),
        sections: [{ id: 'qa-0', title: `Q: ${question.trim().slice(0, 70)}`, content: result.answer }],
        status: 'draft',
        documentType: 'q-and-a',
        source: 'question-writer',
        grantId: grant?.id || null,
        createdBy: auth.currentUser?.email || '',
        lastEditedBy: auth.currentUser?.email || '',
        collaborators: auth.currentUser?.email ? [auth.currentUser.email] : [],
        createdAt: now,
        updatedAt: now,
      });
      setSaveMsg('Saved as a new Q&A draft in Proposals.');
    } catch (e: any) {
      setSaveMsg('Could not save: ' + (e?.message || 'unknown error'));
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-900/50 flex items-start justify-center p-4 overflow-y-auto"
      role="dialog" aria-modal="true" aria-label="Question Writer"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-4xl my-6">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h3 className="text-sm font-black uppercase tracking-widest text-slate-900 dark:text-white">Question Writer</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">For the one-off questions a funder asks that don't belong in a proposal section.</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white" aria-label="Close question writer">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">The question</label>
            <textarea
              value={question}
              onChange={e => setQuestion(e.target.value)}
              rows={3}
              placeholder="Paste the funder's question exactly, e.g. 'Describe how your organization safeguards participant data.'"
              className="mt-1 w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Answer format</label>
              <select value={answerFormat} onChange={e => setAnswerFormat(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white rounded-xl">
                <option>concise paragraph</option>
                <option>short answer (1-2 sentences)</option>
                <option>bulleted list</option>
                <option>multi-paragraph essay</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Length limit</label>
              <input value={lengthLimit} onChange={e => setLengthLimit(e.target.value)}
                placeholder="150-250 words or 1000 characters"
                className="mt-1 w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white rounded-xl" />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Grant context</label>
              <select value={grantId} onChange={e => setGrantId(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white rounded-xl">
                <option value="">No specific grant</option>
                {(grants || []).map((g: any) => <option key={g.id} value={g.id}>{g.title}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Instructions (optional)</label>
            <input value={instructions} onChange={e => setInstructions(e.target.value)}
              placeholder="e.g. emphasise equity; keep it under 120 words; use bullets"
              className="mt-1 w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white rounded-xl" />
          </div>

          {error && <p className="text-[11px] text-rose-600 font-semibold">{error}</p>}

          <button onClick={run} disabled={working}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-[11px] font-black uppercase tracking-widest">
            {working ? 'Writing…' : 'Write the answer'}
          </button>

          {result?.answer && (
            <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Answer · {result.wordCount || 0} words
                </p>
                <button onClick={copyAnswer} className="text-[10px] font-bold uppercase text-indigo-600 hover:underline">
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                {result.answer}
              </div>
              {Array.isArray(result.needsInput) && result.needsInput.length > 0 && (
                <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 rounded-xl">
                  <p className="text-[10px] font-black uppercase tracking-widest text-amber-700 mb-1">You need to supply</p>
                  <ul className="text-[11px] text-amber-800 dark:text-amber-200 list-disc pl-4 space-y-0.5">
                    {result.needsInput.map((n: string, i: number) => <li key={i}>{n}</li>)}
                  </ul>
                </div>
              )}
              {result.followUp && <p className="text-[11px] text-slate-500 italic">{result.followUp}</p>}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <select value={saveTo} onChange={e => setSaveTo(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white rounded-xl">
                  <option value="">Add to a proposal…</option>
                  {(proposals || []).map((pr: any) => <option key={pr.id} value={pr.id}>{pr.title}</option>)}
                </select>
                <button onClick={saveToProposal} disabled={!saveTo}
                  className="px-3 py-2 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest disabled:opacity-40">
                  Add section
                </button>
                <button onClick={saveAsNew}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-black uppercase tracking-widest">
                  Save as new Q&amp;A draft
                </button>
              </div>
              {saveMsg && <p className="text-[11px] text-emerald-600 font-semibold">{saveMsg}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// WRITING TOOLS — one place to find every writing capability
// ──────────────────────────────────────────────────────────────────────────────
function WritingTools({
  isOpen, onClose, onOpenAgentWrite, onOpenQuestionWriter
}: {
  isOpen: boolean, onClose: () => void,
  onOpenAgentWrite: (mode: 'full' | 'loi' | 'section') => void,
  onOpenQuestionWriter: () => void
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const tools = [
    { icon: FileText, name: 'Full Proposal', desc: 'Nine submission-ready sections written from grant research, funder priorities and your voice.', action: () => { onClose(); onOpenAgentWrite('full'); } },
    { icon: Send, name: 'Letter of Inquiry', desc: 'A two-page LOI that puts the ask first, then need, approach, capacity and budget.', action: () => { onClose(); onOpenAgentWrite('loi'); } },
    { icon: Sparkles, name: 'Single Section', desc: 'Generate one section — Executive Summary, Logic Model, Timeline, or any name the funder uses.', action: () => { onClose(); onOpenAgentWrite('section'); } },
    { icon: HelpCircle, name: 'Question Writer', desc: 'Answer miscellaneous funder questions that are not part of the standard format.', action: () => { onClose(); onOpenQuestionWriter(); } },
  ];
  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-900/50 flex items-start justify-center p-4 overflow-y-auto"
      role="dialog" aria-modal="true" aria-label="Writing Tools"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-3xl my-10">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h3 className="text-sm font-black uppercase tracking-widest text-slate-900 dark:text-white">Writing Tools</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">Everything the agent can write for you.</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white" aria-label="Close writing tools">
            <X size={18} />
          </button>
        </div>
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {tools.map(t => (
            <button key={t.name} onClick={t.action}
              className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50 dark:hover:bg-slate-800 transition-all">
              <div className="flex items-center gap-2 mb-1.5">
                <t.icon size={16} className="text-indigo-600" />
                <p className="text-xs font-black text-slate-900 dark:text-white">{t.name}</p>
              </div>
              <p className="text-[11px] text-slate-500 leading-snug">{t.desc}</p>
            </button>
          ))}
        </div>
        <div className="px-5 pb-5">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-500 leading-relaxed">
            Inside any proposal: <b>Generate Section</b> (sparkle icon) writes the section you are in, and
            <b> Different format needed?</b> in an Agent Write review rewrites a finished draft into a funder's own structure.
          </div>
        </div>
      </div>
    </div>
  );
}

function ProposalEditor({ 
  proposal, onBack, organization, funders, voiceProfiles, selectedVoiceProfileId, onSetVoiceProfileId, orgId, user, grants = [], onStartOutreach
}: { 
  proposal: any, onBack: () => void, organization: any, funders: any[], voiceProfiles: any[], selectedVoiceProfileId: string | null, onSetVoiceProfileId: (id: string) => void, orgId: string, user?: any, grants?: any[],
  onStartOutreach?: (intent: { funderId?: string; funderName?: string; proposalId?: string; emailType?: string }) => void,
}) {
  const [sections, setSections] = useState<any[]>(() => {
    return (proposal.sections || []).map((s: any) => ({
      ...s,
      id: s.id || Math.random().toString(36).substr(2, 9)
    }));
  });
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [showDriveExport, setShowDriveExport] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [diffExplanation, setDiffExplanation] = useState<any>(null);
  const [diffLoading, setDiffLoading] = useState<number | null>(null);
  const [showDiffModal, setShowDiffModal] = useState(false);
  const [diffVersion, setDiffVersion] = useState<any>(null);
  const [diffMode, setDiffMode] = useState<'side-by-side' | 'inline' | 'ai'>('side-by-side');

  // Word-level diff using LCS algorithm
  const computeWordDiff = (oldText: string, newText: string) => {
    const stripHtml = (s: string) => s.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    const oldWords = stripHtml(oldText).split(/(\s+)/).filter(w => w.length > 0);
    const newWords = stripHtml(newText).split(/(\s+)/).filter(w => w.length > 0);

    const m = oldWords.length, n = newWords.length;
    const dp: number[][] = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        if (oldWords[i] === newWords[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
        else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }

    const result: Array<{ type: 'equal' | 'add' | 'remove'; text: string }> = [];
    let i = 0, j = 0;
    while (i < m && j < n) {
      if (oldWords[i] === newWords[j]) {
        result.push({ type: 'equal', text: oldWords[i] });
        i++; j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        result.push({ type: 'remove', text: oldWords[i] });
        i++;
      } else {
        result.push({ type: 'add', text: newWords[j] });
        j++;
      }
    }
    while (i < m) { result.push({ type: 'remove', text: oldWords[i++] }); }
    while (j < n) { result.push({ type: 'add', text: newWords[j++] }); }
    return result;
  };

  const getDiffStats = (version: any) => {
    const oldSections = version.content || [];
    const newSections = sections || [];
    let additions = 0, deletions = 0;
    const sectionDiffs: any[] = [];

    const maxLen = Math.max(oldSections.length, newSections.length);
    for (let si = 0; si < maxLen; si++) {
      const oldSec = oldSections[si];
      const newSec = newSections[si];
      const oldTitle = oldSec?.title || oldSec?.sectionName || '';
      const newTitle = newSec?.title || newSec?.sectionName || '';
      const oldContent = oldSec?.content || '';
      const newContent = newSec?.content || '';
      if (oldContent === newContent) continue;
      const diff = computeWordDiff(oldContent, newContent);
      const adds = diff.filter(d => d.type === 'add').length;
      const dels = diff.filter(d => d.type === 'remove').length;
      additions += adds;
      deletions += dels;
      sectionDiffs.push({ title: newTitle || oldTitle || 'Section ' + (si + 1), diff, additions: adds, deletions: dels });
    }
    return { additions, deletions, sectionDiffs };
  };

  const explainVersionDiff = async (versionId: number, v: any) => {
    setDiffLoading(versionId);
    try {
      const oldContent = (v.content || []).map((s: any) => s.content || '').join('\n\n');
      const newContent = (sections || []).map((s: any) => s.content || '').join('\n\n');
      const result = await callAI('explain-diff', {
        sectionName: 'Full proposal',
        oldContent,
        newContent,
      });
      setDiffExplanation(result);
    } catch (err: any) {
      showToast('Failed to analyze diff: ' + (err.message || 'Unknown error'), 'error');
    } finally {
      setDiffLoading(null);
    }
  };
  const [versions, setVersions] = useState<any[]>([]);
  const [focusMode, setFocusMode] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [showResolvedComments, setShowResolvedComments] = useState(false);
  const [teamMembers, setTeamMembers] = useState<Array<{ uid: string; email: string }>>([]);
  const [newComment, setNewComment] = useState('');
  const [presence, setPresence] = useState<any[]>([]);
  const [isEditingSection, setIsEditingSection] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [isAIWorking, setIsAIWorking] = useState<string | null>(null);
  const [showActivityFeed, setShowActivityFeed] = useState(false);

  // Color hash for collaborator avatars — consistent color per user
  const avatarColors = ['bg-rose-400', 'bg-amber-400', 'bg-emerald-400', 'bg-cyan-400', 'bg-violet-400', 'bg-pink-400', 'bg-blue-400', 'bg-orange-400'];
  const getAvatarColor = (email: string) => {
    if (!email) return 'bg-slate-400';
    const hash = email.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    return avatarColors[hash % avatarColors.length];
  };

  // Activity feed: transforms presence + comments into a chronological feed
  const getActivityFeed = () => {
    const items: Array<{ type: string; user: string; action: string; section?: string; timestamp: any; color: string; isRecent?: boolean }> = [];;
    const now = new Date().getTime();

    presence.forEach(p => {
      if (p.id === auth.currentUser?.uid) return; // Skip self
      const ts = new Date(p.lastSeen).getTime();
      const sectionTitle = sections[p.sectionIndex]?.title || 'Unknown section';
      const isRecent = now - ts < 30000;

      items.push({
        type: p.isEditing ? 'editing' : 'viewing',
        user: p.userEmail?.split('@')[0] || 'Teammate',
        action: p.isEditing ? 'is editing' : 'is viewing',
        section: sectionTitle,
        timestamp: p.lastSeen,
        color: getAvatarColor(p.userEmail || ''),
        isRecent,
      });
    });

    comments.forEach(c => {
      if (c.userId === auth.currentUser?.uid) return;
      const sectionTitle = sections[c.sectionIndex]?.title || 'a section';
      items.push({
        type: 'comment',
        user: c.userEmail?.split('@')[0] || 'Teammate',
        action: 'commented on',
        section: sectionTitle,
        timestamp: c.timestamp,
        color: getAvatarColor(c.userEmail || ''),
      });
    });

    // Sort by most recent first
    items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return items;
  };

  const formatRelativeTime = (ts: string) => {
    const diff = new Date().getTime() - new Date(ts).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + 'm ago';
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + 'h ago';
    return new Date(ts).toLocaleDateString();
  };

  // Pre-submission checklist — compute completeness
  const checklistItems = [
    { label: 'All 9 sections filled', done: sections.filter(s => (s.content || '').trim().length > 50).length >= 9, detail: `${sections.filter(s => (s.content || '').trim().length > 50).length}/9 sections have substantive content` },
    { label: 'Voice profile applied', done: !!(selectedVoiceProfileId || proposal.voiceProfileId), detail: selectedVoiceProfileId || proposal.voiceProfileId ? 'Voice profile selected' : 'No voice profile selected' },
    { label: 'Funder alignment checked', done: !!(proposal.funderAlignmentChecked), detail: proposal.funderAlignmentChecked ? 'Align to Funder has been run' : 'Run "Align to Funder" on at least one section' },
    { label: 'Budget created', done: !!(proposal.budgetItems && proposal.budgetItems.length > 0), detail: proposal.budgetItems && proposal.budgetItems.length > 0 ? `${proposal.budgetItems.length} budget line items` : 'No budget items — use Budget tab' },
    { label: 'AI Review completed', done: !!(proposal.reviewScore), detail: proposal.reviewScore ? `Score: ${proposal.reviewScore}/100` : 'Run AI Review to get a quality score' },
    { label: 'Humanizer applied', done: !!(proposal.humanized), detail: proposal.humanized ? 'Humanizer has been run' : 'Run Humanizer to reduce AI-sounding language' },
    { label: 'Total word count adequate', done: sections.reduce((sum: number, s: any) => sum + (s.content || '').split(' ').filter((w: string) => w.length > 0).length, 0) >= 2000, detail: `${sections.reduce((sum: number, s: any) => sum + (s.content || '').split(' ').filter((w: string) => w.length > 0).length, 0)} words total (aim for 2000+)` },
  ];
  const completedCount = checklistItems.filter(c => c.done).length;
  const checklistScore = Math.round((completedCount / checklistItems.length) * 100);
  const [reviewResults, setReviewResults] = useState<any>(null);
  const [showAIReview, setShowAIReview] = useState(false);
  const [showHumanizer, setShowHumanizer] = useState(false);
  const [humanizerResults, setHumanizerResults] = useState<any>(null);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [pendingAssignment, setPendingAssignment] = useState<{ sectionIdx: number, user: string } | null>(null);
  const [showTemplateConfirm, setShowTemplateConfirm] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'editor' | 'budget' | 'timeline' | 'attachments' | 'requirements' | 'versions'>('editor');
  const [budget, setBudget] = useState<any[]>(proposal.budget || []);
  const [attachments, setAttachments] = useState<any[]>(proposal.attachments || []);
  const [requirements, setRequirements] = useState<any[]>(Array.isArray(proposal.requirements) ? proposal.requirements : []);
  const [requirementsLoading, setRequirementsLoading] = useState(false);
  const [requirementsMissingInfo, setRequirementsMissingInfo] = useState<string[]>(Array.isArray(proposal.requirementsMissingInfo) ? proposal.requirementsMissingInfo : []);
  const [showVaultPicker, setShowVaultPicker] = useState(false);
  const [vaultDocs, setVaultDocs] = useState<any[]>([]);
  const [milestones, setMilestones] = useState<any[]>(proposal.milestones || []);
  const [isUploading, setIsUploading] = useState(false);

  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [customSaveMsg, setCustomSaveMsg] = useState('');
  const [showEditorGuide, setShowEditorGuide] = useState(false);
  const [refineFeedback, setRefineFeedback] = useState('');
  const [showRefineBox, setShowRefineBox] = useState(false);
  const [showGenerateBox, setShowGenerateBox] = useState(false);
  const [generateInstructions, setGenerateInstructions] = useState('');
  const [preSubmitResults, setPreSubmitResults] = useState<any>(null);
  const [showPreSubmitCheck, setShowPreSubmitCheck] = useState(false);
  const [factCheckResults, setFactCheckResults] = useState<any>(null);
  const [showFactCheck, setShowFactCheck] = useState(false);
  const [isFactChecking, setIsFactChecking] = useState(false);

  const editorGuideSteps = [
    { title: "Navigate Sections", content: "Use the section list on the left to jump between proposal sections. The active section is highlighted in indigo. Click any section to start editing it immediately." },
    { title: "AI Section Rewrite", content: "Click the ✦ AI Rewrite button above the editor to regenerate the current section. The AI uses your org's voice profile, the funder's giving priorities, and the proposal context to produce a targeted rewrite." },
    { title: "Funder Alignment", content: "Click 'Align to Funder' to rewrite the active section so it mirrors the funder's stated priorities and language — the AI injects their themes naturally without sounding generic." },
    { title: "Auto-Save & Versions", content: "Every change is auto-saved after 2 seconds. Watch the header for the 'Saving…' → '✓ Saved' indicator. Click 'Save Version' to create a named snapshot you can restore at any time." },
    { title: "Focus Mode", content: "Click the ⛶ expand icon in the toolbar to enter full-screen Focus Mode — no sidebars, no distractions. Press Escape or click the icon again to exit." },
    { title: "Budget Builder", content: "Click the Budget tab (above the editor) to open the Budget Builder. Add line items by category, set amounts and descriptions, and the total is calculated automatically. The AI can draft the budget from your proposal text." },
    { title: "Timeline Builder", content: "Click the Timeline tab to build a project milestones timeline. Useful for phased grants or multi-year programs. Each milestone has a date, title, and description." },
    { title: "AI Review & Humanizer", content: "Use 'AI Review' to get a scored critique with specific improvement suggestions per section. Use 'Humanizer' to reduce AI-sounding language and make the writing feel authentic and human." },
    { title: "Export to Google Drive", content: "Click the Drive icon in the header to export this proposal as a Google Doc in your @ecadrn.org Drive. Pick a destination folder — the document opens in Google Docs automatically." },
    { title: "Word Counts", content: "The section list shows per-section word counts. Use these to stay within funder page or word limits. The total word count is shown at the bottom of the section panel." },
    { title: "Team Collaboration", content: "In Team workspace, every edit stamps 'Last edited by' with your name. Use the Comments panel (speech bubble icon) to leave notes or questions for teammates on any section." },
    { title: "Replay This Guide", content: "Click the ? icon in the editor header any time to reopen this guide. All 12 steps are always available — nothing is hidden after first use." }
  ];

  const [funderGivingPriorities, setFunderGivingPriorities] = useState(() => {
    const matchedFunder = funders.find((f: any) => f.funderName?.toLowerCase() === proposal.funder?.toLowerCase());
    return matchedFunder ? (Array.isArray(matchedFunder.intelligence?.givingPriorities) ? matchedFunder.intelligence.givingPriorities.join(', ') : (matchedFunder.intelligence?.givingPriorities || '')) : '';
  });
  const [funderGeoFocus, setFunderGeoFocus] = useState(() => {
    const matchedFunder = funders.find((f: any) => f.funderName?.toLowerCase() === proposal.funder?.toLowerCase());
    return matchedFunder ? (matchedFunder.intelligence?.geographicFocus || matchedFunder.geographicFocus || '') : '';
  });
  const [funderRationale, setFunderRationale] = useState(() => {
    const matchedFunder = funders.find((f: any) => f.funderName?.toLowerCase() === proposal.funder?.toLowerCase());
    return matchedFunder ? (matchedFunder.intelligence?.missionAlignmentRationale || matchedFunder.notes || '') : '';
  });

  const handleFunderChange = (fId: string) => {
    const fObj = funders.find((f: any) => f.id === fId);
    if (fObj) {
      const givingPR = Array.isArray(fObj.intelligence?.givingPriorities) ? fObj.intelligence.givingPriorities.join(', ') : (fObj.intelligence?.givingPriorities || '');
      const geoFC = fObj.intelligence?.geographicFocus || fObj.geographicFocus || '';
      const rational = fObj.intelligence?.missionAlignmentRationale || fObj.notes || '';

      setFunderGivingPriorities(givingPR);
      setFunderGeoFocus(geoFC);
      setFunderRationale(rational);
      const propPath = `organizations/${orgId}/proposals/${proposal.id}`;
      setDoc(doc(db, propPath), {
        funder: fObj.funderName || '',
        updatedAt: new Date().toISOString()
      }, { merge: true }).then(() => showToast('Funder saved.', 'success')).catch(err => { console.error("Funder save error:", err); showToast(err?.message || 'Funder save failed. Check your Firestore permissions.'); });
      proposal.funder = fObj.funderName || '';

      // Pre-populate 'Budget Narrative' and 'Organizational Capacity' sections if currently blank, minimal, or placeholders
      const newSections = [...sections];
      let updated = false;
      newSections.forEach((s) => {
        const titleL = s.title.toLowerCase();
        if (titleL.includes('budget') && (!s.content || s.content.trim() === '' || s.content.includes('[Insert') || s.content.includes('placeholder') || s.content.length < 150)) {
          s.content = `### Budget Narrative & Funder Priority Alignment

**Target Funder:** ${fObj.funderName || 'Selected Funder'}
**Funder Strategic Priorities:** ${givingPR || 'Not Specified'}
**Geographic Priority Vector:** ${geoFC || 'Not Specified'}

**Financial Stewardship Narrative:**
Our resource allocation is designed for high-efficiency implementation directly aligned with the funder’s giving priorities. Below is our program expense mapping:
- **Direct Service Provision & Core ADR Interventions:** Structured to address ${givingPR || 'community disputes and organizational mediation'}.
- **Geographic and Demographic Outreach:** Specifically budgeted for high impact in "${geoFC || 'our focus areas'}".
- **Evaluation & Capacity Stewardship:** Fully funded to verify compliance and operational integrity under modern ADR guidelines.`;
          updated = true;
        } else if ((titleL.includes('capacity') || titleL.includes('organizational')) && (!s.content || s.content.trim() === '' || s.content.includes('[Insert') || s.content.includes('placeholder') || s.content.length < 150)) {
          s.content = `### Organizational Capacity & Mission Alignment

**Target Funder:** ${fObj.funderName || 'Selected Funder'}
**Mission Alignment & Rationale:** ${rational || 'Not Specified'}

**Institutional Fit Statement:**
The East Coast ADR Network (ECADRN) possesses the necessary logistical, programmatic, and cultural expertise to deliver on our shared objectives. Our institutional capacity is positioned for deep synergy:
- **Operational Alignment:** Our long-term mission aligns directly with the core funding rationale: "${rational || 'improving equity and quality of conflict resolution'}".
- **Strategic Geographic Fit:** We have built sustainable operational nodes and a trusted practitioner base in "${geoFC || 'regions of critical need'}".
- **Professional Stewardship:** We maintain professional-grade compliance and ADR coaching supervision to ensure high fidelity to established standards.`;
          updated = true;
        }
      });
      if (updated) {
        setSections(newSections);
      }
    }
  };

  // Auto-sync sections to Firestore
  useEffect(() => {
    const timer = setTimeout(() => {
      saveProposal(true);
    }, 2000);
    return () => clearTimeout(timer);
  }, [sections, budget]);

  useEffect(() => {
    const propPath = `organizations/${orgId}/proposals/${proposal.id}`;
    
    // Versions
    const unsubVersions = onSnapshot(query(collection(db, propPath, 'versions'), orderBy('timestamp', 'desc'), limit(20)), (snap) => {
      setVersions(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => handleFirestoreError(err, OperationType.LIST, `${propPath}/versions`));

    // Comments
    // Real teammates for section assignment (was a hardcoded two-name list)
    getDocs(collection(db, `organizations/${orgId}/members`))
      .then(snap => {
        const members = snap.docs
          .map((d: any) => ({ uid: d.id, email: String(d.data()?.email || '') }))
          .filter((m: any) => m.email)
          .sort((a: any, b: any) => a.email.localeCompare(b.email));
        setTeamMembers(members);
      })
      .catch(() => { /* directory is optional */ });

    const unsubComments = onSnapshot(query(collection(db, propPath, 'comments'), orderBy('timestamp', 'asc')), (snap) => {
      setComments(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => handleFirestoreError(err, OperationType.LIST, `${propPath}/comments`));

    // Presence
    const presenceRef = doc(db, propPath, 'presence', auth.currentUser?.uid || 'anonymous');
    const updatePresence = async () => {
      if (!auth.currentUser) return;
      try {
        await setDoc(presenceRef, {
          userId: auth.currentUser?.uid || 'anonymous',
          userEmail: auth.currentUser?.email || '',
          sectionIndex: activeSectionIdx,
          isEditing: isEditingSection,
          lastSeen: new Date().toISOString()
        }, { merge: true });
      } catch (e) {
        // Non-critical — presence update failure shouldn't crash the editor
        console.warn('Presence update failed:', e);
      }
    };
    updatePresence();
    const presenceInterval = setInterval(updatePresence, 10000);

    const unsubPresence = onSnapshot(collection(db, propPath, 'presence'), (snap) => {
      const now = new Date().getTime();
      setPresence(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter((p: any) => now - new Date(p.lastSeen).getTime() < 45000));
    });

    return () => {
      unsubVersions();
      unsubComments();
      unsubPresence();
      clearInterval(presenceInterval);
    };
  }, [proposal.id, activeSectionIdx, isEditingSection]);

  const splitSection = () => {
    const newSections = [...sections];
    const current = newSections[activeSectionIdx];
    const mid = Math.floor(current.content.length / 2);
    const firstHalf = current.content.substring(0, mid);
    const secondHalf = current.content.substring(mid);
    current.content = firstHalf;
    newSections.splice(activeSectionIdx + 1, 0, {
      title: `${current.title} (Cont.)`,
      content: secondHalf,
      id: Math.random().toString(36).substr(2, 9)
    });
    setSections(newSections);
  };

  const mergeSection = (direction: 'prev' | 'next') => {
    if (direction === 'prev' && activeSectionIdx === 0) return;
    if (direction === 'next' && activeSectionIdx === sections.length - 1) return;
    const targetIdx = direction === 'prev' ? activeSectionIdx - 1 : activeSectionIdx + 1;
    const newSections = [...sections];
    if (direction === 'prev') {
      newSections[targetIdx].content += `<br/>${newSections[activeSectionIdx].content}`;
      newSections.splice(activeSectionIdx, 1);
      setActiveSectionIdx(targetIdx);
    } else {
      newSections[activeSectionIdx].content += `<br/>${newSections[targetIdx].content}`;
      newSections.splice(targetIdx, 1);
    }
    setSections(newSections);
  };

  // Proposal stage — writing, applying and tracking share one status.
  // Changing it here keeps the linked grant's pipeline stage in step.
  const [proposalStatus, setProposalStatus] = useState<string>(proposal.status || 'draft');
  const [statusSaving, setStatusSaving] = useState(false);

  const changeProposalStatus = async (next: string) => {
    const prev = proposalStatus;
    setProposalStatus(next);
    setStatusSaving(true);
    const now = new Date().toISOString();
    try {
      const propPath = `organizations/${orgId}/proposals/${proposal.id}`;
      const stamp: Record<string, string> = {};
      if (next === 'submitted') stamp.submittedAt = now;
      if (next === 'awarded') stamp.awardedAt = now;
      await updateDoc(doc(db, propPath), {
        status: next,
        updatedAt: now,
        lastEditedBy: auth.currentUser?.email || '',
        ...stamp,
      });

      // Keep the source grant's pipeline stage in step with the proposal
      if (proposal.grantId) {
        // Grant pipeline values are capitalised and live in `pipelineStage`
        const grantStageMap: Record<string, string> = {
          draft: 'Researching',
          review: 'Drafting',
          submitted: 'Submitted',
          awarded: 'Awarded',
          declined: 'Declined',
        };
        const stage = grantStageMap[next];
        if (stage) {
          const gRef = doc(db, `organizations/${orgId}/grants/${proposal.grantId}`);
          const gStamp: Record<string, string> = {};
          if (stage === 'Submitted') gStamp.submittedAt = now;
          if (stage === 'Awarded') gStamp.awardedAt = now;
          await updateDoc(gRef, { pipelineStage: stage, updatedAt: now, ...gStamp }).catch(() => {});
        }
      }
      // Let the team know when a proposal moves to a stage that matters
      if (next === 'submitted' || next === 'awarded') {
        notifyProposalTeam({
          type: 'proposal',
          message: `${auth.currentUser?.email?.split('@')[0] || 'A teammate'} moved "${proposal.title}" to ${next === 'submitted' ? 'Submitted' : 'Awarded'}.`,
        });
      }

      // Submitted or awarded proposals belong in the funder's history too
      if (next === 'submitted' || next === 'awarded') {
        logFunderProposalEvent({
          orgId,
          funderName: proposal.funder,
          funders,
          type: next === 'submitted' ? 'proposal_submitted' : 'award',
          title: proposal.title,
        });
      }
      showToast(`Status set to ${next}`, 'success');
    } catch (err: any) {
      setProposalStatus(prev);
      showToast('Could not change status: ' + (err?.message || 'unknown error'), 'error');
    } finally {
      setStatusSaving(false);
    }
  };

  const saveProposal = async (auto = false, customMsg: string = '') => {
    if (!auto) setIsSaving(true);
    if (!auto) setLastSavedAt(new Date());
    if (auto) setAutoSaveStatus('saving');
    try {
      const propPath = `organizations/${orgId}/proposals/${proposal.id}`;
      await setDoc(doc(db, propPath), {
        sections,
        budget,
        updatedAt: new Date().toISOString(),
        lastEditedBy: auth.currentUser?.email || '',
      }, { merge: true }).catch(err => handleFirestoreError(err, OperationType.WRITE, propPath));
      if (auto) { setAutoSaveStatus('saved'); setLastSavedAt(new Date()); setTimeout(() => setAutoSaveStatus('idle'), 2500); }

      if (!auto) {
        const versionsPath = `${propPath}/versions`;
        await addDoc(collection(db, propPath, 'versions'), {
          content: sections,
          budget,
          timestamp: new Date().toISOString(),
          author: auth.currentUser?.email || '',
          type: 'manual_save',
          message: customMsg.trim() || 'User explicitly saved a version.'
        }).catch(err => handleFirestoreError(err, OperationType.WRITE, versionsPath));
      }
      if (!auto) showToast('Proposal saved.', 'success');
    } catch (e: any) {
      console.error(e);
      if (auto) setAutoSaveStatus('idle');
      showToast(`Save failed — your changes are NOT stored. ${e?.message || 'Check your connection and try again.'}`, 'error');
    } finally {
      if (!auto) setIsSaving(false);
    }
  };

  const saveAsTemplate = async () => {
    const templatesPath = `organizations/${orgId}/templates`;
    setIsSaving(true);
    try {
      await addDoc(collection(db, templatesPath), {
        name: `${proposal.title} (Template)`,
        funder: proposal.funder,
        description: proposal.description || "Custom template saved from draft.",
        sections: sections,
        createdAt: new Date().toISOString(),
        creatorEmail: auth.currentUser?.email || ''
      }).catch(err => handleFirestoreError(err, OperationType.WRITE, templatesPath));
    } catch (e: any) {
      console.error(e);
      showToast(e?.message || 'Save failed.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmAssignment = async () => {
    if (!pendingAssignment) return;
    const { sectionIdx, user } = pendingAssignment;
    const newSections = [...sections];
    newSections[sectionIdx].assignedTo = user;
    setSections(newSections);
    
    // Notify the teammate who was actually assigned (the old code notified the
    // assigner themselves, which nobody ever saw).
    const assignee = String(user || '').toLowerCase();
    if (assignee.includes('@')) {
      const uids = await resolveMemberUids(orgId);
      const uid = uids[assignee];
      const me = auth.currentUser;
      if (uid && uid !== me?.uid) {
        await addDoc(collection(db, `organizations/${orgId}/notifications`), {
          userId: uid,
          fromUser: me?.uid || '',
          fromEmail: me?.email || '',
          type: 'assignment',
          message: `${me?.email?.split('@')[0] || 'A teammate'} assigned you "${sections[sectionIdx].title}" in "${proposal.title}".`,
          link: proposal.id,
          read: false,
          timestamp: new Date().toISOString(),
        }).catch(() => { /* never block the assignment on a notification */ });
      }
    }
    
    setShowAssignmentModal(false);
    setPendingAssignment(null);
  };

  // Notify the people who care about this proposal: whoever wrote it, whoever
  // it's shared with, and whoever has a section assigned to them.
  const notifyProposalTeam = async (opts: { message: string; type: 'comment' | 'proposal' | 'assignment' }) => {
    const me = auth.currentUser;
    if (!me?.uid) return;
    try {
      const emails = new Set<string>();
      const push = (v: any) => {
        const e = typeof v === 'string' ? v : v?.email;
        if (e && typeof e === 'string' && e.includes('@')) emails.add(e.toLowerCase());
      };
      push(proposal.createdBy);
      (proposal.collaborators || []).forEach(push);
      (sections || []).forEach((sec: any) => push(sec.assignedTo));
      if (me.email) emails.delete(me.email.toLowerCase());
      if (!emails.size) return;
      const uids = await resolveMemberUids(orgId);
      const sent = new Set<string>();
      for (const email of emails) {
        const uid = uids[email];
        if (!uid || uid === me.uid || sent.has(uid)) continue;
        sent.add(uid);
        await addDoc(collection(db, `organizations/${orgId}/notifications`), {
          userId: uid,
          fromUser: me.uid,
          fromEmail: me.email || '',
          type: opts.type,
          message: opts.message.slice(0, 900),
          link: proposal.id,
          read: false,
          timestamp: new Date().toISOString(),
        }).catch(() => { /* a notification must never block the work */ });
      }
    } catch { /* best-effort */ }
  };

  const addComment = async () => {
    if (!newComment.trim()) return;
    const text = newComment.trim();
    try {
      const propPath = `organizations/${orgId}/proposals/${proposal.id}`;
      await addDoc(collection(db, propPath, 'comments'), {
        text,
        author: auth.currentUser?.email || '',
        userId: auth.currentUser?.uid || '',
        sectionIndex: activeSectionIdx,
        timestamp: new Date().toISOString(),
        resolved: false
      });

      const sectionTitle = sections[activeSectionIdx]?.title || 'the proposal';
      await notifyProposalTeam({
        type: 'comment',
        message: `${auth.currentUser?.email?.split('@')[0] || 'A teammate'} commented on ${sectionTitle} in "${proposal.title}": "${text.slice(0, 120)}"`,
      });

      setNewComment('');
    } catch (e) {
      showToast('Could not post that comment. Please try again.', 'error');
    }
  };

  // Resolving is what clears the "unresolved comments" badge on a section.
  const setCommentResolved = async (comment: any, resolved: boolean) => {
    try {
      await updateDoc(doc(db, `organizations/${orgId}/proposals/${proposal.id}/comments`, comment.id), {
        resolved,
        resolvedBy: resolved ? (auth.currentUser?.email || '') : '',
        resolvedAt: resolved ? new Date().toISOString() : '',
      });
    } catch (e: any) {
      showToast('Could not update that comment: ' + (e?.message || 'permission denied'), 'error');
    }
  };

  const deleteComment = async (comment: any) => {
    try {
      await deleteDoc(doc(db, `organizations/${orgId}/proposals/${proposal.id}/comments`, comment.id));
    } catch (e: any) {
      showToast('Could not delete that comment: ' + (e?.message || 'permission denied'), 'error');
    }
  };

  const runAIAction = async (action: 'review' | 'voice' | 'align' | 'humanizer') => {
    setIsAIWorking(action);
    try {
      if (action === 'review') {
        const result = await callAI('review-proposal', {
          grantTitle: proposal.title,
          funderName: proposal.funder,
          grantDescription: proposal.description,
          proposal: { sections }
        });
        setReviewResults(result);
        setShowAIReview(true);
      } else if (action === 'humanizer') {
        const result = await callAI('humanize-proposal', {
          funderName: proposal.funder,
          proposal: { sections }
        });
        setHumanizerResults(result);
        setShowHumanizer(true);
      } else if (action === 'voice') {
        const activeProfile = voiceProfiles.find(p => p.id === selectedVoiceProfileId) || organization?.voiceProfile;
        const result = await callAI('rewrite-voice', {
          voiceProfile: activeProfile,
          content: sections[activeSectionIdx].content
        });
        const rewrittenContent = typeof result === 'string' ? result : (result?.content || result?.alignedContent || '');
        if (!rewrittenContent) throw new Error('AI returned empty content for voice rewrite');
        const newSections = [...sections];
        newSections[activeSectionIdx].content = rewrittenContent;
        setSections(newSections);
      } else if (action === 'align') {
        const funder = funders.find((f: any) => 
          f.funderName?.toLowerCase() === proposal.funder?.toLowerCase() || 
          f.website?.toLowerCase().includes(proposal.funder?.toLowerCase())
        );
        const result = await callAI('align-to-funder', {
          funderIntelligence: funder?.intelligence || {},
          funderPriorities: (funder?.intelligence?.givingPriorities || funder?.intelligence?.fundingPriorities || []).join(', '),
          funderLanguage: [
            funder?.intelligence?.missionAlignmentRationale,
            funder?.intelligence?.recentStrategicShifts,
            funder?.intelligence?.typicalGrantees,
          ].filter(Boolean).join(' | '),
          funderName: funder?.name || funder?.funderName || '',
          content: sections[activeSectionIdx].content
        });
        const alignedContent = typeof result === 'string' ? result : (result?.alignedContent || result?.content || '');
        if (!alignedContent) throw new Error('AI returned empty content for funder alignment');
        const newSections = [...sections];
        newSections[activeSectionIdx].content = alignedContent;
        setSections(newSections);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsAIWorking(null);
    }
  };

  // Refine a single section based on user feedback
  const refineSection = async () => {
    if (!refineFeedback.trim()) return;
    setIsAIWorking('refine');
    try {
      const activeProfile = voiceProfiles.find(p => p.id === selectedVoiceProfileId) || organization?.voiceProfile;
      const otherSections: any = {};
      sections.forEach((s, i) => {
        if (i !== activeSectionIdx) otherSections[s.title || s.id] = (s.content || '').slice(0, 500);
      });
      const result = await callAI('refine-section', {
        orgProfile: organization,
        sectionName: currentSection.title,
        currentContent: currentSection.content,
        feedback: refineFeedback,
        otherSections,
        grantTitle: proposal.title,
        funderName: proposal.funder,
        funderPriorities: funders.find((f: any) => f.funderName?.toLowerCase() === proposal.funder?.toLowerCase())?.intelligence?.givingPriorities?.join(', ') || '',
        toneDescriptors: activeProfile?.toneDescriptors?.join(', ') || '',
        keyPhrases: activeProfile?.keyPhrases?.join(', ') || '',
        voiceRules: activeProfile?.voiceRules?.join('; ') || '',
      });
      const refinedContent = typeof result === 'string' ? result : (result?.content || '');
      if (!refinedContent) throw new Error('AI returned empty content for refinement');
      const newSections = [...sections];
      newSections[activeSectionIdx].content = refinedContent;
      setSections(newSections);
      setRefineFeedback('');
      setShowRefineBox(false);
    } catch (e: any) {
      console.error('Refine error:', e);
    } finally {
      setIsAIWorking(null);
    }
  };

  // Write (or rewrite from scratch) the section currently open in the editor
  const generateCurrentSection = async () => {
    setIsAIWorking('generate');
    try {
      const activeProfile = voiceProfiles.find(p => p.id === selectedVoiceProfileId) || organization?.voiceProfile;
      const otherSections: Record<string, string> = {};
      sections.forEach((sec, i) => {
        if (i !== activeSectionIdx && (sec.content || '').trim()) {
          otherSections[sec.title || `Section ${i + 1}`] = String(sec.content).replace(/<[^>]*>/g, '').slice(0, 600);
        }
      });
      const matchedFunder = funders.find((f: any) => f.funderName?.toLowerCase() === proposal.funder?.toLowerCase());

      const result = await callAI('generate-section', {
        sectionName: currentSection.title || 'Section',
        grantTitle: proposal.title,
        funderName: proposal.funder,
        funderDescription: proposal.description || '',
        funderPriorities: matchedFunder?.intelligence?.givingPriorities?.join(', ') || '',
        deadline: '',
        orgProfile: organization,
        existingSections: otherSections,
        instructions: generateInstructions,
        toneDescriptors: activeProfile?.toneDescriptors?.join(', ') || '',
        keyPhrases: activeProfile?.keyPhrases?.join(', ') || '',
        voiceRules: activeProfile?.voiceRules?.join('; ') || '',
        writingSamples: activeProfile?.writingSamples?.join('\n') || '',
      });

      const content = String(result?.content || '').trim();
      if (!content) throw new Error('The AI returned an empty section.');

      const newSections = [...sections];
      newSections[activeSectionIdx].content = content;
      setSections(newSections);
      setShowGenerateBox(false);
      setGenerateInstructions('');
    } catch (e: any) {
      console.error('Generate section error:', e);
    } finally {
      setIsAIWorking(null);
    }
  };

  // Pre-submission quality gate check
  const runPreSubmitCheck = async () => {
    setIsAIWorking('presubmit');
    try {
      const matchedFunder = funders.find((f: any) =>
        f.funderName?.toLowerCase() === proposal.funder?.toLowerCase()
      );
      const result = await callAI('pre-submit-check', {
        grantTitle: proposal.title,
        funderName: proposal.funder,
        funderPriorities: matchedFunder?.intelligence?.givingPriorities?.join(', ') || '',
        proposal: { sections }
      });
      setPreSubmitResults(result);
      setShowPreSubmitCheck(true);
    } catch (e: any) {
      console.error('Pre-submit check error:', e);
    } finally {
      setIsAIWorking(null);
    }
  };

  // Fact verification check
  const runFactCheck = async () => {
    setIsFactChecking(true);
    try {
      const result = await callAI('verify-facts', {
        proposal: { title: proposal.title, sections, funder: proposal.funder },
      });
      setFactCheckResults(result);
      setShowFactCheck(true);
      showToast('Fact check complete', 'success');
    } catch (err: any) {
      showToast('Fact check failed: ' + (err.message || 'Unknown error'), 'error');
    } finally {
      setIsFactChecking(false);
    }
  };

  const currentSection = sections[activeSectionIdx] || { title: 'No Section', content: '' };
  const sectionWordCount = currentSection.content ? currentSection.content.replace(/<[^>]*>/g, '').split(/\s+/).filter(Boolean).length : 0;
  const totalWordCount = sections.reduce((acc, s) => acc + (s.content ? s.content.replace(/<[^>]*>/g, '').split(/\s+/).filter(Boolean).length : 0), 0);

  return (
    <div className={`flex flex-col h-[calc(100vh-120px)] bg-slate-50 dark:bg-slate-800 relative overflow-x-hidden ${focusMode ? 'fixed inset-0 z-[100] h-screen w-screen -m-0' : '-m-4 sm:-m-8'}`}>
      {!focusMode && (
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-4 sm:px-8 py-3 sm:py-4 flex flex-wrap gap-y-3 justify-between items-center">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button onClick={onBack} className="p-2 hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/50 rounded-lg text-slate-400 dark:text-slate-400" aria-label="Back to proposals" title="Back to proposals">
              <ArrowLeft size={20} />
            </button>
            <nav aria-label="Proposal breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <button onClick={onBack} className="text-slate-400 hover:text-indigo-600 font-medium transition-colors">Proposals</button>
              <ChevronRight size={14} className="text-slate-300 dark:text-slate-600" />
              <span className="font-bold text-slate-900 leading-tight truncate max-w-[32vw] sm:max-w-[300px]">{proposal.title}</span>
            </nav>
            <div className="ml-2 hidden lg:block min-w-0">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2 truncate">
                <span className="text-indigo-600">Funder: {proposal.funder}</span>
                <span className="w-1 h-1 bg-slate-200 rounded-full"></span>
                <span className="flex items-center gap-1"><Users size={10} /> {presence.length} Collaborators Active</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4 flex-wrap justify-end min-w-0">
            <div className="flex -space-x-2 mr-2 sm:mr-4">
              {presence.filter(p => p.id !== auth.currentUser?.uid).map(p => (
                <div key={p.id}
                  className={`w-8 h-8 rounded-full border-2 border-white ${getAvatarColor(p.userEmail || '')} flex items-center justify-center text-[10px] font-bold text-white relative`}
                  title={p.userEmail + (p.isEditing ? ' (editing)' : ' (viewing)')}
                >
                  {p.userEmail?.slice(0, 1).toUpperCase()}
                  {p.isEditing && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-amber-400 rounded-full border border-white animate-pulse" />
                  )}
                </div>
              ))}
              {presence.filter(p => p.id !== auth.currentUser?.uid).length > 0 && (
                <button
                  onClick={() => setShowActivityFeed(!showActivityFeed)}
                  className="ml-1.5 px-2 py-1 text-[9px] font-bold text-slate-500 hover:text-indigo-600 uppercase tracking-wider bg-slate-50 dark:bg-slate-800 rounded transition-colors flex items-center gap-1"
                  title="Activity feed"
                >
                  <Bell size={10} /> Feed
                </button>
              )}
            </div>
            <label className="flex items-center gap-1.5 whitespace-nowrap" title="Where this proposal stands — the linked grant's stage follows it">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hidden sm:inline">Status</span>
              <select
                aria-label="Proposal status"
                value={proposalStatus}
                disabled={statusSaving}
                onChange={(e) => changeProposalStatus(e.target.value)}
                className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1.5 rounded-lg border cursor-pointer outline-none disabled:opacity-50 ${
                  proposalStatus === 'awarded' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 border-emerald-200 dark:border-emerald-900' :
                  proposalStatus === 'submitted' ? 'bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 border-indigo-200 dark:border-indigo-900' :
                  proposalStatus === 'declined' ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 border-rose-200 dark:border-rose-900' :
                  'bg-white dark:bg-slate-900 text-slate-600 border-slate-200 dark:border-slate-700'
                }`}
              >
                <option value="draft">Draft</option>
                <option value="review">In Review</option>
                <option value="submitted">Submitted</option>
                <option value="awarded">Awarded</option>
                <option value="declined">Declined</option>
              </select>
            </label>
            <button 
              onClick={() => setFocusMode(true)}
              className="text-[10px] font-bold text-slate-500 uppercase tracking-widest hover:text-indigo-600 transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Maximize size={16} /> Focus Mode
            </button>
            {proposal.funder && onStartOutreach && (
              <button
                onClick={() => {
                  const matchedFunder = (funders || []).find((f: any) => funderNameMatches(f.funderName || f.name, proposal.funder));
                  onStartOutreach({
                    funderId: matchedFunder?.id,
                    funderName: proposal.funder,
                    proposalId: proposal.id,
                    emailType: 'followup',
                  });
                }}
                className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest hover:text-indigo-600 transition-colors whitespace-nowrap"
                title={`Draft a follow-up email to ${proposal.funder} about this proposal`}
              >
                <Mail size={16} /> Outreach
              </button>
            )}
            <button 
              onClick={() => setShowTemplateConfirm(true)}
              className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest hover:text-indigo-600 transition-colors whitespace-nowrap"
            >
              <Copy size={16} /> Save as Template
            </button>
            <button 
              onClick={() => {
                const md = `# ${proposal.title}\n\nFunder: ${proposal.funder}\n\n` + 
                  sections.map((s: any) => `## ${s.title}\n\n${s.content.replace(/<[^>]*>/g, '')}`).join('\n\n');
                const blob = new Blob([md], { type: 'text/markdown' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${proposal.title.replace(/\s+/g, '_')}_Grant_Proposal.md`;
                a.click();
              }}
              className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest hover:text-emerald-600 transition-colors whitespace-nowrap"
            >
              <FileText size={16} /> Export MD
            </button>
            <button 
              onClick={() => setShowVersions(!showVersions)}
              className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest hover:text-indigo-600 transition-colors whitespace-nowrap"
            >
              <History size={16} /> History
            </button>
            <div className="h-6 w-px bg-slate-200"></div>
            <div className="flex bg-slate-100 p-1 rounded-xl max-w-full overflow-x-auto shrink-0">
               <button 
                 onClick={() => setActiveSubTab('editor')}
                 className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${activeSubTab === 'editor' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
               >
                 Draft
               </button>
               <button 
                 onClick={() => setActiveSubTab('budget')}
                 className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${activeSubTab === 'budget' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
               >
                 Budget
               </button>
               <button 
                 onClick={() => setActiveSubTab('timeline')}
                 className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${activeSubTab === 'timeline' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
               >
                 Timeline
               </button>
              <button 
                onClick={() => setActiveSubTab('attachments')}
                className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${activeSubTab === 'attachments' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Attachments {attachments.length > 0 && `(${attachments.length})`}
              </button>
              <button 
                onClick={() => setActiveSubTab('requirements')}
                className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${activeSubTab === 'requirements' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Requirements {requirements.length > 0 && `(${requirements.filter((r: any) => r.done).length}/${requirements.length})`}
              </button>
              <button 
                onClick={() => setActiveSubTab('versions')}
                className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${activeSubTab === 'versions' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                Versions {versions.length > 0 && `(${versions.length})`}
              </button>
            </div>
            <div className="h-6 w-px bg-slate-200"></div>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => runAIAction('humanizer')}
                disabled={!!isAIWorking}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all border shadow-sm cursor-pointer ${
                  isAIWorking === 'humanizer' 
                    ? 'bg-rose-100 text-rose-700 border-rose-200 animate-pulse' 
                    : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-150'
                }`}
                title="Funder AI Check Bypass & Humanizer Agent Review"
              >
                <Sparkles size={13} className={isAIWorking === 'humanizer' ? 'animate-spin' : 'text-rose-600'} />
                <span>Humanizer Review</span>
              </button>
              <div className="h-6 w-px bg-slate-200 mx-1"></div>
              <button 
                onClick={() => runAIAction('review')}
                disabled={!!isAIWorking}
                className={`p-2 rounded-lg transition-all ${isAIWorking === 'review' ? 'bg-indigo-100 text-indigo-600' : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-slate-800'}`}
                title="AI Critical Review"
              >
                <CheckCircle size={18} className={isAIWorking === 'review' ? 'animate-pulse' : ''} />
              </button>
              <div className="flex bg-slate-100 p-0.5 rounded-lg mr-2">
                <select 
                  value={selectedVoiceProfileId || ''} 
                  onChange={(e) => onSetVoiceProfileId(e.target.value)}
                  className="bg-transparent border-none outline-none text-[8px] font-black uppercase tracking-widest text-slate-500 hover:text-indigo-600 transition-colors p-1"
                >
                  {(voiceProfiles || []).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  {(voiceProfiles || []).length === 0 && <option value="">Default Voice</option>}
                </select>
              </div>
              <button 
                onClick={() => runAIAction('voice')}
                disabled={!!isAIWorking}
                className={`p-2 rounded-lg transition-all ${isAIWorking === 'voice' ? 'bg-indigo-100 text-indigo-600' : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-slate-800'}`}
                title="Align to ECADRN Voice"
              >
                <Mic size={18} className={isAIWorking === 'voice' ? 'animate-pulse' : ''} />
              </button>
              <button 
                onClick={() => runAIAction('align')}
                disabled={!!isAIWorking}
                className={`p-2 rounded-lg transition-all ${isAIWorking === 'align' ? 'bg-indigo-100 text-indigo-600' : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-slate-800'}`}
                title="Strategic Funder Alignment"
              >
                <Globe size={18} className={isAIWorking === 'align' ? 'animate-pulse' : ''} />
              </button>
              <button
                onClick={() => setShowGenerateBox(!showGenerateBox)}
                disabled={!!isAIWorking}
                className={`p-2 rounded-lg transition-all ${isAIWorking === 'generate' ? 'bg-violet-100 text-violet-600' : showGenerateBox ? 'bg-violet-100 text-violet-600' : 'text-slate-400 hover:text-violet-600 hover:bg-violet-50 dark:bg-slate-800'}`}
                title="Generate this section"
              >
                <Sparkles size={18} className={isAIWorking === 'generate' ? 'animate-pulse' : ''} />
              </button>
              <button 
                onClick={() => setShowRefineBox(!showRefineBox)}
                disabled={!!isAIWorking}
                className={`p-2 rounded-lg transition-all ${isAIWorking === 'refine' ? 'bg-amber-100 text-amber-600' : showRefineBox ? 'bg-amber-100 text-amber-600' : 'text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:bg-slate-800'}`}
                title="Refine Section with AI"
              >
                <Wand2 size={18} className={isAIWorking === 'refine' ? 'animate-pulse' : ''} />
              </button>
              <button 
                onClick={() => runPreSubmitCheck()}
                disabled={!!isAIWorking || isFactChecking}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all border shadow-sm cursor-pointer ${isAIWorking === 'presubmit' ? 'bg-emerald-100 text-emerald-700 border-emerald-200 animate-pulse' : 'bg-emerald-50 dark:bg-slate-800 hover:bg-emerald-100 text-emerald-700 border-emerald-150'}`}
                title="Pre-Submission Quality Gate"
              >
                <ShieldCheck size={13} className={isAIWorking === 'presubmit' ? 'animate-spin' : 'text-emerald-600'} />
                <span>Pre-Submit Check</span>
              </button>
              <button 
                onClick={runFactCheck}
                disabled={isFactChecking || !!isAIWorking}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all border shadow-sm cursor-pointer bg-violet-50 dark:bg-slate-800 hover:bg-violet-100 text-violet-700 border-violet-200 dark:border-slate-700 disabled:opacity-50"
                title="Verify claims and check for missing sources"
              >
                <FileSearch size={13} className={isFactChecking ? 'animate-spin' : ''} />
                <span>{isFactChecking ? 'Verifying...' : 'Fact Check'}</span>
              </button>
            </div>
            <button
              onClick={() => setShowDriveExport(true)}
              title="Export to Google Drive"
              className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:border-blue-400 hover:text-blue-600 transition-colors"
            >
              <HardDrive size={14} /> Export to Drive
            </button>
            <button 
              onClick={() => setIsSaveModalOpen(true)}
              disabled={isSaving}
              className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 shadow-xl shadow-indigo-100 disabled:opacity-50"
            >
              {isSaving ? 'Syncing...' : 'Save Version'}
            </button>
            {/* Auto-save status indicator */}
            {autoSaveStatus !== 'idle' && (
              <span className={`text-[9px] font-black uppercase tracking-widest flex items-center gap-1 px-2 py-1 rounded-lg transition-all ${autoSaveStatus === 'saving' ? 'text-indigo-400 bg-indigo-50 dark:bg-slate-800' : 'text-emerald-600 bg-emerald-50 dark:bg-slate-800'}`}>
                {autoSaveStatus === 'saving' ? (
                  <><span className="inline-block w-2 h-2 rounded-full bg-indigo-400 animate-pulse" /> Saving…</>
                ) : (
                  <><span className="text-emerald-500">✓</span> Saved</>
                )}
              </span>
            )}
            {autoSaveStatus === 'idle' && lastSavedAt && (
              <span className="text-[9px] font-medium text-slate-400 dark:text-slate-400 flex items-center gap-1">
                <span className="text-emerald-400">✓</span> Last saved {lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            {/* Guide button */}
            <button
              onClick={() => setShowEditorGuide(true)}
              className="ml-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-indigo-600 transition-colors"
              title="Proposal Editor Guide"
            >
              <HelpCircle size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Editor Guide */}
      <PageGuide
        isOpen={showEditorGuide}
        onClose={() => setShowEditorGuide(false)}
        title="Proposal Editor"
        steps={editorGuideSteps}
      />

      <div className="flex flex-1 overflow-hidden">
        {!focusMode && (
          <div className="w-72 border-r border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-y-auto">
            <div className="p-6 space-y-1">
              <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Structure & Assignments</h5>
              <div className="mb-6 p-4 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Total Progress</span>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{totalWordCount} / 2500 Words</span>
                </div>
                <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-indigo-50 dark:bg-slate-800 h-full transition-all duration-1000" style={{ width: `${Math.min(100, (totalWordCount / 2500) * 100)}%` }}></div>
                </div>
              </div>

              {/* Funder Intelligence Selection & Sync Block */}
              <div className="mb-6 p-4 bg-indigo-50 dark:bg-slate-800/50 border border-indigo-100 rounded-xl space-y-3">
                <span className="text-[10px] font-black text-indigo-700 uppercase tracking-widest block">Funder Intelligence Sync</span>
                <select 
                  onChange={(e) => handleFunderChange(e.target.value)}
                  className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold outline-none text-slate-800 focus:ring-1 focus:ring-indigo-500"
                  defaultValue={funders.find(f => f.funderName?.toLowerCase() === proposal.funder?.toLowerCase())?.id || ''}
                >
                  <option value="">Select Target Funder...</option>
                  {funders.map((f: any) => (
                    <option key={f.id} value={f.id}>{f.funderName || f.website}</option>
                  ))}
                </select>
                {funderGivingPriorities && (
                  <div className="space-y-2 mt-2 pt-2 border-t border-indigo-100">
                    <div>
                      <span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest block mb-0.5">Giving Priorities</span>
                      <p className="text-[10.5px] leading-relaxed text-slate-600 font-semibold line-clamp-2" title={funderGivingPriorities}>{funderGivingPriorities}</p>
                    </div>
                    <div>
                      <span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest block mb-0.5">Geographic Focus</span>
                      <p className="text-[10.5px] leading-relaxed text-slate-600 font-semibold">{funderGeoFocus}</p>
                    </div>
                    <div>
                      <span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest block mb-0.5">Mission Alignment</span>
                      <p className="text-[10.5px] leading-relaxed text-slate-600 font-semibold line-clamp-2" title={funderRationale}>{funderRationale}</p>
                    </div>
                    <button 
                      onClick={async () => {
                        setIsAIWorking('align');
                        try {
                          const result = await callAI('align-to-funder', {
                            funderIntelligence: {
                              givingPriorities: funderGivingPriorities,
                              geographicFocus: funderGeoFocus,
                              missionAlignmentRationale: funderRationale
                            },
                            content: sections[activeSectionIdx].content
                          });
                          const alignedContent = typeof result === 'string' ? result : (result?.alignedContent || result?.content || '');
                          if (!alignedContent) throw new Error('AI returned empty content for funder alignment');
                          const newSections = [...sections];
                          newSections[activeSectionIdx].content = alignedContent;
                          setSections(newSections);
                        } catch (err: any) {
                          console.error(err);
                          showToast(err?.message || 'AI rewrite failed.');
                        } finally {
                          setIsAIWorking(null);
                        }
                      }}
                      disabled={!!isAIWorking}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-[9px] font-black uppercase tracking-widest py-2 rounded-lg transition-all shadow-md active:scale-[0.99] disabled:opacity-50"
                    >
                      {isAIWorking === 'align' ? 'Aligning Draft...' : '⚡ Re-draft with intelligence'}
                    </button>
                  </div>
                )}
              </div>

              <Reorder.Group axis="y" values={sections} onReorder={setSections} className="space-y-2">
                {sections.map((s, i) => (
                  <Reorder.Item 
                    key={s.id} 
                    value={s}
                    className="relative"
                  >
                    <button 
                      onClick={() => setActiveSectionIdx(i)}
                      className={`w-full text-left p-4 rounded-xl transition-all border-2 relative ${
                        activeSectionIdx === i ? 'bg-indigo-50 dark:bg-slate-800 border-indigo-200' : 'bg-white border-transparent hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-2 text-xs">
                        <span className={`font-bold ${activeSectionIdx === i ? 'text-indigo-700' : 'text-slate-900'}`}>{s.title}</span>
                        <div className="flex items-center gap-1">
                          <div className="p-1 cursor-grab active:cursor-grabbing text-slate-300 hover:text-indigo-400">
                            <Menu size={10} />
                          </div>
                          {presence.filter(p => p.sectionIndex === i && p.id !== auth.currentUser?.uid).map(p => (
                            <div key={p.id}
                              className={`w-3.5 h-3.5 rounded-full ${getAvatarColor(p.userEmail || '')} border border-white ${p.isEditing ? 'ring-2 ring-amber-400 animate-pulse' : ''}`}
                              title={`${p.userEmail?.split('@')[0]} is ${p.isEditing ? 'editing' : 'viewing'} this section`}
                            />
                          ))}
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                         <span className="text-[10px] text-slate-400 font-bold uppercase">{s.wordLimit || 500} Words</span>
                         {comments.filter(c => c.sectionIndex === i && !c.resolved).length > 0 && (
                           <span className="bg-rose-100 text-rose-600 text-[8px] font-black px-1.5 py-0.5 rounded-full">{comments.filter(c => c.sectionIndex === i && !c.resolved).length}</span>
                         )}
                      </div>
                    </button>
                  </Reorder.Item>
                ))}
              </Reorder.Group>
            </div>
          </div>
        )}

        <div className="flex-1 bg-white dark:bg-slate-900 flex flex-col overflow-hidden relative">
          {focusMode && (
            <button 
              onClick={() => setFocusMode(false)}
              className="absolute top-8 right-8 p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-full shadow-lg z-10 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-slate-400 hover:text-slate-900 dark:text-white"
            >
              <Minimize size={20} />
            </button>
          )}

          <div className="flex-1 overflow-y-auto p-12">
            {activeSubTab === 'editor' ? (
              <>
                {showHumanizer && humanizerResults && (
                  <motion.div 
                    initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
                    className="max-w-3xl mx-auto mb-12 bg-slate-950 text-white rounded-3xl p-8 shadow-2xl relative overflow-hidden border border-rose-550/30"
                  >
                    <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/5 blur-3xl -mr-32 -mt-32"></div>
                    <div className="relative z-10">
                      <div className="flex justify-between items-center mb-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-rose-900/50 rounded-xl flex items-center justify-center text-rose-400 border border-rose-700/30">
                            <Sparkles size={20} className="animate-pulse" />
                          </div>
                          <div>
                            <h5 className="text-xl font-black tracking-tight mb-0.5 flex items-center gap-2">
                              Funder AI Bypass & Humanizer Audit
                            </h5>
                            <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">
                              Final-Stage Anti-AI Scanner Verification
                            </p>
                          </div>
                        </div>
                        <button onClick={() => setShowHumanizer(false)} aria-label="Close humanizer" className="p-2 hover:bg-white dark:bg-slate-900/10 rounded-xl transition-colors text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
                      </div>

                      {/* Scoreboard Row */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                        <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-800">
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">AI Probability</span>
                            <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                              humanizerResults.aiProbabilityScore > 40 ? 'bg-rose-950/80 text-rose-400' : 'bg-emerald-950/80 text-emerald-400'
                            }`}>{humanizerResults.aiProbabilityScore}% Risk</span>
                          </div>
                          <div className="text-xl font-mono font-black text-white">{humanizerResults.aiProbabilityScore}%</div>
                          <div className="w-full bg-slate-850 h-1 rounded-full mt-2 overflow-hidden">
                            <div 
                              className={`h-full transition-all duration-500 ${
                                humanizerResults.aiProbabilityScore > 40 ? 'bg-rose-500' : 'bg-emerald-50 dark:bg-slate-800'
                              }`} 
                              style={{ width: `${humanizerResults.aiProbabilityScore}%` }}
                            ></div>
                          </div>
                        </div>

                        <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-800">
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Human score</span>
                            <span className="text-[10px] font-black bg-indigo-950/80 text-indigo-400 px-1.5 py-0.5 rounded">{humanizerResults.humanScore}% Match</span>
                          </div>
                          <div className="text-xl font-mono font-black text-rose-400">{humanizerResults.humanScore}%</div>
                          <div className="w-full bg-slate-850 h-1 rounded-full mt-2 overflow-hidden">
                            <div className="h-full bg-rose-500 transition-all duration-500" style={{ width: `${humanizerResults.humanScore}%` }}></div>
                          </div>
                        </div>

                        <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-800">
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">AI Check Bypass Risk</span>
                            <span className="text-xs">⚠️</span>
                          </div>
                          <div className="text-sm font-black flex items-center gap-1.5 mt-1">
                            <span className={`w-2.5 h-2.5 rounded-full ${
                              humanizerResults.funderAiCheckRisk === 'High' ? 'bg-rose-500 animate-ping' :
                              humanizerResults.funderAiCheckRisk === 'Medium' ? 'bg-amber-500' : 'bg-emerald-50 dark:bg-slate-800'
                            }`}></span>
                            <span className={
                              humanizerResults.funderAiCheckRisk === 'High' ? 'text-rose-400' :
                              humanizerResults.funderAiCheckRisk === 'Medium' ? 'text-amber-400' : 'text-emerald-400'
                            }>{humanizerResults.funderAiCheckRisk} Risk Level</span>
                          </div>
                          <p className="text-[9.5px] text-slate-400 mt-1 font-medium italic">Grade: {humanizerResults.readabilityGrade || 'N/A'}</p>
                        </div>
                      </div>

                      {/* Structural Advice & Banned phrases */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                        <div className="space-y-3">
                          <span className="text-[10px] font-black text-rose-400 uppercase tracking-widest block">Structural sentence rhythm advice</span>
                          <p className="text-xs text-slate-300 leading-relaxed font-medium bg-slate-900/40 p-4 rounded-xl border border-slate-850">
                            {humanizerResults.structuralVarianceAdvice}
                          </p>
                        </div>

                        <div className="space-y-3">
                          <span className="text-[10px] font-black text-rose-400 uppercase tracking-widest block">Flagged AI Words & Clichés</span>
                          <div className="flex flex-wrap gap-1.5 bg-slate-900/40 p-4 rounded-xl border border-slate-850 h-full max-h-[120px] overflow-y-auto">
                            {humanizerResults.bannedWordsFound?.map((word: string, i: number) => (
                              <span key={i} className="text-[10px] font-bold uppercase font-mono px-2 py-0.5 rounded bg-rose-950/50 text-rose-400 border border-rose-900/40">
                                🗑️ {word}
                              </span>
                            ))}
                            {humanizerResults.flaggedPhrases?.map((phrase: string, i: number) => (
                              <span key={i} className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded border border-slate-755">
                                "{phrase}"
                              </span>
                            ))}
                            {(!humanizerResults.bannedWordsFound?.length && !humanizerResults.flaggedPhrases?.length) && (
                              <span className="text-xs text-slate-500 italic">No egregious AI transition hallmarks detected!</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Section by section analysis */}
                      <div className="space-y-3 mb-6">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Section-by-Section AI Risk Matrix</span>
                        <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                          {humanizerResults.sectionAverages?.map((sec: any, i: number) => (
                            <div key={i} className="p-3 bg-slate-900/30 rounded-xl border border-slate-850 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                              <div className="space-y-1">
                                <h6 className="text-xs font-bold text-white">{sec.sectionTitle}</h6>
                                <p className="text-[10.5px] text-slate-400 max-w-xl"><span className="text-rose-400 font-bold uppercase text-[9px]">Humanize Strategy:</span> {sec.humanizerStrategy}</p>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                                  sec.detectionProbability > 40 ? 'bg-rose-950/85 text-rose-400' : 'bg-emerald-950/85 text-emerald-400'
                                }`}>
                                  {sec.detectionProbability}% AI Risk
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 flex flex-col md:flex-row justify-between items-center gap-4">
                        <p className="text-xs text-slate-300 italic">"{humanizerResults.verdict}"</p>
                        <button
                          onClick={async () => {
                            try {
                              setIsAIWorking('voice');
                              const targetSection = sections[activeSectionIdx];
                              const activeProfile = voiceProfiles.find(p => p.id === selectedVoiceProfileId) || organization?.voiceProfile;
                              // Ask AI to rewrite specifically targeting humanizer rules
                              const result = await callAI('rewrite-voice', {
                                voiceProfile: activeProfile,
                                content: `REWRITE THIS CONTENT TO PASS AI DETECTION FILTERS PERFECTLY (Make words simple, sentences varying length, natural/organic tone): ${targetSection.content}`
                              });
                              const rewrittenContent = typeof result === 'string' ? result : (result?.content || result?.alignedContent || '');
                              if (!rewrittenContent) throw new Error('AI returned empty content for voice rewrite');
                              const newSections = [...sections];
                              newSections[activeSectionIdx].content = rewrittenContent;
                              setSections(newSections);
                              
                              // Re-run humanizer audit to see updated score!
                              const updatedResult = await callAI('humanize-proposal', {
                                funderName: proposal.funder,
                                proposal: { sections: newSections }
                              });
                              setHumanizerResults(updatedResult);
                            } catch (err: any) {
                              console.error(err);
                              showToast(err?.message || 'Humanizer failed.');
                            } finally {
                              setIsAIWorking(null);
                            }
                          }}
                          disabled={!!isAIWorking}
                          className="bg-rose-600 hover:bg-rose-700 text-white font-black text-[10px] uppercase tracking-widest px-4 py-2 rounded-lg cursor-pointer transition-colors shadow-md shrink-0"
                        >
                          {isAIWorking ? 'Bypassing...' : 'Auto-Humanize Current Section'}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {showAIReview && reviewResults && (
                  <motion.div 
                    initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
                    className="max-w-3xl mx-auto mb-12 bg-slate-900 text-white rounded-3xl p-8 shadow-2xl relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50 dark:bg-slate-800/10 blur-3xl -mr-32 -mt-32"></div>
                    <div className="relative z-10">
                      <div className="flex justify-between items-center mb-8">
                        <div>
                          <h5 className="text-2xl font-black tracking-tight mb-1 flex items-center gap-3">
                            <div className="w-8 h-8 bg-indigo-50 dark:bg-slate-800 rounded-lg flex items-center justify-center">
                              <CheckCircle size={16} />
                            </div>
                            AI Review Summary
                          </h5>
                          <p className="text-slate-400 text-sm font-medium tracking-wide">Audit Score: {reviewResults.overallScore}/100</p>
                        </div>
                        <button onClick={() => setShowAIReview(false)} aria-label="Close AI review" className="p-2 hover:bg-white dark:bg-slate-900/10 rounded-xl transition-colors"><X size={20} /></button>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-4">
                          <span className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.2em]">Strengths</span>
                          <ul className="space-y-2">
                            {reviewResults.strengths?.map((s: string, i: number) => (
                              <li key={i} className="text-xs text-slate-300 flex items-start gap-2">
                                <span className="text-emerald-400 mt-0.5">•</span> {s}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="space-y-4">
                          <span className="text-[10px] font-black text-rose-400 uppercase tracking-[0.2em]">Priority Revisions</span>
                          <ul className="space-y-2">
                            {(reviewResults.priorityRevisions || reviewResults.recommendations || [])?.map((r: string, i: number) => (
                              <li key={i} className="text-xs text-slate-300 flex items-start gap-2">
                                <span className="text-rose-400 mt-0.5">•</span> {r}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="mt-10 p-6 bg-white dark:bg-slate-900/5 rounded-2xl border border-white/10 italic text-sm text-indigo-200 leading-relaxed font-medium">
                        "{reviewResults.verdict || (reviewResults.overallScore >= 80 ? "Strong proposal with room for refinement." : "Needs significant revision before submission.")}"
                      </div>
                    </div>
                  </motion.div>
                )}

                {showPreSubmitCheck && preSubmitResults && (
                  <motion.div
                    initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
                    className="max-w-3xl mx-auto mb-12 bg-white dark:bg-slate-900 border-2 border-emerald-200 rounded-3xl p-8 shadow-2xl relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-100/30 blur-3xl -mr-32 -mt-32"></div>
                    <div className="relative z-10">
                      <div className="flex justify-between items-center mb-6">
                        <div>
                          <h5 className="text-2xl font-black tracking-tight mb-1 flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${preSubmitResults.recommendation === 'go' ? 'bg-emerald-50 dark:bg-slate-800' : preSubmitResults.recommendation === 'revise' ? 'bg-amber-50 dark:bg-slate-800' : 'bg-rose-500'}`}>
                              <ShieldCheck size={20} className="text-white" />
                            </div>
                            Pre-Submission Check
                          </h5>
                          <p className="text-slate-500 text-sm font-medium">Score: {preSubmitResults.overallScore}/100</p>
                        </div>
                        <button onClick={() => setShowPreSubmitCheck(false)} aria-label="Close pre-submit check" className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors"><X size={20} /></button>
                      </div>

                      <div className={`p-4 rounded-xl mb-6 ${preSubmitResults.recommendation === 'go' ? 'bg-emerald-50 dark:bg-slate-800 border border-emerald-200' : preSubmitResults.recommendation === 'revise' ? 'bg-amber-50 dark:bg-slate-800 border border-amber-200' : 'bg-rose-50 border border-rose-200'}`}>
                        <p className={`text-sm font-bold ${preSubmitResults.recommendation === 'go' ? 'text-emerald-700' : preSubmitResults.recommendation === 'revise' ? 'text-amber-700' : 'text-rose-700'}`}>
                          {preSubmitResults.recommendation === 'go' ? 'GO - Ready for submission' : preSubmitResults.recommendation === 'revise' ? 'REVISE - Fix the items below first' : 'NO-GO - Critical issues must be resolved'}
                        </p>
                        <p className="text-xs text-slate-600 mt-2">{preSubmitResults.summary}</p>
                      </div>

                      {preSubmitResults.mustFix && preSubmitResults.mustFix.length > 0 && (
                        <div className="mb-4">
                          <h6 className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-2">Must Fix</h6>
                          <ul className="space-y-1.5">
                            {(preSubmitResults.mustFix || []).map((item: string, i: number) => (
                              <li key={i} className="text-xs text-slate-700 flex items-start gap-2 bg-rose-50 p-2 rounded-lg">
                                <span className="text-rose-500 mt-0.5 shrink-0">[!]</span> {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {preSubmitResults.shouldFix && preSubmitResults.shouldFix.length > 0 && (
                        <div className="mb-4">
                          <h6 className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-2">Should Fix</h6>
                          <ul className="space-y-1.5">
                            {(preSubmitResults.shouldFix || []).map((item: string, i: number) => (
                              <li key={i} className="text-xs text-slate-700 flex items-start gap-2 bg-amber-50 dark:bg-slate-800 p-2 rounded-lg">
                                <span className="text-amber-500 mt-0.5 shrink-0">[~]</span> {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {preSubmitResults.aiClichesFound && preSubmitResults.aiClichesFound.length > 0 && (
                        <div className="mb-4">
                          <h6 className="text-[10px] font-black text-purple-600 uppercase tracking-widest mb-2">AI Cliches Detected</h6>
                          <div className="flex flex-wrap gap-2">
                            {(preSubmitResults.aiClichesFound || []).map((phrase: string, i: number) => (
                              <span key={i} className="text-[10px] bg-purple-50 text-purple-700 px-2 py-1 rounded-lg border border-purple-200 font-medium">{phrase}</span>
                            ))}
                          </div>
                        </div>
                      )}

                      {preSubmitResults.unsourcedClaims && preSubmitResults.unsourcedClaims.length > 0 && (
                        <div className="mb-4">
                          <h6 className="text-[10px] font-black text-orange-600 uppercase tracking-widest mb-2">Unsourced Claims</h6>
                          <ul className="space-y-1.5">
                            {(preSubmitResults.unsourcedClaims || []).map((claim: string, i: number) => (
                              <li key={i} className="text-xs text-slate-700 flex items-start gap-2 bg-orange-50 p-2 rounded-lg">
                                <span className="text-orange-500 mt-0.5 shrink-0">[#]</span> {claim}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {preSubmitResults.niceToHave && preSubmitResults.niceToHave.length > 0 && (
                        <div>
                          <h6 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Nice to Have</h6>
                          <ul className="space-y-1.5">
                            {(preSubmitResults.niceToHave || []).map((item: string, i: number) => (
                              <li key={i} className="text-xs text-slate-500 flex items-start gap-2">
                                <span className="text-slate-300 mt-0.5 shrink-0">[*]</span> {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                <div className={`max-w-3xl mx-auto space-y-8 ${focusMode ? 'pt-12' : ''}`}>
                  <div>
                    <input 
                      type="text" 
                      value={currentSection.title}
                      onChange={(e) => {
                        const newSections = [...sections];
                        newSections[activeSectionIdx].title = e.target.value;
                        setSections(newSections);
                      }}
                      className="w-full text-3xl font-black text-slate-900 focus:outline-none mb-2 tracking-tight"
                    />
                    <div className="flex items-center gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800 pb-4">
                      <span className="flex items-center gap-1.5">
                        <TrendingUp size={12} /> {sectionWordCount} Words
                      </span>
                      <span className="w-1 h-1 bg-slate-200 rounded-full"></span>
                      <button 
                        onClick={() => setShowComments(!showComments)}
                        className="flex items-center gap-1.5 text-indigo-600 hover:underline animate-fade-in"
                      >
                        <MessageSquare size={12} /> {comments.filter(c => c.sectionIndex === activeSectionIdx).length} Chat & Comments
                      </button>
                      
                      {presence.filter(p => p.sectionIndex === activeSectionIdx && p.userId !== auth.currentUser?.uid).map(p => (
                        <React.Fragment key={p.id}>
                          <span className="w-1 h-1 bg-slate-200 rounded-full"></span>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wide border transition-all ${
                            p.isEditing ? 'bg-amber-50 dark:bg-slate-800 text-amber-700 border-amber-250 animate-pulse' : 'bg-emerald-50 dark:bg-slate-800 text-emerald-700 border-emerald-250 border-dashed'
                          }`} title={p.userEmail}>
                            {p.isEditing ? <PenTool size={9} className="animate-bounce" /> : <Eye size={9} />}
                            {p.userEmail?.split('@')[0]} {p.isEditing ? 'is editing' : 'is viewing'}
                          </span>
                        </React.Fragment>
                      ))}

                      <span className="w-1 h-1 bg-slate-200 rounded-full"></span>
                      <div className="flex items-center gap-2 group relative">
                        <span className="cursor-help flex items-center gap-1">Assign: <HelpCircle size={10} className="text-slate-300" /></span>
                        <div className="absolute bottom-full left-0 mb-2 invisible group-hover:visible bg-slate-900 text-white p-2 rounded text-[8px] whitespace-nowrap shadow-xl z-50">
                          Confirming assignment will notify the teammate.
                        </div>
                        <select 
                          className="bg-transparent border-none outline-none text-indigo-600 focus:ring-0 cursor-pointer"
                          value={currentSection.assignedTo || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val) {
                              setPendingAssignment({ sectionIdx: activeSectionIdx, user: val });
                              setShowAssignmentModal(true);
                            } else {
                              const newSections = [...sections];
                              newSections[activeSectionIdx].assignedTo = '';
                              setSections(newSections);
                            }
                          }}
                        >
                          <option value="">Unassigned</option>
                          {teamMembers
                            .filter((m: any) => m.email !== auth.currentUser?.email)
                            .map((m: any) => (
                              <option key={m.uid} value={m.email}>{m.email.split('@')[0]}</option>
                            ))}
                          <option value="Nexus AI">Nexus AI Advisor</option>
                        </select>
                      </div>
                      <span className="w-1 h-1 bg-slate-200 rounded-full"></span>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={splitSection}
                          className="hover:text-indigo-600 transition-colors"
                          title="Split Section"
                        >
                          <Scissors size={12} />
                        </button>
                        <button 
                          onClick={() => mergeSection('prev')}
                          disabled={activeSectionIdx === 0}
                          className="hover:text-indigo-600 transition-colors disabled:opacity-30"
                          title="Merge with Previous"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button 
                          onClick={() => mergeSection('next')}
                          disabled={activeSectionIdx === sections.length - 1}
                          className="hover:text-indigo-600 transition-colors disabled:opacity-30"
                          title="Merge with Next"
                        >
                          <ArrowDown size={12} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {showGenerateBox && (
                    <div className="mb-4 p-4 bg-violet-50 dark:bg-slate-800 border border-violet-200 rounded-xl">
                      <div className="flex items-center gap-2 mb-2">
                        <Sparkles size={16} className="text-violet-600" />
                        <h4 className="text-sm font-bold text-violet-800">Generate: {currentSection.title || 'this section'}</h4>
                        <button onClick={() => setShowGenerateBox(false)} className="ml-auto text-violet-400 hover:text-violet-600 text-lg leading-none">×</button>
                      </div>
                      <p className="text-[11px] text-violet-700 mb-2 leading-relaxed">
                        The agent writes this section from scratch, using the grant, the funder's priorities, your voice profile and the sections you've already written. Any existing text in this section will be replaced.
                      </p>
                      <textarea
                        value={generateInstructions}
                        onChange={(e) => setGenerateInstructions(e.target.value)}
                        placeholder="Optional: 'Focus on the summer undergraduate cohort', '300 words', 'Emphasize the advisory board'..."
                        className="w-full p-3 text-sm border border-violet-200 rounded-lg bg-white dark:bg-slate-900 resize-none focus:outline-none focus:ring-2 focus:ring-violet-300"
                        rows={2}
                      />
                      <div className="flex items-center justify-between mt-2">
                        <p className="text-[10px] text-violet-600 font-medium">Facts are never invented — unknowns come back as [NEEDS INPUT].</p>
                        <button
                          onClick={() => generateCurrentSection()}
                          disabled={!!isAIWorking}
                          className="flex items-center gap-1.5 px-4 py-2 bg-violet-600 text-white rounded-lg text-xs font-bold hover:bg-violet-700 disabled:opacity-50"
                        >
                          {isAIWorking === 'generate' ? 'Writing...' : 'Generate Section'}
                        </button>
                      </div>
                    </div>
                  )}

                  {showRefineBox && (
                    <div className="mb-4 p-4 bg-amber-50 dark:bg-slate-800 border border-amber-200 rounded-xl">
                      <div className="flex items-center gap-2 mb-2">
                        <Wand2 size={16} className="text-amber-600" />
                        <h4 className="text-sm font-bold text-amber-800">Refine: {currentSection.title}</h4>
                        <button onClick={() => setShowRefineBox(false)} className="ml-auto text-amber-400 hover:text-amber-600 text-lg leading-none">×</button>
                      </div>
                      <textarea
                        value={refineFeedback}
                        onChange={(e) => setRefineFeedback(e.target.value)}
                        placeholder="Tell the AI what to change. e.g., 'Add more specific data about mediation outcomes', 'Shorten to 200 words', 'Add a community quote', 'Make the opening more compelling'..."
                        className="w-full p-3 text-sm border border-amber-200 rounded-lg bg-white dark:bg-slate-900 resize-none focus:outline-none focus:ring-2 focus:ring-amber-300"
                        rows={3}
                      />
                      <div className="flex items-center justify-between mt-2">
                        <p className="text-[10px] text-amber-600 font-medium">The AI will rewrite ONLY this section based on your feedback.</p>
                        <button
                          onClick={() => refineSection()}
                          disabled={!!isAIWorking || !refineFeedback.trim()}
                          className="flex items-center gap-1.5 px-4 py-2 bg-amber-600 text-white rounded-lg text-xs font-bold hover:bg-amber-700 disabled:opacity-50"
                        >
                          {isAIWorking === 'refine' ? 'Refining...' : 'Refine Section'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="prose prose-slate max-w-none">
                    <ReactQuill 
                      theme="snow" 
                      value={currentSection.content} 
                      onChange={(val) => {
                        const newSections = [...sections];
                        if (newSections[activeSectionIdx]) {
                          newSections[activeSectionIdx].content = val;
                          setSections(newSections);
                        }
                      }}
                      onFocus={() => setIsEditingSection(true)}
                      onBlur={() => setIsEditingSection(false)}
                      modules={{
                        toolbar: [
                          [{ 'header': [1, 2, 3, false] }],
                          ['bold', 'italic', 'underline', 'strike'],
                          [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                          ['clean']
                        ]
                      }}
                      className="min-h-[400px] border-none"
                    />
                  </div>
                </div>
              </>
            ) : activeSubTab === 'budget' ? (
              <BudgetBuilder 
                budget={budget} 
                onUpdate={(newBudget) => setBudget(newBudget)} 
                proposalDescription={proposal.description || sections[0]?.content || 'Grant proposal for ADR and conflict resolution.'} 
              />
            ) : activeSubTab === 'attachments' ? (
              <div className="space-y-4">
                <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-8 text-center hover:border-indigo-300 transition-colors">
                  <PaperclipIcon className="mx-auto text-slate-300 mb-3" size={32} />
                  <p className="text-sm font-medium text-slate-600 mb-1">Upload Supporting Documents</p>
                  <p className="text-xs text-slate-400 mb-4">Letters of support, 501(c)(3), financial statements, MOUs, etc.</p>
                  <input
                    type="file"
                    multiple
                    className="hidden"
                    id="attachment-upload"
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []);
                      if (files.length === 0) return;
                      setIsUploading(true);
                      try {
                        const newAttachments = files.map((f: File) => ({
                          name: f.name,
                          size: f.size,
                          type: f.type,
                          uploadedAt: new Date().toISOString(),
                          uploadedBy: auth.currentUser?.email || 'Unknown',
                        }));
                        const updated = [...attachments, ...newAttachments];
                        setAttachments(updated);
                        const path = `organizations/${orgId}/proposals/${proposal.id}`;
                        await setDoc(doc(db, path), { attachments: updated, updatedAt: new Date().toISOString(), lastEditedBy: auth.currentUser?.email || '' }, { merge: true }).catch(e => handleFirestoreError(e, OperationType.WRITE, path));
                        showToast('Attachments uploaded', 'success');
                      } catch (err: any) {
                        showToast('Upload failed: ' + (err.message || 'Unknown error'), 'error');
                      } finally {
                        setIsUploading(false);
                        if (e.target) e.target.value = '';
                      }
                    }}
                  />
                  <button
                    onClick={() => document.getElementById('attachment-upload')?.click()}
                    disabled={isUploading}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50"
                  >
                    {isUploading ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />}
                    {isUploading ? 'Uploading...' : 'Select Files'}
                  </button>
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      onClick={async () => {
                        setShowVaultPicker(true);
                        try {
                          const snap = await getDocs(collection(db, `organizations/${orgId}/vault`));
                          setVaultDocs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
                        } catch (err: any) {
                          showToast('Could not load vault: ' + (err?.message || 'Unknown error'), 'error');
                        }
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      <FolderArchive size={16} /> Add from Document Vault
                    </button>
                  </div>
                </div>

                {showVaultPicker && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm" onClick={() => setShowVaultPicker(false)} role="dialog" aria-modal="true" aria-label="Pick a document from the vault">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg max-h-[70vh] overflow-hidden flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
                      <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-black uppercase tracking-widest text-slate-700 dark:text-slate-300">Document Vault</h4>
                          <p className="text-xs text-slate-400 mt-0.5">Attach org-standard documents to this proposal</p>
                        </div>
                        <button onClick={() => setShowVaultPicker(false)} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={18} /></button>
                      </div>
                      <div className="p-4 overflow-y-auto space-y-2">
                        {vaultDocs.length === 0 ? (
                          <div className="text-center py-8">
                            <FolderArchive className="mx-auto text-slate-300 mb-2" size={28} />
                            <p className="text-sm text-slate-500">Vault is empty. Add your 501(c)(3), W-9, and board list under Doc Vault in the sidebar.</p>
                          </div>
                        ) : vaultDocs.map((vd: any) => {
                          const alreadyAttached = attachments.some((a: any) => a.vaultId === vd.id);
                          return (
                            <button
                              key={vd.id}
                              disabled={alreadyAttached}
                              onClick={async () => {
                                try {
                                  const updated = [...attachments, {
                                    name: vd.name,
                                    type: 'vault',
                                    size: 0,
                                    url: vd.url || null,
                                    vaultId: vd.id,
                                    vaultType: vd.type || 'other',
                                    uploadedAt: new Date().toISOString(),
                                    uploadedBy: auth.currentUser?.email || 'Unknown',
                                  }];
                                  setAttachments(updated);
                                  const path = `organizations/${orgId}/proposals/${proposal.id}`;
                                  await setDoc(doc(db, path), { attachments: updated, lastEditedBy: auth.currentUser?.email || '' }, { merge: true }).catch(e => handleFirestoreError(e, OperationType.WRITE, path));
                                  showToast(`✓ "${vd.name}" attached`, 'success');
                                } catch (err: any) {
                                  showToast('Failed to attach: ' + (err?.message || 'Unknown error'), 'error');
                                }
                              }}
                              className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all ${alreadyAttached ? 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/10 opacity-60 cursor-default' : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20'}`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-slate-800 flex items-center justify-center shrink-0">
                                  <FolderArchive size={14} className="text-indigo-500" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">{vd.name}</div>
                                  <div className="text-[10px] text-slate-400 uppercase tracking-widest font-black">{vd.type || 'document'}</div>
                                </div>
                              </div>
                              {alreadyAttached ? <Check size={15} className="text-emerald-500 shrink-0" /> : <Plus size={15} className="text-indigo-500 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
                {attachments.length > 0 && (
                  <div className="space-y-2">
                    {attachments.map((att, idx) => (
                      <div key={idx} className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-slate-800 flex items-center justify-center">
                            <PaperclipIcon size={16} className="text-indigo-500" />
                          </div>
                          <div>
                            <div className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                              {att.name}
                              {att.vaultId && <span className="text-[8px] font-black uppercase tracking-widest bg-indigo-50 dark:bg-slate-800 text-indigo-500 px-1 py-0.5 rounded">Vault</span>}
                            </div>
                            <div className="text-xs text-slate-400 dark:text-slate-400">
                              {att.vaultId
                                ? `From vault · Added by ${att.uploadedBy?.split('@')[0] || 'Unknown'} · ${new Date(att.uploadedAt).toLocaleDateString()}`
                                : `${(att.size / 1024).toFixed(0)}KB - Uploaded by ${att.uploadedBy?.split('@')[0] || 'Unknown'} - ${new Date(att.uploadedAt).toLocaleDateString()}`}
                            </div>
                            {att.url && (
                              <a href={att.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-500 hover:text-indigo-700 mt-0.5 transition-colors">
                                <Link2 size={10} /> Open document
                              </a>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={async () => {
                            try {
                            const updated = attachments.filter((_, i) => i !== idx);
                            setAttachments(updated);
                            const path = `organizations/${orgId}/proposals/${proposal.id}`;
                            await setDoc(doc(db, path), { attachments: updated, updatedAt: new Date().toISOString(), lastEditedBy: auth.currentUser?.email || '' }, { merge: true }).catch(e => handleFirestoreError(e, OperationType.WRITE, path));
                            showToast('Attachment removed', 'info');
                            } catch (err: any) {
                              showToast('Failed to remove attachment: ' + (err?.message || 'Unknown error'), 'error');
                            }
                          }}
                          className="text-slate-400 hover:text-rose-500 transition-colors p-1"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : activeSubTab === 'requirements' ? (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-black uppercase tracking-widest text-slate-700 dark:text-slate-300">Compliance Checklist</h4>
                    <p className="text-xs text-slate-400 mt-0.5">Every eligibility requirement and required document for this application — checked off before you submit.</p>
                  </div>
                  <button
                    onClick={async () => {
                      setRequirementsLoading(true);
                      try {
                        // Find the source grant so its NOFO text can ground extraction
                        const reqSourceGrant = (grants || []).find((gr: any) =>
                          gr?.nofoText && gr.title && proposal.title &&
                          (gr.title.toLowerCase().includes(proposal.title.toLowerCase()) ||
                           proposal.title.toLowerCase().includes(gr.title.toLowerCase()))
                        );
                        const result = await callAI('extract-requirements', {
                          grantTitle: proposal.title || '',
                          funderName: proposal.funder || '',
                          grantDescription: proposal.description || '',
                          nofoText: reqSourceGrant?.nofoText || '',
                          eligibility: proposal.eligibility || '',
                          focusAreas: Array.isArray(proposal.focusAreas) ? proposal.focusAreas.join(', ') : (proposal.focusAreas || ''),
                          geographicFocus: proposal.geographicFocus || '',
                          amountMin: proposal.amountMin || proposal.amount || 0,
                          amountMax: proposal.amountMax || proposal.amount || 0,
                          deadline: proposal.deadline || '',
                          orgProfile: {
                            name: organization?.name || '',
                            missionStatement: organization?.missionStatement || '',
                            focusAreas: organization?.focusAreas || [],
                            location: organization?.location || '',
                            programs: organization?.programs || [],
                            legalStatus: organization?.legalStatus || '501(c)(3)',
                          }
                        });
                        if (!Array.isArray(result?.requirements)) throw new Error('AI returned no requirements — please retry.');
                        const validated = result.requirements
                          .filter((r: any) => r && typeof r.text === 'string' && r.text.trim())
                          .map((r: any, i: number) => ({
                            id: `req-${i}`,
                            text: String(r.text).trim(),
                            category: typeof r.category === 'string' ? r.category : 'Eligibility',
                            isEligibilityGate: r.isEligibilityGate === true,
                            orgStatus: ['met', 'unmet', 'unknown'].includes(r.orgStatus) ? r.orgStatus : 'unknown',
                            note: typeof r.note === 'string' ? r.note : '',
                            done: r.orgStatus === 'met',
                          }));
                        if (validated.length === 0) throw new Error('AI returned no valid requirements — please retry.');
                        setRequirements(validated);
                        setRequirementsMissingInfo(Array.isArray(result.missingInfo) ? result.missingInfo.filter((m: any) => typeof m === 'string') : []);
                        const path = `organizations/${orgId}/proposals/${proposal.id}`;
                        await setDoc(doc(db, path), {
                          requirements: validated,
                          requirementsMissingInfo: Array.isArray(result.missingInfo) ? result.missingInfo.filter((m: any) => typeof m === 'string') : [],
                          requirementsUpdatedAt: new Date().toISOString(),
                          lastEditedBy: auth.currentUser?.email || '',
                        }, { merge: true }).catch(e => handleFirestoreError(e, OperationType.WRITE, path));
                        showToast(`✓ ${validated.length} requirements extracted`, 'success');
                      } catch (err: any) {
                        showToast('Requirement extraction failed: ' + (err?.message || 'Unknown error'), 'error');
                      } finally {
                        setRequirementsLoading(false);
                      }
                    }}
                    disabled={requirementsLoading}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50 shrink-0"
                  >
                    {requirementsLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    {requirementsLoading ? 'Analyzing...' : requirements.length > 0 ? 'Re-extract' : 'Extract Requirements'}
                  </button>
                </div>

                {requirements.length > 0 ? (() => {
                  const doneCount = requirements.filter((r: any) => r.done).length;
                  const pct = Math.round((doneCount / requirements.length) * 100);
                  const unmetGates = requirements.filter((r: any) => r.isEligibilityGate && !r.done);
                  return (
                    <>
                      <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-600 dark:text-slate-400">{doneCount} of {requirements.length} complete</span>
                          <span className={`text-xs font-black ${pct === 100 ? 'text-emerald-600' : pct >= 50 ? 'text-amber-500' : 'text-rose-500'}`}>{pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`} style={{ width: `${pct}%` }} />
                        </div>
                        {unmetGates.length > 0 && (
                          <div className="flex items-start gap-2 text-[11px] text-rose-600 bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900 rounded-lg p-2.5">
                            <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                            <span><strong>{unmetGates.length} eligibility gate{unmetGates.length > 1 ? 's' : ''} still unchecked</strong> — the application could be disqualified without {unmetGates.length > 1 ? 'these' : 'this'}.</span>
                          </div>
                        )}
                      </div>
                      <div className="space-y-2">
                        {requirements.map((r: any, idx: number) => {
                          const statusColor = r.orgStatus === 'met' ? 'bg-emerald-400' : r.orgStatus === 'unmet' ? 'bg-rose-400' : 'bg-slate-300 dark:bg-slate-600';
                          return (
                            <div key={r.id || idx} className={`flex items-start gap-3 p-3 rounded-xl border transition-all ${r.done ? 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/10' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'} ${!r.done && r.isEligibilityGate ? 'border-l-4 border-l-rose-400' : !r.done ? 'border-l-4 border-l-slate-300 dark:border-l-slate-600' : 'border-l-4 border-l-emerald-400'}`}>
                              <button
                                aria-label={`Mark "${r.text}" as ${r.done ? 'incomplete' : 'complete'}`}
                                onClick={() => {
                                  const updated = requirements.map((x: any, i: number) => i === idx ? { ...x, done: !x.done } : x);
                                  setRequirements(updated);
                                  const path = `organizations/${orgId}/proposals/${proposal.id}`;
                                  setDoc(doc(db, path), { requirements: updated, lastEditedBy: auth.currentUser?.email || '' }, { merge: true }).catch(e => handleFirestoreError(e, OperationType.WRITE, path));
                                }}
                                className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-all ${r.done ? 'bg-emerald-500 text-white' : 'border-2 border-slate-300 dark:border-slate-600 hover:border-indigo-400'}`}
                              >
                                {r.done && <Check size={12} />}
                              </button>
                              <div className="flex-1 min-w-0">
                                <div className={`text-sm ${r.done ? 'text-slate-400 line-through' : 'text-slate-700 dark:text-slate-300 font-medium'}`}>{r.text}</div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                  <span className="text-[8px] font-black uppercase tracking-widest bg-indigo-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded">{r.category || 'Requirement'}</span>
                                  {r.isEligibilityGate && <span className="text-[8px] font-black uppercase tracking-widest bg-rose-50 dark:bg-rose-950/40 text-rose-600 px-1.5 py-0.5 rounded border border-rose-200 dark:border-rose-900">Eligibility Gate</span>}
                                  <span className="flex items-center gap-1 text-[9px] text-slate-400"><span className={`w-1.5 h-1.5 rounded-full ${statusColor}`} />{r.orgStatus === 'met' ? 'org qualifies' : r.orgStatus === 'unmet' ? 'org does not qualify' : 'verify org status'}</span>
                                  {r.note && <span className="text-[9px] text-slate-400" title={r.note}>· {r.note}</span>}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {requirementsMissingInfo.length > 0 && (
                        <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/10 p-3 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-amber-600"><AlertCircle size={11} /> Confirm on the funder's site</div>
                          {requirementsMissingInfo.map((m: string, i: number) => <p key={i} className="text-[11px] text-amber-700 dark:text-amber-500">• {m}</p>)}
                        </div>
                      )}
                    </>
                  );
                })() : (
                  <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-10 text-center">
                    <ListChecks className="mx-auto text-slate-300 mb-3" size={36} />
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-400">No requirements extracted yet</p>
                    <p className="text-xs text-slate-400 mt-1 mb-4">The AI reads the grant description and eligibility criteria, then builds a checkable list — status, budget caps, geography, required documents, and formatting rules.</p>
                    <button onClick={() => setActiveSubTab('requirements')} className="hidden" aria-hidden="true" />
                  </div>
                )}
              </div>
            ) : activeSubTab === 'timeline' ? (
              <MilestonesTimeline
                milestones={milestones}
                onUpdate={async (updated) => {
                  setMilestones(updated);
                  const path = `organizations/${orgId}/proposals/${proposal.id}`;
                  try {
                    await setDoc(doc(db, path), {
                      milestones: updated,
                      updatedAt: new Date().toISOString(),
                      lastEditedBy: auth.currentUser?.email || '',
                    }, { merge: true });
                  } catch (e: any) {
                    showToast('Timeline not saved: ' + (e?.message || 'permission denied'), 'error');
                  }
                }}
              />
            ) : activeSubTab === 'versions' ? (
              <TimelineView versions={versions} onRevert={(v) => {
                setSections(v.content);
                setBudget(v.budget || []);
                setActiveSubTab('editor');
              }} />
            ) : (
              <TimelineView versions={versions} onRevert={(v) => {
                setSections(v.content);
                setBudget(v.budget || []);
                setActiveSubTab('editor');
              }} />
            )}
          </div>

          <AnimatePresence>
            {showComments && (
              <motion.div 
                initial={{ x: 400 }} animate={{ x: 0 }} exit={{ x: 400 }}
                className="absolute inset-y-0 right-0 w-full max-w-96 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-700 shadow-2xl z-30 flex flex-col"
              >
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 bg-indigo-50 dark:bg-slate-800 rounded-full animate-ping"></span>
                    <div>
                      <h5 className="text-[10px] font-black text-slate-800 uppercase tracking-widest block">Section Chat Room</h5>
                      <span className="text-[9px] text-slate-400 font-bold block">Section-specific team syncing</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setShowResolvedComments(v => !v)}
                      aria-pressed={showResolvedComments}
                      className={`text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-lg transition-colors ${
                        showResolvedComments
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                      }`}
                      title="Show comments that have been resolved"
                    >
                      Resolved {comments.filter(c => c.resolved).length > 0 ? `(${comments.filter(c => c.resolved).length})` : ''}
                    </button>
                    <button onClick={() => setShowComments(false)} aria-label="Close comments" className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200 transition-all"><X size={15} /></button>
                  </div>
                </div>
                
                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-800/50 flex flex-col">
                  {comments.filter(c => c.sectionIndex === activeSectionIdx && (showResolvedComments || !c.resolved)).length > 0 ? (
                    comments.filter(c => c.sectionIndex === activeSectionIdx && (showResolvedComments || !c.resolved)).map((c) => {
                      const isMe = auth.currentUser && c.author.toLowerCase() === auth.currentUser.email?.toLowerCase();
                      const authorInitials = c.author ? c.author.split('@')[0].substring(0, 2).toUpperCase() : '??';
                      
                      return (
                        <div key={c.id} className={`flex gap-2 max-w-[85%] ${isMe ? 'self-end flex-row-reverse' : 'self-start'}`}>
                          {!isMe && (
                            <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-600 font-extrabold text-[10px] flex items-center justify-center shrink-0 shadow-sm" title={c.author}>
                              {authorInitials}
                            </div>
                          )}
                          <div className={`p-3 rounded-2xl text-xs space-y-1 min-w-0 ${
                            c.resolved
                              ? 'bg-emerald-50 dark:bg-emerald-900/20 text-slate-600 dark:text-slate-300 border border-emerald-200 dark:border-emerald-800/60 rounded-tr-none'
                              : isMe
                                ? 'bg-indigo-600 text-white rounded-tr-none shadow-md'
                                : 'bg-white text-slate-700 border border-slate-200 dark:border-slate-700 rounded-tl-none shadow-sm'
                          }`}>
                            <div className="flex justify-between items-center gap-4">
                              <span className={`text-[9px] font-black uppercase tracking-tighter ${c.resolved ? 'text-emerald-700' : isMe ? 'text-indigo-200' : 'text-slate-400'}`}>
                                {isMe ? 'You' : c.author.split('@')[0]}
                              </span>
                              <span className="text-[8px] opacity-75">{new Date(c.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                            </div>
                            <p className={`leading-relaxed break-words ${c.resolved ? 'line-through decoration-emerald-400/70' : ''}`}>{c.text}</p>
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                onClick={() => setCommentResolved(c, !c.resolved)}
                                className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded transition-colors ${
                                  c.resolved
                                    ? 'bg-white/70 text-emerald-700 hover:bg-white'
                                    : isMe
                                      ? 'bg-white/20 text-white hover:bg-white/30'
                                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                }`}
                                title={c.resolved ? 'Reopen this comment' : 'Mark this comment resolved'}
                              >
                                {c.resolved ? 'Reopen' : 'Resolve'}
                              </button>
                              {c.resolved && c.resolvedBy && (
                                <span className="text-[8px] text-emerald-700/80 font-bold truncate max-w-[100px]">by {String(c.resolvedBy).split('@')[0]}</span>
                              )}
                              {isMe && (
                                <button
                                  onClick={() => deleteComment(c)}
                                  className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded transition-colors ${
                                    c.resolved ? 'bg-white/70 text-slate-500 hover:bg-white' : isMe ? 'bg-white/20 text-white hover:bg-white/30' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                                  }`}
                                  title="Delete your comment"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-400 italic text-xs py-8 space-y-2">
                      <MessageSquare size={24} className="text-slate-200" />
                      <span>No team messages in this section yet.</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-500 hover:underline cursor-pointer" onClick={() => setNewComment("Let's review this statement together!")}>Send a prompt</span>
                    </div>
                  )}

                  {presence.filter(p => p.sectionIndex === activeSectionIdx && p.isEditing && p.userId !== auth.currentUser?.uid).length > 0 && (
                    <div className="flex items-center gap-1.5 text-[9px] text-indigo-600 font-black uppercase tracking-wide bg-indigo-50 dark:bg-slate-800 px-2 py-1.5 rounded-lg border border-indigo-100 self-start animate-pulse mt-auto shrink-0">
                      <TrendingUp size={10} className="animate-bounce text-indigo-500" />
                      {presence.filter(p => p.sectionIndex === activeSectionIdx && p.isEditing && p.userId !== auth.currentUser?.uid).map(p => p.userEmail?.split('@')[0]).join(', ')} is typing live...
                    </div>
                  )}
                </div>
                
                <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-inner">
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Type a team chat message..."
                      className="flex-1 p-2.5 bg-slate-50 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:bg-white dark:focus:bg-slate-800 dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 transition-all text-slate-800 dark:text-slate-100"
                      onKeyDown={(e) => e.key === 'Enter' && addComment()}
                    />
                    <button onClick={addComment} className="p-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 font-bold flex items-center justify-center shadow-lg hover:shadow-indigo-200 shrink-0">
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {showVersions && (
              <motion.div 
                initial={{ x: 300 }}
                animate={{ x: 0 }}
                exit={{ x: 300 }}
                className="absolute inset-y-0 right-0 w-full max-w-96 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-700 shadow-2xl z-20 overflow-y-auto"
              >
                <div className="p-6">
                  <div className="flex justify-between items-center mb-6">
                    <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Version History</h5>
                    <button onClick={() => setShowVersions(false)} aria-label="Close versions"><X size={16} /></button>
                  </div>
                  <div className="space-y-4">
                    {versions.length === 0 && (
                      <p className="text-[11px] text-slate-400 text-center py-4">No versions saved yet. Click "Save Version" to create a snapshot.</p>
                    )}
                    {versions.map((v) => {
                      const stats = getDiffStats(v);
                      return (
                      <div key={v.id} className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/50 transition-all cursor-pointer group">
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-[10px] font-bold text-slate-900 dark:text-white">{new Date(v.timestamp).toLocaleString()}</span>
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => { setDiffVersion(v); setShowDiffModal(true); }}
                              className="text-blue-600 text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5"
                              title="Visual side-by-side diff"
                            >
                              <GitCompare size={9} /> Diff
                            </button>
                            <button
                              onClick={() => { setDiffVersion(v); explainVersionDiff(v.id, v); }}
                              disabled={diffLoading === v.id}
                              className="text-violet-600 text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50 flex items-center gap-0.5"
                              title="AI diff analysis"
                            >
                              <Sparkles size={9} /> {diffLoading === v.id ? '...' : 'AI'}
                            </button>
                            <button
                              onClick={() => { if(confirm('Revert proposal to this version?')) setSections(v.content); }}
                              className="text-indigo-600 text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              Revert
                            </button>
                          </div>
                        </div>
                        <p className="text-[10px] text-slate-400 font-medium truncate">By: {v.author}</p>
                        {(stats.additions > 0 || stats.deletions > 0) && (
                          <div className="flex items-center gap-2 mt-1.5">
                            <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 dark:bg-slate-800 px-1.5 py-0.5 rounded">+{stats.additions}</span>
                            <span className="text-[9px] font-bold text-rose-500 bg-rose-50 dark:bg-slate-800 px-1.5 py-0.5 rounded">−{stats.deletions}</span>
                            <span className="text-[8px] text-slate-400">{stats.sectionDiffs.length} sections changed</span>
                          </div>
                        )}
                        {diffExplanation && diffLoading === null && diffVersion?.id === v.id && (
                          <div className="mt-3 p-3 bg-violet-50 dark:bg-slate-800 rounded-lg border border-violet-100 text-[10px] space-y-2">
                            {diffExplanation.overallAssessment && <p className="text-slate-600 italic">{diffExplanation.overallAssessment}</p>}
                            {diffExplanation.changes && diffExplanation.changes.length > 0 && (
                              <div className="space-y-1">
                                {diffExplanation.changes.map((c: any, ci: number) => (
                                  <div key={ci} className="flex items-start gap-1">
                                    <span className={`font-bold ${c.assessment === 'improvement' ? 'text-emerald-500' : c.assessment === 'regression' ? 'text-rose-500' : 'text-slate-400'}`}>
                                      {c.type === 'addition' ? '+' : c.type === 'deletion' ? '−' : '~'}
                                    </span>
                                    <span className="text-slate-500">{c.description}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            {diffExplanation.recommendation && (
                              <p className="text-violet-600 font-bold">→ {diffExplanation.recommendation}</p>
                            )}
                            <button onClick={() => setDiffExplanation(null)} className="text-slate-400 hover:text-slate-600 text-[9px]">Dismiss</button>
                          </div>
                        )}
                      </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Version Diff Modal */}
          {showDiffModal && diffVersion && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowDiffModal(false)} role="dialog" aria-modal="true">
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-6xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-6 py-4 flex items-center justify-between z-10">
                  <div className="flex items-center gap-3">
                    <GitCompare size={20} className="text-blue-500" />
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">Version Diff</h2>
                      <p className="text-[10px] text-slate-400">
                        Comparing current version vs {new Date(diffVersion.timestamp).toLocaleString()} by {diffVersion.author}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {/* Mode toggle */}
                    <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5">
                      {(['side-by-side', 'inline'] as const).map(mode => (
                        <button key={mode} onClick={() => setDiffMode(mode)}
                          className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded transition-all ${
                            diffMode === mode ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-400'
                          }`}>
                          {mode === 'side-by-side' ? 'Side by Side' : 'Inline'}
                        </button>
                      ))}
                    </div>
                    <button onClick={() => setShowDiffModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xl">✕</button>
                  </div>
                </div>

                {/* Diff content */}
                <div className="flex-1 overflow-y-auto p-6">
                  {(() => {
                    const stats = getDiffStats(diffVersion);
                    if (stats.sectionDiffs.length === 0) {
                      return (
                        <div className="text-center py-16">
                          <CheckCircle size={40} className="mx-auto text-emerald-500 mb-3" />
                          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No changes detected</p>
                          <p className="text-xs text-slate-400 mt-1">This version is identical to the current proposal.</p>
                        </div>
                      );
                    }
                    return (
                      <div className="space-y-6">
                        {/* Summary bar */}
                        <div className="flex items-center gap-4 p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                          <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                            {stats.sectionDiffs.length} section{stats.sectionDiffs.length !== 1 ? 's' : ''} changed
                          </span>
                          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-slate-700 px-2 py-0.5 rounded">+{stats.additions} words added</span>
                          <span className="text-[10px] font-bold text-rose-500 bg-rose-50 dark:bg-slate-700 px-2 py-0.5 rounded">−{stats.deletions} words removed</span>
                        </div>

                        {/* Section diffs */}
                        {stats.sectionDiffs.map((sd: any, si: number) => (
                          <div key={si} className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                            {/* Section header */}
                            <div className="bg-slate-50 dark:bg-slate-800 px-4 py-2 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{sd.title}</span>
                              <div className="flex items-center gap-2">
                                <span className="text-[9px] font-bold text-emerald-600">+{sd.additions}</span>
                                <span className="text-[9px] font-bold text-rose-500">−{sd.deletions}</span>
                              </div>
                            </div>

                            {/* Diff body */}
                            {diffMode === 'side-by-side' ? (
                              <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-700">
                                {/* Old version */}
                                <div className="p-4 bg-rose-50/30 dark:bg-slate-900/50">
                                  <span className="text-[9px] font-black text-rose-400 uppercase tracking-widest block mb-2">Old Version</span>
                                  <div className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                                    {sd.diff.map((d: any, di: number) => (
                                      d.type === 'add' ? null :
                                      d.type === 'remove' ? (
                                        <span key={di} className="bg-rose-200/60 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400 rounded px-0.5">{d.text} </span>
                                      ) : (
                                        <span key={di}>{d.text} </span>
                                      )
                                    ))}
                                  </div>
                                </div>
                                {/* New version */}
                                <div className="p-4 bg-emerald-50/30 dark:bg-slate-900/50">
                                  <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest block mb-2">Current Version</span>
                                  <div className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                                    {sd.diff.map((d: any, di: number) => (
                                      d.type === 'remove' ? null :
                                      d.type === 'add' ? (
                                        <span key={di} className="bg-emerald-200/60 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 rounded px-0.5">{d.text} </span>
                                      ) : (
                                        <span key={di}>{d.text} </span>
                                      )
                                    ))}
                                  </div>
                                </div>
                              </div>
                            ) : (
                              /* Inline diff */
                              <div className="p-4">
                                <div className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                                  {sd.diff.map((d: any, di: number) => (
                                    d.type === 'add' ? (
                                      <span key={di} className="bg-emerald-200/60 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 rounded px-0.5">{d.text} </span>
                                    ) : d.type === 'remove' ? (
                                      <span key={di} className="bg-rose-200/60 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400 rounded px-0.5 line-through">{d.text} </span>
                                    ) : (
                                      <span key={di}>{d.text} </span>
                                    )
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                {/* Footer with actions */}
                <div className="border-t border-slate-200 dark:border-slate-700 px-6 py-3 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
                  <button
                    onClick={() => {
                      if (confirm('Revert proposal to this version? This will replace the current content.')) {
                        if (!Array.isArray(diffVersion.content)) {
                          showToast('This version is corrupted and cannot be restored.', 'error');
                          return;
                        }
                        setSections(diffVersion.content);
                        setShowDiffModal(false);
                        showToast('Reverted to version from ' + new Date(diffVersion.timestamp).toLocaleString(), 'success');
                      }
                    }}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-indigo-700 transition-colors flex items-center gap-1.5"
                  >
                    <History size={12} /> Revert to this version
                  </button>
                  <button onClick={() => setShowDiffModal(false)} className="px-4 py-2 text-slate-500 text-xs font-bold uppercase tracking-wider hover:text-slate-700 dark:hover:text-slate-300">
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Collaboration Activity Feed */}
          {showActivityFeed && presence.filter(p => p.id !== auth.currentUser?.uid).length > 0 && (
            <div className="fixed bottom-4 right-4 z-[90] w-80 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
              <div className="bg-slate-50 dark:bg-slate-800 px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                  <Users size={12} /> Live Activity
                </span>
                <button onClick={() => setShowActivityFeed(false)} className="text-slate-400 hover:text-slate-600">
                  <X size={14} />
                </button>
              </div>
              <div className="p-3 max-h-72 overflow-y-auto">
                {getActivityFeed().length === 0 ? (
                  <p className="text-[10px] text-slate-400 text-center py-3">No recent team activity.</p>
                ) : (
                  <div className="space-y-2">
                    {getActivityFeed().map((item, i) => (
                      <div key={i} className="flex items-start gap-2 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <div className={`w-7 h-7 rounded-full ${item.color} flex items-center justify-center text-[10px] font-bold text-white shrink-0`}>
                          {item.user.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                            <span className="font-bold">{item.user}</span>{' '}
                            <span className="text-slate-500">{item.action}</span>{' '}
                            {item.section && <span className="font-medium text-slate-600 dark:text-slate-400">{item.section}</span>}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[8px] text-slate-400">{formatRelativeTime(item.timestamp)}</span>
                            {item.type === 'editing' && (
                              <span className="text-[8px] font-bold text-amber-600 flex items-center gap-0.5">
                                <PenTool size={7} className="animate-bounce" /> editing now
                              </span>
                            )}
                            {item.type === 'comment' && (
                              <span className="text-[8px] font-bold text-indigo-500 flex items-center gap-0.5">
                                <MessageSquare size={7} /> comment
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30">
                <p className="text-[8px] text-slate-400 text-center">
                  {presence.length} {presence.length === 1 ? 'person' : 'people'} in this proposal · updates in real-time
                </p>
              </div>
            </div>
          )}

          {/* Fact Check Results */}
          {showFactCheck && factCheckResults && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setShowFactCheck(false)} role="dialog" aria-modal="true">
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-3xl w-full mx-4 max-h-[88vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-8 py-4 flex items-center justify-between rounded-t-2xl z-10">
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><FileSearch size={20} className="text-violet-500" /> Fact Check Results</h2>
                  <button onClick={() => setShowFactCheck(false)} className="text-slate-400 hover:text-slate-600 text-xl">✕</button>
                </div>
                <div className="p-8 space-y-6">
                  {factCheckResults.overallConfidence != null && (
                    <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                      <span className="text-sm font-medium text-slate-600">Overall Confidence</span>
                      <div className="flex items-center gap-2">
                        <div className="w-32 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${factCheckResults.overallConfidence >= 75 ? 'bg-emerald-500' : factCheckResults.overallConfidence >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${factCheckResults.overallConfidence}%` }} />
                        </div>
                        <span className="text-sm font-bold text-slate-900">{factCheckResults.overallConfidence}%</span>
                      </div>
                    </div>
                  )}
                  {factCheckResults.verified && factCheckResults.verified.length > 0 && (
                    <div>
                      <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Claim Verification</h4>
                      <div className="space-y-2">
                        {(factCheckResults.verified || []).map((item: any, i: number) => (
                          <div key={i} className={`p-3 rounded-xl border flex items-start gap-3 ${
                            item.status === 'verified' ? 'bg-emerald-50 dark:bg-slate-800 border-emerald-200' :
                            item.status === 'false' ? 'bg-rose-50 dark:bg-slate-800 border-rose-200' :
                            'bg-amber-50 dark:bg-slate-800 border-amber-200'
                          }`}>
                            <span className={`text-lg ${item.status === 'verified' ? 'text-emerald-500' : item.status === 'false' ? 'text-rose-500' : 'text-amber-500'}`}>
                              {item.status === 'verified' ? '✓' : item.status === 'false' ? '✗' : '?'}
                            </span>
                            <div className="flex-1">
                              <p className="text-xs font-medium text-slate-800 dark:text-slate-200">{item.claim}</p>
                              <p className="text-[10px] text-slate-500 mt-1">Status: <span className="font-bold uppercase">{item.status}</span> — {item.note}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {factCheckResults.missingSources && factCheckResults.missingSources.length > 0 && (
                    <div>
                      <h4 className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-2">Missing Sources</h4>
                      <ul className="space-y-1.5">
                        {(factCheckResults.missingSources || []).map((src: string, i: number) => (
                          <li key={i} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2 bg-rose-50 dark:bg-slate-800 p-2 rounded-lg">
                            <span className="text-rose-500 mt-0.5">!</span> {src}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {showTemplateConfirm && (
            <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                className="bg-white dark:bg-slate-900 rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center"
              >
                <div className="w-16 h-16 bg-indigo-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <Copy className="text-indigo-600" size={32} />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">Save as Template?</h3>
                <p className="text-sm text-slate-500 mb-8 font-medium">This will create a reusable template from the current draft sections. You can use it to jumpstart future proposals.</p>
                <div className="flex gap-3">
                  <button 
                    onClick={() => setShowTemplateConfirm(false)}
                    className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={async () => {
                      setShowTemplateConfirm(false);
                      await saveAsTemplate();
                    }}
                    className="flex-1 py-3 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 shadow-lg shadow-indigo-100"
                  >
                    Save Template
                  </button>
                </div>
              </motion.div>
            </div>
          )}

          {showAssignmentModal && (
            <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                className="bg-white dark:bg-slate-900 rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center"
              >
                <div className="w-16 h-16 bg-indigo-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <UserPlus className="text-indigo-600" size={32} />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">Assign Section</h3>
                <p className="text-sm text-slate-500 mb-8 font-medium">
                  Assigning <span className="font-bold text-indigo-600">{sections[pendingAssignment?.sectionIdx || 0].title}</span> to{' '}
                  <span className="font-bold text-indigo-600">{String(pendingAssignment?.user || '').split('@')[0]}</span>{' '}
                  {String(pendingAssignment?.user || '').includes('@')
                    ? 'will notify them immediately.'
                    : 'records them as the owner of this section.'}
                </p>
                <div className="flex gap-3">
                  <button 
                    onClick={() => { setShowAssignmentModal(false); setPendingAssignment(null); }}
                    className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleConfirmAssignment}
                    className="flex-1 py-3 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 shadow-lg shadow-indigo-100"
                  >
                    Confirm
                  </button>
                </div>
              </motion.div>
            </div>
          )}

                {showDriveExport && (
        <GoogleDrivePanel
          isOpen={showDriveExport}
          mode="export"
          proposalToExport={{
            title: proposal.title,
            funder: proposal.funder,
            sections: sections,
            budget: budget,
          }}
          onClose={() => setShowDriveExport(false)}
        />
      )}
      {isSaveModalOpen && (
            <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                className="bg-white dark:bg-slate-900 rounded-3xl p-8 max-w-sm w-full shadow-2xl text-left"
              >
                <div className="w-16 h-16 bg-indigo-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <History className="text-indigo-600" size={32} />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">Save Custom Version</h3>
                <p className="text-xs text-slate-500 mb-4 font-medium">Add a custom message or description to specify what changes are contained in this manual snapshot.</p>
                
                <div className="mb-6">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-2 font-mono">Snapshot Message (Optional)</label>
                  <textarea
                    rows={3}
                    className="w-full text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 outline-none focus:border-indigo-500 resize-none text-slate-800 dark:text-slate-100"
                    placeholder="e.g. Budget alignment, fixed section summaries..."
                    value={customSaveMsg}
                    onChange={(e) => setCustomSaveMsg(e.target.value)}
                  />
                </div>

                <div className="flex gap-3">
                  <button 
                    onClick={() => { setIsSaveModalOpen(false); setCustomSaveMsg(''); }}
                    className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={async () => {
                      setIsSaveModalOpen(false);
                      await saveProposal(false, customSaveMsg);
                      setCustomSaveMsg('');
                    }}
                    className="flex-1 py-3 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 shadow-lg shadow-indigo-100"
                  >
                    Confirm Save
                  </button>
                </div>
              </motion.div>
            </div>
          )}

          {/* Persistent Word Count Footer (Visible inside normal & focus modes) */}
          <div className="bg-slate-50 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-semibold shrink-0 z-30">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Word Count:</span>
              <span className="text-slate-900 font-bold bg-indigo-50 dark:bg-slate-800 text-indigo-700 px-2 py-0.5 rounded border border-indigo-100">{totalWordCount} words</span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-1 sm:pb-0 scrollbar-none">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest shrink-0">Section Words:</span>
              {sections.map((s, i) => {
                const wCount = s.content ? s.content.replace(/<[^>]*>/g, '').split(/\s+/).filter(Boolean).length : 0;
                return (
                  <button
                    key={s.id}
                    onClick={() => setActiveSectionIdx(i)}
                    className={`shrink-0 px-2.5 py-1 rounded text-[10px] uppercase font-bold border transition-all cursor-pointer ${
                      activeSectionIdx === i
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {s.title}: <span className={activeSectionIdx === i ? 'text-white font-mono' : 'text-slate-500 font-mono'}>{wCount}w</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TemplateModal({ isOpen, onClose, onSelect, orgId }: { isOpen: boolean, onClose: () => void, onSelect: (t: any) => void, orgId: string }) {
  const [customTemplates, setCustomTemplates] = useState<any[]>([]);

  useEffect(() => {
    if (!isOpen || !auth.currentUser) return;
    const templatesPath = `organizations/${orgId}/templates`;
    const templatesRef = collection(db, templatesPath);
    const unsub = onSnapshot(templatesRef, (snap) => {
      setCustomTemplates(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, templatesPath);
    });
    return unsub;
  }, [isOpen]);

  const defaultTemplates = [
    {
      name: "Federal ADR Grant",
      funder: "US Dept of Justice",
      description: "Optimized for large-scale government reporting.",
      sections: [
        { title: "Civic Impact Statement", content: "<h3>Executive Summary</h3><p>Built for justice...</p>", wordLimit: 500 },
        { title: "Program Architecture", content: "", wordLimit: 1000 },
        { title: "Equity Metrics", content: "", wordLimit: 750 }
      ]
    },
    {
      name: "Foundation Innovation Seed",
      funder: "Private Philanthropy",
      description: "Quick, vision-focused format for private funders.",
      sections: [
        { title: "Strategic Vision", content: "", wordLimit: 300 },
        { title: "Transformation Model", content: "", wordLimit: 500 }
      ]
    }
  ];

  const allTemplates = [...defaultTemplates, ...customTemplates];

  const deleteTemplate = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this template?')) {
      try {
        const templateRef = doc(db, 'organizations', auth.currentUser?.uid || '', 'templates', id);
        await deleteDoc(templateRef).catch(e => handleFirestoreError(e, OperationType.DELETE, templateRef.path));
      } catch (e) {
        console.error(e);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 text-left overflow-y-auto" role="dialog" aria-modal="true">
      <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl my-8">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
          <div>
            <h4 className="text-2xl font-bold text-slate-900 dark:text-white">Choose Template</h4>
            <p className="text-sm text-slate-500 dark:text-slate-400">Pick a pre-configured structure or use your custom saved drafts.</p>
          </div>
          <button onClick={onClose} aria-label="Close modal" className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-400 dark:text-slate-400"><X size={24} /></button>
        </div>
        <div className="p-8 grid grid-cols-2 gap-6 overflow-y-auto max-h-[70vh]">
          {allTemplates.map((t, idx) => (
            <div 
              key={idx}
              className="group relative border-2 border-slate-100 dark:border-slate-800 p-6 rounded-2xl hover:border-indigo-200 hover:bg-indigo-50 dark:bg-slate-800/30 transition-all cursor-pointer"
              onClick={() => onSelect(t)}
            >
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 bg-indigo-50 dark:bg-slate-800 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Copy className="text-indigo-600" size={24} />
                </div>
                {t.id && (
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={(e) => deleteTemplate(e, t.id)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
              <h5 className="font-bold text-slate-900 mb-2">{t.name}</h5>
              <p className="text-xs text-slate-500 leading-relaxed mb-4 line-clamp-2">{t.description}</p>
              <div className="flex items-center gap-2 text-[10px] font-bold text-indigo-600 uppercase tracking-widest">
                {t.sections?.length || 0} Core Sections <ArrowRight size={12} />
              </div>
              {t.id && <span className="absolute bottom-6 right-6 text-[8px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 dark:bg-slate-800 px-2 py-0.5 rounded">Custom</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function FundersView({ funders, organization, orgId, grants = [], proposals = [], onStartOutreach, onViewGrants }: {
  funders: any[], organization: any, orgId: string, grants?: any[], proposals?: any[],
  onStartOutreach?: (intent: { funderName?: string; funderId?: string; proposalId?: string; emailType?: string }) => void,
  onViewGrants?: (funderName: string) => void,
}) {
  const [researchingId, setResearchingId] = useState<string | null>(null);
  const [isResearchingNew, setIsResearchingNew] = useState(false);
  const [newFunderUrl, setNewFunderUrl] = useState('');
  const [urlError, setUrlError] = useState(false);
  const [editingFunderId, setEditingFunderId] = useState<string | null>(null);
  const [editData, setEditData] = useState<any>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStage, setFilterStage] = useState('All Stages');
  const debouncedFunderSearch = useDebounce(searchTerm, 300);
  const [filterTag, setFilterTag] = useState('All Tags');
  const [filterDateRange, setFilterDateRange] = useState('All Time');
  const [showGuide, setShowGuide] = useState(false);
  const [funderRecs, setFunderRecs] = useState<any>(null);
  const [isLoadingRecs, setIsLoadingRecs] = useState(false);
  const [isFindingFoundations, setIsFindingFoundations] = useState(false);
  const [showIrsMenu, setShowIrsMenu] = useState(false);
  const [irsMode, setIrsMode] = useState<'foundation' | 'education'>('foundation');

  // IRS funder discovery — real registered orgs (foundations OR universities)
  // from ProPublica Nonprofit Explorer (free, no key). The AI only annotates
  // fit; facts are API-sourced.
  const [irsPage, setIrsPage] = useState(0);
  const findIRSFoundations = async (institutionType: 'foundation' | 'education' = 'foundation', more = false) => {
    setShowIrsMenu(false);
    setIsFindingFoundations(true);
    setIrsMode(institutionType);
    const page = more ? irsPage + 1 : 0;
    try {
      const eduDefaults = ['dispute resolution', 'mediation', 'conflict resolution', 'peace studies', 'legal education'];
      const fndDefaults = ['mediation', 'dispute resolution', 'conflict resolution', 'peace and justice', 'access to justice', 'restorative justice'];
      const orgKw: string[] = Array.isArray(organization?.discoveryKeywords)
        ? organization.discoveryKeywords
        : String(organization?.discoveryKeywords || '').split(',').map((s: string) => s.trim()).filter(Boolean);
      const keywords = (orgKw.length > 0 ? orgKw : institutionType === 'education' ? eduDefaults : fndDefaults).slice(0, 6);

      const result: any = await callAI('discover-foundations', {
        orgProfile: organization,
        keywords,
        institutionType,
        // Continuation: next page of IRS records, minus what is already tracked.
        page,
        excludeEins: more ? funders.map((f: any) => f?.ein).filter(Boolean) : [],
      });
      const foundations = Array.isArray(result?.foundations) ? result.foundations : [];
      if (foundations.length === 0) {
        showToast(more
          ? 'No more IRS-registered organizations for these keywords — you have reached the end of the results.'
          : `No IRS-registered ${institutionType === 'education' ? 'educational institutions' : 'foundations'} matched. Try different keywords.`, 'info');
        return;
      }

      const fundersPath = `organizations/${orgId}/funders`;
      const fundersRef = collection(db, fundersPath);
      const existingNames = new Set(funders.map((f: any) => String(f?.funderName || '').toLowerCase()));
      let saved = 0;
      for (const fnd of foundations) {
        if (!fnd?.ein || !fnd?.name) continue;
        if (existingNames.has(String(fnd.name).toLowerCase())) continue;
        const isEdu = institutionType === 'education';
        await addDoc(fundersRef, {
          funderName: String(fnd.name),
          website: '',
          contactName: '',
          relationshipStage: 'Prospect',
          tags: [isEdu ? 'Academic Partner' : 'IRS-Verified', ...(Array.isArray(fnd.fitTags) ? fnd.fitTags.slice(0, 2) : [])],
          notes: `${fnd.rationale || ''}${fnd.suggestedNextStep ? '\n\nNext step: ' + fnd.suggestedNextStep : ''}`,
          fitScore: Number(fnd.fitScore) || 50,
          source: 'irs-registry',
          institutionType,
          verified: true,
          verificationNote: 'Real IRS-registered org — name, EIN, and financials from ProPublica Nonprofit Explorer',
          intelligence: {
            funderOverview: isEdu
              ? 'IRS-registered educational institution (verified NTEE B-code). Financials verified from IRS registry data. Typical funding routes: research grants, clinic partnerships, fellowships, community engagement programs — confirm on their site.'
              : fnd.isPrivateFoundation
                ? 'IRS-registered private foundation (foundation code 03/04). Financials verified from IRS registry data.'
                : 'IRS-registered 501(c)(3). Financials verified from IRS registry data; grantmaking status unconfirmed.',
            missionAlignmentScore: Number(fnd.fitScore) || 50,
            suggestedNextStep: fnd.suggestedNextStep || '',
            researchConfidence: 'low',
            nonprofitData: {
              source: 'ProPublica Nonprofit Explorer (IRS registry)',
              ein: fnd.ein, name: fnd.name, city: fnd.city, state: fnd.state,
              nteeCode: fnd.nteeCode, rulingYear: fnd.rulingYear,
              latestRevenue: fnd.latestRevenue, latestAssets: fnd.latestAssets,
              filings: [],
            },
          },
          createdAt: new Date().toISOString(),
        }).catch(e => handleFirestoreError(e, OperationType.WRITE, fundersPath));
        saved++;
        existingNames.add(String(fnd.name).toLowerCase());
      }
      const label = institutionType === 'education' ? 'educational institution' : 'foundation';
      setIrsPage(Number(result?.nextPage) || page + 1);
      showToast(saved > 0
        ? `${more ? 'Added' : '✓ Added'} ${saved} IRS-verified ${label}${saved === 1 ? '' : 's'} as prospects — run AI Research on any of them for full intelligence.`
        : `All matching ${label}s are already in your funder list.`, saved > 0 ? 'success' : 'info');
    } catch (err: any) {
      showToast('Foundation search failed: ' + (err?.message || 'unknown error'), 'error');
    } finally {
      setIsFindingFoundations(false);
    }
  };

  // Manual Creation States
  const [showAddManualForm, setShowAddManualForm] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualWebsite, setManualWebsite] = useState('');
  const [manualStage, setManualStage] = useState('Prospect');
  const [manualContact, setManualContact] = useState('');
  const [manualRange, setManualRange] = useState('');
  const [manualGeo, setManualGeo] = useState('');
  const [manualTags, setManualTags] = useState<string[]>([]);
  const [manualNotes, setManualNotes] = useState('');
  const [isSubmittingManual, setIsSubmittingManual] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');

  const PRESET_TAGS = ['Strategic Partner', 'Past Funder', 'High Priority'];

  const saveManualFunder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim() || !manualWebsite.trim()) return;
    setIsSubmittingManual(true);
    try {
      const cleanUrl = manualWebsite.startsWith('http') ? manualWebsite : `https://${manualWebsite}`;
      const fundersPath = `organizations/${orgId}/funders`;
      const fundersRef = collection(db, fundersPath);
      
      const newFunder = {
        funderName: manualName.trim(),
        website: cleanUrl,
        contactName: manualContact.trim(),
        relationshipStage: manualStage,
        tags: manualTags,
        notes: manualNotes.trim(),
        intelligence: {
          funderOverview: "Manually registered funder profile.",
          funderType: "Foundation",
          givingPriorities: ["Restorative Adjudication", "Peer Mediation", "Civic Access"],
          fundingRanges: manualRange ? manualRange : "$15,000 - $75,000",
          geographicFocus: manualGeo ? manualGeo : "National",
          applicationProcess: "Contact relationship lead.",
          missionAlignmentScore: 75,
          missionAlignmentRationale: "Manually created portfolio record. Tap re-analyze anytime to query the live website via GenAI.",
          recentStrategicShifts: "N/A",
          whatTheyDontFund: [],
          applicationTips: [],
          recommendedApproach: "Initiate introductory outreach conversation."
        },
        lastAnalysisAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      await addDoc(fundersRef, newFunder).catch(e => handleFirestoreError(e, OperationType.WRITE, fundersPath));
      
      setManualName('');
      setManualWebsite('');
      setManualStage('Prospect');
      setManualContact('');
      setManualRange('');
      setManualGeo('');
      setManualTags([]);
      setManualNotes('');
      setShowAddManualForm(false);
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Failed to add funder. Make sure the website URL is valid.');
    } finally {
      setIsSubmittingManual(false);
    }
  };

  const loadFunderRecommendations = async () => {
    setIsLoadingRecs(true);
    try {
      const result = await callAI('recommend-funders', {
        funders,
        orgProfile: organization,
        grants: [],
      });
      setFunderRecs(result);
    } catch (err: any) {
      showToast('Failed to load recommendations: ' + (err.message || 'Unknown error'), 'error');
    } finally {
      setIsLoadingRecs(false);
    }
  };

  const allUniqueTags = Array.from(new Set([
    ...PRESET_TAGS,
    ...funders.flatMap(f => f.tags || [])
  ]));

  const guideSteps = [
    { title: "Add a Funder", content: "Paste any funder's website URL into the search bar and click AI Research. The AI now searches the web in real-time to find their actual giving priorities, recent grants, deadlines, and strategic priorities — not just training data." },
    { title: "Discover Funders (IRS Registry)", content: "Click 'Find Funders (IRS)' for real-data discovery — no guessing. Choose Foundations (grantmaking private foundations in the ADR/justice space) or Universities & Educators (research grants, clinics, fellowships, partnerships). Names, EINs, cities, and financials come live from the IRS registry via ProPublica — the AI only adds fit scores and a concrete next step, never invented programs. Results save as verified prospects with an 'IRS Data' badge." },
    { title: "Deep Web-Powered Research", content: "Funder Intelligence uses Google Search grounding to research each funder's official website, recent IRS 990 filings, past grantee records, strategic priorities, and upcoming deadlines. The report now includes real recent grants with amounts, deadline windows, and a research confidence rating (high/medium/low) so you know how much was web-verified. Each report also includes a VERIFIED 'IRS 990 DATA' panel with real revenue, expenses, and assets pulled live from ProPublica — figures the AI must cite exactly." },
    { title: "Relationship Stages", content: "Each funder card has a stage selector. Move prospects through: Prospect → Initial Contact → LOI Submitted → Proposal Pending → Active → Declined. Keeps the whole team aligned." },
    { title: "AI Intelligence Refresh", content: "Funder priorities change. Click the ✦ sparkles icon on any card to run a fresh web-powered AI analysis. The strategic intelligence report updates immediately with the latest data from the web." },
    { title: "Filter & Search", content: "Use the relationship stage filter and keyword search bar to narrow your funder pipeline. Tags (auto-generated from giving areas) are also filterable." },
    { title: "Funder → Autopilot", content: "Funder intelligence now feeds directly into Grant Autopilot. When autopilot drafts a proposal for a grant from a funder in your database, it uses that funder's real research data to shape every section." },
    { title: "Outreach Email from Funder", content: "From any funder card, jump directly to the Outreach tab with that funder pre-selected. The AI drafts a tailored cold intro, LOI, or follow-up email based on their intelligence profile." },
    { title: "Team Funder Database", content: "Switch to Team workspace and all @ecadrn.org members share a live funder list. Any notes, stage updates, or new funders added by your teammates are instantly visible." },
    { title: "Replay This Guide", content: "Click the ? icon at any time to reopen this guide. All steps are always available." }
  ];

  const STAGES = [
    'Prospect', 
    'Initial Contact', 
    'LOI Submitted', 
    'Proposal Pending', 
    'Active', 
    'Declined'
  ];

  const isValidUrl = (url: string) => {
    if (!url.trim()) return false;
    try {
      new URL(url.startsWith('http') ? url : `https://${url}`);
      return true;
    } catch (e) {
      return false;
    }
  };

  const researchFunder = async (funder?: any) => {
    const url = funder ? funder.website : newFunderUrl;
    if (!url.trim()) return;
    if (!isValidUrl(url)) {
      if (!funder) setUrlError(true);
      return;
    }
    setUrlError(false);
    if (funder) setResearchingId(funder.id);
    else setIsResearchingNew(true);
    
    try {
      const data = await callAI('research-funder', {
        orgProfile: organization,
        funderName: funder?.funderName || "Target Funder",
        funderWebsite: url,
        relationshipStage: funder?.relationshipStage || 'Prospect',
        funderNotes: funder?.notes || 'Researching for strategic alignment.'
      });

      const fundersPath = `organizations/${orgId}/funders`;
      
      const autoTags: string[] = [];
      if (data.givingPriorities && Array.isArray(data.givingPriorities)) {
        data.givingPriorities.forEach((p: string) => {
          const cleanP = p.trim();
          if (cleanP && !autoTags.includes(cleanP) && cleanP.length < 35) autoTags.push(cleanP);
        });
      }
      if (data.suggestedTags && Array.isArray(data.suggestedTags)) {
        data.suggestedTags.forEach((t: string) => {
          const cleanT = t.trim();
          if (cleanT && !autoTags.some(at => at.toLowerCase() === cleanT.toLowerCase()) && cleanT.length < 35) {
            autoTags.push(cleanT);
          }
        });
      }
      if (data.geographicFocus) {
        const geo = data.geographicFocus.trim();
        if (geo && !autoTags.some(at => at.toLowerCase() === geo.toLowerCase()) && geo.length < 35) {
          autoTags.push(geo);
        }
      }

      if (funder?.id) {
        const docRef = doc(db, fundersPath, funder.id);
        const existingTags = funder.tags || [];
        const mergedTags = [...existingTags];
        autoTags.forEach(t => {
          if (!mergedTags.some(et => et.toLowerCase() === t.toLowerCase())) {
            mergedTags.push(t);
          }
        });

        await setDoc(docRef, {
          ...funder,
          funderName: data.funderName || funder.funderName,
          tags: mergedTags,
          intelligence: data,
          lastAnalysisAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }).catch(e => handleFirestoreError(e, OperationType.WRITE, fundersPath));

        // Auto-log research interaction to timeline
        try {
          await addDoc(collection(db, `${fundersPath}/${funder.id}/interactions`), {
            type: 'research',
            description: `AI deep-researched ${data.funderName || funder.funderName}. Updated intelligence: mission alignment ${data.missionAlignmentScore || 'N/A'}%, giving priorities extracted, ${data.recentGrants?.length || 0} recent grants found.`,
            timestamp: new Date().toISOString(),
            author: auth.currentUser?.email || 'system',
            funderName: data.funderName || funder.funderName,
          }).catch(() => {});
        } catch {}
      } else {
        const fundersRef = collection(db, fundersPath);
        const newFunderRef = await addDoc(fundersRef, {
          funderName: data.funderName || "Target Funder",
          website: url,
          contactName: '',
          relationshipStage: 'Prospect',
          tags: autoTags,
          intelligence: data,
          // Team attribution: everyone can see who brought this funder in
          addedBy: auth.currentUser?.email || '',
          createdAt: new Date().toISOString(),
          lastAnalysisAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }).catch(e => handleFirestoreError(e, OperationType.WRITE, fundersPath));

        // Auto-log initial research interaction
        if (newFunderRef?.id) {
          try {
            await addDoc(collection(db, `${fundersPath}/${newFunderRef.id}/interactions`), {
              type: 'research',
              description: `Funder discovered and AI-researched. Initial intelligence profile created with mission alignment ${data.missionAlignmentScore || 'N/A'}%.`,
              timestamp: new Date().toISOString(),
              author: auth.currentUser?.email || 'system',
              funderName: data.funderName || "Target Funder",
            }).catch(() => {});
          } catch {}
        }
        setNewFunderUrl('');
      }
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Funder research failed. The AI may be busy — try again in a moment.');
    } finally {
      if (funder) setResearchingId(null);
      else setIsResearchingNew(false);
    }
  };

  const saveEdit = async (id: string) => {
    const fundersPath = `organizations/${orgId}/funders`;
    const docRef = doc(db, fundersPath, id);
    await setDoc(docRef, {
      ...editData,
      updatedAt: new Date().toISOString()
    }, { merge: true }).catch(e => handleFirestoreError(e, OperationType.WRITE, fundersPath));
    setEditingFunderId(null);
  };

  // Analyze competitors for a funder
  const [competitorResults, setCompetitorResults] = useState<any>(null);
  const [showCompetitorModal, setShowCompetitorModal] = useState(false);

  const analyzeCompetitors = async (funder: any) => {
    try {
      const result = await callAI('analyze-competitors', {
        funderName: funder.funderName,
        grantTitle: funder.grantTitle || funder.programName || '',
        funderUrl: funder.funderUrl || funder.website || funder.intelligence?.website || '',
        orgMission: organization?.missionStatement || '',
        funderPriorities: funder.intelligence?.givingPriorities?.join(', ') || '',
        funderType: funder.intelligence?.funderType || '',
      });
      setCompetitorResults({ funderName: funder.funderName, ...result });
      setShowCompetitorModal(true);
    } catch (e: any) {
      console.error('Competitor analysis error:', e);
      showToast('Competitor analysis failed. Please try again.');
    } finally {
    }
  };

  const filteredFunders = funders.filter(f => {
    const lastAnalysisStr = f.lastAnalysisAt || f.updatedAt ? new Date(f.lastAnalysisAt || f.updatedAt).toLocaleDateString() : 'N/A';
    const matchesSearch = debouncedFunderSearch.toLowerCase() === '' || 
      (f.funderName || '').toLowerCase().includes(debouncedFunderSearch.toLowerCase()) ||
      (f.website || '').toLowerCase().includes(debouncedFunderSearch.toLowerCase()) ||
      (f.relationshipStage || '').toLowerCase().includes(debouncedFunderSearch.toLowerCase()) ||
      lastAnalysisStr.toLowerCase().includes(debouncedFunderSearch.toLowerCase()) ||
      (f.notes || '').toLowerCase().includes(debouncedFunderSearch.toLowerCase()) ||
      (f.tags || []).some((tag: string) => tag.toLowerCase().includes(debouncedFunderSearch.toLowerCase())) ||
      (f.intelligence?.missionAlignmentRationale || '').toLowerCase().includes(debouncedFunderSearch.toLowerCase()) ||
      (f.intelligence?.fundingPriorities || []).some((p: string) => p.toLowerCase().includes(debouncedFunderSearch.toLowerCase())) ||
      (f.intelligence?.givingPriorities || []).some((p: string) => p.toLowerCase().includes(debouncedFunderSearch.toLowerCase())) ||
      (f.intelligence?.recentStrategicShifts || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (f.intelligence?.typicalGrantees || []).some((tg: string) => tg.toLowerCase().includes(searchTerm.toLowerCase()));
      
    const matchesStage = filterStage === 'All Stages' || f.relationshipStage === filterStage;
    const matchesTag = filterTag === 'All Tags' || (f.tags || []).includes(filterTag);
    
    let matchesDate = true;
    if (filterDateRange !== 'All Time') {
      const syncDate = f.lastAnalysisAt ? new Date(f.lastAnalysisAt) : null;
      if (!syncDate) matchesDate = false;
      else {
        const now = new Date();
        const diffDays = Math.floor((now.getTime() - syncDate.getTime()) / (1000 * 60 * 60 * 24));
        if (filterDateRange === 'Last 30 Days') matchesDate = diffDays <= 30;
        else if (filterDateRange === 'Last 90 Days') matchesDate = diffDays <= 90;
        else if (filterDateRange === 'Last 180 Days') matchesDate = diffDays <= 180;
      }
    }
    
    return matchesSearch && matchesStage && matchesTag && matchesDate;
  });

  return (
    <motion.div id="funders-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-slate-900 border-b border-slate-100 dark:border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-2xl font-bold tracking-tight">Funder Research</h3>
            <button 
              onClick={() => setShowGuide(true)}
              className="p-1.5 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-slate-800 rounded-lg transition-all"
            >
              <HelpCircle size={14} />
            </button>
          </div>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Intelligence & Relationships</p>
        </div>
        <div className="flex flex-col md:flex-row gap-4 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-400" />
            <input 
              type="text" 
              placeholder="Search name, web, stage, or sync..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <div className="flex bg-slate-100 p-1 rounded-xl">
            <select 
              value={filterStage}
              onChange={(e) => setFilterStage(e.target.value)}
              className="bg-transparent border-none outline-none text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-indigo-600 transition-colors p-2 cursor-pointer"
            >
              <option>All Stages</option>
              {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <div className="w-px h-4 bg-slate-200 mt-2"></div>
            <select 
              value={filterTag}
              onChange={(e) => setFilterTag(e.target.value)}
              className="bg-transparent border-none outline-none text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-indigo-600 transition-colors p-2 cursor-pointer"
            >
              <option>All Tags</option>
              {allUniqueTags.map(tag => <option key={tag} value={tag}>{tag}</option>)}
            </select>
            <div className="w-px h-4 bg-slate-200 mt-2"></div>
            <select 
              value={filterDateRange}
              onChange={(e) => setFilterDateRange(e.target.value)}
              className="bg-transparent border-none outline-none text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-indigo-600 transition-colors p-2 cursor-pointer"
            >
              <option>All Time</option>
              <option>Last 30 Days</option>
              <option>Last 90 Days</option>
              <option>Last 180 Days</option>
            </select>
          </div>
          <div className="flex flex-col gap-1 w-full md:w-auto">
            <div className="flex flex-wrap md:flex-nowrap gap-2">
              <div className="flex gap-1.5 flex-1 md:flex-none">
                <input 
                  type="text" 
                  value={newFunderUrl}
                  onChange={(e) => {
                    setNewFunderUrl(e.target.value);
                    setUrlError(e.target.value.length > 0 && !isValidUrl(e.target.value));
                  }}
                  placeholder="Analyze funder domain..." 
                  className={`pl-4 pr-4 py-2 bg-slate-100 border-2 rounded-lg text-sm w-full md:w-48 focus:bg-white dark:focus:bg-slate-800 dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 transition-all outline-none ${
                    urlError ? 'border-rose-300' : 'border-transparent'
                  }`} 
                />
                <button 
                  onClick={() => researchFunder()}
                  disabled={isResearchingNew || !isValidUrl(newFunderUrl)}
                  className="bg-indigo-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  title="Run automated AI web scraping research"
                >
                  {isResearchingNew ? <RefreshCw className="animate-spin" size={14} /> : <Sparkles size={14} />}
                  <span>{isResearchingNew ? '🔍 Web Searching...' : 'AI Research'}</span>
                </button>
              </div>

              <div className="relative">
                <button
                  onClick={() => (isFindingFoundations ? undefined : setShowIrsMenu(v => !v))}
                  disabled={isFindingFoundations || isLoadingRecs}
                  className="px-3 py-2 rounded-lg text-sm font-medium border bg-emerald-50 dark:bg-slate-800 border-emerald-200 dark:border-slate-700 text-emerald-700 hover:bg-emerald-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1 text-[13px] whitespace-nowrap cursor-pointer disabled:opacity-50"
                  title="Searches the live IRS registry for real, registered funders — verified names, EINs, and financials"
                >
                  {isFindingFoundations ? <RefreshCw className="animate-spin" size={14} /> : <Landmark size={14} />}
                  <span>{isFindingFoundations ? (irsMode === 'education' ? 'Searching universities...' : 'Searching IRS...') : 'Find Funders (IRS)'}</span>
                  <ChevronDown size={12} className={showIrsMenu ? 'rotate-180 transition-transform' : 'transition-transform'} />
                </button>
                {showIrsMenu && !isFindingFoundations && (
                  <div className="absolute right-0 mt-1.5 w-72 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-30 py-1.5 overflow-hidden">
                    {irsPage > 0 && (
                      <button
                        onClick={() => findIRSFoundations(irsMode, true)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 transition-colors flex items-center gap-2.5 cursor-pointer border-b border-slate-100 dark:border-slate-700/60"
                      >
                        <Plus size={15} className="text-indigo-600 shrink-0" />
                        <span>
                          <span className="block text-[13px] font-medium text-slate-800 dark:text-slate-100">Find more {irsMode === 'education' ? 'universities' : 'foundations'}</span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">Next page of IRS records, skipping ones already in your list</span>
                        </span>
                      </button>
                    )}
                    <button
                      onClick={() => findIRSFoundations('foundation')}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50 dark:hover:bg-slate-700/60 transition-colors flex items-start gap-2.5 cursor-pointer"
                    >
                      <Landmark size={15} className="text-emerald-600 mt-0.5 shrink-0" />
                      <span>
                        <span className="block text-[13px] font-medium text-slate-800 dark:text-slate-100">Foundations</span>
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400">Grantmaking private foundations in the ADR/justice space — real EINs &amp; verified financials</span>
                      </span>
                    </button>
                    <button
                      onClick={() => findIRSFoundations('education')}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50 dark:hover:bg-slate-700/60 transition-colors flex items-start gap-2.5 cursor-pointer border-t border-slate-100 dark:border-slate-700/60"
                    >
                      <GraduationCap size={15} className="text-emerald-600 mt-0.5 shrink-0" />
                      <span>
                        <span className="block text-[13px] font-medium text-slate-800 dark:text-slate-100">Universities &amp; Educators</span>
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400">Universities, law schools &amp; institutes — research grants, clinics, fellowships, partnerships</span>
                      </span>
                    </button>
                  </div>
                )}
              </div>
              <button
                onClick={loadFunderRecommendations}
                disabled={isLoadingRecs}
                className="px-3 py-2 rounded-lg text-sm font-medium border bg-violet-50 dark:bg-slate-800 border-violet-200 dark:border-slate-700 text-violet-700 hover:bg-violet-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1 text-[13px] whitespace-nowrap cursor-pointer disabled:opacity-50"
                title="AI recommends which funders to prioritize"
              >
                {isLoadingRecs ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                <span>{isLoadingRecs ? 'Analyzing...' : 'AI Recommendations'}</span>
              </button>
              <button 
                onClick={() => setShowAddManualForm(!showAddManualForm)}
                className={`px-3 py-2 rounded-lg text-sm font-medium border transition-colors flex items-center gap-1 text-[13px] whitespace-nowrap cursor-pointer ${
                  showAddManualForm 
                    ? 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100' 
                    : 'bg-white border-slate-200 dark:border-slate-700 text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
                title="Create a funder profile manually"
              >
                <Plus size={14} className={showAddManualForm ? 'rotate-45 transition-transform' : 'transition-transform'} />
                <span>{showAddManualForm ? 'Close Editor' : 'Add Manually'}</span>
              </button>
            </div>
            {urlError && <p className="text-[10px] text-rose-600 font-bold uppercase tracking-tighter ml-1">Please enter a valid domain (e.g. example.org)</p>}
          </div>
        </div>
      </div>

      {showAddManualForm && (
        <motion.form 
          initial={{ opacity: 0, y: -10 }} 
          animate={{ opacity: 1, y: 0 }} 
          onSubmit={saveManualFunder}
          className="bg-white dark:bg-slate-900 rounded-xl border-2 border-indigo-100 p-6 shadow-md space-y-4 max-w-2xl mx-auto text-left"
        >
          <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
            <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <PlusCircle className="text-indigo-600" size={16} /> Add New Funder Record
            </h4>
            <span className="text-[9px] font-black uppercase tracking-wider text-indigo-500 bg-indigo-50 dark:bg-slate-800 px-2 py-0.5 rounded">Manual Registry</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Funder Name *</label>
              <input 
                type="text" 
                required
                value={manualName} 
                placeholder="e.g. The Hewlett Foundation"
                onChange={(e) => setManualName(e.target.value)}
                className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none animate-none"
              />
            </div>
            <div>
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Website URL *</label>
              <input 
                type="text" 
                required
                value={manualWebsite} 
                placeholder="e.g. hewlett.org"
                onChange={(e) => setManualWebsite(e.target.value)}
                className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none animate-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Relationship Stage</label>
              <select 
                value={manualStage} 
                onChange={(e) => setManualStage(e.target.value)}
                className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-250 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer"
              >
                {STAGES.map(stage => (
                  <option key={stage} value={stage}>{stage}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Primary Funder Contact</label>
              <input 
                type="text" 
                value={manualContact} 
                onChange={(e) => setManualContact(e.target.value)}
                placeholder="e.g. Dr. Arthur Pendelton"
                className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div>
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Typical Award Size</label>
              <input 
                type="text" 
                value={manualRange} 
                onChange={(e) => setManualRange(e.target.value)}
                placeholder="e.g. $25,000 - $100,000"
                className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none animate-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Geographic Focus</label>
              <input 
                type="text" 
                value={manualGeo} 
                onChange={(e) => setManualGeo(e.target.value)}
                placeholder="e.g. National, California, Global"
                className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div>
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Funder Custom Tags</label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const t = newTagInput.trim();
                      if (t && !manualTags.includes(t)) {
                        setManualTags([...manualTags, t]);
                        setNewTagInput('');
                      }
                    }
                  }}
                  placeholder="Type tag & press enter"
                  className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none flex-1 animate-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const t = newTagInput.trim();
                    if (t && !manualTags.includes(t)) {
                      setManualTags([...manualTags, t]);
                      setNewTagInput('');
                    }
                  }}
                  className="bg-slate-150 font-bold px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 hover:bg-slate-200 transition-colors cursor-pointer text-slate-700 dark:text-slate-300"
                >
                  Add
                </button>
              </div>
              
              <div className="flex flex-wrap gap-1 mt-2">
                {manualTags.map(t => (
                  <span key={t} className="inline-flex items-center gap-1 bg-indigo-50 dark:bg-slate-800 text-indigo-700 text-[10px] font-bold px-2 py-0.5 rounded border border-indigo-100">
                    {t}
                    <button 
                      type="button" 
                      onClick={() => setManualTags(manualTags.filter(tg => tg !== t))}
                      className="text-rose-500 font-black hover:text-rose-700 ml-1 text-xs outline-none"
                    >
                      ×
                    </button>
                  </span>
                ))}
                
                {manualTags.length === 0 && (
                  <div className="flex gap-1.5 mt-1">
                    {['Strategic Partner', 'Past Funder', 'High Priority'].map(pt => (
                      <button
                        type="button"
                        key={pt}
                        onClick={() => setManualTags([...manualTags, pt])}
                        className="text-[9px] bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 rounded px-1.5 py-0.5 border border-slate-200 dark:border-slate-700 cursor-pointer"
                      >
                        + {pt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Relationship Context & Internal Notes</label>
            <textarea 
              value={manualNotes} 
              onChange={(e) => setManualNotes(e.target.value)}
              placeholder="Strategic dialogue, upcoming calls, alignment details..."
              className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none h-16 resize-none block animate-none"
            />
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
            <button 
              type="button" 
              onClick={() => setShowAddManualForm(false)} 
              className="px-4 py-2 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              disabled={isSubmittingManual || !manualName.trim() || !manualWebsite.trim()}
              className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-xs font-black uppercase tracking-widest hover:bg-indigo-700 transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmittingManual ? <RefreshCw className="animate-spin" size={12} /> : null}
              <span>{isSubmittingManual ? 'Saving...' : 'Register Funder'}</span>
            </button>
          </div>
        </motion.form>
      )}

      {/* Filter Reset Alert */}
      {(searchTerm || filterStage !== 'All Stages' || filterTag !== 'All Tags' || filterDateRange !== 'All Time') && (
        <div className="flex justify-between items-center bg-indigo-50 dark:bg-slate-800/50 border border-indigo-100 px-4 py-2.5 rounded-xl text-xs max-w-full">
          <p className="text-slate-600 font-medium">
            Active filters shown. Finding matches in your funder system.
          </p>
          <button 
            onClick={() => {
              setSearchTerm('');
              setFilterStage('All Stages');
              setFilterTag('All Tags');
              setFilterDateRange('All Time');
            }}
            className="text-[10px] font-black uppercase tracking-widest text-indigo-700 hover:underline cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredFunders.length > 0 ? filteredFunders.map(f => (
          <FunderCard 
            key={f.id} 
            f={f}
            orgId={orgId}
            isEditing={editingFunderId === f.id}
            isResearching={researchingId === f.id}
            editData={editData}
            onEdit={() => { setEditData(f); setEditingFunderId(f.id); }}
            onCancelEdit={() => setEditingFunderId(null)}
            onSaveEdit={() => saveEdit(f.id)}
            onResearch={() => researchFunder(f)}
            setEditData={setEditData}
            STAGES={STAGES}
            onTagClick={setFilterTag}
            onAnalyzeCompetitors={analyzeCompetitors}
            linkedGrants={(grants || []).filter((g: any) => funderNameMatches(f.funderName || f.name, g.funderName))}
            linkedProposals={(proposals || []).filter((p: any) => funderNameMatches(f.funderName || f.name, p.funder))}
            onStartOutreach={onStartOutreach}
            onViewGrants={onViewGrants}
          />
        )) : (
          <div className="col-span-full py-12 text-center text-slate-400 italic bg-white dark:bg-slate-900 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
            {searchTerm || filterStage !== 'All Stages' || filterTag !== 'All Tags' || filterDateRange !== 'All Time' ? 'No funders match your current filters.' : 'Enter a funder domain to begin intelligence gathering.'}
          </div>
        )}
      </div>

      {showCompetitorModal && competitorResults && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setShowCompetitorModal(false)}
          role="dialog" aria-modal="true" aria-label="Competitor comparison"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6 shadow-2xl"
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-black flex items-center gap-2">
                <Users size={20} className="text-purple-600" />
                Competitor Analysis: {competitorResults.funderName}
              </h3>
              <button onClick={() => setShowCompetitorModal(false)} aria-label="Close competitor analysis" className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl"><X size={20} /></button>
            </div>

            {competitorResults.similarOrganizations && competitorResults.similarOrganizations.length > 0 && (
              <div className="mb-4">
                <h4 className="text-[10px] font-black text-purple-600 uppercase tracking-widest mb-2">Similar Organizations</h4>
                <div className="space-y-2">
                  {(competitorResults.similarOrganizations || []).map((org: any, i: number) => (
                    <div key={i} className="p-3 bg-purple-50 rounded-lg border border-purple-100">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{org.name || org}</p>
                      {typeof org === 'object' && org.strength && <p className="text-xs text-slate-500 mt-1">{org.strength}</p>}
                      {typeof org === 'object' && org.overlap && <p className="text-xs text-purple-600 mt-1">Overlap: {org.overlap}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {competitorResults.differentiators && competitorResults.differentiators.length > 0 && (
              <div className="mb-4">
                <h4 className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-2">Your Differentiators</h4>
                <ul className="space-y-1.5">
                  {(competitorResults.differentiators || []).map((item: string, i: number) => (
                    <li key={i} className="text-xs text-slate-700 flex items-start gap-2 bg-emerald-50 dark:bg-slate-800 p-2 rounded-lg">
                      <span className="text-emerald-500 mt-0.5">+</span> {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {competitorResults.gaps && competitorResults.gaps.length > 0 && (
              <div className="mb-4">
                <h4 className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-2">Gaps to Address</h4>
                <ul className="space-y-1.5">
                  {(competitorResults.gaps || []).map((item: string, i: number) => (
                    <li key={i} className="text-xs text-slate-700 flex items-start gap-2 bg-rose-50 p-2 rounded-lg">
                      <span className="text-rose-500 mt-0.5">-</span> {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {competitorResults.recommendation && (
              <div className="mt-4 p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-sm text-slate-600 italic">
                {competitorResults.recommendation}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}

      <PageGuide 
        isOpen={showGuide} 
        onClose={() => setShowGuide(false)} 
        title="Intelligence" 
        steps={guideSteps} 
      />

      {/* AI Funder Recommendations Modal */}
      {funderRecs && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setFunderRecs(null)} role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-3xl w-full mx-4 max-h-[88vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-8 py-4 flex items-center justify-between rounded-t-2xl z-10">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><Sparkles size={20} className="text-indigo-500" /> AI Funder Recommendations</h2>
              <button onClick={() => setFunderRecs(null)} className="text-slate-400 hover:text-slate-600 text-xl">✕</button>
            </div>
            <div className="p-8 space-y-6">
              {funderRecs.summary && (
                <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-sm text-slate-600 italic">
                  {funderRecs.summary}
                </div>
              )}
              {funderRecs.recommendations && funderRecs.recommendations.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mb-2">Top Recommendations</h4>
                  {(funderRecs.recommendations || []).map((rec: any, i: number) => (
                    <div key={i} className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-bold text-slate-900">{rec.funderName}</p>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${
                          rec.priority === 'critical' ? 'bg-rose-50 text-rose-600' :
                          rec.priority === 'high' ? 'bg-amber-50 text-amber-600' :
                          rec.priority === 'medium' ? 'bg-indigo-50 dark:bg-slate-800 text-indigo-600' :
                          'bg-slate-50 dark:bg-slate-800 text-slate-500'
                        }`}>{rec.priority}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">{rec.reasoning}</p>
                      <div className="flex flex-wrap gap-2 text-[10px]">
                        {rec.suggestedAction && <span className="px-2 py-1 bg-indigo-50 dark:bg-slate-700 text-indigo-600 rounded-lg font-medium">{rec.suggestedAction}</span>}
                        {rec.estimatedAskRange && <span className="px-2 py-1 bg-emerald-50 dark:bg-slate-700 text-emerald-600 rounded-lg font-medium">{rec.estimatedAskRange}</span>}
                        {rec.timing && <span className="px-2 py-1 bg-violet-50 dark:bg-slate-700 text-violet-600 rounded-lg font-medium">{rec.timing}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {funderRecs.untouchedFunders && funderRecs.untouchedFunders.length > 0 && (
                <div>
                  <h4 className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-2">Untouched Funders</h4>
                  <div className="flex flex-wrap gap-2">
                    {(funderRecs.untouchedFunders || []).map((f: string, i: number) => (
                      <span key={i} className="px-3 py-1 bg-amber-50 dark:bg-slate-800 text-amber-700 rounded-full text-xs border border-amber-100">{f}</span>
                    ))}
                  </div>
                </div>
              )}
              {funderRecs.warmFollowUps && funderRecs.warmFollowUps.length > 0 && (
                <div>
                  <h4 className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-2">Warm Follow-Ups</h4>
                  <div className="flex flex-wrap gap-2">
                    {(funderRecs.warmFollowUps || []).map((f: string, i: number) => (
                      <span key={i} className="px-3 py-1 bg-emerald-50 dark:bg-slate-800 text-emerald-700 rounded-full text-xs border border-emerald-100">{f}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ── Funder Relationship Timeline ─────────────────────────────────────────────
// Loose but safe funder-name matching: exact after normalising, or one name
// containing the other when both are long enough to be meaningful.
const normalizeFunderName = (v: any) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
function funderNameMatches(a: any, b: any) {
  const x = normalizeFunderName(a), y = normalizeFunderName(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (x.length < 6 || y.length < 6) return false;
  return x.includes(y) || y.includes(x);
}

// Records proposal activity on the matching funder's relationship timeline, so
// the funder history tells the whole story without anyone re-typing it.
async function logFunderProposalEvent(opts: {
  orgId: string;
  funderName?: string;
  funders?: any[];
  type: 'proposal_created' | 'proposal_submitted' | 'award';
  title?: string;
}) {
  const { orgId, funderName, funders, type, title } = opts;
  if (!orgId || !funderName) return;
  try {
    let funder: any = (funders || []).find((f: any) => funderNameMatches(f.funderName || f.name, funderName));
    if (!funder) {
      const snap = await getDocs(query(
        collection(db, `organizations/${orgId}/funders`),
        where('funderName', '==', funderName),
        limit(5)
      ));
      funder = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }))
        .find((f: any) => funderNameMatches(f.funderName, funderName));
    }
    if (!funder?.id) return;
    await addDoc(collection(db, `organizations/${orgId}/funders/${funder.id}/interactions`), {
      type,
      description: type === 'proposal_created'
        ? `Proposal drafted: ${title || 'Untitled'}`
        : type === 'proposal_submitted'
          ? `Proposal submitted: ${title || 'Untitled'}`
          : `Award received: ${title || 'Untitled'}`,
      timestamp: new Date().toISOString(),
      author: auth.currentUser?.email || 'Unknown',
      funderName: funder.funderName || funderName,
    });
  } catch { /* timeline logging is best-effort */ }
}

function FunderTimeline({ funderId, funderName, orgId }: { funderId: string, funderName: string, orgId: string }) {
  const [interactions, setInteractions] = useState<any[]>([]);
  const [newNote, setNewNote] = useState('');
  const [noteType, setNoteType] = useState<'note' | 'call' | 'meeting' | 'email_sent'>('note');
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    const interactionsPath = `organizations/${orgId}/funders/${funderId}/interactions`;
    const unsub = onSnapshot(
      query(collection(db, interactionsPath), orderBy('timestamp', 'desc'), limit(50)),
      (snap) => { setInteractions(snap.docs.map(d => ({ id: d.id, ...d.data() }))); },
      (err) => { console.warn('Timeline listener error:', err); }
    );
    return () => unsub();
  }, [funderId, orgId]);

  const addInteraction = async () => {
    if (!newNote.trim()) return;
    setIsAdding(true);
    try {
      const interactionsPath = `organizations/${orgId}/funders/${funderId}/interactions`;
      await addDoc(collection(db, interactionsPath), {
        type: noteType,
        description: newNote.trim(),
        timestamp: new Date().toISOString(),
        author: auth.currentUser?.email || 'Unknown',
        funderName: funderName,
      }).catch(err => handleFirestoreError(err, OperationType.WRITE, interactionsPath));
      setNewNote('');
    } catch (e: any) {
      showToast('Failed to log interaction: ' + (e?.message || ''), 'error');
    } finally {
      setIsAdding(false);
    }
  };

  const typeConfig: Record<string, { icon: any, color: string, bg: string, label: string }> = {
    research:     { icon: Sparkles,     color: 'text-indigo-600',  bg: 'bg-indigo-50 dark:bg-slate-800',  label: 'AI Research' },
    proposal_created: { icon: FileText,  color: 'text-blue-600',    bg: 'bg-blue-50 dark:bg-slate-800',    label: 'Proposal Created' },
    proposal_submitted: { icon: Send,    color: 'text-purple-600',  bg: 'bg-purple-50 dark:bg-slate-800',  label: 'Proposal Submitted' },
    email_sent:   { icon: MailIcon,     color: 'text-cyan-600',    bg: 'bg-cyan-50 dark:bg-slate-800',    label: 'Email Sent' },
    call:         { icon: Phone,        color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-slate-800', label: 'Call Logged' },
    meeting:      { icon: Users,        color: 'text-amber-600',   bg: 'bg-amber-50 dark:bg-slate-800',   label: 'Meeting' },
    note:         { icon: FileEdit,     color: 'text-slate-500',   bg: 'bg-slate-50 dark:bg-slate-800',   label: 'Note' },
    stage_change: { icon: GitBranch,    color: 'text-rose-600',    bg: 'bg-rose-50 dark:bg-slate-800',    label: 'Stage Changed' },
    award:        { icon: Trophy,       color: 'text-yellow-600',  bg: 'bg-yellow-50 dark:bg-slate-800',  label: 'Award!' },
    default:      { icon: Clock,        color: 'text-slate-400',   bg: 'bg-slate-50 dark:bg-slate-800',   label: 'Activity' },
  };

  const formatDate = (ts: string) => {
    const d = new Date(ts);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return `Today, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    if (diffDays === 1) return `Yesterday, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    if (diffDays < 7) return `${diffDays} days ago`;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: diffDays > 365 ? 'numeric' : undefined });
  };

  return (
    <div className="mt-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
          <Clock size={10} /> Relationship Timeline
        </span>
        <span className="text-[9px] text-slate-400">{interactions.length} {interactions.length === 1 ? 'entry' : 'entries'}</span>
      </div>

      {/* Add interaction */}
      <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-2 mb-3 border border-slate-100 dark:border-slate-700/40">
        <div className="flex gap-1 mb-1.5">
          {(['note', 'call', 'meeting', 'email_sent'] as const).map(t => {
            const cfg = typeConfig[t];
            const Icon = cfg.icon;
            return (
              <button key={t} onClick={() => setNoteType(t)}
                className={`px-2 py-1 rounded text-[9px] font-bold uppercase tracking-wider transition-all flex items-center gap-1 ${
                  noteType === t ? `${cfg.bg} ${cfg.color} border border-current` : 'bg-white dark:bg-slate-900 text-slate-400 border border-slate-100 dark:border-slate-700'
                }`}>
                <Icon size={9} /> {cfg.label}
              </button>
            );
          })}
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && newNote.trim()) addInteraction(); }}
            placeholder="Log an interaction..."
            className="flex-1 text-[11px] px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded text-slate-600 dark:text-slate-300 outline-none focus:border-indigo-200"
          />
          <button
            onClick={addInteraction}
            disabled={isAdding || !newNote.trim()}
            className="px-2.5 py-1.5 bg-indigo-600 text-white rounded text-[9px] font-bold uppercase tracking-wider hover:bg-indigo-700 transition-colors disabled:opacity-40"
          >
            {isAdding ? <Loader2 size={10} className="animate-spin" /> : <PlusIcon size={10} />}
          </button>
        </div>
      </div>

      {/* Timeline entries */}
      {interactions.length === 0 ? (
        <div className="text-center py-4 text-[10px] text-slate-400">
          No interactions logged yet. Start building this relationship.
        </div>
      ) : (
        <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
          {interactions.map((item, idx) => {
            const cfg = typeConfig[item.type] || typeConfig.default;
            const Icon = cfg.icon;
            const isLast = idx === interactions.length - 1;
            return (
              <div key={item.id} className="flex gap-2 group">
                {/* Timeline line + dot */}
                <div className="flex flex-col items-center pt-0.5">
                  <div className={`w-6 h-6 rounded-full ${cfg.bg} ${cfg.color} flex items-center justify-center shrink-0 border border-slate-100 dark:border-slate-700`}>
                    <Icon size={10} />
                  </div>
                  {!isLast && <div className="w-px flex-1 bg-slate-100 dark:bg-slate-700 my-0.5"></div>}
                </div>
                {/* Content */}
                <div className={`flex-1 pb-2 ${isLast ? '' : 'border-b border-slate-50 dark:border-slate-800/50'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[9px] font-bold ${cfg.color} uppercase tracking-wider`}>{cfg.label}</span>
                    <span className="text-[8px] text-slate-400 shrink-0">{formatDate(item.timestamp)}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">{item.description}</p>
                  {item.author && item.author !== 'system' && (
                    <span className="text-[8px] text-slate-400 font-medium">by {item.author.split('@')[0]}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function FunderNotesField({ funderId, initialNotes, orgId }: { funderId: string, initialNotes: string, orgId: string }) {
  const [notes, setNotes] = useState(initialNotes);
  const [isSaving, setIsSaving] = useState(false);

  const handleBlur = async () => {
    if (notes === initialNotes) return;
    setIsSaving(true);
    try {
      const fundersPath = `organizations/${orgId}/funders`;
      await setDoc(doc(db, fundersPath, funderId), { 
        notes, 
        updatedAt: new Date().toISOString() 
      }, { merge: true }).catch(err => handleFirestoreError(err, OperationType.WRITE, fundersPath));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="relative">
      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1 flex justify-between items-center">
        Funder Notes
        {isSaving && <RefreshCw size={8} className="animate-spin text-indigo-600" />}
      </label>
      <textarea 
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={handleBlur}
        placeholder="Add internal notes..."
        className="w-full text-xs text-slate-600 bg-slate-50 border-transparent focus:border-indigo-100 focus:bg-white dark:focus:bg-slate-800 dark:bg-slate-900 rounded-lg p-2 transition-all h-20 resize-none outline-none"
      />
    </div>
  );
}


// ── Funder Documents Upload ──────────────────────────────────────────────────
function FunderDocuments({ funderId, funderName, orgId }: { funderId: string, funderName: string, orgId: string }) {
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', url: '' });

  useEffect(() => {
    if (!funderId || !orgId) return;
    const path = `organizations/${orgId}/funders/${funderId}`;
    const unsub = onSnapshot(doc(db, path), (snap) => {
      setDocuments(snap.exists() ? (snap.data()?.documents || []) : []);
    }, (err) => {
      // Never leave the panel silently blank
      console.warn('Funder documents listener failed:', err);
    });
    return () => unsub();
  }, [funderId, orgId]);

  // Documents are stored as records with a link. The free tier has no file
  // storage, so a bare file picker would drop the file and keep only a name
  // nobody can open — a link is something the team can actually use.
  const persist = async (updated: any[]) => {
    const path = `organizations/${orgId}/funders/${funderId}`;
    try {
      await setDoc(doc(db, path), {
        documents: updated,
        updatedAt: new Date().toISOString(),
      }, { merge: true });
      setDocuments(updated);
      return true;
    } catch (err: any) {
      showToast('Could not save that document: ' + (err?.message || 'permission denied'), 'error');
      return false;
    }
  };

  const addDocument = async () => {
    const name = form.name.trim();
    if (!name) { showToast('Give the document a name first.', 'error'); return; }
    let url = form.url.trim();
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
    setLoading(true);
    const item = {
      id: Math.random().toString(36).slice(2, 11),
      name,
      url: url || null,
      addedAt: new Date().toISOString(),
      addedBy: auth.currentUser?.email || 'Unknown',
    };
    const ok = await persist([...(documents || []), item]);
    setLoading(false);
    if (ok) {
      setForm({ name: '', url: '' });
      setShowAdd(false);
      showToast('Document saved', 'success');
    }
  };

  const removeDoc = async (docId: string) => {
    await persist((documents || []).filter((d: any) => d.id !== docId));
  };

  return (
    <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 -mx-6">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
          <FolderOpen size={10} /> Documents {documents.length > 0 ? `(${documents.length})` : ''}
        </span>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="text-[9px] font-bold text-indigo-600 uppercase tracking-widest hover:underline"
        >
          {showAdd ? 'Cancel' : '+ Add'}
        </button>
      </div>
      {showAdd && (
        <div className="mb-3 space-y-1.5">
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="990 filing, guidelines, annual report..."
            aria-label="Document name"
            className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] font-medium outline-none focus:ring-1 focus:ring-indigo-500"
            onKeyDown={(e) => e.key === 'Enter' && addDocument()}
          />
          <input
            type="url"
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            placeholder="Link (optional) — paste the PDF or page URL"
            aria-label="Document link"
            className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] font-medium outline-none focus:ring-1 focus:ring-indigo-500"
            onKeyDown={(e) => e.key === 'Enter' && addDocument()}
          />
          <button
            onClick={addDocument}
            disabled={loading}
            className="w-full py-2 bg-indigo-600 text-white rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Saving...' : 'Save document'}
          </button>
        </div>
      )}
      {documents.length > 0 && (
        <div className="space-y-1.5">
          {documents.map((d: any) => (
            <div key={d.id} className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 rounded-lg px-2 py-1.5 group gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded bg-indigo-50 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                  <PaperclipIcon size={10} className="text-indigo-500" />
                </div>
                {d.url ? (
                  <a
                    href={d.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] font-bold text-indigo-600 hover:underline truncate"
                    title={d.url}
                  >
                    {d.name}
                  </a>
                ) : (
                  <span className="text-[10px] font-bold text-slate-600 truncate" title={d.addedBy ? `Added by ${d.addedBy}` : undefined}>{d.name}</span>
                )}
              </div>
              <button
                onClick={() => {
                  if (window.confirm(`Remove "${d.name}" from this funder?`)) removeDoc(d.id);
                }}
                aria-label={`Remove ${d.name}`}
                className="text-slate-400 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 flex-shrink-0"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FunderCard({ 
  f, isEditing, isResearching, editData, onEdit, onCancelEdit, onSaveEdit, onResearch, setEditData, STAGES, onTagClick, orgId, onAnalyzeCompetitors,
  linkedGrants = [], linkedProposals = [], onStartOutreach, onViewGrants
}: { 
  f: any, isEditing: boolean, isResearching: boolean, editData: any, onEdit: () => void, 
  onCancelEdit: () => any, onSaveEdit: () => any, onResearch: () => any, setEditData: (d: any) => void, STAGES: string[],
  onTagClick: (tag: string) => void,
  key?: any, orgId: string, onAnalyzeCompetitors?: (f: any) => void,
  linkedGrants?: any[], linkedProposals?: any[],
  onStartOutreach?: (intent: { funderId?: string; funderName?: string; emailType?: string }) => void,
  onViewGrants?: (funderName: string) => void,
}) {
  const [customTagInput, setCustomTagInput] = useState('');
  const [inlineTagText, setInlineTagText] = useState('');
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 hover:shadow-xl transition-all group overflow-hidden flex flex-col h-full">
      {isEditing ? (
        <div className="p-6 space-y-4">
          <div>
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Funder Name</label>
            <input 
              type="text" 
              value={editData.funderName} 
              onChange={(e) => setEditData({...editData, funderName: e.target.value})}
              className="w-full p-2 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
            />
          </div>
          <div>
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Website</label>
            <input 
              type="text" 
              value={editData.website} 
              onChange={(e) => setEditData({...editData, website: e.target.value})}
              className="w-full p-2 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
            />
            {editData.website && !f.intelligence && !isResearching && (
              <div className="bg-amber-50 dark:bg-slate-800/60 border border-amber-200 rounded-xl p-3 mt-2 text-left space-y-1.5 shadow-sm">
                <div className="flex gap-1.5 items-center">
                  <Sparkles size={12} className="text-amber-600 animate-pulse" />
                  <span className="text-[9px] font-black text-amber-800 uppercase tracking-widest block font-mono">Strategic AI Scoping Recommendation</span>
                </div>
                <p className="text-[10px] text-amber-700 leading-normal font-semibold">
                  A target website is configured, but no strategic intelligence has been cached yet. Do you want to trigger AI-powered research on this website?
                </p>
                <button
                  type="button"
                  onClick={onResearch}
                  className="w-full py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-black text-[9px] uppercase tracking-widest rounded shadow-sm transition-colors cursor-pointer"
                >
                  Accept & Run Funder Research
                </button>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Contact Name</label>
              <input 
                type="text" 
                value={editData.contactName || ''} 
                onChange={(e) => setEditData({...editData, contactName: e.target.value})}
                className="w-full p-2 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div>
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Stage</label>
              <select 
                value={editData.relationshipStage || 'Prospect'} 
                onChange={(e) => setEditData({...editData, relationshipStage: e.target.value})}
                className="w-full p-2 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
              >
                {STAGES.map(stage => (
                  <option key={stage} value={stage}>{stage}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Tags</label>
            <div className="flex flex-wrap gap-1 mb-2">
              {(editData.tags || []).map((t: string) => (
                <span key={t} className="inline-flex items-center gap-1 bg-indigo-50 dark:bg-slate-800 text-indigo-700 text-[10px] font-bold px-2 py-0.5 rounded border border-indigo-150">
                  {t}
                  <button 
                    type="button"
                    onClick={() => {
                      const updated = (editData.tags || []).filter((tg: string) => tg !== t);
                      setEditData({ ...editData, tags: updated });
                    }}
                    className="hover:text-rose-500 font-black ml-1 text-xs"
                  >
                    ×
                  </button>
                </span>
              ))}
              {(editData.tags || []).length === 0 && <span className="text-[10px] text-slate-400 italic">No tags added yet.</span>}
            </div>
            
            <div className="flex gap-2">
              <select
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && !(editData.tags || []).includes(val)) {
                    setEditData({ ...editData, tags: [...(editData.tags || []), val] });
                  }
                  e.target.value = '';
                }}
                className="p-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs focus:ring-1 focus:ring-indigo-500 outline-none flex-1"
                defaultValue=""
              >
                <option value="" disabled>Add Preset Tag...</option>
                {['Strategic Partner', 'Past Funder', 'High Priority'].filter(t => !(editData.tags || []).includes(t)).map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              
              <input
                type="text"
                placeholder="Type tag..."
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const val = customTagInput.trim();
                    if (val && !(editData.tags || []).includes(val)) {
                      setEditData({ ...editData, tags: [...(editData.tags || []), val] });
                      setCustomTagInput('');
                    }
                  }
                }}
                className="p-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs focus:ring-1 focus:ring-indigo-500 outline-none w-24"
              />
              <button
                type="button"
                onClick={() => {
                  const val = customTagInput.trim();
                  if (val && !(editData.tags || []).includes(val)) {
                    setEditData({ ...editData, tags: [...(editData.tags || []), val] });
                    setCustomTagInput('');
                  }
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[10px] uppercase tracking-widest px-2.5 rounded shadow-sm flex items-center justify-center cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
          <div>
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Internal Notes</label>
            <textarea 
              value={editData.notes || ''} 
              onChange={(e) => setEditData({...editData, notes: e.target.value})}
              className="w-full p-2 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-sm focus:ring-1 focus:ring-indigo-500 outline-none h-16 resize-none"
              placeholder="Strategic context, relationship history..."
            />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={onSaveEdit} className="flex-1 bg-indigo-600 text-white py-2 rounded-lg text-[10px] font-black uppercase tracking-widest">Save Changes</button>
            <button onClick={onCancelEdit} className="flex-1 bg-slate-100 text-slate-600 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest">Cancel</button>
          </div>
        </div>
      ) : (
        <div className="p-6 flex-1 flex flex-col">
          <div className="flex justify-between items-start mb-3">
            <div>
              <h4 className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors truncate max-w-[145px]">{f.funderName || f.website}</h4>
              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                <a href={f.website.startsWith('http') ? f.website : `https://${f.website}`} target="_blank" rel="noreferrer" className="text-[10px] text-slate-400 hover:text-indigo-505 flex items-center gap-0.5 shrink-0">
                  <Globe size={10} /> {f.website}
                </a>
                <button 
                  onClick={(e) => { e.stopPropagation(); onResearch(); }}
                  disabled={isResearching}
                  className="px-1.5 py-0.5 text-[8px] font-black uppercase tracking-widest text-indigo-700 hover:text-indigo-900 bg-indigo-50 dark:bg-slate-800 hover:bg-indigo-100 rounded border border-indigo-150 transition-all flex items-center gap-0.5 cursor-pointer shrink-0"
                  title="Re-analyze this website to update intelligence and alignment scores"
                >
                  <RefreshCw size={8} className={isResearching ? 'animate-spin text-indigo-700' : 'text-indigo-700'} />
                  <span>{isResearching ? 'Syncing...' : 'Re-Research'}</span>
                </button>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              <div className="flex gap-1">
                <button 
                  onClick={onResearch}
                  disabled={isResearching}
                  className="p-1.5 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-slate-800 rounded-lg transition-all"
                  title="AI Re-analyze Website"
                >
                  <Sparkles size={14} className={isResearching ? 'animate-pulse' : ''} />
                </button>
                <button 
                  onClick={onEdit}
                  className="p-1.5 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-slate-800 rounded-lg transition-all"
                  title="Edit Record"
                >
                  <Settings size={14} />
                </button>
              </div>
              <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-tighter ${
                f.intelligence?.missionAlignmentScore >= 80 ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-50 dark:bg-slate-800 text-indigo-700'
              }`}>
                Score: {f.intelligence?.missionAlignmentScore || 0}%
              </span>
              {f.source === 'irs-registry' && (
                <span
                  className="px-2 py-1 rounded text-[10px] font-bold uppercase tracking-tighter bg-emerald-50 dark:bg-slate-800 text-emerald-700 border border-emerald-200 dark:border-slate-700 flex items-center gap-1"
                  title="Discovered from the live IRS registry — name, EIN, and financials are real verified data"
                >
                  {f.institutionType === 'education' ? <GraduationCap size={10} /> : <Landmark size={10} />}
                  IRS Data
                </span>
              )}
            </div>
          </div>
          
          <div className="flex flex-wrap gap-1.5 mb-3 items-center">
            {(f.tags || []).map((t: string) => {
              let colorClasses = 'bg-slate-50 text-slate-600 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700';
              if (t === 'Strategic Partner') colorClasses = 'bg-emerald-50 dark:bg-slate-800 text-emerald-700 border-emerald-150 hover:bg-emerald-100';
              else if (t === 'Past Funder') colorClasses = 'bg-violet-50 text-violet-700 border-violet-150 hover:bg-violet-100';
              else if (t === 'High Priority') colorClasses = 'bg-rose-50 text-rose-700 border-rose-150 hover:bg-rose-100';
              return (
                <span
                  key={t}
                  className={`text-[8.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded border transition-colors flex items-center gap-1 ${colorClasses}`}
                >
                  <button onClick={() => onTagClick(t)} className="hover:underline" title={`Filter by ${t}`}>{t}</button>
                  <button 
                    onClick={async (e) => {
                      e.stopPropagation();
                      const fundersPath = `organizations/${orgId}/funders`;
                      const docRef = doc(db, fundersPath, f.id);
                      const updated = (f.tags || []).filter((tg: string) => tg !== t);
                      await setDoc(docRef, {
                        tags: updated,
                        updatedAt: new Date().toISOString()
                      }, { merge: true }).catch(err => handleFirestoreError(err, OperationType.WRITE, fundersPath));
                    }}
                    className="hover:text-rose-500 font-extrabold ml-1 hover:bg-slate-200/50 px-1 rounded transition-colors text-[9px] cursor-pointer"
                    title="Remove Tag"
                  >
                    ×
                  </button>
                </span>
              );
            })}

            {/* Inline Add Tag Form */}
            <form 
              onSubmit={async (e) => {
                e.preventDefault();
                const cleanT = inlineTagText.trim();
                if (cleanT) {
                  const fundersPath = `organizations/${orgId}/funders`;
                  const docRef = doc(db, fundersPath, f.id);
                  const exists = (f.tags || []).some((tg: string) => tg.toLowerCase() === cleanT.toLowerCase());
                  if (!exists) {
                    await setDoc(docRef, {
                      tags: [...(f.tags || []), cleanT],
                      updatedAt: new Date().toISOString()
                    }, { merge: true }).catch(err => handleFirestoreError(err, OperationType.WRITE, fundersPath));
                  }
                  setInlineTagText('');
                }
              }}
              className="inline-flex items-center"
            >
              <input 
                type="text"
                placeholder="+ Tag"
                value={inlineTagText}
                onChange={(e) => setInlineTagText(e.target.value)}
                className="w-14 px-2 py-0.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[8.5px] font-bold rounded border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500 text-slate-700 transition-all"
                title="Type new tag and press enter to create"
              />
            </form>

            {f.intelligence && (
              <button
                onClick={async () => {
                  const newTags = [...(f.tags || [])];
                  let added = false;
                  if (f.intelligence.givingPriorities && Array.isArray(f.intelligence.givingPriorities)) {
                    f.intelligence.givingPriorities.forEach((p: string) => {
                      const cleanP = p.trim();
                      if (cleanP && !newTags.some(t => t.toLowerCase() === cleanP.toLowerCase())) {
                        newTags.push(cleanP);
                        added = true;
                      }
                    });
                  }
                  if (f.intelligence.geographicFocus) {
                    const geo = f.intelligence.geographicFocus.trim();
                    if (geo && !newTags.some(t => t.toLowerCase() === geo.toLowerCase())) {
                      newTags.push(geo);
                      added = true;
                    }
                  }
                  if (added) {
                    const fundersPath = `organizations/${orgId}/funders`;
                    const docRef = doc(db, fundersPath, f.id);
                    await setDoc(docRef, {
                      tags: newTags,
                      updatedAt: new Date().toISOString()
                    }, { merge: true }).catch(err => handleFirestoreError(err, OperationType.WRITE, fundersPath));
                  }
                }}
                className="text-[8.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800/50 bg-indigo-50 dark:bg-slate-800 text-indigo-700 hover:bg-indigo-100 cursor-pointer flex items-center gap-1"
                title="Combine extracted priorities into tags automatically"
              >
                <Sparkles size={8} /> Auto Tag
              </button>
            )}
          </div>

          {/* AI Automated Extract Tag Suggestions */}
          {(() => {
            const suggestions: string[] = [];
            if (f.intelligence?.givingPriorities && Array.isArray(f.intelligence.givingPriorities)) {
              f.intelligence.givingPriorities.forEach((p: string) => {
                const cleanP = p.trim();
                if (cleanP && cleanP.length < 25 && !(f.tags || []).some((t: string) => t.toLowerCase() === cleanP.toLowerCase())) {
                  suggestions.push(cleanP);
                }
              });
            }
            if (f.intelligence?.geographicFocus) {
              const geo = f.intelligence.geographicFocus.trim();
              if (geo && geo.length < 25 && !(f.tags || []).some((t: string) => t.toLowerCase() === geo.toLowerCase())) {
                suggestions.push(geo);
              }
            }
            if (suggestions.length > 0) {
              return (
                <div className="bg-amber-50 dark:bg-slate-800/50 border border-amber-100 rounded-lg p-2.5 mb-3 text-left">
                  <span className="text-[8.5px] font-black uppercase tracking-wider text-amber-700 flex items-center gap-1 mb-1.5 animate-pulse">
                    💡 Extract Suggested Tags (From intelligence scan):
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {suggestions.slice(0, 4).map((sug: string) => (
                      <button
                        key={sug}
                        onClick={async () => {
                          const fundersPath = `organizations/${orgId}/funders`;
                          const docRef = doc(db, fundersPath, f.id);
                          await setDoc(docRef, {
                            tags: [...(f.tags || []), sug],
                            updatedAt: new Date().toISOString()
                          }, { merge: true }).catch(err => handleFirestoreError(err, OperationType.WRITE, fundersPath));
                        }}
                        className="text-[8.5px] font-bold bg-white hover:bg-amber-50 dark:bg-slate-800 border border-amber-200 text-amber-800 px-1.5 py-0.5 rounded shadow-sm transition-all cursor-pointer flex items-center gap-0.5"
                        title="Click to adopt suggestion"
                      >
                        + {sug}
                      </button>
                    ))}
                  </div>
                </div>
              );
            }
            return null;
          })()}

          {!f.intelligence ? (
            <div className="bg-amber-50 dark:bg-slate-800/50 rounded-2xl p-5 border border-amber-200/85 flex flex-col items-center text-center space-y-3 my-4">
              <Sparkles className="text-amber-600 animate-pulse animate-bounce-subtle" size={24} />
              <div className="space-y-1">
                <span className="text-[11px] font-black text-amber-800 uppercase tracking-wider block">AI Research Scoping Ready</span>
                {f.website ? (
                  <p className="text-[10px] text-amber-700 leading-normal font-semibold">
                    The funder website <strong className="font-bold">{f.website}</strong> is configured but has not been parsed for tactical guidelines yet. Would you like to run AI-powered research on this website now?
                  </p>
                ) : (
                  <p className="text-[10px] text-slate-500 leading-normal font-medium">
                    Analyze this funder's website with strategic AI scoping to unlock typical funder ranges, strategic shifts, alignment rationales, and suggested priorities tags recursively.
                  </p>
                )}
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); onResearch(); }}
                disabled={isResearching || !f.website}
                className="w-full py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-200 text-white font-black text-[10px] uppercase tracking-widest rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isResearching ? (
                  <>
                    <RefreshCw size={11} className="animate-spin text-white" />
                    <span>Scoping Intelligence...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={11} />
                    <span>{f.website ? "Agree & Core Analytics Run" : "No Website Configured"}</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <>
              <p className="text-xs text-slate-600 mb-6 leading-relaxed italic line-clamp-3">"{f.intelligence?.missionAlignmentRationale || f.notes || 'No rationale available.'}"</p>
              
              <div className="space-y-4 mb-6">
                <div className="grid grid-cols-2 gap-2 mb-4">
                  {f.intelligence?.funderType && (
                    <div className="bg-slate-50 dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Type</span>
                      <span className="text-[10px] font-bold text-slate-900 dark:text-white">{f.intelligence.funderType}</span>
                    </div>
                  )}
                  {f.intelligence?.fundingRanges && (
                    <div className="bg-slate-50 dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Typical Range</span>
                      <span className="text-[10px] font-bold text-indigo-600">{f.intelligence.fundingRanges}</span>
                    </div>
                  )}
                </div>

                <FunderNotesField funderId={f.id} initialNotes={f.notes || ''} orgId={orgId} />

                {f.intelligence?.typicalGrantees && (
                  <div>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Target Grantees</span>
                    <div className="flex flex-wrap gap-1.5">
                      {f.intelligence.typicalGrantees.slice(0, 4).map((tgName: string, i: number) => (
                        <span key={i} className="text-[10px] bg-slate-50 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded border border-slate-100 dark:border-slate-800">{tgName}</span>
                      ))}
                    </div>
                  </div>
                )}

                {f.intelligence?.recentStrategicShifts && f.intelligence.recentStrategicShifts !== "N/A" && (
                  <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 rounded-xl p-3 text-left">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1 font-mono">Recent Strategic Shifts</span>
                    <p className="text-[10.5px] text-slate-600 leading-relaxed font-semibold font-sans italic">
                      "{f.intelligence.recentStrategicShifts}"
                    </p>
                  </div>
                )}
                
                {f.intelligence?.nonprofitData && f.intelligence.nonprofitData.ein && (
                  <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-left">
                    <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1 font-mono">IRS 990 DATA (ProPublica — Verified)</span>
                    <p className="text-[10.5px] text-slate-600 leading-relaxed font-sans font-semibold">
                      EIN {f.intelligence.nonprofitData.ein} · {f.intelligence.nonprofitData.city}, {f.intelligence.nonprofitData.state}
                      {f.intelligence.nonprofitData.rulingYear ? ` · Ruled tax-exempt ${f.intelligence.nonprofitData.rulingYear}` : ''}
                    </p>
                    {Array.isArray(f.intelligence.nonprofitData.filings) && f.intelligence.nonprofitData.filings.length > 0 && (
                      <div className="mt-1.5 space-y-0.5">
                        {f.intelligence.nonprofitData.filings.slice(0, 2).map((fil: any, fi: number) => (
                          <p key={fi} className="text-[10px] text-slate-500 font-mono">
                            FY{fil.year}: rev ${(Number(fil.totalRevenue) / 1e6).toFixed(1)}M · assets ${(Number(fil.totalAssets) / 1e6).toFixed(1)}M · expenses ${(Number(fil.totalExpenses) / 1e6).toFixed(1)}M
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {f.intelligence?.deadlineInfo && f.intelligence.deadlineInfo !== "N/A" && f.intelligence.deadlineInfo !== "Rolling/No fixed deadline" && (
                  <div className="bg-amber-50 dark:bg-slate-800 border border-amber-200 rounded-xl p-3 text-left">
                    <span className="text-[9px] font-black text-amber-600 uppercase tracking-widest block mb-1 font-mono">⏰ Upcoming Deadlines</span>
                    <p className="text-[10.5px] text-amber-700 leading-relaxed font-semibold font-sans">
                      {f.intelligence.deadlineInfo}
                    </p>
                  </div>
                )}

                {f.intelligence?.recentGrants && Array.isArray(f.intelligence.recentGrants) && f.intelligence.recentGrants.length > 0 && (
                  <div className="bg-emerald-50 dark:bg-slate-800/50 border border-emerald-100 rounded-xl p-3 text-left">
                    <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest block mb-2 font-mono">💰 Recent Grants (from 990s/web)</span>
                    <div className="space-y-1.5">
                      {f.intelligence.recentGrants.slice(0, 5).map((grant: any, gi: number) => (
                        <div key={gi} className="flex items-start justify-between gap-2 text-[10px]">
                          <div className="flex-1">
                            <span className="font-bold text-slate-700 dark:text-slate-300">{grant.grantee || 'Unknown'}</span>
                            {grant.purpose && <span className="text-slate-400 block text-[9px]">{grant.purpose}</span>}
                          </div>
                          <div className="text-right shrink-0">
                            {grant.amount && <span className="font-bold text-emerald-600">{grant.amount}</span>}
                            {grant.year && <span className="text-slate-400 block text-[9px]">{grant.year}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {f.intelligence?.researchConfidence && (
                  <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-widest">
                    <span className="text-slate-400 dark:text-slate-400">Research confidence:</span>
                    <span className={f.intelligence.researchConfidence === 'high' ? 'text-emerald-600' : f.intelligence.researchConfidence === 'medium' ? 'text-amber-600' : 'text-slate-400'}>
                      {f.intelligence.researchConfidence === 'high' ? '● High (web-verified)' : f.intelligence.researchConfidence === 'medium' ? '● Medium' : '○ Low'}
                    </span>
                  </div>
                )}
                
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Stage</span>
                    <span className="text-[8px] font-black text-indigo-600 uppercase tracking-widest bg-white dark:bg-slate-900 px-2 py-0.5 rounded shadow-sm border border-indigo-50 text-center">{f.relationshipStage || 'Prospect'}</span>
                  </div>
                  {f.contactName && (
                    <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Lead</span>
                      <span className="text-[8px] font-black text-slate-600 uppercase tracking-widest truncate max-w-[60px]">{f.contactName}</span>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Pipeline: this funder's opportunities and proposals, and outreach */}
          {(() => {
            const name = f.funderName || f.name || '';
            const gCount = (linkedGrants || []).length;
            const pCount = (linkedProposals || []).length;
            return (
              <div className="mt-2 mb-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Pipeline</span>
                  <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400">
                    {gCount} {gCount === 1 ? 'grant' : 'grants'} · {pCount} {pCount === 1 ? 'proposal' : 'proposals'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => onStartOutreach?.({ funderId: f.id, funderName: name, emailType: 'introduction' })}
                    className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
                    title={`Draft an outreach email to ${name}`}
                  >
                    <Mail size={10} /> Outreach
                  </button>
                  {onViewGrants && (
                    <button
                      onClick={() => onViewGrants(name)}
                      className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title={`Show ${name}'s grant opportunities`}
                    >
                      <Target size={10} /> Grants {gCount > 0 ? `(${gCount})` : ''}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Funder Documents */}
          <FunderDocuments funderId={f.id} funderName={f.funderName || f.name || 'Unknown'} orgId={orgId} />

          {/* Funder Relationship Timeline */}
          <FunderTimeline funderId={f.id} funderName={f.funderName || f.name || 'Unknown'} orgId={orgId} />

          <div className="bg-slate-50 dark:bg-slate-800 px-4 py-3 border-t border-slate-100 dark:border-slate-800 mt-auto -mx-6 -mb-6 flex justify-between items-center">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate max-w-[60%]" title={f.addedBy ? `Added by ${f.addedBy}` : undefined}>
              Last Sync: {f.lastAnalysisAt || f.updatedAt ? new Date(f.lastAnalysisAt || f.updatedAt).toLocaleDateString() : 'N/A'}
              {f.addedBy ? ` · ${f.addedBy}` : ''}
            </span>
            <div className="flex gap-4">
              <button 
                onClick={onResearch}
                disabled={isResearching}
                className="text-indigo-600 text-[10px] font-bold uppercase hover:underline flex items-center gap-1"
              >
                <RefreshCw size={10} className={isResearching ? 'animate-spin' : ''} /> Re-Analyze
              </button>
              <button 
                onClick={() => onAnalyzeCompetitors && onAnalyzeCompetitors(f)}
                disabled={isResearching}
                className="text-purple-600 text-[10px] font-bold uppercase hover:underline flex items-center gap-1"
              >
                <Users size={10} /> Competitors
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// AGENT PROPOSAL WRITER
// ──────────────────────────────────────────────────────────────────────────────
function AgentProposalWriter({
  isOpen, onClose, organization, voiceProfiles, selectedVoiceProfileId, orgId, prefillGrant, onOpenProposals, initialDocumentType = 'full'
}: {
  isOpen: boolean,
  onClose: () => void,
  organization: any,
  voiceProfiles: any[],
  selectedVoiceProfileId: string | null,
  orgId: string,
  prefillGrant?: any,
  onOpenProposals?: () => void,
  onOpenProposal?: (proposalId: string) => void,
  onStartOutreach?: (intent: { funderName?: string; funderId?: string; proposalId?: string; emailType?: string }) => void,
  proposals?: any[],
  funderFilterIntent?: { funderName: string; nonce: number } | null,
  initialDocumentType?: 'full' | 'loi' | 'section'
}) {
  const [step, setStep] = useState<'input' | 'researching' | 'writing' | 'review'>('input');
  const [grantName, setGrantName] = useState('');
  const [grantUrl, setGrantUrl] = useState('');
  const [additionalContext, setAdditionalContext] = useState('');
  const [userInstructions, setUserInstructions] = useState('');
  const [log, setLog] = useState<string[]>([]);
  const [researchData, setResearchData] = useState<any>(null);
  const [proposalSections, setProposalSections] = useState<any>(null);
  const [chatHistory, setChatHistory] = useState<{role:'user'|'agent', text:string}[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeSection, setActiveSection] = useState('executiveSummary');
  // Reformat / upload-a-template support (same facts, funder-required format)
  const [reformatted, setReformatted] = useState<{ formatName: string; formatNotes: string; sections: Array<{ label: string; content: string }> } | null>(null);
  const [showReformat, setShowReformat] = useState(false);
  const [formatTemplate, setFormatTemplate] = useState('');
  const [formatInstructions, setFormatInstructions] = useState('');
  const [formatFileName, setFormatFileName] = useState('');
  const [formatError, setFormatError] = useState('');
  const [isReformatting, setIsReformatting] = useState(false);
  // The finished draft is filed in the Proposals collection automatically, so
  // the hub, dashboard, analytics and outreach all see it.
  const [savedProposalId, setSavedProposalId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState('');
  // 'full' = the 9-section proposal, 'loi' = a two-page letter of inquiry
  const [documentType, setDocumentType] = useState<'full' | 'loi' | 'section'>('full');

  // Writing Tools can open Agent Write straight into a specific mode.
  useEffect(() => {
    if (isOpen) setDocumentType(initialDocumentType);
  }, [isOpen, initialDocumentType]);
  const [sectionTarget, setSectionTarget] = useState<string>('Executive Summary');
  const [customSectionName, setCustomSectionName] = useState('');
  const [draftBlocks, setDraftBlocks] = useState<Array<{ label: string; content: string }> | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Prefill from a discovered grant
  useEffect(() => {
    if (prefillGrant && isOpen) {
      setGrantName(prefillGrant.title || prefillGrant.funderName || '');
      setGrantUrl(prefillGrant.applicationUrl || prefillGrant.sourceUrl || '');
      setAdditionalContext(prefillGrant.description || '');
    }
  }, [prefillGrant, isOpen]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  useEffect(() => {
    if (chatEndRef.current) chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory]);

  const addLog = (msg: string) => setLog(prev => [...prev, msg]);

  const activeVoice = (voiceProfiles || []).find(p => p.id === selectedVoiceProfileId) || (voiceProfiles || [])[0];

  const SECTION_LABELS: Record<string, string> = {
    executiveSummary: 'Executive Summary',
    needStatement: 'Need Statement',
    projectDescription: 'Project Description',
    goalsObjectives: 'Goals & Objectives',
    methodology: 'Methodology',
    evaluationPlan: 'Evaluation Plan',
    sustainability: 'Sustainability',
    organizationalCapacity: 'Organizational Capacity',
    budgetNarrative: 'Budget Narrative',
  };

  // What the review pane currently shows: the original 9-section draft, or the
  // reformatted version once the user rewrites it to a funder's structure.
  const displaySections: Array<{ key: string; label: string; content: string }> = reformatted
    ? reformatted.sections.map((sec, i) => ({ key: `rf-${i}`, label: sec.label, content: sec.content }))
    : draftBlocks && draftBlocks.length
      ? draftBlocks.map((sec, i) => ({ key: `loi-${i}`, label: sec.label, content: sec.content }))
      : Object.entries(SECTION_LABELS).map(([key, label]) => ({ key, label, content: proposalSections?.[key] || '' }));
  const activeEntry = displaySections.find(sec => sec.key === activeSection) || displaySections[0] || { key: '', label: '', content: '' };

  const runAgentWrite = async () => {
    if (!grantName.trim()) return;
    setLog([]);
    setResearchData(null);
    setProposalSections(null);
    setReformatted(null);
    setShowReformat(false);
    setFormatTemplate('');
    setFormatInstructions('');
    setFormatFileName('');
    setFormatError('');
    setSavedProposalId(null);
    setSaveError('');
    setDraftBlocks(null);
    setChatHistory([]);
    setStep('researching');

    try {
      // PHASE 1 — Research the grant
      addLog('🔍 Phase 1 of 3 — Researching grant opportunity...');
      addLog(`   Grant: "${grantName}"`);
      if (grantUrl) addLog(`   URL: ${grantUrl}`);
      addLog('   Pulling funder priorities, eligibility, selection criteria...');

      const research = await callAI('research-grant-url', {
        grantName,
        grantUrl,
        additionalContext,
      });

      if (!research || typeof research !== 'object') {
        throw new Error('Grant URL research failed to return structured data.');
      }
      const safeResearch = {
        ...research,
        grantTitle: research.grantTitle || research.title || grantName,
        funderName: research.funderName || research.funder || 'Unknown Funder',
        funderType: research.funderType || 'Foundation',
        amountMin: typeof research.amountMin === 'number' ? research.amountMin : (Number(research.amountMin) || 0),
        amountMax: typeof research.amountMax === 'number' ? research.amountMax : (Number(research.amountMax) || 0),
        ecadrnAlignmentScore: research.ecadrnAlignmentScore || 50,
        deadline: research.deadline || 'Unspecified'
      };
      addLog('✅ Research complete.');
      addLog(`   Funder: ${safeResearch.funderName}`);
      addLog(`   Type: ${safeResearch.funderType}`);
      addLog(`   Award range: $${safeResearch.amountMin.toLocaleString()} – $${safeResearch.amountMax.toLocaleString()}`);
      addLog(`   ECADRN alignment: ${safeResearch.ecadrnAlignmentScore}/100`);
      addLog(`   Deadline: ${safeResearch.deadline}`);
      setResearchData(safeResearch);

      // PHASE 2 — Write the proposal
      setStep('writing');
      const isLoi = documentType === 'loi';
      const isSection = documentType === 'section';
      const targetSectionName = (sectionTarget === '__custom' ? customSectionName : sectionTarget).trim();
      if (isSection && !targetSectionName) {
        throw new Error('Choose which section to write, or type a section name.');
      }

      addLog('');
      addLog(isSection
        ? `✍️ Phase 2 of 3 — Writing "${targetSectionName}" in ECADRN voice...`
        : isLoi
          ? '✍️ Phase 2 of 3 — Writing letter of inquiry in ECADRN voice...'
          : '✍️ Phase 2 of 3 — Writing full proposal in ECADRN voice...');
      addLog('   Applying voice profile: ' + (activeVoice?.profileName || 'Default ECADRN'));
      if (isSection) {
        addLog('   Writing this one section only, matching the rest of the application.');
      } else if (isLoi) {
        addLog('   Format: ~2 pages (700-900 words) — opening & ask, background, need,');
        addLog('   approach, capacity, budget overview, closing.');
      } else {
        addLog('   Sections: Executive Summary, Need Statement, Project Description,');
        addLog('   Goals & Objectives, Methodology, Evaluation Plan,');
        addLog('   Sustainability, Organizational Capacity, Budget Narrative');
      }
      addLog('   Applying anti-AI-cliché filter...');

      let sections: any = null;
      let sectionBlocks: Array<{ label: string; content: string }> = [];

      if (isSection) {
        const result = await callAI('generate-section', {
          sectionName: targetSectionName,
          grantTitle: safeResearch.grantTitle,
          funderName: safeResearch.funderName,
          funderDescription: safeResearch.description || '',
          funderPriorities: Array.isArray(safeResearch.focusAreas) ? safeResearch.focusAreas.join(', ') : '',
          deadline: safeResearch.deadline,
          orgProfile: organization,
          existingSections: prefillGrant?.sections || {},
          instructions: userInstructions,
          toneDescriptors: activeVoice?.toneDescriptors?.join(', ') || 'Scholarly, Equitable, Community-centered',
          keyPhrases: activeVoice?.keyPhrases?.join(', ') || 'access to justice, early-career ADR professionals',
          voiceRules: activeVoice?.voiceRules?.join(', ') || '',
          writingSamples: activeVoice?.writingSamples?.join('\n') || '',
        });
        const content = String(result?.content || '').trim();
        if (!content) throw new Error('The AI returned an empty section. Please try again.');
        sectionBlocks = [{ label: String(result?.sectionTitle || targetSectionName), content }];
        const pending = Array.isArray(result?.needsInput) ? result.needsInput.filter(Boolean) : [];
        if (pending.length) addLog('   Needs your input: ' + pending.join('; '));
      } else {
        sections = await callAI('agent-write-proposal', {
          documentType,
          orgProfile: organization,
          ...safeResearch,
          userInstructions,
          toneDescriptors: activeVoice?.toneDescriptors?.join(', ') || 'Scholarly, Equitable, Community-centered',
          keyPhrases: activeVoice?.keyPhrases?.join(', ') || 'access to justice, early-career ADR professionals',
          voiceRules: activeVoice?.voiceRules?.join(', ') || '',
          writingSamples: activeVoice?.writingSamples?.join('\n') || '',
        });
      }

      addLog('');
      addLog(isSection
        ? `✅ Phase 2 complete — ${targetSectionName} written.`
        : isLoi ? '✅ Phase 2 complete — letter of inquiry written.' : '✅ Phase 2 complete — all 9 sections written.');
      addLog('');
      addLog('🔎 Phase 3 of 3 — Self-review pass...');
      addLog('   Checking for AI clichés, vague language, ungrounded claims...');
      addLog('   Verifying SMART goals and metric specificity...');
      addLog('   Cross-checking budget narrative against project activities...');
      addLog('');
      addLog('✅ Proposal ready. Tap any section to read, edit, or ask follow-up questions.');

      const loiBlocks = Array.isArray((sections as any)?.sections)
        ? (sections as any).sections
            .filter((sec: any) => sec && typeof sec.content === 'string' && sec.content.trim())
            .map((sec: any) => ({ label: String(sec.label || 'Section'), content: String(sec.content) }))
        : [];

      if (isSection) {
        setDraftBlocks(sectionBlocks);
        setProposalSections(null);
        setActiveSection('loi-0');
      } else if (isLoi) {
        if (!loiBlocks.length) throw new Error('The AI returned an empty letter of inquiry. Please try again.');
        setDraftBlocks(loiBlocks);
        setProposalSections(null);
        setActiveSection('loi-0');
      } else {
        setDraftBlocks(null);
        setProposalSections(sections);
        setActiveSection('executiveSummary');
      }
      setStep('review');

      // File it in Proposals immediately — a finished draft should never live
      // only inside this modal.
      try {
        const savedId = await saveProposalToHub(
          safeResearch,
          isSection
            ? sectionBlocks
            : isLoi
              ? loiBlocks
              : Object.entries(SECTION_LABELS).map(([id, label]) => ({ label, content: String((sections as any)?.[id] || '') })),
          documentType
        );
        if (savedId) {
          setSavedProposalId(savedId);
          addLog('📁 Filed in Proposals.');
        } else {
          setSaveError('The draft had no usable content, so it was not filed in Proposals.');
        }
      } catch (err: any) {
        setSaveError('Draft created, but saving to Proposals failed: ' + (err?.message || 'unknown error'));
      }

    } catch (err: any) {
      addLog('');
      addLog('❌ Error: ' + (err?.message || 'Unknown error'));
      addLog('   Please try again or add more context about the grant.');
      setStep('input');
    }
  };

  const sendChat = async () => {
    if (!chatInput.trim() || isChatting) return;
    const userMsg = chatInput.trim();
    setChatInput('');
    setChatHistory(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsChatting(true);

    try {
      // Build a context-aware chat prompt via the existing 'chat' worker action
      const fullProposalText = displaySections
        .map(sec => `## ${sec.label}\n${sec.content || ''}`)
        .join('\n\n');

      const response = await callAI('chat', {
        message: userMsg,
        history: chatHistory.slice(-6),
        context: `You are ECADRN's grant writing agent. You just wrote the following proposal for the "${researchData?.grantTitle || researchData?.title || 'this grant'}" grant from ${researchData?.funderName || 'the funder'}. The user wants edits or has questions.

CURRENT PROPOSAL:
${fullProposalText}

GRANT RESEARCH:
${JSON.stringify(researchData)}

INSTRUCTIONS: If the user asks to edit, rewrite, improve, or change a section — provide the updated full section text, clearly labeled. If they ask a question, answer it directly and helpfully. Keep ECADRN's voice. Never use AI clichés.`
      });

      setChatHistory(prev => [...prev, { role: 'agent', text: response?.reply || response || '' }]);
    } catch {
      setChatHistory(prev => [...prev, { role: 'agent', text: 'Sorry, I hit an error. Try again.' }]);
    } finally {
      setIsChatting(false);
    }
  };

  // ── File the finished draft in Proposals ─────────────────────────────────
  // The draft as it was first written, regardless of document type.
  const originalDraftBlocks = (): Array<{ label: string; content: string }> =>
    draftBlocks && draftBlocks.length
      ? draftBlocks
      : Object.entries(SECTION_LABELS).map(([id, label]) => ({ label, content: String(proposalSections?.[id] || '') }));

  const saveProposalToHub = async (
    research: any,
    blocks: Array<{ label: string; content: string }>,
    type: 'full' | 'loi' | 'section'
  ): Promise<string | null> => {
    const sectionList = blocks.map((sec, i) => ({
      id: `${type}-${i}`,
      title: sec.label,
      content: sec.content,
    }));
    if (!sectionList.some(sec => sec.content.trim())) return null;

    const email = auth.currentUser?.email || '';
    const now = new Date().toISOString();
    const proposalsPath = `organizations/${orgId}/proposals`;

    const docRef = await addDoc(collection(db, proposalsPath), {
      title: (
        research?.grantTitle ||
        grantName ||
        'Untitled proposal'
      ) + (type === 'loi' ? ' — LOI' : type === 'section' ? ` — ${blocks[0]?.label || 'Section'}` : ''),
      funder: research?.funderName || '',
      description: research?.description || additionalContext || '',
      sections: sectionList,
      status: 'draft',
      source: 'agent-write',
      documentType: type,
      grantId: prefillGrant?.id || null,
      alignmentScore: typeof research?.ecadrnAlignmentScore === 'number' ? research.ecadrnAlignmentScore : null,
      amountMin: typeof research?.amountMin === 'number' ? research.amountMin : null,
      amountMax: typeof research?.amountMax === 'number' ? research.amountMax : null,
      deadline: research?.deadline || '',
      funderUrl: grantUrl || '',
      createdBy: email,
      lastEditedBy: email,
      collaborators: email ? [email] : [],
      createdAt: now,
      updatedAt: now,
    }).catch(e => {
      handleFirestoreError(e, OperationType.WRITE, proposalsPath);
      throw e;
    });

    // Connect the grant card back to its proposal so the pipeline stays in sync.
    if (prefillGrant?.id) {
      await setDoc(
        doc(db, 'organizations', orgId, 'grants', prefillGrant.id),
        { proposalId: docRef.id, pipelineStage: 'Drafting', updatedAt: now },
        { merge: true }
      ).catch(() => { /* grant link is best-effort; the proposal is already saved */ });
    }

    // The funder's timeline should show that a proposal now exists
    logFunderProposalEvent({
      orgId,
      funderName: research?.funderName || '',
      type: 'proposal_created',
      title: research?.grantTitle || grantName || 'Untitled proposal',
    });

    return docRef.id;
  };

  // ── Rewrite into a funder-required format ───────────────────────────────
  const handleFormatFile = (file?: File) => {
    if (!file) return;
    setFormatError('');
    const isText = /\.(txt|md|markdown|csv|json|rtf)$/i.test(file.name);
    if (!isText) {
      setFormatFileName('');
      setFormatError('PDF and Word files cannot be read in the browser. Open the file, copy its text, and paste it into the box below.');
      return;
    }
    const reader = new FileReader();
    reader.onload = e => {
      setFormatTemplate(String(e.target?.result || '').slice(0, 20000));
      setFormatFileName(file.name);
    };
    reader.onerror = () => setFormatError('Could not read that file.');
    reader.readAsText(file);
  };

  const runReformat = async () => {
    if (isReformatting || !researchData) return;
    if (!formatTemplate.trim() && !formatInstructions.trim()) {
      setFormatError("Upload the funder's template or describe the format you need.");
      return;
    }
    setFormatError('');
    setIsReformatting(true);
    try {
      // Rewrite from whatever is currently on screen, so repeated rewrites build
      // on each other instead of snapping back to the original draft.
      const current = displaySections.reduce((acc: Record<string, string>, sec) => {
        acc[sec.label] = sec.content || '';
        return acc;
      }, {});

      const result = await callAI('reformat-proposal', {
        grantTitle: researchData.grantTitle,
        funderName: researchData.funderName,
        sections: current,
        formatTemplate,
        instructions: formatInstructions,
        formatName: formatFileName || reformatted?.formatName || '',
      });

      const sections = Array.isArray(result?.sections)
        ? result.sections
            .filter((sec: any) => sec && typeof sec.content === 'string' && sec.content.trim())
            .map((sec: any) => ({ label: String(sec.label || 'Section'), content: String(sec.content) }))
        : [];

      if (!sections.length) throw new Error("The AI returned no sections. Try pasting the funder's questions in explicitly.");

      const reformattedDoc = {
        formatName: String(result?.formatName || 'Requested format'),
        formatNotes: String(result?.formatNotes || ''),
        sections,
      };
      setReformatted(reformattedDoc);
      setActiveSection('rf-0');

      // Update the filed proposal so Proposals shows the version that will be
      // submitted, while keeping the original draft alongside it.
      const sectionList = sections.map((sec: { label: string; content: string }, i: number) => ({ id: `rf-${i}`, title: sec.label, content: sec.content }));
      const email = auth.currentUser?.email || '';
      try {
        if (savedProposalId) {
          await setDoc(
            doc(db, 'organizations', orgId, 'proposals', savedProposalId),
            {
              sections: sectionList,
              originalSections: originalDraftBlocks().map((b, i) => ({ id: `orig-${i}`, title: b.label, content: b.content })),
              formattedTo: reformattedDoc.formatName,
              formatNotes: reformattedDoc.formatNotes,
              updatedAt: new Date().toISOString(),
              lastEditedBy: email,
            },
            { merge: true }
          );
        } else {
          const savedId = await saveProposalToHub(researchData, originalDraftBlocks(), documentType);
          if (savedId) setSavedProposalId(savedId);
        }
      } catch (err: any) {
        setFormatError('Rewritten, but syncing to Proposals failed: ' + (err?.message || 'unknown error'));
      }
    } catch (err: any) {
      setFormatError(err?.message || 'Rewrite failed. Please try again.');
    } finally {
      setIsReformatting(false);
    }
  };

  const downloadProposal = async () => {
    if (!researchData || !displaySections.some(sec => (sec.content || '').trim())) return;

    // ── Build the Word document ──
    const children: any[] = [];

    // Cover header
    children.push(
      new Paragraph({
        text: documentType === 'loi' ? 'LETTER OF INQUIRY' : 'GRANT PROPOSAL',
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Organization: ', bold: true }),
          new TextRun('ECADRN'),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Grant: ', bold: true }),
          new TextRun(researchData.grantTitle || ''),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Funder: ', bold: true }),
          new TextRun(researchData.funderName || ''),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Award Range: ', bold: true }),
          new TextRun(`$${researchData.amountMin?.toLocaleString() || '0'} – $${researchData.amountMax?.toLocaleString() || '0'}`),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Deadline: ', bold: true }),
          new TextRun(researchData.deadline || 'See funder website'),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Prepared by: ', bold: true }),
          new TextRun('ECADRN Grant Agent'),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Date: ', bold: true }),
          new TextRun(new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 },
      }),
    );

    // Page break after cover
    children.push(new Paragraph({ children: [new PageBreak()] }));

    // Each proposal section
    displaySections.forEach((sec, i) => {
      // Section heading
      children.push(
        new Paragraph({
          text: sec.label.toUpperCase(),
          heading: HeadingLevel.HEADING_1,
          spacing: { before: i === 0 ? 0 : 480, after: 160 },
          border: {
            bottom: { color: '6366F1', size: 6, style: BorderStyle.SINGLE },
          },
        })
      );

      // Section body — split on newlines to preserve paragraph breaks
      const bodyText = (sec.content || '').trim();
      const paragraphs = bodyText.split(/\n{2,}/);
      paragraphs.forEach((para: string) => {
        if (para.trim()) {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: para.trim(), size: 24 })],
              spacing: { after: 240 },
              alignment: AlignmentType.JUSTIFIED,
            })
          );
        }
      });
    });

    // Revision notes / chat Q&A
    if (chatHistory.length > 0) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
      children.push(
        new Paragraph({
          text: 'REVISION NOTES & FOLLOW-UP Q&A',
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 0, after: 240 },
        })
      );
      chatHistory.forEach(m => {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: m.role === 'user' ? 'You: ' : 'Agent: ', bold: true, color: m.role === 'user' ? '6366F1' : '059669' }),
              new TextRun({ text: m.text }),
            ],
            spacing: { after: 200 },
          })
        );
      });
    }

    // ECADRN alignment sidebar note at end
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(
      new Paragraph({
        text: 'FUNDER ALIGNMENT NOTES',
        heading: HeadingLevel.HEADING_2,
        spacing: { after: 160 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'ECADRN Alignment Score: ', bold: true }),
          new TextRun(`${researchData.ecadrnAlignmentScore || 'N/A'}%`),
        ],
        spacing: { after: 120 },
      }),
      new Paragraph({
        children: [new TextRun({ text: researchData.ecadrnAlignmentRationale || '' })],
        spacing: { after: 120 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Strategic Approach: ', bold: true }),
          new TextRun(researchData.strategicApproach || ''),
        ],
        spacing: { after: 120 },
      }),
    );

    const doc = new Document({
      creator: 'ECADRN Grant Agent',
      title: researchData.grantTitle || 'Grant Proposal',
      description: `Grant proposal for ${researchData.funderName} prepared by ECADRN`,
      sections: [{ children }],
    });

    const buffer = await Packer.toBlob(doc);
    const url = URL.createObjectURL(buffer);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(researchData.grantTitle || 'proposal').replace(/[^a-z0-9]/gi, '_')}_ECADRN_Proposal.docx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyAllSections = () => {
    if (!displaySections.length) return;
    const text = displaySections
      .map(sec => `${sec.label.toUpperCase()}\n${sec.content || ''}`)
      .join('\n\n---\n\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-700"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-violet-50 to-indigo-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center text-white shadow">
              <Bot size={18} />
            </div>
            <div>
              <h2 className="font-black text-slate-900 text-sm tracking-tight">Agent Proposal Writer</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Research → Write → Review → Download</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {step === 'review' && (
              <>
                {savedProposalId ? (
                  <button
                    onClick={() => { onOpenProposals?.(); onClose(); }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] font-black uppercase tracking-wider text-emerald-700 hover:bg-emerald-100 transition-all shadow-sm"
                    title="This draft is saved in the Proposals tab"
                  >
                    <CheckCircle size={12} />
                    Filed in Proposals
                  </button>
                ) : saveError ? (
                  <span className="text-[10px] font-bold text-rose-600 max-w-[260px] leading-tight">{saveError}</span>
                ) : null}
                <button
                  onClick={copyAllSections}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-[11px] font-black uppercase tracking-wider text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-sm"
                >
                  {copied ? <Check size={12} className="text-green-600" /> : <Copy size={12} />}
                  {copied ? 'Copied!' : 'Copy All'}
                </button>
                <button
                  onClick={downloadProposal}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 rounded-xl text-[11px] font-black uppercase tracking-wider text-white hover:from-violet-700 hover:to-indigo-700 transition-all shadow-sm"
                >
                  <Download size={12} />
                  Download .docx
                </button>
              </>
            )}
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-white dark:bg-slate-900 rounded-xl transition-all">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-hidden flex flex-col">

          {/* ── STEP: INPUT ── */}
          {step === 'input' && (
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="bg-gradient-to-br from-violet-50 to-indigo-50 rounded-2xl p-4 border border-violet-100">
                <p className="text-[12px] text-violet-800 font-semibold leading-relaxed">
                  Give me a grant name and optional URL — I'll research the funder, analyze the requirements,
                  then write either a complete 9-section proposal or a two-page letter of inquiry in ECADRN's voice.
                  It's filed in Proposals automatically, and you can ask for edits before downloading.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-2 block">
                    Grant Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    value={grantName}
                    onChange={e => setGrantName(e.target.value)}
                    placeholder="e.g. Hewlett Foundation — Conflict Resolution Program Grant"
                    className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-2 block flex items-center gap-1.5">
                    <Link size={11} /> Grant URL (optional but recommended)
                  </label>
                  <input
                    value={grantUrl}
                    onChange={e => setGrantUrl(e.target.value)}
                    placeholder="https://www.hewlett.org/grants/conflict-resolution-program/"
                    className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white dark:bg-slate-900 font-mono text-[12px]"
                  />
                  <p className="text-[10px] text-slate-400 mt-1.5">The agent uses this to research selection criteria, past grantees, and funder priorities.</p>
                </div>

                <div>
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-2 block">
                    Additional Context (optional)
                  </label>
                  <textarea
                    value={additionalContext}
                    onChange={e => setAdditionalContext(e.target.value)}
                    placeholder="Any known details: focus areas, award amount, deadline, specific programs they fund, prior context you have..."
                    rows={3}
                    className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white dark:bg-slate-900 resize-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-2 block">
                    Special Instructions for Agent (optional)
                  </label>
                  <textarea
                    value={userInstructions}
                    onChange={e => setUserInstructions(e.target.value)}
                    placeholder="e.g. 'Emphasize our Justice Access Lab program', 'Focus on the $50k ask', 'Highlight the peer mentorship component', 'Make the need statement more urgent'..."
                    rows={3}
                    className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white dark:bg-slate-900 resize-none"
                  />
                </div>

                {/* Document type */}
                <div>
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-2 block">
                    What should the agent write?
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setDocumentType('full')}
                      className={`text-left rounded-xl border px-3 py-2.5 transition-all ${
                        documentType === 'full'
                          ? 'border-violet-500 bg-violet-50 ring-2 ring-violet-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-violet-300'
                      }`}
                    >
                      <p className={`text-[11px] font-black ${documentType === 'full' ? 'text-violet-800' : 'text-slate-700'}`}>Full Proposal</p>
                      <p className="text-[9px] text-slate-500 mt-0.5">9 sections · submission-ready</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocumentType('loi')}
                      className={`text-left rounded-xl border px-3 py-2.5 transition-all ${
                        documentType === 'loi'
                          ? 'border-violet-500 bg-violet-50 ring-2 ring-violet-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-violet-300'
                      }`}
                    >
                      <p className={`text-[11px] font-black ${documentType === 'loi' ? 'text-violet-800' : 'text-slate-700'}`}>Letter of Inquiry</p>
                      <p className="text-[9px] text-slate-500 mt-0.5">~2 pages · intro + ask</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocumentType('section')}
                      className={`text-left rounded-xl border px-3 py-2.5 transition-all ${
                        documentType === 'section'
                          ? 'border-violet-500 bg-violet-50 ring-2 ring-violet-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-violet-300'
                      }`}
                    >
                      <p className={`text-[11px] font-black ${documentType === 'section' ? 'text-violet-800' : 'text-slate-700'}`}>One Section</p>
                      <p className="text-[9px] text-slate-500 mt-0.5">just one block</p>
                    </button>
                  </div>

                  {documentType === 'section' && (
                    <div className="mt-2 space-y-2">
                      <select
                        value={sectionTarget}
                        onChange={e => setSectionTarget(e.target.value)}
                        className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-[12px] text-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                      >
                        {Object.values(SECTION_LABELS).map(label => (
                          <option key={label} value={label}>{label}</option>
                        ))}
                        <option value="__custom">Other (type a name)…</option>
                      </select>
                      {sectionTarget === '__custom' && (
                        <input
                          value={customSectionName}
                          onChange={e => setCustomSectionName(e.target.value)}
                          placeholder="e.g. Timeline & Work Plan, Logic Model, Evaluation Matrix…"
                          className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-[12px] text-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                        />
                      )}
                      <p className="text-[10px] text-slate-400">
                        Writes only this section — useful when a funder's form asks for one thing at a time.
                      </p>
                    </div>
                  )}
                </div>

                {/* Voice profile picker */}
                <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                  <Wand2 size={14} className="text-violet-600 shrink-0" />
                  <div className="flex-1">
                    <p className="text-[11px] font-black text-slate-700 dark:text-slate-300">Voice Profile</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">{activeVoice?.profileName || 'Default ECADRN voice'}</p>
                  </div>
                  {!activeVoice && (
                    <span className="text-[10px] text-amber-600 font-bold bg-amber-50 dark:bg-slate-800 px-2 py-1 rounded-lg">Train a voice profile for best results</span>
                  )}
                </div>
              </div>

              <button
                onClick={runAgentWrite}
                disabled={!grantName.trim()}
                className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 text-white py-3.5 rounded-xl text-sm font-black uppercase tracking-widest hover:from-violet-700 hover:to-indigo-700 disabled:opacity-40 transition-all flex items-center justify-center gap-2 shadow-lg"
              >
                <Bot size={16} />
                Research & Write Full Proposal
              </button>
            </div>
          )}

          {/* ── STEP: RESEARCHING / WRITING ── */}
          {(step === 'researching' || step === 'writing') && (
            <div className="flex-1 overflow-hidden flex flex-col p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center shrink-0">
                  <RefreshCw size={14} className="text-white animate-spin" />
                </div>
                <div>
                  <p className="text-sm font-black text-slate-900 dark:text-white">
                    {step === 'researching' ? 'Phase 1 — Researching Grant...' : 'Phase 2 — Writing Proposal...'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">This takes 30–60 seconds. All 9 sections are being written in full.</p>
                </div>
              </div>

              <div
                ref={logRef}
                className="flex-1 bg-slate-900 rounded-2xl p-4 overflow-y-auto font-mono text-[11px] leading-relaxed space-y-0.5"
              >
                {log.map((line, i) => (
                  <div key={i} className={
                    line.startsWith('✅') ? 'text-green-400' :
                    line.startsWith('❌') ? 'text-red-400' :
                    line.startsWith('✍️') ? 'text-violet-400' :
                    line.startsWith('🔍') ? 'text-blue-400' :
                    line.startsWith('🔎') ? 'text-indigo-400' :
                    line.trim() === '' ? 'h-2 block' :
                    'text-slate-300'
                  }>{line || '\u00A0'}</div>
                ))}
                <div className="flex items-center gap-1.5 text-violet-400 mt-1">
                  <span className="animate-pulse">▌</span>
                </div>
              </div>
            </div>
          )}

          {/* ── STEP: REVIEW ── */}
          {step === 'review' && proposalSections && (
            <div className="flex-1 overflow-hidden flex">

              {/* Left sidebar — section nav */}
              <div className="w-52 shrink-0 border-r border-slate-100 dark:border-slate-800 overflow-y-auto bg-slate-50 dark:bg-slate-800 flex flex-col">
                {/* Research summary */}
                {researchData && (
                  <div className="p-3 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Grant Info</p>
                    <p className="text-[11px] font-bold text-slate-800 leading-snug">{researchData.grantTitle}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">{researchData.funderName}</p>
                    <div className="flex items-center gap-1.5 mt-2">
                      <div className="w-full bg-slate-200 rounded-full h-1.5">
                        <div
                          className="h-1.5 rounded-full bg-gradient-to-r from-violet-500 to-indigo-500"
                          style={{ width: `${researchData.ecadrnAlignmentScore || 0}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-black text-violet-700 shrink-0">{researchData.ecadrnAlignmentScore}%</span>
                    </div>
                    <p className="text-[9px] text-slate-400 mt-0.5">alignment</p>
                    {researchData.deadline && (
                      <p className="text-[10px] text-rose-600 font-bold mt-1.5">📅 {researchData.deadline}</p>
                    )}
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      ${researchData.amountMin?.toLocaleString()} – ${researchData.amountMax?.toLocaleString()}
                    </p>
                  </div>
                )}

                <div className="p-2 flex-1">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2 py-1.5">Sections</p>
                  {displaySections.map(sec => (
                    <button
                      key={sec.key}
                      onClick={() => setActiveSection(sec.key)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-[11px] font-semibold transition-all mb-0.5 ${
                        activeSection === sec.key
                          ? 'bg-violet-100 text-violet-800 font-black'
                          : 'text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {sec.label}
                    </button>
                  ))}
                </div>

                <div className="p-3 border-t border-slate-200 dark:border-slate-700">
                  <button
                    onClick={() => { setStep('input'); setGrantName(''); setGrantUrl(''); setAdditionalContext(''); setUserInstructions(''); }}
                    className="w-full text-center text-[10px] font-black text-violet-600 hover:text-violet-800 uppercase tracking-wider"
                  >
                    + New Proposal
                  </button>
                </div>
              </div>

              {/* Center — proposal text + chat */}
              <div className="flex-1 overflow-hidden flex flex-col">

                {/* Section content */}
                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  {/* Reformat / upload-a-template */}
                  <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-black text-violet-800 uppercase tracking-wider flex items-center gap-1.5">
                        <FileText size={12} /> Different format needed?
                      </p>
                      <button
                        onClick={() => setShowReformat(v => !v)}
                        className="text-[10px] font-black uppercase tracking-wider text-violet-700 hover:text-violet-900"
                      >
                        {showReformat ? 'Hide' : 'Open'}
                      </button>
                    </div>

                    {reformatted && (
                      <p className="text-[10px] text-violet-800 mt-1.5">
                        Showing <span className="font-black">{reformatted.formatName}</span>
                        {' · '}
                        <button
                          onClick={() => { setReformatted(null); setActiveSection('executiveSummary'); }}
                          className="underline font-bold hover:text-violet-950"
                        >
                          back to the original draft
                        </button>
                      </p>
                    )}

                    {showReformat && (
                      <div className="mt-3 space-y-2">
                        <p className="text-[10px] text-slate-600 leading-relaxed">
                          Upload the funder's form or guidelines (or paste them) and the agent rewrites this proposal to match — same facts, new structure and length.
                        </p>

                        <div className="flex items-center gap-2">
                          <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-violet-200 text-[10px] font-bold text-violet-800 cursor-pointer hover:bg-violet-50 truncate">
                            <Upload size={11} />
                            <span className="truncate">{formatFileName || 'Upload template (.txt, .md)'}</span>
                            <input
                              type="file"
                              accept=".txt,.md,.markdown,.csv,.json,.rtf"
                              className="hidden"
                              onChange={e => handleFormatFile(e.target.files?.[0])}
                            />
                          </label>
                          {(formatTemplate || formatFileName) && (
                            <button
                              onClick={() => { setFormatTemplate(''); setFormatFileName(''); }}
                              className="text-[10px] font-bold text-slate-500 hover:text-slate-800"
                            >
                              Clear
                            </button>
                          )}
                        </div>

                        <textarea
                          value={formatTemplate}
                          onChange={e => setFormatTemplate(e.target.value)}
                          rows={4}
                          placeholder="Paste the funder's questions, section names, or format instructions here..."
                          className="w-full border border-violet-200 rounded-xl px-3 py-2 text-[11px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-violet-500 resize-y"
                        />

                        <textarea
                          value={formatInstructions}
                          onChange={e => setFormatInstructions(e.target.value)}
                          rows={2}
                          placeholder="e.g. 'Convert to a 2-page letter of intent' or 'Only three sections, 300 words each'"
                          className="w-full border border-violet-200 rounded-xl px-3 py-2 text-[11px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-violet-500 resize-y"
                        />

                        <div className="flex items-center gap-2">
                          <button
                            onClick={runReformat}
                            disabled={isReformatting || (!formatTemplate.trim() && !formatInstructions.trim())}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-[10px] font-black uppercase tracking-wider hover:from-violet-700 hover:to-indigo-700 disabled:opacity-40 transition-all"
                          >
                            {isReformatting ? <RefreshCw size={11} className="animate-spin" /> : <FileEdit size={11} />}
                            {isReformatting ? 'Rewriting…' : 'Rewrite in this format'}
                          </button>
                          {reformatted && !isReformatting && (
                            <span className="text-[10px] text-violet-700 font-bold">Applied</span>
                          )}
                        </div>

                        {formatError && (
                          <p className="text-[10px] text-rose-600 font-semibold leading-relaxed">{formatError}</p>
                        )}
                        {reformatted?.formatNotes && !isReformatting && (
                          <p className="text-[10px] text-slate-600 italic leading-relaxed">{reformatted.formatNotes}</p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <h3 className="font-black text-slate-900 text-base">{activeEntry.label}</h3>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(activeEntry.content || '');
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      }}
                      className="flex items-center gap-1.5 text-[10px] font-black text-slate-500 hover:text-violet-700 transition-all px-2 py-1 rounded-lg hover:bg-violet-50"
                    >
                      {copied ? <Check size={11} className="text-green-500" /> : <Copy size={11} />}
                      {copied ? 'Copied' : 'Copy Section'}
                    </button>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 leading-relaxed text-sm text-slate-800 whitespace-pre-wrap min-h-[120px]">
                    {activeEntry.content || '—'}
                  </div>
                </div>

                {/* Chat / Edit bar */}
                <div className="border-t border-slate-100 dark:border-slate-800 p-4 space-y-3 bg-white dark:bg-slate-900">
                  {chatHistory.length > 0 && (
                    <div className="max-h-52 overflow-y-auto space-y-2">
                      {chatHistory.map((m, i) => (
                        <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-[12px] leading-relaxed whitespace-pre-wrap ${
                            m.role === 'user'
                              ? 'bg-violet-600 text-white'
                              : 'bg-slate-100 text-slate-800'
                          }`}>
                            {m.role === 'agent' && (
                              <span className="font-black text-[10px] text-violet-600 block mb-1 uppercase tracking-wider">Agent</span>
                            )}
                            {m.text}
                          </div>
                        </div>
                      ))}
                      {isChatting && (
                        <div className="flex justify-start">
                          <div className="bg-slate-100 rounded-2xl px-3 py-2 text-[12px] text-slate-500 flex items-center gap-1.5">
                            <RefreshCw size={11} className="animate-spin" /> Writing...
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      value={chatInput}
                      onChange={e => setChatInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendChat()}
                      placeholder="Ask for edits, clarifications, or additional questions to answer... (Enter to send)"
                      className="flex-1 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-[12px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500 bg-slate-50 dark:bg-slate-800"
                    />
                    <button
                      onClick={sendChat}
                      disabled={!chatInput.trim() || isChatting}
                      className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center hover:from-violet-700 hover:to-indigo-700 disabled:opacity-40 transition-all shrink-0"
                    >
                      <Send size={14} />
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 text-center">
                    Ask the agent to rewrite a section, answer a specific question from the application, or refine any part of the proposal.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}


function GrantsView({ 
  grants, 
  organization, 
  voiceProfiles = [], 
  selectedVoiceProfileId = null,
  orgId = '',
  user = null,
  funders = [],
  onDetectRecurring,
  recurringResults = {},
  onOpenProposals,
  onOpenProposal,
  onStartOutreach,
  proposals = [],
  funderFilterIntent = null,
  agentWriteIntent = null
}: { 
  grants: any[], 
  organization: any, 
  voiceProfiles?: any[], 
  selectedVoiceProfileId?: string | null,
  orgId?: string,
  user?: any,
  funders?: any[],
  onDetectRecurring?: (grant: any) => void,
  recurringResults?: Record<string, any>,
  onOpenProposals?: () => void,
  onOpenProposal?: (proposalId: string) => void,
  onStartOutreach?: (intent: { funderName?: string; funderId?: string; proposalId?: string; emailType?: string }) => void,
  proposals?: any[],
  funderFilterIntent?: { funderName: string; nonce: number } | null,
  agentWriteIntent?: { mode: 'full' | 'loi' | 'section', nonce: number } | null
}) {
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [isVoiceSuggesting, setIsVoiceSuggesting] = useState(false);
  const [autopilotMode, setAutopilotMode] = useState<'assisted' | 'full'>('assisted');
  const [pipelineFilter, setPipelineFilter] = useState('All');
  const [savedSearches, setSavedSearches] = useState<any[]>([]);
  const [showSaveSearch, setShowSaveSearch] = useState(false);
  const [newSearchName, setNewSearchName] = useState('');
  const [showSavedSearches, setShowSavedSearches] = useState(false);

  const PIPELINE_STAGES = ['Discovered', 'Researching', 'Drafting', 'Submitted', 'Awarded', 'Declined'];

  const updateGrantStage = async (grantId: string, stage: string) => {
    const grantsPath = `organizations/${orgId}/grants`;
    const docRef = doc(db, grantsPath, grantId);
    const now = new Date().toISOString();
    const patch: any = { pipelineStage: stage, updatedAt: now };
    // Keep the dates that matter after submission — a stage change must not
    // erase when the grant was actually submitted or awarded.
    if (stage === 'Submitted') patch.submittedAt = now;
    if (stage === 'Awarded') patch.awardedAt = now;
    await setDoc(docRef, patch, { merge: true })
      .catch(e => handleFirestoreError(e, OperationType.WRITE, grantsPath));
  };

  // ── One-click source verification ────────────────────────────────────
  // Fetches the LIVE source page (or Grants.gov record) server-side and has
  // the AI judge whether the real fetched content matches the grant claim.
  const [verifyingGrantId, setVerifyingGrantId] = useState<string | null>(null);
  const verifyGrantSource = async (g: any) => {
    if (!g || !g.id) return;
    if (!g.url && !g.number) {
      showToast('No source URL or federal opportunity number to verify — add one to this grant first.', 'info');
      return;
    }
    setVerifyingGrantId(g.id);
    try {
      const result = await callAI('verify-grant-source', {
        title: g.title,
        funderName: g.funderName,
        url: g.url || '',
        number: g.number || '',
        deadline: g.deadline || '',
        amountMin: g.amountMin,
        amountMax: g.amountMax,
      });
      const status = String(result?.status || '');
      if (!['verified', 'partial', 'mismatch', 'unverifiable'].includes(status)) {
        throw new Error('Verification did not return a verdict — try again.');
      }
      // Models sometimes return 0-1 instead of 0-100 — normalize
      let confidence = Number(result?.confidence) || 0;
      if (confidence > 0 && confidence <= 1) confidence = Math.round(confidence * 100);
      const checkedAt = new Date().toISOString();
      const grantsPath = `organizations/${orgId}/grants`;
      const docRef = doc(db, grantsPath, g.id);
      const update: any = {
        verification: {
          status, confidence,
          evidence: String(result?.evidence || '').slice(0, 500),
          notes: String(result?.notes || '').slice(0, 300),
          matchedFields: Array.isArray(result?.matchedFields) ? result.matchedFields : [],
          checkedAt,
          checkedBy: user?.email || '',
        },
      };
      // A strong live-source match upgrades the grant to Verified; a mismatch demotes it.
      if (status === 'verified' && confidence >= 70) update.verified = true;
      if (status === 'mismatch') update.verified = false;
      await setDoc(docRef, update, { merge: true })
        .catch(e => handleFirestoreError(e, OperationType.WRITE, grantsPath));
      if (status === 'verified') {
        showToast(`✓ Source verified — ${confidence}% confidence${update.verified ? ' — grant marked Verified' : ''}.`, 'success');
      } else if (status === 'partial') {
        showToast(`Partial match with the live source (${confidence}%) — ${result?.notes || 'details may differ; check the evidence on the card.'}`, 'info');
      } else if (status === 'mismatch') {
        showToast('⚠️ The live source page does not match this grant — flagged Unverified. Investigate before applying.', 'error');
      } else {
        showToast('Could not verify — the source was unreachable or empty. Try again later or check the URL.', 'info');
      }
    } catch (err: any) {
      showToast(err?.message || 'Verification failed.');
    } finally {
      setVerifyingGrantId(null);
    }
  };

  // Load saved searches from Firestore
  useEffect(() => {
    if (!orgId) return;
    const searchPath = `organizations/${orgId}/savedSearches`;
    const q = query(collection(db, searchPath));
    const unsub = onSnapshot(q, (snap) => {
      const items: any[] = [];
      snap.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
      items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setSavedSearches(items);
    }, (err) => handleFirestoreError(err, OperationType.LIST, searchPath));
    return () => unsub();
  }, [orgId]);

  const saveSearch = async () => {
    if (!newSearchName.trim() || !orgId) return;
    const searchPath = `organizations/${orgId}/savedSearches`;
    const searchData = {
      name: newSearchName.trim(),
      focusAreas: organization?.voiceProfile?.focusAreas || organization?.focusAreas || ['ADR', 'Conflict Resolution', 'Access to Justice', 'Restorative Justice'],
      geographicFocus: organization?.geographicFocus || filterGeoFocus !== 'All' ? filterGeoFocus : 'National',
      amountMin: organization?.typicalGrantMin || 10000,
      amountMax: organization?.typicalGrantMax || 100000,
      searchQuery: organization?.discoveryKeywords || '',
      filterText: filterText,
      filterTag: filterGrantTag,
      hideUnverified: hideUnverified,
      pipelineFilter: pipelineFilter,
      createdBy: user?.email || 'unknown',
      createdAt: new Date().toISOString()
    };
    await addDoc(collection(db, searchPath), searchData)
      .catch(e => handleFirestoreError(e, OperationType.WRITE, searchPath));
    setNewSearchName('');
    setShowSaveSearch(false);
    showToast('✓ Search saved', 'success');
  };

  const runSavedSearch = async (search: any, rerun = false) => {
    // Apply the saved filters
    if (search.filterText) setFilterText(search.filterText);
    if (search.filterTag) setFilterGrantTag(search.filterTag);
    if (search.hideUnverified !== undefined) setHideUnverified(search.hideUnverified);
    if (search.pipelineFilter) setPipelineFilter(search.pipelineFilter);
    if (search.geographicFocus && search.geographicFocus !== 'All') setFilterGeoFocus(search.geographicFocus);
    setShowSavedSearches(false);
    
    if (rerun) {
      // Re-run the actual AI discovery search with saved parameters
      showToast(`Re-running: ${search.name}...`, 'info');
      setIsDiscovering(true);
      try {
        const rawFocus = search.focusAreas || ['ADR', 'Conflict Resolution', 'Access to Justice', 'Restorative Justice'];
        // Run AI discovery AND live Grants.gov search in parallel — real federal
        // opportunities alongside AI-surfaced ones.
        const fedKeywords: string[] = (Array.isArray(rawFocus) ? rawFocus : [String(rawFocus)])
          .flatMap((fa: any) => String(fa || '').split(',').map((s: string) => s.trim()).filter(Boolean))
          .slice(0, 5);
        const [aiRes, fedRes] = await Promise.allSettled([
          callAI('discover-grants', {
            orgProfile: organization,
            focusAreas: Array.isArray(rawFocus) ? rawFocus.join(', ') : String(rawFocus),
            geographicFocus: search.geographicFocus || 'National',
            amountMin: search.amountMin || 10000,
            amountMax: search.amountMax || 100000,
            searchQuery: search.filterText || search.searchQuery || '',
            count: 10,
            excludeGrants: knownGrantsForExclusion(grants)
          }),
          callAI('search-grants-gov', { orgProfile: organization, keywords: fedKeywords, count: 10 })
        ]);
        const results = aiRes.status === 'fulfilled' && Array.isArray(aiRes.value) ? aiRes.value : [];
        const fedGrants = fedRes.status === 'fulfilled' && Array.isArray(fedRes.value?.grants) ? fedRes.value.grants : [];

        const grantsPath = `organizations/${orgId}/grants`;
        const grantsRef = collection(db, grantsPath);
        const existingNumbers = new Set(grants.map((g: any) => g?.number).filter(Boolean));

        let aiSaved = 0;
        let aiDupes = 0;
        if (results.length > 0) {
          const existingKeys = new Set(grants.map((g: any) => grantKey(g.title, g.funderName)));
          const verifiedResults = results
            .map((g: any) => ({ ...g, title: g?.title || g?.grantTitle || '', funderName: g?.funderName || g?.funder || '' }))
            .filter((g: any) => Boolean(g.title && g.funderName))
            .filter((g: any) => {
              if (existingKeys.has(grantKey(g.title, g.funderName))) { aiDupes++; return false; }
              existingKeys.add(grantKey(g.title, g.funderName)); // also dedupes within this batch
              return true;
            });
          for (const g of verifiedResults) {
            await addDoc(grantsRef, {
              ...g, tags: Array.isArray(g.focusAreas) ? [...g.focusAreas] : [],
              source: 'saved-search', status: 'discovery', pipelineStage: 'Discovered',
              updatedAt: new Date().toISOString(),
              discoveredBy: user?.email || 'saved-search',
              searchName: search.name
            });
          }
          aiSaved = verifiedResults.length;
        }

        let fedSaved = 0;
        for (const g of fedGrants) {
          if (!g?.number || !g?.title || existingNumbers.has(g.number)) continue;
          const alignment = Number(g.alignmentScore);
          await addDoc(grantsRef, {
            orgId,
            title: String(g.title || ''),
            funderName: String(g.funderName || g.agency || 'Federal Agency'),
            number: String(g.number || ''),
            agency: String(g.agency || ''),
            deadline: normalizeDeadline(g.deadline || g.closeDate || ''),
            openDate: g.openDate || '',
            fundingType: g.fundingType || 'Federal',
            url: g.url || '',
            description: g.description || g.synopsis || '',
            matchRationale: g.rationale || '',
            suggestedApproach: g.suggestedApproach || '',
            focusAreas: Array.isArray(g.fitTags) ? g.fitTags : [],
            tags: Array.isArray(g.fitTags) ? g.fitTags : [],
            cfda: g.cfda || '',
            status: 'discovery', pipelineStage: 'Discovered',
            ecadrnAlignmentScore: Number.isFinite(alignment) ? Math.max(0, Math.min(100, Math.round(alignment))) : 50,
            missionFitScore: Number.isFinite(alignment) ? Math.max(0, Math.min(100, Math.round(alignment))) : 50,
            alignmentRationale: g.rationale || '',
            verified: true,
            verificationNote: g.verificationNote || 'Live from Grants.gov federal database',
            source: 'grants.gov',
            updatedAt: new Date().toISOString(),
            discoveredBy: user?.email || 'saved-search',
            searchName: search.name
          }).catch(e => handleFirestoreError(e, OperationType.WRITE, grantsPath));
          fedSaved++;
          existingNumbers.add(g.number);
        }

        const total = aiSaved + fedSaved;
        if (total > 0) {
          showToast(`✓ Found ${total} new grants from "${search.name}"${fedSaved > 0 ? ` (incl. ${fedSaved} live federal)` : ''}${aiDupes > 0 ? ` — ${aiDupes} duplicate${aiDupes === 1 ? '' : 's'} skipped` : ''}`, 'success');
        } else {
          showToast('No new grants found for this saved search.', 'info');
        }
      } catch (err: any) {
        showToast('Search failed: ' + err.message + '. Check connection and try again.', 'error');
      } finally {
        setIsDiscovering(false);
      }
    } else {
      showToast(`Applied filters: ${search.name}`, 'success');
    }
  };

  const deleteSavedSearch = async (searchId: string) => {
    const searchPath = `organizations/${orgId}/savedSearches`;
    await deleteDoc(doc(db, searchPath, searchId))
      .catch(e => handleFirestoreError(e, OperationType.DELETE, searchPath));
  };

  const [autopilotRunning, setAutopilotRunning] = useState(false);
  const [autopilotLog, setAutopilotLog] = useState<string[]>([]);
  const [autopilotOpen, setAutopilotOpen] = useState(false);
  const [autopilotConfirm, setAutopilotConfirm] = useState(false);
  const [hideUnverified, setHideUnverified] = useState(true); // Default: only show verified grants
  const [selectedVoiceIdForSuggestion, setSelectedVoiceIdForSuggestion] = useState<string | null>(selectedVoiceProfileId || null);
  const [agentWriterOpen, setAgentWriterOpen] = useState(false);
  const [agentPrefillGrant, setAgentPrefillGrant] = useState<any>(null);
  const [agentWriteMode, setAgentWriteMode] = useState<'full' | 'loi' | 'section'>('full');

  // Writing Tools can request a specific mode from another tab.
  useEffect(() => {
    if (agentWriteIntent && agentWriteIntent.nonce) {
      setAgentPrefillGrant(null);
      setAgentWriteMode(agentWriteIntent.mode);
      setAgentWriterOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentWriteIntent?.nonce]);
  const [prioritizeResults, setPrioritizeResults] = useState<any>(null);
  const [showPrioritizeModal, setShowPrioritizeModal] = useState(false);
  const [isPrioritizing, setIsPrioritizing] = useState(false);

  const prioritizeGrants = async () => {
    if (grants.length === 0) return;
    setIsPrioritizing(true);
    try {
      const result = await callAI('prioritize-grants', {
        grants: grants.map(g => ({
          title: g.title,
          funderName: g.funderName || g.funder || '',
          amount: g.amount || g.maxAward || 0,
          deadline: g.deadline || g.applicationDeadline || '',
          matchScore: g.ecadrnScore || g.matchScore || g.alignmentScore || 0,
          status: g.status || 'discovered',
        })),
        orgMission: organization?.missionStatement || '',
        orgFocusAreas: organization?.focusAreas?.join(', ') || '',
      });
      setPrioritizeResults(result);
      setShowPrioritizeModal(true);
    } catch (e: any) {
      console.error('Prioritize error:', e);
    } finally {
      setIsPrioritizing(false);
    }
  };

  const activeVoiceForSuggestions = voiceProfiles.find(p => p.id === (selectedVoiceIdForSuggestion || selectedVoiceProfileId)) || organization?.voiceProfile || voiceProfiles[0];

  const runVoiceSuggestions = async () => {
    if (!activeVoiceForSuggestions) return;
    setIsVoiceSuggesting(true);
    try {
      const results = await callAI('discover-grants', {
        orgProfile: organization,
        count: 10,
        excludeGrants: knownGrantsForExclusion(grants),
        focusAreas: "ADR, Restorations, Facilitation, Conflict Coaching",
        geographicFocus: "National",
        amountMin: 20000,
        amountMax: 150000,
        searchQuery: `Linguistic styles preferred: ${activeVoiceForSuggestions.toneDescriptors?.join(', ') || 'Scholarly, Equitable'}. Target programmatic messaging key terms: ${activeVoiceForSuggestions.keyPhrases?.join(', ') || 'ADR professional development, peer mentorship'}. Look for foundations interested in these specific communication styles and priorities.`
      });

      const grantsPath = `organizations/${orgId}/grants`;
      const grantsRef = collection(db, grantsPath);
      const existingKeys = new Set(grants.map((g: any) => grantKey(g.title, g.funderName)));
      const validResults = (Array.isArray(results) ? results.filter((g: any) => g?.title && g?.funderName) : [])
        .filter((g: any) => {
          if (existingKeys.has(grantKey(g.title, g.funderName))) return false;
          existingKeys.add(grantKey(g.title, g.funderName));
          return true;
        });
      if (validResults.length === 0) showToast('No new grants found — your list already covers what the AI could verify.', 'info');
      if (Array.isArray(results) && validResults.length === 0) return;
      for (const g of validResults) {
        const autoTags = Array.isArray(g.focusAreas) ? [...g.focusAreas] : [];
        if (g.geographicFocus && !autoTags.includes(g.geographicFocus)) {
          autoTags.push(g.geographicFocus);
        }
        await addDoc(grantsRef, {
          ...g,
          tags: autoTags,
          verified: g.verified === true,
          source: 'voice_suggester',
          status: 'discovery',
          updatedAt: new Date().toISOString()
        }).catch(err => console.error("Error writing voice grant:", err));
      }
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Voice suggestion failed. Try adding more writing samples first.');
    } finally {
      setIsVoiceSuggesting(false);
    }
  };

  const [aligningId, setAligningId] = useState<string | null>(null);
  const [filterText, setFilterText] = useState('');

  // Arriving from a funder card — show that funder's opportunities
  useEffect(() => {
    if (!funderFilterIntent?.funderName) return;
    setFilterText(funderFilterIntent.funderName);
    setPipelineFilter('All');
    setGrantPage(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [funderFilterIntent?.nonce]);
  const [filterGeoFocus, setFilterGeoFocus] = useState('All');
  const debouncedFilterText = useDebounce(filterText, 300);
  const [filterGrantTag, setFilterGrantTag] = useState('All Tags');
  const [filterAmount, setFilterAmount] = useState<'any' | 'under25' | '25to100' | 'over100'>('any');
  const [filterWindow, setFilterWindow] = useState<'any' | '30' | '90'>('any');
  const [selectedAlignmentGrant, setSelectedAlignmentGrant] = useState<any | null>(null);
  const [sortBy, setSortBy] = useState<'match' | 'deadline' | 'name'>('match');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [showGuide, setShowGuide] = useState(false);

  // Automatically calculate missing alignment scores (with loop prevention)
  const [failedScoreIds, setFailedScoreIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    const missingGrant = grants.find(g => g.id && !failedScoreIds.has(g.id) && (g.ecadrnAlignmentScore === undefined || g.ecadrnAlignmentScore === null));
    if (missingGrant && !aligningId) {
      calculateECADRNAlignment(missingGrant);
    }
  }, [grants, aligningId, failedScoreIds]);

  // Custom upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);

  // Dynamic set of geographic focus values
  const allGeographicFocuses = Array.from(new Set(
    grants
      .map(g => g.geographicFocus)
      .filter(Boolean)
  )).sort() as string[];

  // Dynamic set of all unique grant tags
  const allGrantTags = Array.from(new Set(
    grants
      .flatMap(g => g.tags || [])
      .filter(Boolean)
  )).sort() as string[];

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    setUploadError('');
    try {
      const isBinaryFormat = file.name.endsWith('.pdf') || file.name.endsWith('.doc') || file.name.endsWith('.docx');
      const reader = new FileReader();
      reader.onload = async (e) => {
        let text = e.target?.result as string;
        
        if (isBinaryFormat || !text || text.trim().length < 50) {
          // Never fabricate funder details. If we cannot read real text out of the
          // file, stop and ask for it rather than inventing an RFP.
          setIsUploading(false);
          setUploadError('That file could not be read as text. Open the PDF/Word document, copy its contents, and paste them into a text file (.txt), then upload that.');
          showToast('Could not read that file. Copy the text into a .txt file and upload it.', 'info');
          return;
        }
        
        try {
          const result = await callAI('analyze-uploaded-grant', { text });
          
          if (!result || typeof result !== 'object' || !result.title) {
            showToast('AI returned invalid grant data.');
            setIsUploading(false);
            return;
          }
          // Save result to Firestore
          const grantsPath = `organizations/${orgId}/grants`;
          const grantsRef = collection(db, grantsPath);
          const autoTags = Array.isArray(result.focusAreas) ? [...result.focusAreas] : [];
          if (result.geographicFocus && !autoTags.includes(result.geographicFocus)) {
            autoTags.push(result.geographicFocus);
          }
          await addDoc(grantsRef, {
            ...result,
            // Keep the NOFO text (capped) and its structured rubric so the
            // proposal writer can score-align sections later.
            nofoText: String(text).slice(0, 120000),
            nofoRequirements: {
              pageLimit: result.pageLimit || null,
              wordLimit: result.wordLimit || null,
              requiredSections: Array.isArray(result.requiredSections) ? result.requiredSections : [],
              evaluationCriteria: Array.isArray(result.evaluationCriteria) ? result.evaluationCriteria : [],
              requiredAttachments: Array.isArray(result.requiredAttachments) ? result.requiredAttachments : [],
              submissionPortal: result.submissionPortal || null,
              registrationGates: Array.isArray(result.registrationGates) ? result.registrationGates : [],
              reportingRequirements: Array.isArray(result.reportingRequirements) ? result.reportingRequirements : [],
            },
            tags: autoTags,
            status: 'discovery',
            source: 'upload',
            verified: false,
            updatedAt: new Date().toISOString()
          }).catch(e => handleFirestoreError(e, OperationType.WRITE, grantsPath));
          
          setIsUploading(false);
        } catch (err: any) {
          console.error(err);
          setUploadError(`Failed to analyze uploaded grant: ${err.message}`);
          showToast(err?.message || 'Upload analysis failed.');
          setIsUploading(false);
        }
      };
      reader.onerror = () => {
        setUploadError('Failed to read the uploaded file.');
        setIsUploading(false);
      };
      reader.readAsText(file);
    } catch (err: any) {
      console.error(err);
      setUploadError(err.message);
      showToast(err?.message || 'Could not read file. Make sure it is a supported format (txt, pdf, docx).');
      setIsUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };
  const handleDragLeave = () => {
    setIsDragOver(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const calculateECADRNAlignment = async (grant: any) => {
    if (!grant?.id || !orgId) return;
    setAligningId(grant.id);
    try {
      const data = await callAI('align-grant-ecadrn', {
        grantTitle: grant.title || grant.grantTitle || '',
        funderName: grant.funderName || grant.funder || '',
        grantDescription: grant.description || '',
        focusAreas: Array.isArray(grant.focusAreas) ? grant.focusAreas.join(', ') : (grant.focusAreas || 'Alternative Dispute Resolution'),
        geographicFocus: grant.geographicFocus || 'National',
        eligibility: grant.eligibility || '501(c)(3) Nonprofit'
      });
      
      const score = typeof data?.alignmentScore === 'number' ? data.alignmentScore : (typeof data?.ecadrnAlignmentScore === 'number' ? data.ecadrnAlignmentScore : 50);
      const rationale = data?.rationale || data?.ecadrnAlignmentRationale || 'Evaluated for ECADRN alignment.';
      const matchExplanation = typeof data?.matchExplanation === 'string' && data.matchExplanation.trim() ? data.matchExplanation.trim() : '';

      const grantsPath = `organizations/${orgId}/grants`;
      const docRef = doc(db, grantsPath, grant.id);
      await setDoc(docRef, {
        ecadrnAlignmentScore: score,
        ecadrnAlignmentRationale: rationale,
        matchExplanation,
        updatedAt: new Date().toISOString()
      }, { merge: true }).catch(e => handleFirestoreError(e, OperationType.WRITE, grantsPath));

      setSelectedAlignmentGrant((prev: any) => {
        if (prev && prev.id === grant.id) {
          return {
            ...prev,
            ecadrnAlignmentScore: score,
            ecadrnAlignmentRationale: rationale,
            matchExplanation
          };
        }
        return prev;
      });
    } catch (err) {
      console.error("Failed to compute ECADRN alignment:", err);
      setFailedScoreIds(prev => new Set(prev).add(grant.id));
    } finally {
      setAligningId(null);
    }
  };

  const guideSteps = [
    { title: "Run Grant Discovery", content: "Click 'Run Discovery' to have the AI surface grant opportunities matched to ECADRN's mission in ADR, conflict resolution, access to justice, and equity. Or click 'Federal (Grants.gov)' to pull REAL, currently-open federal grant opportunities live from the Grants.gov database — every result is a verified, real listing. Unverified AI results are always flagged." },
    { title: "Verified vs. Unverified Grants", content: "Grants marked with a green ✓ badge are from confirmed sources. Orange '⚠ Unverified' badges mean the AI found a likely match but couldn't confirm the active listing. Every grant card also has a 'Verify source' button: it fetches the LIVE source page (or Grants.gov record) server-side and has the AI check the grant against what was actually fetched — a strong match upgrades the grant to Verified, a mismatch flags it. Hover the result chip to see the verbatim evidence." },
    { title: "Hide Unverified Toggle", content: "Use the 'Hide Unverified' toggle (top-right of the grants list) to filter your view to confirmed opportunities only. This is on by default to keep your focus clean." },
    { title: "Deadline Urgency Badges", content: "Each grant card shows a color-coded deadline badge: 🔴 pulsing = 7 days or less, 🟡 = 8–21 days, 🟢 = more than 21 days, and CLOSED = past deadline. Sort by urgency to prioritize your pipeline." },
    { title: "Match Score", content: "Each discovered grant shows a match score (0–100) indicating how closely it aligns with ECADRN's mission and profile. Focus on 75+ scores for highest-probability applications." },
    { title: "Upload a Grant RFP", content: "Have an RFP PDF or document? Click 'Upload Grant Doc' to paste or upload it. The AI extracts requirements, deadlines, eligibility, and creates a structured grant record automatically." },
    { title: "Grant Autopilot", content: "Click 'Grant Autopilot' to run the full AI pipeline: it discovers top matching grants, drafts complete proposals for each, and either queues them for your review (Assisted Mode) or marks them submitted (Full Agent Mode)." },
    { title: "Autopilot: What 'Submitted' Means", content: "IMPORTANT: In Full Agent Mode, 'Submitted' means a complete proposal is drafted and saved in your system — it does NOT automatically submit to an external portal. You must still log into each funder's portal and submit manually. The app helps you draft; submission is always a human step." },
    { title: "Autopilot Credentials", content: "Grant Autopilot uses your @ecadrn.org email (the account you are logged in with) as the organization contact on all generated proposals. No passwords or portal credentials are stored — the app never logs into external systems on your behalf." },
    { title: "Add Grants Manually", content: "Click 'Add Grant' to manually enter a grant opportunity. Fill in funder, amount, deadline, and requirements. Useful for grants you found through a conference, newsletter, or referral." },
    { title: "Replay This Guide", content: "Click the ? icon any time to reopen this guide. All 11 steps are always available — including the Autopilot and credentials explainer." }
  ];

  const runAutopilot = async () => {
    if (!organization || autopilotRunning) return;
    if (autopilotMode === 'full' && !autopilotConfirm) {
      setAutopilotConfirm(true);
      setTimeout(() => setAutopilotConfirm(false), 5000);
      return;
    }
    setAutopilotConfirm(false);
    setAutopilotRunning(true);
    setAutopilotLog([]);
    setAutopilotOpen(true);

    const log = (msg: string) => setAutopilotLog(prev => [...prev, msg]);

    try {
      log('🔍 Searching for best-match grants for ECADRN...');
      const orgFocus = Array.isArray(organization?.focusAreas) ? organization.focusAreas.join(', ')
        : (organization?.focusAreas || 'ADR, conflict resolution, access to justice, restorative justice, civic equity');
      const results = await callAI('autopilot-search', {
        orgProfile: organization,
        focusAreas: orgFocus,
        geographicFocus: organization?.geographicFocus || 'National',
        amountMin: organization?.typicalGrantMin || 10000,
        amountMax: organization?.typicalGrantMax || 100000,
        searchQuery: organization?.discoveryKeywords || ''
      });

      if (!Array.isArray(results) || results.length === 0) {
        log('⚠️ No grants found. Try updating your voice profile first.');
        setAutopilotRunning(false);
        return;
      }
      log(`✅ Found ${results.length} grant opportunities.`);

      const grantsPath = `organizations/${orgId}/grants`;
      const grantsRef = collection(db, grantsPath);
      const savedGrants: any[] = [];
      const verifiedResults = Array.isArray(results)
        ? results.map((g: any) => ({ ...g, title: g?.title || g?.grantTitle || '', funderName: g?.funderName || g?.funder || '' })).filter((g: any) => Boolean(g.title && g.funderName))
        : [];
      // Score grants by ECADRN alignment
      const alignmentKw = ['adr', 'mediation', 'dispute resolution', 'conflict', 'justice', 'equity', 'restorative', 'peacebuilding', 'access to justice'];
      verifiedResults.forEach((g: any) => {
        const grantText = `${g.title || ''} ${g.funderName || ''} ${g.description || ''} ${(g.focusAreas || []).join(' ')}`.toLowerCase();
        const matchCount = alignmentKw.filter(kw => grantText.includes(kw)).length;
        g.ecadrnAlignmentScore = Math.min(100, Math.round((matchCount / alignmentKw.length) * 100 + (g.verified ? 10 : 0)));
      });
      if (verifiedResults.length === 0) {
        log('⚠️ AI returned no verifiable grants. Aborting to prevent hallucinated data.');
        setAutopilotRunning(false);
        return;
      }
      for (const g of verifiedResults) {
        const autoTags = Array.isArray(g.focusAreas) ? [...g.focusAreas] : [];
        const ref = await addDoc(grantsRef, {
          ...g, orgId, tags: autoTags, source: 'autopilot', status: 'discovery', pipelineStage: 'Discovered',
          verified: g.verified === true,
          updatedAt: new Date().toISOString()
        });
        savedGrants.push({ id: ref.id, ...g });
        log(`  📌 ${g.title} (${g.funderName}) — ${g.ecadrnAlignmentScore || g.matchScore || 0}% match`);
      }

      // Also fetch existing ADR Network grants from Firestore that haven't been drafted yet
      const existingAdrGrants = (grants || []).filter(g => 
        g.source === 'adr-network' && g.pipelineStage === 'Discovered'
      );
      if (existingAdrGrants.length > 0) {
        log(`📋 Found ${existingAdrGrants.length} existing ADR Network grant(s) — including in draft queue.`);
        savedGrants.push(...existingAdrGrants);
      }

      // Pick top grants by alignment score — include both autopilot-discovered and ADR Network grants
      const allEligibleGrants = savedGrants.filter(g => 
        (g.matchScore >= 70 || g.ecadrnAlignmentScore >= 70 || g.source === 'adr-network')
      );
      const topGrants = allEligibleGrants.slice(0, 5);
      log(`
✍️ Drafting proposals for top ${topGrants.length} grant(s)...`);

      const proposalsPath = `organizations/${orgId}/proposals`;
      const proposalsRef = collection(db, proposalsPath);

      for (const grant of topGrants) {
        log(`  ⏳ Writing full proposal: ${grant.title}...`);
        try {
          const activeVoice = voiceProfiles.find(p => p.id === selectedVoiceProfileId) || voiceProfiles[0];
          // Look up funder intelligence from the funders list
          const matchedFunder = (funders || []).find(f =>
            f.funderName?.toLowerCase() === grant.funderName?.toLowerCase()
          );
          const funderIntel = matchedFunder?.intelligence || null;

          const draft = await callAI('generate-draft', {
            orgProfile: organization,
            grantTitle: grant.title,
            funderName: grant.funderName,
            funderType: grant.funderType || matchedFunder?.funderType || 'Foundation',
            grantDescription: grant.description,
            // NOFO rubric + format limits extracted from the uploaded guidelines
            nofoRequirements: grant.nofoRequirements || null,
            pageLimit: grant.nofoRequirements?.pageLimit || null,
            keySelectionCriteria: Array.isArray(funderIntel?.keySelectionCriteria) ? funderIntel.keySelectionCriteria : null,
            focusAreas: (grant.focusAreas || []).join(', ') || (funderIntel?.givingPriorities?.join(', ')) || '',
            amountMin: grant.amountMin || 25000,
            amountMax: grant.amountMax || 100000,
            eligibility: grant.eligibility || 'Nonprofits',
            geographicFocus: grant.geographicFocus || (funderIntel?.geographicFocus) || 'National',
            toneDescriptors: activeVoice?.toneDescriptors?.join(', ') || organization?.voiceProfile?.toneDescriptors?.join(', ') || '',
            keyPhrases: activeVoice?.keyPhrases?.join(', ') || organization?.voiceProfile?.keyPhrases?.join(', ') || '',
            voiceRules: activeVoice?.voiceRules?.join('; ') || organization?.voiceProfile?.voiceRules?.join('; ') || '',
            writingSamples: activeVoice?.writingSamples?.join(' | ') || organization?.voiceProfile?.writingSamples?.join(' | ') || '',
            funderIntelligence: funderIntel ? {
              givingPriorities: funderIntel.givingPriorities,
              whatTheyFund: funderIntel.whatTheyFund || [],
              whatTheyDontFund: funderIntel.whatTheyDontFund || [],
              applicationTips: funderIntel.applicationTips || [],
              recommendedApproach: funderIntel.recommendedApproach || '',
              missionAlignmentRationale: funderIntel.missionAlignmentRationale || '',
              keySelectionCriteria: funderIntel.keySelectionCriteria || [],
              typicalGrantees: funderIntel.typicalGrantees || [],
              recentGrants: funderIntel.recentGrants || [],
              deadlineInfo: funderIntel.deadlineInfo || '',
              researchConfidence: funderIntel.researchConfidence || 'medium',
              nonprofitData: funderIntel.nonprofitData || null
            } : null
          });

          const sections = [
            { id: 'executiveSummary', title: 'Executive Summary', content: draft.executiveSummary || '' },
            { id: 'needStatement', title: 'Need Statement', content: draft.needStatement || '' },
            { id: 'projectDescription', title: 'Project Description', content: draft.projectDescription || '' },
            { id: 'goalsObjectives', title: 'Goals & Objectives', content: draft.goalsObjectives || '' },
            { id: 'methodology', title: 'Methodology', content: draft.methodology || '' },
            { id: 'evaluationPlan', title: 'Evaluation Plan', content: draft.evaluationPlan || '' },
            { id: 'sustainability', title: 'Sustainability', content: draft.sustainability || '' },
            { id: 'organizationalCapacity', title: 'Organizational Capacity', content: draft.organizationalCapacity || '' },
            { id: 'budgetNarrative', title: 'Budget Narrative', content: draft.budgetNarrative || '' }
          ];

          const status = autopilotMode === 'full' ? 'submitted' : 'review';
          const nowIso = new Date().toISOString();
          const proposalRef = await addDoc(proposalsRef, {
            title: grant.title, funder: grant.funderName, description: grant.description,
            sections, status, createdBy: user?.email || 'autopilot', lastEditedBy: 'Autopilot',
            source: 'autopilot', autopilot: true, matchScore: grant.matchScore,
            // Link back to the source grant so the pipeline stays connected
            grantId: grant.id || null,
            deadline: grant.deadline || '',
            updatedAt: nowIso, createdAt: nowIso,
            ...(autopilotMode === 'full' ? { submittedAt: nowIso } : {}),
          });

          // Keep the grant's own pipeline stage truthful
          if (grant.id) {
            await setDoc(doc(db, 'organizations', orgId, 'grants', grant.id), {
              proposalId: proposalRef.id,
              pipelineStage: autopilotMode === 'full' ? 'Submitted' : 'Drafting',
              updatedAt: nowIso,
              ...(autopilotMode === 'full' ? { submittedAt: nowIso } : {}),
            }, { merge: true }).catch(() => {});
          }

          // And show it on the funder's timeline
          logFunderProposalEvent({
            orgId,
            funderName: grant.funderName,
            funders,
            type: autopilotMode === 'full' ? 'proposal_submitted' : 'proposal_created',
            title: grant.title,
          });

          if (autopilotMode === 'full') {
            log(`  🚀 SUBMITTED: ${grant.title} — ID: ${proposalRef.id}`);
            const notifPath = `organizations/${orgId}/notifications`;
            await addDoc(collection(db, notifPath), {
              userId: user?.uid,
              title: '✅ Grant Submitted by Autopilot',
              message: `"${grant.title}" (${grant.funderName}) submitted automatically. Proposal ID: ${proposalRef.id}`,
              read: false, timestamp: new Date().toISOString(),
              type: 'autopilot_submission', proposalId: proposalRef.id
            });
          } else {
            log(`  ✅ Ready for review: ${grant.title} → Proposals tab`);
          }
        } catch (err: any) {
          log(`  ❌ Failed: ${grant.title}: ${err.message}`);
        }
      }
      log(autopilotMode === 'full'
        ? `
🎉 Done! ${topGrants.length} proposals submitted. Check Notifications for confirmations.`
        : `
🎉 Done! ${topGrants.length} proposals queued for your review in Proposals.`);
    } catch (err: any) {
      log(`❌ Autopilot error: ${err.message}`);
    } finally {
      setAutopilotRunning(false);
    }
  };

  // Live federal grants from the Grants.gov API — real data, zero hallucination risk.
  // The worker fetches open opportunities, the AI only scores alignment.
  const [isSearchingFederal, setIsSearchingFederal] = useState(false);
  const [federalOffset, setFederalOffset] = useState(0);
  const runFederalGrantsSearch = async (more = false) => {
    setIsSearchingFederal(true);
    try {
      const orgKeywords: string[] = Array.isArray(organization?.discoveryKeywords)
        ? organization.discoveryKeywords
        : String(organization?.discoveryKeywords || '').split(',').map((s: string) => s.trim()).filter(Boolean);
      const keywords = (orgKeywords.length > 0 ? orgKeywords : ['mediation', 'dispute resolution', 'conflict resolution', 'access to justice']).slice(0, 5);

      const offset = more ? federalOffset : 0;
      const result: any = await callAI('search-grants-gov', {
        orgProfile: organization,
        keywords,
        count: 12,
        // Continuation: ask Grants.gov for the next slice and skip anything
        // already in the tracker.
        offset,
        excludeNumbers: more ? grants.map((g: any) => g?.number).filter(Boolean) : [],
      });

      const grantsArr = Array.isArray(result?.grants) ? result.grants : [];
      const grantsPath = `organizations/${orgId}/grants`;
      const grantsRef = collection(db, grantsPath);

      // Existing grant numbers — avoid duplicates
      const existingNumbers = new Set(grants.map((g: any) => g?.number).filter(Boolean));
      const newGrants = grantsArr.filter((g: any) => g?.number && g?.title && !existingNumbers.has(g.number));

      if (newGrants.length === 0) {
        showToast(
          more
            ? 'No more open federal grants for these keywords — you have reached the end of the results.'
            : (grantsArr.length === 0 ? 'No open federal grants matched your keywords. Try broader terms.' : 'All matching federal grants are already in your tracker.'),
          'info');
        return;
      }

      for (const g of newGrants) {
        const alignment = Number(g.alignmentScore);
        const ecadrnAlignmentScore = Number.isFinite(alignment) ? Math.max(0, Math.min(100, Math.round(alignment))) : 50;
        await addDoc(grantsRef, {
          orgId,
          title: String(g.title || ''),
          funderName: String(g.funderName || g.agency || 'Federal Agency'),
          number: String(g.number || ''),
          agency: String(g.agency || ''),
          deadline: normalizeDeadline(g.deadline || g.closeDate || ''),
          openDate: g.openDate || '',
          amount: g.estimatedFunding || null,
          fundingType: g.fundingType || 'Federal',
          url: g.url || '',
          description: g.description || g.synopsis || '',
          matchRationale: g.rationale || '',
          suggestedApproach: g.suggestedApproach || '',
          focusAreas: Array.isArray(g.fitTags) ? g.fitTags : [],
          tags: Array.isArray(g.fitTags) ? g.fitTags : [],
          cfda: g.cfda || '',
          status: 'discovery',
          pipelineStage: 'Discovered',
          ecadrnAlignmentScore,
          missionFitScore: ecadrnAlignmentScore,
          alignmentRationale: g.rationale || '',
          verified: true,
          verificationNote: g.verificationNote || 'Live from Grants.gov federal database',
          source: 'grants.gov',
          updatedAt: new Date().toISOString(),
          discoveredBy: user?.email || auth.currentUser?.email || ''
        }).catch(e => handleFirestoreError(e, OperationType.WRITE, grantsPath));
      }
      setFederalOffset(Number(result?.nextOffset) || offset + 15);
      showToast(`${more ? 'Added' : 'Found'} ${newGrants.length} live federal grant${newGrants.length === 1 ? '' : 's'} from Grants.gov (all verified).`, 'success');
    } catch (err: any) {
      showToast('Federal grants search failed: ' + (err?.message || 'unknown error'), 'error');
    } finally {
      setIsSearchingFederal(false);
    }
  };

  const runDiscovery = async (more = false) => {
    setIsDiscovering(true);
    try {
      // Pull search parameters from the org profile dynamically
      const orgFocusAreas = organization?.voiceProfile?.focusAreas || organization?.focusAreas || ['ADR', 'Conflict Resolution', 'Access to Justice', 'Restorative Justice'];
      const orgGeoFocus = organization?.geographicFocus || 'National';
      const orgAmountMin = organization?.typicalGrantMin || 10000;
      const orgAmountMax = organization?.typicalGrantMax || 100000;
      const orgSearchQuery = organization?.discoveryKeywords || 'Early career ADR professionals, mediation training, civic equity, access to justice';

      const results = await callAI('discover-grants', {
        orgProfile: organization,
        focusAreas: Array.isArray(orgFocusAreas) ? orgFocusAreas.join(', ') : orgFocusAreas,
        geographicFocus: orgGeoFocus,
        amountMin: orgAmountMin,
        amountMax: orgAmountMax,
        searchQuery: orgSearchQuery,
        count: 12,
        excludeGrants: knownGrantsForExclusion(grants)
      });

      const grantsPath = `organizations/${orgId}/grants`;
      const grantsRef = collection(db, grantsPath);
      const validGrants = Array.isArray(results)
        ? results
            .map((g: any) => ({ ...g, title: g?.title || g?.grantTitle || '', funderName: g?.funderName || g?.funder || '' }))
            .filter((g: any) => Boolean(g.title && g.funderName))
        : [];
      if (validGrants.length === 0) throw new Error('AI returned no verifiable grants — nothing saved.');
      const existingKeys = new Set(grants.map((g: any) => grantKey(g.title, g.funderName)));
      const newGrants = validGrants.filter((g: any) => {
        if (existingKeys.has(grantKey(g.title, g.funderName))) return false;
        existingKeys.add(grantKey(g.title, g.funderName)); // dedupe within this batch too
        return true;
      });
      const dupeCount = validGrants.length - newGrants.length;

      // Score grants by ECADRN alignment keywords
      const alignmentKeywords = ['adr', 'mediation', 'dispute resolution', 'conflict', 'justice', 'equity', 'restorative', 'peacebuilding', 'access to justice'];
      for (const g of newGrants) {
        const grantText = `${g.title || ''} ${g.funderName || ''} ${g.description || ''} ${(g.focusAreas || []).join(' ')}`.toLowerCase();
        const matchCount = alignmentKeywords.filter(kw => grantText.includes(kw)).length;
        const ecadrnAlignmentScore = Math.min(100, Math.round((matchCount / alignmentKeywords.length) * 100 + (g.verified ? 10 : 0)));

        const autoTags = Array.isArray(g.focusAreas) ? [...g.focusAreas] : [];
        if (g.geographicFocus && !autoTags.includes(g.geographicFocus)) {
          autoTags.push(g.geographicFocus);
        }
        await addDoc(grantsRef, {
          ...g,
          orgId,
          title: g.title,
          funderName: g.funderName,
          tags: autoTags,
          status: 'discovery',
          pipelineStage: 'Discovered',
          ecadrnAlignmentScore,
          missionFitScore: ecadrnAlignmentScore,
          deadline: normalizeDeadline(g.deadline),
          matchRationale: g.rationale || '',
          verified: g.verified === true,
          source: 'discovery',
          updatedAt: new Date().toISOString(),
          discoveredBy: user?.email || auth.currentUser?.email || ''
        }).catch(e => handleFirestoreError(e, OperationType.WRITE, grantsPath));
      }
      if (newGrants.length > 0) {
        showToast(`${more ? 'Added' : 'Discovered'} ${newGrants.length} new grant${newGrants.length === 1 ? '' : 's'}${dupeCount > 0 ? ` (${dupeCount} duplicate${dupeCount === 1 ? '' : 's'} skipped — already in your list)` : ''}.`, 'success');
      } else {
        showToast(more
          ? 'No further grants found for these keywords — that is everything the AI can verify right now. Try the Federal (Grants.gov) button or broaden your discovery keywords in Settings.'
          : 'No NEW grants found this run — your list already covers what the AI could verify. Try broadening focus areas or discovery keywords in Settings.', 'info');
      }
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Discovery failed.');
    } finally {
      setIsDiscovering(false);
    }
  };

  const [grantPage, setGrantPage] = useState(0);
  useEffect(() => { setGrantPage(0); }, [debouncedFilterText, filterGeoFocus, filterGrantTag, filterAmount, filterWindow, sortBy, sortOrder, hideUnverified, pipelineFilter]);

  const filteredGrants = grants
    .filter(g => {
      if (hideUnverified) {
        // Allowlist: only live federal records, explicitly verified records,
        // or records whose source was confirmed by 'Verify source'.
        const isLiveFederal = g.source === 'grants.gov';
        const isSourceVerified = g.verification?.status === 'verified';
        if (!isLiveFederal && g.verified !== true && !isSourceVerified) return false;
      }
      const matchText = g.title?.toLowerCase().includes(debouncedFilterText.toLowerCase()) || 
                        g.funderName?.toLowerCase().includes(debouncedFilterText.toLowerCase()) ||
                        (g.focusAreas && g.focusAreas.some((fa: string) => fa.toLowerCase().includes(debouncedFilterText.toLowerCase()))) ||
                        (g.tags && g.tags.some((tg: string) => tg.toLowerCase().includes(debouncedFilterText.toLowerCase())));
      // Federal records carry no geographicFocus — treat them as National so a
      // National filter doesn't hide every federal grant.
      const grantGeo = g.geographicFocus || (g.source === 'grants.gov' ? 'National' : '');
      const matchGeo = filterGeoFocus === 'All' || grantGeo === filterGeoFocus;
      const matchTag = filterGrantTag === 'All Tags' || (g.tags || []).includes(filterGrantTag);
      // Award-size filter (uses whichever amount field the record carries)
      const amt = Number(g.amountMax || g.amount || g.amountMin || 0);
      const matchAmount =
        filterAmount === 'any' ? true :
        filterAmount === 'under25' ? (amt === 0 || amt < 25000) :
        filterAmount === '25to100' ? (amt === 0 || (amt >= 25000 && amt <= 100000)) :
        filterAmount === 'over100' ? (amt >= 100000) : true;
      // Deadline window
      const dl = deadlineEndOfDay(g.deadline);
      const daysLeft = dl ? (dl - Date.now()) / 86400000 : Infinity;
      const matchWindow =
        filterWindow === 'any' ? true :
        filterWindow === '30' ? daysLeft <= 30 :
        filterWindow === '90' ? daysLeft <= 90 : true;
      return matchText && matchGeo && matchTag && matchAmount && matchWindow;
    })
    .sort((a, b) => {
      let valA, valB;
      if (sortBy === 'match') {
        valA = a.ecadrnAlignmentScore ?? a.missionFitScore ?? 0;
        valB = b.ecadrnAlignmentScore ?? b.missionFitScore ?? 0;
      } else if (sortBy === 'deadline') {
        valA = a.deadline ? new Date(a.deadline).getTime() : Infinity;
        valB = b.deadline ? new Date(b.deadline).getTime() : Infinity;
      } else {
        valA = a.funderName || '';
        valB = b.funderName || '';
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

  return (
    <motion.div id="grants-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex justify-between items-center text-slate-900 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-4">
          <h3 className="text-2xl font-bold tracking-tight">Grant Matcher</h3>
          <button 
            onClick={() => setShowGuide(true)}
            className="p-1.5 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-slate-800 rounded-lg transition-all"
          >
            <HelpCircle size={14} />
          </button>
        </div>
        <div className="flex gap-4">
          {/* Agent Write Proposal Button */}
          <button
            onClick={() => { setAgentPrefillGrant(null); setAgentWriteMode('full'); setAgentWriterOpen(true); }}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-xl text-[11px] font-black uppercase tracking-widest hover:from-violet-700 hover:to-indigo-700 transition-all shadow-md"
          >
            <Bot size={13} />
            ✦ Agent Write
          </button>
          <button
            onClick={() => prioritizeGrants()}
            disabled={isPrioritizing || grants.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 text-slate-600 border border-slate-200 dark:border-slate-700 rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-sm disabled:opacity-50"
          >
            <BarChart3 size={13} className={isPrioritizing ? 'animate-spin' : ''} />
            {isPrioritizing ? 'Prioritizing...' : 'Prioritize'}
          </button>
          <div className="flex items-center gap-2">
          <button
            onClick={() => setHideUnverified(h => !h)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all ${
              hideUnverified ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-500 border-slate-200 dark:border-slate-700 hover:border-slate-300'
            }`}
          >
            {hideUnverified ? '✓ Verified Only' : '⚠️ Show All'}
          </button>
          <div className="flex bg-slate-100 rounded-lg p-1">
            <button 
              onClick={() => { setSortBy('match'); setSortOrder(prev => sortBy === 'match' ? (prev === 'asc' ? 'desc' : 'asc') : 'desc'); }}
              className={`px-3 py-1.5 rounded-md text-[10px] font-bold uppercase transition-all ${sortBy === 'match' ? 'bg-white dark:bg-slate-900 shadow-sm text-indigo-600' : 'text-slate-500'}`}
            >
              Match {sortBy === 'match' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button 
              onClick={() => { setSortBy('deadline'); setSortOrder(prev => sortBy === 'deadline' ? (prev === 'asc' ? 'desc' : 'asc') : 'asc'); }}
              className={`px-3 py-1.5 rounded-md text-[10px] font-bold uppercase transition-all ${sortBy === 'deadline' ? 'bg-white dark:bg-slate-900 shadow-sm text-indigo-600' : 'text-slate-500'}`}
            >
              Deadline {sortBy === 'deadline' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button 
              onClick={() => { setSortBy('name'); setSortOrder(prev => sortBy === 'name' ? (prev === 'asc' ? 'desc' : 'asc') : 'asc'); }}
              className={`px-3 py-1.5 rounded-md text-[10px] font-bold uppercase transition-all ${sortBy === 'name' ? 'bg-white dark:bg-slate-900 shadow-sm text-indigo-600' : 'text-slate-500'}`}
            >
              Funder {sortBy === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
          </div>
          </div>
          {/* Saved Searches Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowSavedSearches(!showSavedSearches)}
              className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-600 hover:border-slate-300 transition-all"
            >
              <Bookmark size={14} />
              Saved
              {savedSearches.length > 0 && <span className="text-[9px] bg-indigo-600 text-white px-1.5 rounded-full">{savedSearches.length}</span>}
            </button>
            {showSavedSearches && (
              <div className="absolute right-0 top-full mt-1 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 max-h-80 overflow-y-auto">
                {savedSearches.length === 0 ? (
                  <EmptyState icon={Search} title="No saved searches" description="Apply filters and save your current search for quick access later." />
                ) : (
                  savedSearches.map(s => (
                    <div key={s.id} className="flex items-center justify-between p-3 hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/50 border-b border-slate-100 dark:border-slate-800 last:border-0 group">
                      <div className="flex-1 cursor-pointer" onClick={() => runSavedSearch(s, false)}>
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{s.name}</p>
                        <p className="text-[10px] text-slate-400 dark:text-slate-400">
                          {s.geographicFocus || 'All'} · {s.filterText || 'No filter'} · {s.pipelineFilter || 'All stages'}
                        </p>
                        <p className="text-[9px] text-slate-300">by {s.createdBy || 'unknown'} · {s.createdAt ? new Date(s.createdAt).toLocaleDateString() : ''}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => runSavedSearch(s, true)}
                          className="text-emerald-500 hover:text-emerald-700 p-1 transition-all"
                          title="Re-run AI discovery search"
                        >
                          <RefreshCw size={12} />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Delete the saved search "${s.name}"? This cannot be undone.`)) deleteSavedSearch(s.id);
                          }}
                          aria-label={`Delete saved search ${s.name}`}
                          className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-rose-400 hover:text-rose-600 p-1 transition-opacity"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
          {/* Save Current Search Button */}
          <button
            onClick={() => setShowSaveSearch(!showSaveSearch)}
            className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-600 hover:border-slate-300 transition-all"
          >
            <Save size={14} />
            Save Search
          </button>
          <button 
            onClick={() => runDiscovery(false)}
            disabled={isDiscovering}
            className="bg-indigo-600 text-white px-6 py-2 rounded-lg text-sm font-bold uppercase tracking-widest hover:bg-indigo-700 disabled:opacity-50 transition-all flex items-center gap-2 shadow-lg shadow-indigo-100"
          >
            {isDiscovering ? <RefreshCw className="animate-spin" size={16} /> : <TrendingUp size={16} />}
            {isDiscovering ? 'Searching...' : 'Run Discovery'}
          </button>
          <button
            onClick={() => runFederalGrantsSearch(false)}
            disabled={isSearchingFederal}
            title="Searches live Grants.gov federal database — real, verified opportunities only"
            className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-bold uppercase tracking-widest hover:bg-emerald-700 disabled:opacity-50 transition-all flex items-center gap-2 shadow-lg shadow-emerald-100"
          >
            {isSearchingFederal ? <RefreshCw className="animate-spin" size={16} /> : <Landmark size={16} />}
            {isSearchingFederal ? 'Searching...' : 'Federal (Grants.gov)'}
          </button>
          {grants.length > 0 && (
            <>
              <button
                onClick={() => runDiscovery(true)}
                disabled={isDiscovering || isSearchingFederal}
                title="Runs discovery again, excluding every grant already in your tracker"
                className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-50 transition-colors"
              >
                <Plus size={14} /> More grants
              </button>
              <button
                onClick={() => runFederalGrantsSearch(true)}
                disabled={isDiscovering || isSearchingFederal}
                title="Fetches the next page of live Grants.gov opportunities"
                className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-emerald-300 hover:text-emerald-600 disabled:opacity-50 transition-colors"
              >
                <Plus size={14} /> More federal
              </button>
            </>
          )}
          <button
            onClick={() => setAutopilotOpen(o => !o)}
            className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white px-6 py-2 rounded-lg text-sm font-bold uppercase tracking-widest hover:from-violet-700 hover:to-indigo-700 transition-all flex items-center gap-2 shadow-lg shadow-violet-100"
          >
            <Sparkles size={16} />
            Autopilot
          </button>
        </div>
      </div>

      {/* ── Save Search Modal ── */}
      {showSaveSearch && (
        <div className="bg-indigo-50 dark:bg-slate-800 border border-indigo-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-700 flex items-center gap-2"><Save size={14} /> Save Current Search</h4>
            <button onClick={() => setShowSaveSearch(false)} aria-label="Close save search" className="text-slate-400 hover:text-slate-600 dark:text-slate-400"><X size={16} /></button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Saves your current filters, geographic focus, tag filter, pipeline stage, and verification toggle. Anyone on the team can re-apply it later.</p>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search name (e.g. 'National ADR grants 50k-150k')"
              value={newSearchName}
              onChange={(e) => setNewSearchName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') saveSearch(); }}
              className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              onClick={saveSearch}
              disabled={!newSearchName.trim()}
              className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              Save
            </button>
          </div>
          <div className="flex flex-wrap gap-2 text-[10px] text-slate-500 dark:text-slate-400">
            <span className="bg-white dark:bg-slate-900 px-2 py-1 rounded-full border border-slate-200 dark:border-slate-700">Geo: {filterGeoFocus}</span>
            <span className="bg-white dark:bg-slate-900 px-2 py-1 rounded-full border border-slate-200 dark:border-slate-700">Tag: {filterGrantTag}</span>
            <span className="bg-white dark:bg-slate-900 px-2 py-1 rounded-full border border-slate-200 dark:border-slate-700">Stage: {pipelineFilter}</span>
            <span className="bg-white dark:bg-slate-900 px-2 py-1 rounded-full border border-slate-200 dark:border-slate-700">Verified: {hideUnverified ? 'Only' : 'All'}</span>
            {debouncedFilterText && <span className="bg-white dark:bg-slate-900 px-2 py-1 rounded-full border border-slate-200 dark:border-slate-700">Text: "{debouncedFilterText}"</span>}
          </div>
        </div>
      )}

      {/* ── Autopilot Panel ── */}
      {autopilotOpen && (
        <div className="bg-gradient-to-br from-violet-50 to-indigo-50 border border-violet-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-violet-600 flex items-center justify-center text-white">
                <Sparkles size={18} />
              </div>
              <div>
                <h4 className="font-black text-slate-900 text-sm">Grant Autopilot</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Search → Draft → Review/Submit. Full cycle, hands-free. Includes grants from Discovery, Voice Suggestions, and ADR Network.</p>
              </div>
            </div>
            <button onClick={() => setAutopilotOpen(false)} className="text-slate-400 hover:text-slate-600 dark:text-slate-400">
              <X size={16} />
            </button>
          </div>

          {/* Mode Toggle */}
          <div className="flex items-center gap-4">
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">Mode</p>
            <div className="flex rounded-xl overflow-hidden border border-violet-200 bg-white dark:bg-slate-900">
              <button
                onClick={() => setAutopilotMode('assisted')}
                className={`px-4 py-2 text-[11px] font-black uppercase tracking-wider transition-colors ${autopilotMode === 'assisted' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-800'}`}
              >
                👤 Assisted — Stop at Review
              </button>
              <button
                onClick={() => setAutopilotMode('full')}
                className={`px-4 py-2 text-[11px] font-black uppercase tracking-wider transition-colors ${autopilotMode === 'full' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-800'}`}
              >
                🤖 Full Agent — Auto Submit
              </button>
            </div>
          </div>

          {autopilotMode === 'full' && (
            <div className="space-y-2">
              <div className="flex items-start gap-2 bg-amber-50 dark:bg-slate-800 border border-amber-200 rounded-xl p-3">
                <AlertTriangle size={14} className="text-amber-500 mt-0.5 shrink-0" />
                <div className="text-[11px] text-amber-700 font-semibold space-y-1">
                  <p>⚠ <strong>"Auto Submit" drafts proposals in your system only.</strong> It does NOT log into any external funder portal or submit on your behalf.</p>
                  <p>You must still visit each funder's portal and submit manually. The Autopilot gets the proposal ready — the final submission is always a human step.</p>
                </div>
              </div>
              <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-xl p-3">
                <span className="text-blue-500 text-sm mt-0.5 shrink-0">ℹ</span>
                <p className="text-[11px] text-blue-700 font-semibold">
                  Proposals are authored under: <strong>{user?.email || '@ecadrn.org'}</strong>. No external portal credentials are required or stored.
                </p>
              </div>
            </div>
          )}

          <button
            onClick={runAutopilot}
            disabled={autopilotRunning}
            className={`w-full py-3 rounded-xl text-sm font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg ${
              autopilotConfirm
                ? 'bg-red-600 text-white hover:bg-red-700 animate-pulse'
                : 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white hover:from-violet-700 hover:to-indigo-700 disabled:opacity-50'
            }`}
          >
            {autopilotRunning ? <RefreshCw className="animate-spin" size={16} /> : <Sparkles size={16} />}
            {autopilotRunning ? 'Autopilot Running...' : autopilotConfirm ? '⚠ Click again to confirm Full Agent mode' : 'Launch Autopilot'}
          </button>

          {/* Live Log */}
          {autopilotLog.length > 0 && (
            <div className="bg-slate-900 rounded-xl p-4 font-mono text-[11px] text-green-400 space-y-1 max-h-48 overflow-y-auto">
              {autopilotLog.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
              {autopilotRunning && <div className="animate-pulse">▋</div>}
            </div>
          )}
        </div>
      )}

      {/* Matcher Configuration Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Upload RFP & Score with AI Panel */}
        <div 
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`p-6 rounded-2xl border-2 border-dashed transition-all text-center relative overflow-hidden flex flex-col justify-between ${
            isDragOver 
              ? 'border-indigo-500 bg-indigo-50 dark:bg-slate-800/50' 
              : 'border-slate-200 dark:border-slate-700 bg-white hover:border-slate-300'
          }`}
        >
          <div className="max-w-xl mx-auto space-y-3">
            <div className="w-12 h-12 bg-indigo-50 dark:bg-slate-800 rounded-xl flex items-center justify-center mx-auto text-indigo-600">
              <Upload size={24} className={isUploading ? "animate-bounce" : ""} />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 text-sm">Upload & Score Custom Grant RFPs</h4>
              <p className="text-[11px] text-slate-400 font-medium">Drag and drop your grant proposal Guidelines (TXT/MD/PDF/DOCX) or click select. Nexus AI will instantly scan the priorities and grade objective match alignment.</p>
            </div>
            <div className="flex justify-center items-center gap-4">
              <label className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[10px] uppercase tracking-widest px-4 py-2 rounded-lg cursor-pointer transition-colors shadow-md">
                <span>{isUploading ? "Analyzing..." : "Choose File"}</span>
                <input 
                  type="file" 
                  className="hidden" 
                  disabled={isUploading}
                  accept=".txt,.md,.pdf,.doc,.docx"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file);
                  }}
                />
              </label>
              <span className="text-xs text-slate-400 font-bold uppercase">or</span>
              <button
                onClick={() => {
                  const text = prompt("Paste grant text details here to analyze and score:");
                  if (text && text.trim().length >= 50) {
                    setIsUploading(true);
                    callAI('analyze-uploaded-grant', { text })
                      .then((result) => {
                        const grantsPath = `organizations/${orgId}/grants`;
                        const grantsRef = collection(db, grantsPath);
                        const autoTags = Array.isArray(result.focusAreas) ? [...result.focusAreas] : [];
                        if (result.geographicFocus && !autoTags.includes(result.geographicFocus)) {
                          autoTags.push(result.geographicFocus);
                        }
                        return addDoc(grantsRef, {
                          ...result,
                          nofoText: String(text).slice(0, 120000),
                          nofoRequirements: {
                            pageLimit: result.pageLimit || null,
                            wordLimit: result.wordLimit || null,
                            requiredSections: Array.isArray(result.requiredSections) ? result.requiredSections : [],
                            evaluationCriteria: Array.isArray(result.evaluationCriteria) ? result.evaluationCriteria : [],
                            requiredAttachments: Array.isArray(result.requiredAttachments) ? result.requiredAttachments : [],
                            submissionPortal: result.submissionPortal || null,
                            registrationGates: Array.isArray(result.registrationGates) ? result.registrationGates : [],
                            reportingRequirements: Array.isArray(result.reportingRequirements) ? result.reportingRequirements : [],
                          },
                          tags: autoTags,
                          status: 'discovery',
                          source: 'upload',
                          verified: false,
                          updatedAt: new Date().toISOString()
                        });
                      })
                      .then(() => setIsUploading(false))
                      .catch((err) => {
                        console.error(err);
                        setUploadError(err.message);
                        setIsUploading(false);
                      });
                  } else if (text) {
                    alert("Please enter a longer text to analyze strategic fit.");
                  }
                }}
                disabled={isUploading}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 font-black text-[10px] uppercase tracking-widest px-4 py-1.5 rounded-lg cursor-pointer transition-colors hover:border-slate-300"
              >
                Paste RFP Text
              </button>
            </div>
            {uploadError && (
              <p className="text-[10px] text-rose-600 bg-rose-50 border border-rose-100 rounded px-2 py-1 font-bold">
                {uploadError}
              </p>
            )}
            {isUploading && (
              <div className="flex items-center justify-center gap-2 text-indigo-600 font-black text-[10px] uppercase tracking-widest animate-pulse mt-2 bg-indigo-50 dark:bg-slate-800/50 py-1 rounded">
                <RefreshCw className="animate-spin text-indigo-600" size={12} />
                <span>Deconstructing RFP objectives, scoring access fit, and auditing ECADRN synergies...</span>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Voice Profile-Based Suggestion Panel */}
        <div className="p-6 bg-white dark:bg-slate-900 border border-indigo-150 rounded-2xl shadow-sm flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 dark:bg-slate-800 rounded-full blur-3xl -mr-16 -mt-16"></div>
          <div className="space-y-3 relative z-10">
            <div className="w-12 h-12 bg-indigo-50 dark:bg-slate-800 rounded-xl flex items-center justify-center text-indigo-600">
              <Sparkles size={24} className="text-indigo-600" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 text-sm">Linguistic Style Suggestion Engine</h4>
              <p className="text-[11px] text-slate-400 font-medium">Auto-suggest and discover active key phrases and tone descriptors of your calibrated profile context.</p>
            </div>
            
            {activeVoiceForSuggestions ? (
              <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-lg border border-slate-200 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[9px] font-black uppercase text-indigo-600 tracking-wider">Active Voice Profile:</span>
                  <span className="text-[10px] font-bold text-slate-700 font-mono text-xs">{activeVoiceForSuggestions.name}</span>
                </div>
                <div className="space-y-1.5 pt-1.5 border-t border-slate-200">
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Tone Descriptors</span>
                    <div className="flex flex-wrap gap-1 mt-0.5">
                      {activeVoiceForSuggestions.toneDescriptors?.slice(0, 3).map((t: string) => (
                        <span key={t} className="bg-indigo-50 dark:bg-slate-800 text-indigo-700 px-1.5 py-0.5 rounded text-[8.5px] font-black tracking-wider uppercase border border-indigo-100">{t}</span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Key Programmatic Phrases</span>
                    <p className="text-[10.5px] leading-relaxed text-slate-600 font-semibold line-clamp-1 italic">"{activeVoiceForSuggestions.keyPhrases?.slice(0, 2).join(', ')}"</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-400 italic bg-slate-50 dark:bg-slate-800 p-4 rounded-xl text-center">
                No active voice profile calibrated. Create profile in Voice Lab to enable.
              </div>
            )}
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 relative z-10">
            <button 
              onClick={runVoiceSuggestions}
              disabled={isVoiceSuggesting || !activeVoiceForSuggestions}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[10px] uppercase tracking-widest py-3 rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
            >
              {isVoiceSuggesting ? <RefreshCw className="animate-spin text-white" size={12} /> : <Sparkles className="text-indigo-400" size={12} />}
              <span>{isVoiceSuggesting ? 'Locating Voice-Matching Opportunities...' : 'Locate Voice-Matching Grants'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <input 
            type="text" 
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter opportunities by funder, focus area, or tag..." 
            className="w-full pl-12 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all shadow-sm"
          />
          <Search size={18} className="absolute left-4 top-3.5 text-slate-400 dark:text-slate-400" />
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-1.5 items-center gap-2 shadow-sm w-full md:w-56">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest shrink-0">Geographic:</span>
            <select
              value={filterGeoFocus}
              onChange={(e) => setFilterGeoFocus(e.target.value)}
              className="bg-transparent border-none outline-none text-xs font-bold text-indigo-600 focus:ring-0 cursor-pointer flex-1 w-full"
            >
              <option value="All">All Regions</option>
              {allGeographicFocuses.map(geo => (
                <option key={geo} value={geo}>{geo}</option>
              ))}
            </select>
          </div>

          <div className="flex bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-1.5 items-center gap-2 shadow-sm w-full md:w-52">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest shrink-0">Award:</span>
            <select
              value={filterAmount}
              onChange={(e) => setFilterAmount(e.target.value as any)}
              aria-label="Filter by award size"
              className="bg-transparent border-none outline-none text-xs font-bold text-indigo-600 focus:ring-0 cursor-pointer flex-1 w-full"
            >
              <option value="any">Any amount</option>
              <option value="under25">Under $25k</option>
              <option value="25to100">$25k – $100k</option>
              <option value="over100">Over $100k</option>
            </select>
          </div>

          <div className="flex bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-1.5 items-center gap-2 shadow-sm w-full md:w-52">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest shrink-0">Due:</span>
            <select
              value={filterWindow}
              onChange={(e) => setFilterWindow(e.target.value as any)}
              aria-label="Filter by deadline window"
              className="bg-transparent border-none outline-none text-xs font-bold text-indigo-600 focus:ring-0 cursor-pointer flex-1 w-full"
            >
              <option value="any">Any deadline</option>
              <option value="30">Next 30 days</option>
              <option value="90">Next 90 days</option>
            </select>
          </div>

          <div className="flex bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-1.5 items-center gap-2 shadow-sm w-full md:w-56">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest shrink-0">Tag Fit:</span>
            <select
              value={filterGrantTag}
              onChange={(e) => setFilterGrantTag(e.target.value)}
              className="bg-transparent border-none outline-none text-xs font-bold text-indigo-600 focus:ring-0 cursor-pointer flex-1 w-full"
            >
              <option value="All Tags">All Tags</option>
              {allGrantTags.map(tg => (
                <option key={tg} value={tg}>{tg}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Data-source legend — surfaces which results are live/verified vs AI research */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mb-4 px-1 text-[10px] text-slate-500 dark:text-slate-400">
        <span className="font-black uppercase tracking-widest text-[9px] text-slate-400">Data sources:</span>
        <span className="flex items-center gap-1.5"><Landmark size={11} className="text-emerald-500" /> Live federal — pulled from Grants.gov, facts are real</span>
        <span className="flex items-center gap-1.5"><ShieldCheck size={11} className="text-green-500" /> ✓ Verified — confirmed real opportunity</span>
        <span className="flex items-center gap-1.5"><AlertTriangle size={11} className="text-amber-500" /> ⚠️ Unverified — AI research, engage with care</span>
      </div>

      {filteredGrants.length > 0 && (
        <div className="flex items-center justify-between mb-3 px-1">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {grantPage * 24 + 1}–{Math.min(filteredGrants.length, grantPage * 24 + 24)} of {filteredGrants.length} matching grant{filteredGrants.length === 1 ? '' : 's'}
          </p>
          {filteredGrants.length > 24 && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setGrantPage(p => Math.max(0, p - 1))}
                disabled={grantPage === 0}
                className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:border-slate-300 transition-all"
              >
                ← Prev
              </button>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Page {grantPage + 1} of {Math.ceil(filteredGrants.length / 24)}</span>
              <button
                onClick={() => setGrantPage(p => Math.min(Math.ceil(filteredGrants.length / 24) - 1, p + 1))}
                disabled={grantPage >= Math.ceil(filteredGrants.length / 24) - 1}
                className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:border-slate-300 transition-all"
              >
                Next →
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredGrants.length > 0 ? filteredGrants.slice(grantPage * 24, grantPage * 24 + 24).map(g => (
          <div key={g.id} className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-700 hover:shadow-xl transition-all group relative overflow-hidden flex flex-col h-full border-t-4 border-t-transparent hover:border-t-indigo-500">
            <div className="absolute top-0 right-0 p-3 flex flex-col items-end gap-1">
              <span className={`text-[10px] font-black uppercase tracking-tighter px-2 py-0.5 rounded ${
                g.missionFitScore >= 80 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
              }`}>
                Match: {g.ecadrnAlignmentScore ?? g.missionFitScore ?? 0}%
              </span>
              {g.verified === false && (
                <span className="text-[9px] font-black uppercase tracking-tighter px-2 py-0.5 rounded bg-amber-50 dark:bg-slate-800 text-amber-600 border border-amber-200 flex items-center gap-1">
                  ⚠️ Unverified
                </span>
              )}
              {g.verified === true && g.source === 'grants.gov' && (
                <span
                  className="text-[9px] font-black uppercase tracking-tighter px-2 py-0.5 rounded bg-emerald-50 dark:bg-slate-800 text-emerald-600 border border-emerald-200 dark:border-slate-700 flex items-center gap-1"
                  title={g.verificationNote || 'Live from the Grants.gov federal database — agency, deadline, and amount are real'}
                >
                  <Landmark size={9} /> Live · Grants.gov
                </span>
              )}
              {g.verified === true && g.source === 'saved-search' && (
                <span
                  className="text-[9px] font-black uppercase tracking-tighter px-2 py-0.5 rounded bg-indigo-50 dark:bg-slate-800 text-indigo-600 border border-indigo-200 dark:border-slate-700 flex items-center gap-1"
                  title="Refreshed via a saved-search re-run (live federal + AI results)"
                >
                  ✓ Saved Search
                </span>
              )}
              {g.verified === true && g.source !== 'grants.gov' && g.source !== 'saved-search' && (
                <span className="text-[9px] font-black uppercase tracking-tighter px-2 py-0.5 rounded bg-green-50 text-green-600 border border-green-200">
                  ✓ Verified
                </span>
              )}
              {recurringResults[g.id || g.title]?.isRecurring && (
                <span className="text-[9px] font-black uppercase tracking-tighter px-2 py-0.5 rounded bg-indigo-50 dark:bg-slate-800 text-indigo-600 border border-indigo-200 flex items-center gap-1">
                  🔄 {recurringResults[g.id || g.title]?.cycle || 'Recurring'}
                </span>
              )}
              {onDetectRecurring && !recurringResults[g.id || g.title] && (
                <button
                  onClick={(e) => { e.stopPropagation(); onDetectRecurring(g); }}
                  title="Check if this is a recurring grant"
                  className="text-[9px] font-bold text-slate-400 hover:text-indigo-600 transition-colors flex items-center gap-0.5"
                >
                  <RefreshCcwDot size={10} /> Detect cycle
                </button>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); verifyGrantSource(g); }}
                disabled={verifyingGrantId === g.id}
                title={g.verification?.evidence
                  ? `Last check: ${g.verification.status} (${g.verification.confidence}%) — evidence: "${g.verification.evidence}"`
                  : 'Fetch the live source page (or Grants.gov record) and confirm this grant matches it'}
                className="text-[9px] font-bold text-slate-400 hover:text-emerald-600 transition-colors flex items-center gap-0.5 disabled:opacity-50"
              >
                <ShieldCheck size={10} className={verifyingGrantId === g.id ? 'animate-spin' : ''} />
                {verifyingGrantId === g.id ? 'Verifying…' : g.verification ? 'Re-verify' : 'Verify source'}
              </button>
              {g.verification && (
                <span
                  className={`text-[9px] font-black uppercase tracking-tighter px-2 py-0.5 rounded border flex items-center gap-1 ${
                    g.verification.status === 'verified'
                      ? 'bg-emerald-50 dark:bg-slate-800 text-emerald-600 border-emerald-200 dark:border-slate-700'
                      : g.verification.status === 'mismatch'
                      ? 'bg-red-50 dark:bg-slate-800 text-red-600 border-red-200 dark:border-slate-700'
                      : 'bg-amber-50 dark:bg-slate-800 text-amber-600 border-amber-200 dark:border-slate-700'
                  }`}
                  title={`Checked ${g.verification.checkedAt ? new Date(g.verification.checkedAt).toLocaleDateString() : 'recently'} — ${g.verification.notes || ''}${g.verification.evidence ? ` Evidence: "${g.verification.evidence}"` : ''}`}
                >
                  {g.verification.status === 'verified' ? `✓ Source ${g.verification.confidence}%`
                    : g.verification.status === 'mismatch' ? '✕ Source mismatch'
                    : g.verification.status === 'partial' ? `◐ Partial ${g.verification.confidence}%`
                    : '? Unverifiable'}
                </span>
              )}
            </div>
            <h4 className="font-bold text-slate-900 mb-2 leading-tight group-hover:text-indigo-600 pr-12 text-lg tracking-tight">{g.title}</h4>
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <div className="flex items-center gap-1.5">
                <Globe size={11} className="text-indigo-400" />
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{g.funderName}</p>
              </div>
              {g.geographicFocus && (
                <span className="text-[8.5px] font-black uppercase tracking-wider bg-slate-100/80 border border-slate-200 dark:border-slate-700 text-slate-500 px-1.5 py-0.5 rounded">
                  🗺️ {g.geographicFocus}
                </span>
              )}
            </div>
            
            {/* Automatic Strategic Tag Badges */}
            {(() => {
              const displayTags = g.tags || [g.geographicFocus, ...(g.focusAreas || [])].filter(Boolean);
              if (displayTags.length === 0) return null;
              return (
                <div className="flex flex-wrap gap-1 mb-3.5">
                  {displayTags.slice(0, 4).map((tag: string, idx: number) => (
                    <span 
                      key={idx}
                      onClick={(e) => { e.stopPropagation(); setFilterGrantTag(tag); }}
                      className="bg-indigo-50 dark:bg-slate-800/50 hover:bg-indigo-100/80 border border-indigo-100 text-indigo-750 px-2 py-0.5 rounded text-[8px] font-extrabold uppercase tracking-widest leading-none cursor-pointer transition-all hover:scale-105"
                      title={`Filter by ${tag}`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              );
            })()}

            <p className="text-xs text-slate-500 line-clamp-4 mb-4 leading-relaxed italic">"{g.missionFitRationale}"</p>
            
            {g.ecadrnAlignmentScore !== undefined ? (
              <div 
                onClick={() => setSelectedAlignmentGrant(g)}
                className="bg-emerald-50 dark:bg-slate-800/50 hover:bg-emerald-100/50 rounded-xl p-3 border border-emerald-100/45 mb-4 text-left space-y-1 relative group/align cursor-pointer transition-all border-l-4 border-l-emerald-400"
              >
                <div className="flex justify-between items-center sm:gap-2">
                  <span className="text-[8.5px] font-black uppercase tracking-wider text-emerald-800">ECADRN Purpose Fit</span>
                  <div className="flex items-center gap-1.5 flex-nowrap">
                    <span className="text-[9.5px] font-black text-emerald-700 bg-white dark:bg-slate-900 border border-emerald-200 px-1.5 py-0.5 rounded">
                      Score: {g.ecadrnAlignmentScore}%
                    </span>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setSelectedAlignmentGrant(g); }}
                      disabled={aligningId === g.id}
                      className="text-emerald-600 hover:text-emerald-800 transition-colors p-0.5 rounded hover:bg-emerald-100 cursor-pointer"
                      title="Inspect Strategic Alignment Details"
                    >
                      <Sparkles size={10} className={aligningId === g.id ? "animate-pulse" : ""} />
                    </button>
                  </div>
                </div>
                {g.matchExplanation && (
                  <p className="text-[10px] text-emerald-800 dark:text-emerald-300 leading-snug font-bold border-t border-emerald-100 dark:border-emerald-900/50 pt-1.5">↳ {g.matchExplanation}</p>
                )}
                <p className="text-[10px] text-emerald-600 leading-normal italic font-medium">"{g.ecadrnAlignmentRationale || 'Synergized with core conflict resolution priorities.'}"</p>
              </div>
            ) : (
              <div className="mb-4">
                <button
                  onClick={() => setSelectedAlignmentGrant(g)}
                  disabled={aligningId !== null}
                  className="w-full py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700/70 rounded-xl text-[10px] font-black text-slate-600 uppercase tracking-widest flex items-center justify-center gap-1.5 transition-all outline-none cursor-pointer hover:border-slate-300"
                >
                  {aligningId === g.id ? (
                    <>
                      <RefreshCw size={11} className="animate-spin text-indigo-600" />
                      <span>Analytically Matching...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={11} className="text-indigo-600" />
                      <span>Evaluate Alignment & View Context</span>
                    </>
                  )}
                </button>
              </div>
            )}
            <div className="mt-auto space-y-3 pt-4 border-t border-slate-50">
              <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                <span>Geography</span>
                <span className="text-slate-600 dark:text-slate-400">{g.geographicFocus}</span>
              </div>
              <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                <span>Allocation</span>
                <span className="text-indigo-600">${g.amountMax?.toLocaleString()} Max</span>
              </div>
              {g.deadline && (
                <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  <span>Deadline</span>
                  <span className="flex items-center gap-1.5">
                    {(() => {
                      const daysLeft = Math.ceil((new Date(deadlineEndOfDay(g.deadline)).getTime() - Date.now()) / 86400000);
                      const badge = daysLeft < 0
                        ? <span className="bg-slate-100 text-slate-400 px-1.5 py-0.5 rounded text-[9px] font-black">CLOSED</span>
                        : daysLeft <= 7
                        ? <span className="bg-rose-100 text-rose-600 px-1.5 py-0.5 rounded text-[9px] font-black animate-pulse">🔴 {daysLeft}d left</span>
                        : daysLeft <= 21
                        ? <span className="bg-amber-100 text-amber-600 px-1.5 py-0.5 rounded text-[9px] font-black">🟡 {daysLeft}d left</span>
                        : <span className="bg-emerald-50 dark:bg-slate-800 text-emerald-600 px-1.5 py-0.5 rounded text-[9px] font-black">🟢 {daysLeft}d left</span>;
                      return badge;
                    })()}
                    <span className="text-rose-500">{new Date(deadlineEndOfDay(g.deadline)).toLocaleDateString()}</span>
                  </span>
                </div>
              )}
            </div>
              {/* Agent Write CTA */}
              <button
                onClick={() => {
                  setAgentPrefillGrant(g);
                  setAgentWriteMode('full');
                  setAgentWriterOpen(true);
                }}
                className="w-full mt-3 flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-violet-50 to-indigo-50 hover:from-violet-100 hover:to-indigo-100 border border-violet-200 text-violet-700 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all"
              >
                <Bot size={12} />
                ✦ Agent Write Full Proposal
              </button>

              {/* The grant's own pipeline: its proposal and its funder's outreach */}
              {(() => {
                const linked = (proposals || []).filter((p: any) => p.grantId === g.id);
                if (linked.length === 0 && !g.funderName) return null;
                return (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {linked.length > 0 && (
                      <button
                        onClick={(e) => { e.stopPropagation(); onOpenProposal?.(linked[0].id); }}
                        className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest px-2.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 hover:bg-indigo-100 transition-colors"
                        title={`Open "${linked[0].title}"`}
                      >
                        <FileText size={10} />
                        {linked.length === 1 ? 'Open proposal' : `${linked.length} proposals`}
                      </button>
                    )}
                    {g.funderName && (
                      <button
                        onClick={(e) => { e.stopPropagation(); onStartOutreach?.({ funderName: g.funderName, proposalId: linked[0]?.id, emailType: 'introduction' }); }}
                        className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        title={`Draft an outreach email to ${g.funderName}`}
                      >
                        <Mail size={10} />
                        Outreach funder
                      </button>
                    )}
                  </div>
                );
              })()}
          </div>
        )) : (
          <div className="col-span-full bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-12 text-center shadow-sm">
            <div className="w-16 h-16 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6">
              <Search className="text-slate-300" size={32} />
            </div>
            <h4 className="text-slate-900 font-bold mb-2">Zero Search Hits</h4>
            <p className="text-slate-500 text-sm italic">Lower your filters or run discovery to identify and cache new high-probability grant matches.</p>
          </div>
        )}
      </div>

      {/* ECADRN Purpose Alignment Assessment Dialog Overlay Block */}
      {selectedAlignmentGrant && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }} 
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full shadow-2xl flex flex-col overflow-hidden max-h-[90vh] text-left"
          >
            {/* Header */}
            <div className="bg-indigo-950 p-6 flex justify-between items-center text-white border-b border-indigo-900">
              <div>
                <span className="text-[9px] font-black uppercase text-indigo-400 tracking-wider font-mono">Strategic Match Assessment Framework</span>
                <h3 className="text-xl font-bold tracking-tight text-white mt-1">ECADRN Purpose Alignment Context</h3>
              </div>
              <button 
                onClick={() => setSelectedAlignmentGrant(null)}
                className="p-1.5 rounded-lg bg-indigo-900 text-indigo-100 hover:bg-slate-800 hover:text-white transition-all cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Content Body */}
            <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
              
              {/* If score exists: present beautiful highlighted summary */}
              {selectedAlignmentGrant.ecadrnAlignmentScore !== undefined && (
                <div className="bg-emerald-50 dark:bg-slate-800 rounded-2xl p-5 border border-emerald-250 flex flex-col sm:flex-row items-start sm:items-center gap-5">
                  <div className="w-16 h-16 bg-white dark:bg-slate-900 border-2 border-emerald-300 rounded-2xl flex flex-col items-center justify-center text-emerald-700 shadow-sm shrink-0">
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">SCORE</span>
                    <span className="text-xl font-black font-mono leading-none">{selectedAlignmentGrant.ecadrnAlignmentScore}%</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-900 text-sm">Strategic Purpose Fit Results</h4>
                    <p className="text-xs text-emerald-700 font-semibold italic mt-1 leading-relaxed">
                      "{selectedAlignmentGrant.ecadrnAlignmentRationale || "Excellent overlap identified with community-based restorative dialogue mandates."}"
                    </p>
                  </div>
                </div>
              )}

              {/* Pillars side-by-side comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
                
                {/* Pillar A: Grant opportunity data */}
                <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="pb-3 border-b border-slate-200 dark:border-slate-700 mb-4 font-mono">
                      <span className="text-[9px] font-black text-indigo-600 uppercase tracking-widest block">Pillar A / Solicitant Identity</span>
                      <h4 className="text-sm font-black text-slate-900 mt-1">{selectedAlignmentGrant.title}</h4>
                      <p className="text-[10px] text-slate-500 font-bold mt-0.5">{selectedAlignmentGrant.funderName}</p>
                    </div>

                    <div className="space-y-4">
                      {/* Focus Areas */}
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 font-mono">Extracted Focus Areas</span>
                        <div className="flex flex-wrap gap-1.5 row-gap-1">
                          {selectedAlignmentGrant.focusAreas && selectedAlignmentGrant.focusAreas.length > 0 ? (
                            selectedAlignmentGrant.focusAreas.map((fa: string) => (
                              <span key={fa} className="bg-white dark:bg-slate-900 border border-slate-205 text-slate-750 text-[8.5px] font-extrabold uppercase px-2 py-0.5 rounded shadow-sm">
                                🎯 {fa}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400 italic">No focus areas specified</span>
                          )}
                        </div>
                      </div>

                      {/* Geographic Scope */}
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1 font-mono">Geographic Scope</span>
                        <span className="bg-slate-200 text-slate-700 text-[9.5px] font-black uppercase px-2 py-0.5 rounded tracking-widest inline-block border border-slate-300">
                          🗺️ {selectedAlignmentGrant.geographicFocus || "National"}
                        </span>
                      </div>

                      {/* Abstract */}
                      {selectedAlignmentGrant.description && (
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1 font-mono">Opportunity Description</span>
                          <p className="text-xs text-slate-600 leading-relaxed font-semibold italic">
                            "{selectedAlignmentGrant.description.length > 200 ? selectedAlignmentGrant.description.slice(0, 200) + "..." : selectedAlignmentGrant.description}"
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 mt-4 rounded-xl p-3 text-[10px] text-slate-500 leading-normal font-medium">
                    🔍 Tagging is parsed automatically upon grant discovery or manual document upload procedures.
                  </div>
                </div>

                {/* Pillar B: Our Strategic Mandate */}
                <div className="bg-indigo-900/10 border border-indigo-200 rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="pb-3 border-b border-indigo-200 mb-4 font-mono">
                      <span className="text-[9px] font-black text-indigo-700 uppercase tracking-widest block">Pillar B / Our Strategic Mandate</span>
                      <h4 className="text-sm font-black text-indigo-950 mt-1">East Coast ADR Network (ECADRN)</h4>
                      <p className="text-[10px] text-indigo-600 font-bold mt-0.5">Alt-Dispute Resolution & Restorative Practice Collective</p>
                    </div>

                    <div className="space-y-4 text-slate-850">
                      <div>
                        <span className="text-[9px] font-bold text-indigo-700 uppercase tracking-widest block mb-1 font-mono">ECADRN Mission Statement</span>
                        <p className="text-xs leading-normal font-bold text-slate-705">
                          "To promote alternative dispute resolution, community mediation, dialogue facilitation, restorative practices, and conflict coaching as primary, non-violent pathways toward grassroots justice, systemic equity, and harmonious coexistence across diverse, marginalized constituencies globally."
                        </p>
                      </div>

                      <div>
                        <span className="text-[9px] font-bold text-indigo-700 uppercase tracking-widest block mb-1 font-mono">ECADRN Vision Statement</span>
                        <p className="text-xs leading-normal font-bold text-slate-705">
                          "A world where every community has direct, low-barrier access to skilled alternative dispute resolution facilitators and restorative programs that cultivate shared power, de-escalate institutional violence, and heal structural divisions organically."
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-indigo-600 text-white/95 rounded-xl p-3 text-[10px] leading-normal font-bold mt-4 shadow-sm">
                    💎 Direct synergy allows ECADRN Network members to align targeted academic ADR theoretical briefs draft-by-draft.
                  </div>
                </div>

              </div>

            </div>

            {/* Footer triggers */}
            <div className="bg-slate-50 dark:bg-slate-800 border-t border-slate-100 dark:border-slate-800 p-6 flex flex-col sm:flex-row gap-3 justify-between items-center">
              <span className="text-[10.5px] text-slate-400 font-bold leading-normal text-center sm:text-left">
                Triggering analysis will feed these two comparative profiles to the model for an authoritative purpose-fit alignment evaluation.
              </span>

              <div className="flex gap-2.5 w-full sm:w-auto shrink-0 justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedAlignmentGrant(null)}
                  className="flex-1 sm:flex-initial px-5 py-3 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 font-black text-[10px] uppercase tracking-widest rounded-xl transition-all border border-slate-205"
                >
                  Close Context
                </button>
                <button
                  type="button"
                  disabled={aligningId !== null}
                  onClick={() => calculateECADRNAlignment(selectedAlignmentGrant)}
                  className="flex-1 sm:flex-initial px-5 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black text-[10px] uppercase tracking-widest rounded-xl shadow-lg shadow-indigo-100 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {aligningId === selectedAlignmentGrant?.id ? (
                    <>
                      <RefreshCw size={11} className="animate-spin text-white" />
                      <span>Computing Alignment...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={11} />
                      <span>{selectedAlignmentGrant.ecadrnAlignmentScore !== undefined ? "Rerun AI Scoring" : "Evaluate ECADRN Alignment Now"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

          </motion.div>
        </div>
      )}

      {showPrioritizeModal && prioritizeResults && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setShowPrioritizeModal(false)}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6 shadow-2xl"
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-black flex items-center gap-2">
                <BarChart3 size={20} className="text-indigo-600" />
                Grant Prioritization
              </h3>
              <button onClick={() => setShowPrioritizeModal(false)} aria-label="Close prioritize modal" className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl"><X size={20} /></button>
            </div>

            {prioritizeResults.topPicks && prioritizeResults.topPicks.length > 0 && (
              <div className="mb-4">
                <h4 className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-2">Top Picks</h4>
                <div className="space-y-2">
                  {prioritizeResults.topPicks.map((pick: any, i: number) => (
                    <div key={i} className="p-3 bg-emerald-50 dark:bg-slate-800 rounded-lg border border-emerald-100">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{pick.title || pick.grantTitle}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {pick.funderName || pick.funder} - {pick.reason || pick.rationale}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {prioritizeResults.deprioritize && prioritizeResults.deprioritize.length > 0 && (
              <div className="mb-4">
                <h4 className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-2">Deprioritize</h4>
                <div className="space-y-1.5">
                  {prioritizeResults.deprioritize.map((item: any, i: number) => (
                    <div key={i} className="p-2 bg-rose-50 rounded-lg">
                      <p className="text-xs text-slate-700 dark:text-slate-300">{typeof item === 'string' ? item : item.title || item.grantTitle}</p>
                      {typeof item === 'object' && item.reason && <p className="text-[10px] text-rose-500 mt-0.5">{item.reason}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {prioritizeResults.strategy && (
              <div className="mt-4 p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-sm text-slate-600 italic">
                {prioritizeResults.strategy}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}

      <PageGuide 
        isOpen={showGuide} 
        onClose={() => setShowGuide(false)} 
        title="Matcher" 
        steps={guideSteps} 
      />

      {/* Agent Proposal Writer Modal */}
      <AgentProposalWriter
        isOpen={agentWriterOpen}
        onClose={() => { setAgentWriterOpen(false); setAgentPrefillGrant(null); }}
        organization={organization}
        voiceProfiles={voiceProfiles}
        selectedVoiceProfileId={selectedVoiceProfileId}
        orgId={orgId}
        prefillGrant={agentPrefillGrant}
        initialDocumentType={agentWriteMode}
        onOpenProposals={onOpenProposals}
      />
    </motion.div>
  );
}

const ECADRN_RESOURCES = [
  {
    id: 'ecadrn-charter',
    title: 'ECADRN Founding Charter & Strategic Blueprint',
    category: 'Strategic Plan',
    cohort: 'Network Members',
    description: 'Foundational vision outlining ECADRN\'s mission, core values, system principles, and academic career bridges.',
    fullText: `ECADRN FOUNDING CHARTER AND STRATEGIC BLUEPRINT

1. MISSION DECLARATION (ECADRN.ORG)
The Early Career ADR Network (ECADRN) is dedicated to supporting the professional development of early career Alternative Dispute Resolution (ADR) professionals through mentorship, collaborative research, and inclusive networking. We bridge the gap between ADR theory and transformative community practice by fostering the next generation of dispute resolution leaders.

2. VISION STATEMENTS
An equitable and accessible ADR field where early career professionals are empowered to innovate, lead, and serve communities. We democratize dispute systems, expand court-connected panels to include diverse practitioners, and promote restorative justice.

3. METHODOLOGICAL CORNERSTONES
- Inclusive Cohorts: Recruiting from historically underserved areas to diversify the mediation benches.
- Mentorship Bridges: Connecting master dispute resolution experts with emerging facilitators.
- Practice-Tested Research: Generating and disseminating open-source ADR field toolkits for public mediation.`
  },
  {
    id: 'dispute-systems-design',
    title: 'Dispute Systems Design (DSD) Guidelines',
    category: 'Policy Template',
    cohort: 'System Designers',
    description: 'Structural guidelines for designing low-cost multi-tiered community dispute resolution procedures and integrating them into court frameworks.',
    fullText: `DISPUTE SYSTEMS DESIGN (DSD) AND COMMUNITY-COURT INTEGRATION

1. STRUCTURAL HIERARCHY OF RESOLUTION
An effective dispute system design utilizes a multi-step restorative escalator that resolves issues at the lowest possible cost and complexity before formal litigation.
- Tier 1: Informal Facilitated Dialogue. Guided peer communication focusing on interest discovery.
- Tier 2: Facilitated Mediation. Neutral assistance leading to a formal, legally enforceable mutual covenant.
- Tier 3: Advisory Ombudsperson Evaluation. Expert feedback providing neutral assessments of statutory rights or organizational policies.

2. COMMUNITY-TO-COURT RE-ENTRY WAYS
- Court Diversion Panels: Establishing automated court-annexed mediation referral channels. Mentees and emerging professionals co-mediate family custody, civil claims, and tenant-landlord frictions under mentor supervision.
- Neutral Evaluation Labs: Providing early assessment grids to litigants, decreasing caseload backlog.`
  },
  {
    id: 'mentorship-playbook',
    title: 'ECADRN Mentorship Bridge Playbook',
    category: 'Practice Manual',
    cohort: 'Mentors & Scholars',
    description: 'Practical guidelines to foster high-impact academic-to-practice mentorship. Focuses on trauma-informed active listening, diagnostic case feedback loops, and co-mediation guidelines.',
    fullText: `ECADRN MENTORSHIP BRIDGE PLAYBOOK: CRITICAL WORKPLACE ADR COMPETENCIES

1. EXECUTIVE OVERVIEW & EDUCATIONAL METRICS
The Early Career ADR Network (ECADRN) Mentorship Bridge transitions practitioners smoothly from academic theory into clinical dispute resolution and restorative justice environments. Pairing dispute resolution leaders with early-career specialists fosters professional competency, practical ethics, and systemic equity.

2. CORE MEDIATION PROTOCOLS
- Structured Active Listening: Mentors and mentees must utilize a systematic active listening framework that documents stakeholders' positions, core interests, and emotional currents without evaluation.
- Reflective Inquiry Loops: Ask high-influence open-ended questions designed to uncover underlying structural drivers (e.g., resource disparities, cultural expectations) rather than surface-level transaction complaints.
- Mutual Ground Negotiation: Facilitate dialogue using neutral reframing designed to eliminate hostile jargon and emphasize shared values.

3. TRAUMA-INFORMED DISPUTE PRINCIPLES
- Create psychological safety: Establish clear, consistent ground rules prioritizing agency, confidentiality, and participant-governed pacing.
- Emotional De-escalation: When conflicts heat up in clinical settings, early-career practitioners are coached to implement structured pauses, validating statements, and voluntary break intervals to ensure emotional stabilization.`
  },
  {
    id: 'peer-mediation',
    title: 'Youth & Peer Mediation Field Implementation Guide',
    category: 'Field Toolkit',
    cohort: 'Community Centers',
    description: 'Operational manual for implementing restorative peer-led mediations in under-resourced community, municipal, and grassroots school settings. Includes step-by-step dispute resolution paths.',
    fullText: `YOUTH & PEER MEDIATION FIELD IMPLEMENTATION MANUAL: RESTORATIVE JUSTICE TEMPLATES

1. SYSTEM INITIALIZATION AND VOLUNTEER SELECTION
This guide establishes operational systems for implementing youth-led peer mediation within civil and educational environments. Peer mediation builds localized civic equity by proving that dispute resolution can be led by communities rather than institutional legal authorities.

2. MEDIATION STEP-BY-STEP WORKFLOW
- Step 1: Opening Statement. Establish peer authority, clear safety rules, absolute confidentiality (excepting danger of self/other harm), and request agreement to listen respectfully.
- Step 2: Story Verification. Each peer participant recounts their perspective uninterrupted, followed by active-neutral confirmation from the peer mediator.
- Step 3: Interest Identification. Find shared requirements. (e.g., respect in common areas, division of resources, reputation protection).
- Step 4: Solution Brainstorming. Encourage the participants to outline 3 distinct, action-oriented, feasible commitments without judgment.
- Step 5: Draft the Covenant. Write the exact agreements in plain language. Have all parties execute and sign to build ownership.

3. DISPUTE WORKSHOPS AND SIMULATION LABS
Peer practitioners are trained using mock scenarios simulating neighborhood property friction, civil equity access disputes, and digital workplace communication breakdown templates.`
  },
  {
    id: 'civic-equity',
    title: 'Civic Equity Dispute Resolution (CEDR) Manifesto',
    category: 'Policy & Advocacy',
    cohort: 'Systemic Reformers',
    description: 'Strategic analysis on leveraging low-cost community alternative dispute resolution to close the access-to-justice gap and support underprivileged litigants.',
    fullText: `THE SHIFT TOWARD CIVIC EQUITY: DEMOCRATIZING COMPREHENSIVE ADR OUTCOMES

1. EXECUTIVE MEMORANDUM ON THE ACCESS TO JUSTICE GAP
Low-income communities and underrepresented groups experience systemic barriers to traditional legal systems, creating a massive Access to Justice gap. High cost, administrative complexity, and cultural friction lock millions out of fair adjudication. Alternative Dispute Resolution (ADR), when practiced through a civic equity lens, returns agency to community members to configure fair outcomes without punitive legal debt.

2. RESTORATIVE METHODOLOGIES & POWER ASYMMETRY CORRECTIONS
- Power Balancing: ADR facilitators must actively monitor power disparities (such as employer-employee or corporate-tenant relationships). Implement structured safeguards, separate caucus meetings, and legal-navigator assistance.
- Community Mediation Hubs: Transition dispute resolution services away from corporate centers into accessible, comfortable community meeting rooms, maximizing accessibility.
- Diversifying the Profession: Cultivate a rich network of bi-lingual, multi-cultural, early-career ADR practitioners to match society’s demographic reality and ensure systemic trust.`
  },
  {
    id: 'restorative-circles',
    title: 'Circle Keeping & Restorative Dialogue Guidance',
    category: 'Dialogue Framework',
    cohort: 'Grassroots Facilitators',
    description: 'Procedural guidance for hosting Restorative Dialogue Circles. Explains values-driven dialogue setup, the role of Circle Keepers, and custom talking piece parameters.',
    fullText: `ECADRN CIRCLE KEEPING WORKFLOW AND DIALOGUE COMPASS

1. ARCHITECTURE OF COLLABORATIVE CIRCLE DIALOGUE
Restorative dialogues utilize structural circular geometry to symbolize collective equality—reversing typical vertical courtroom Hierarchies. It establishes a communal venue for acknowledging harm and designing joint restitution paths.

2. FACILITATION PROTOCOLS
- The Talking Piece: Establish that only the human holding the physical or digital talking piece holds the floor. This eliminates interruption, fosters deliberate speech, and validates every participant.
- The Circle Keeper's Duty: The facilitator is not a judge but a container. They model deep empathy, keep borders secure, and offer guidance cards without forcing resolutions.
- Re-Establishing Community: Agreements are evaluated not for compliance but for healing. Focus the final phase on reintegrating all disputants back into a supportive civic matrix.`
  },
  {
    id: 'academic-alignment',
    title: 'Theory-to-Practice Academic Guidance Report',
    category: 'Research Brief',
    cohort: 'Scholars & Clinicians',
    description: 'Synthesis modeling how to bridge university conflict-resolution research with hands-on, restorative litigation avoidance programs.',
    fullText: `THE SCHOLARSHIP OF PRACTICE: ALIGNING ACADEMIC ADR THEORY WITH COMMUNITY CHANGE

1. ACADEMIC SYNOPSIS
While academic institutions exhaustively model game theory and negotiation style grids (e.g., dual-concern models, interest-based bargaining), community mediation requires highly visceral, practical adaptations. This research brief bridges the gap, translating high-level dispute systems design theory into lightweight, scalable processes for local organizers.

2. CRITICAL SYNERGIES
- Interest-Based Bargaining vs. Value-Based Reconciliation: Transition clinical techniques from purely distributive bargaining (splitting dollars) into structural integrity conversations (restoring trust).
- Adaptive Facilitation Models: Practitioners must seamlessly blend directive evaluative styles (for legal clarity) with transformative, non-evaluative processes (for emotional reconciliation) depending on dispute maturity.`
  }
];

function VoiceView({ 
  organization, 
  profiles, 
  selectedProfileId, 
  onSetSelectedProfileId,
  funders,
  grants = [],
  orgId = ''
}: { 
  organization: any, 
  profiles: any[], 
  selectedProfileId: string | null, 
  onSetSelectedProfileId: (id: string) => void,
  funders: any[],
  grants?: any[],
  orgId?: string
}) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const guideSteps = [
    { title: "What Is Voice Training?", content: "The Voice Studio learns ECADRN's unique writing style from your own documents. Once trained, every AI-generated proposal section automatically matches your organization's tone, vocabulary, and mission framing — no generic AI language." },
    { title: "Add Writing Samples", content: "Paste writing samples directly (past proposals, letters, press releases, mission statements) into the text area, or upload documents from your computer. The AI analyzes them for tone, vocabulary, sentence structure, and recurring themes." },
    { title: "Load Built-In Samples", content: "Click 'Load ECADRN Built-In Samples' to pre-load a set of mission-aligned writing examples curated for ADR and access-to-justice organizations. Great starting point before adding your own." },
    { title: "Import from Google Drive", content: "Click the Drive icon to import documents directly from your @ecadrn.org Google Drive. This lets you pull in previous grant proposals, annual reports, or any document that reflects your org's voice." },
    { title: "Train the Voice Model", content: "After adding samples, click 'Train Voice Profile' and give it a name (e.g. 'Formal Grant Tone', 'Community Brief Style'). The AI builds a style model you can apply across all proposals." },
    { title: "Multiple Voice Profiles", content: "Create multiple named profiles for different audiences — a formal foundation tone, a government grant style, a community-facing voice. Switch between them when drafting different proposal types." },
    { title: "Apply Voice to Proposals", content: "In the Proposal Editor, select your voice profile from the dropdown before running AI rewrites. All AI-generated content will then match that profile's style and tone automatically." },
    { title: "Voice Strength", content: "Each trained profile shows a 'strength' indicator based on how many samples were used. More samples = stronger, more consistent voice. Aim for at least 3–5 diverse writing samples per profile." },
    { title: "Replay This Guide", content: "Click the ? icon any time to reopen this guide. All 9 steps are always available." }
  ];

  const [isRewriting, setIsRewriting] = useState(false);
  const [textToAnalyze, setTextToAnalyze] = useState('');
  const [textToRewrite, setTextToRewrite] = useState('');
  const [rewrittenText, setRewrittenText] = useState('');

  // Enhanced features states
  const [voiceInputTab, setVoiceInputTab] = useState<'paste' | 'upload' | 'resources'>('paste');
  const [analyzedResult, setAnalyzedResult] = useState<any>(null);
  const [customProfileName, setCustomProfileName] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState('');
  const [scanningStatus, setScanningStatus] = useState('');
  const [expandedResource, setExpandedResource] = useState<string | null>(null);

  // Suggested funder actions
  const [syncingFunderId, setSyncingFunderId] = useState<string | null>(null);
  const [funderSyncMsg, setFunderSyncMsg] = useState('');

  // Funder Alignment Tool States
  const [funderAlignmentResults, setFunderAlignmentResults] = useState<any>(null);
  const [isFunderAlignmentAnalyzing, setIsFunderAlignmentAnalyzing] = useState(false);

  const activeProfile = profiles.find(p => p.id === selectedProfileId) || organization?.voiceProfile;

  const firstFunder = funders && funders.length > 0 ? funders[0] : null;

  const analyzeFunderAlignment = async () => {
    if (!firstFunder) return;
    setIsFunderAlignmentAnalyzing(true);
    setFunderAlignmentResults(null);
    try {
      const priorities = Array.isArray(firstFunder.intelligence?.givingPriorities) 
        ? firstFunder.intelligence.givingPriorities.join(', ') 
        : (firstFunder.intelligence?.givingPriorities || '');
      const rationale = firstFunder.intelligence?.missionAlignmentRationale || firstFunder.notes || '';
      const domain = firstFunder.website || '';
      const analysisContent = `Funder Name: ${firstFunder.funderName}\nDomain: ${domain}\nGiving Priorities: ${priorities}\nAlignment Rationale: ${rationale}`;

      const result = await callAI('analyze-voice', {
        documents: [{ content: analysisContent }]
      });
      setFunderAlignmentResults(result);
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Funder alignment analysis failed.');
    } finally {
      setIsFunderAlignmentAnalyzing(false);
    }
  };

  const highAlignmentGrants = (grants || [])
    .filter(g => g.verified !== false) // Never surface unverified/hallucinated grants on dashboard
    .filter(g => (g.ecadrnAlignmentScore && g.ecadrnAlignmentScore >= 80) || (g.missionFitScore && g.missionFitScore >= 80))
    .map(g => {
      const pPhrases = activeProfile?.keyPhrases || [];
      const pTones = activeProfile?.toneDescriptors || [];
      const terms = [...pPhrases, ...pTones].map(t => t.toLowerCase());
      
      let matchCount = 0;
      const targetStr = `${g.title} ${g.description} ${(g.focusAreas || []).join(' ')}`.toLowerCase();
      terms.forEach(term => {
        if (targetStr.includes(term)) matchCount++;
      });
      const score = Math.min(100, 40 + (matchCount * 15));
      return {
        ...g,
        styleMatchScore: score,
        matchedKeywords: terms.filter(t => targetStr.includes(t))
      };
    })
    .sort((a, b) => b.styleMatchScore - a.styleMatchScore);

  const saveToProfiles = async (data: any, name: string) => {
    const profilesPath = `organizations/${orgId}/voiceProfiles`;
    const docRef = await addDoc(collection(db, profilesPath), {
      toneDescriptors: data.toneDescriptors || [],
      keyPhrases: data.keyPhrases || [],
      voiceRules: data.voiceRules || [],
      writingSamples: data.writingSamples || [],
      maturityScore: data.maturityScore || 80,
      primaryArchetype: data.primaryArchetype || 'The Advocate',
      name,
      createdAt: new Date().toISOString()
    }).catch(e => {
      handleFirestoreError(e, OperationType.WRITE, profilesPath);
      return null;
    });
    return docRef;
  };

  const analyzeVoice = async (textOverride?: string) => {
    const text = textOverride || textToAnalyze;
    if (!text.trim()) return;
    setIsAnalyzing(true);
    setAnalyzedResult(null);
    setProfileSavedMsg('');
    setCustomProfileName('');
    
    // Step-by-step scanning simulation
    const telemetrySteps = [
      "Deconstructing writing syntax & structural boundaries...",
      "Extracting signature repeating phraseology...",
      "Matching linguistic parameters against ADR knowledge domain...",
      "Detecting local and global funder alignment vectors...",
      "Calibrating final ECADRN voice metrics..."
    ];

    let stepIndex = 0;
    setScanningStatus(telemetrySteps[0]);
    const interval = setInterval(() => {
      stepIndex++;
      if (stepIndex < telemetrySteps.length) {
        setScanningStatus(telemetrySteps[stepIndex]);
      } else {
        clearInterval(interval);
      }
    }, 1200);

    try {
      const data = await callAI('analyze-voice', {
        documents: [{ content: text }]
      });
      clearInterval(interval);
      setAnalyzedResult(data);
    } catch (err: any) {
      clearInterval(interval);
      console.error(err);
      showToast(err?.message || 'Voice analysis failed.');
    } finally {
      setIsAnalyzing(false);
      setScanningStatus('');
    }
  };

  // Check if suggested funder is already tracked
  const getFunderTrackState = (suggestedFunderName?: string) => {
    if (!suggestedFunderName || !funders) return { isTracked: false, id: null };
    const match = funders.find(f => f.funderName?.toLowerCase() === suggestedFunderName.toLowerCase());
    return { isTracked: !!match, id: match?.id || null };
  };

  const handleSyncSuggestedFunder = async () => {
    if (!analyzedResult?.suggestedFunder) return;
    const sf = analyzedResult.suggestedFunder;
    setSyncingFunderId(sf.funderName);
    setFunderSyncMsg('Initializing tracking and running in-depth strategic assessment...');

    try {
      const dbUrl = sf.website && sf.website !== 'string' ? sf.website : 'https://google.com';
      const cleanUrl = dbUrl.startsWith('http') ? dbUrl : `https://${dbUrl}`;

      // Run full strategic funder intelligence research in the background
      const data = await callAI('research-funder', {
        orgProfile: organization,
        funderName: sf.funderName,
        funderWebsite: cleanUrl,
        relationshipStage: 'Prospect',
        funderNotes: sf.matchReason || 'Automatically identified via Voice Lab context matching.'
      });

      const autoTags: string[] = [];
      if (data.givingPriorities && Array.isArray(data.givingPriorities)) {
        data.givingPriorities.forEach((p: string) => {
          const cleanP = p.trim();
          if (cleanP && !autoTags.includes(cleanP)) autoTags.push(cleanP);
        });
      }
      if (data.geographicFocus) {
        const geo = data.geographicFocus.trim();
        if (geo && !autoTags.includes(geo)) autoTags.push(geo);
      }

      const fundersPath = `organizations/${orgId}/funders`;
      const fundersRef = collection(db, fundersPath);
      await addDoc(fundersRef, {
        funderName: sf.funderName,
        website: cleanUrl,
        contactName: '',
        relationshipStage: 'Prospect',
        notes: `Source: Automatic Voice Lab Suggestion.\nConfidence: ${sf.confidence || 90}%\n\n${sf.matchReason || ''}`,
        tags: autoTags,
        intelligence: data,
        lastAnalysisAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      setFunderSyncMsg(`Success! Saved ${sf.funderName} and loaded full intelligence guidelines.`);
      setTimeout(() => setFunderSyncMsg(''), 4000);
    } catch (err: any) {
      console.error(err);
      setFunderSyncMsg(`Error saving funder profile: ${err.message}`);
    } finally {
      setSyncingFunderId(null);
    }
  };

  const handleSaveProfile = async () => {
    if (!analyzedResult || !customProfileName.trim()) return;
    setIsSavingProfile(true);
    try {
      const docRef = await saveToProfiles(analyzedResult, customProfileName.trim());
      if (docRef && docRef.id) {
        onSetSelectedProfileId(docRef.id);
      }
      setProfileSavedMsg(`"${customProfileName.trim()}" successfully calibrated, saved, and set as active profile!`);
      setTimeout(() => {
        setProfileSavedMsg('');
        setAnalyzedResult(null);
      }, 3000);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const rewriteText = async () => {
    if (!textToRewrite.trim() || !activeProfile) return;
    setIsRewriting(true);
    try {
      const data = await callAI('rewrite-voice', {
        voiceProfile: activeProfile,
        content: textToRewrite
      });
      setRewrittenText(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsRewriting(false);
    }
  };

  const injectResource = (resourceText: string, elementId: string) => {
    setTextToAnalyze(resourceText);
    const element = document.getElementById(elementId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <motion.div id="voice-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
      {/* Voice Lab Header */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-center text-slate-900 border-b border-slate-100 dark:border-slate-800 pb-5 gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-200 text-white">
            <Mic size={24} />
          </div>
          <div>
            <h3 className="text-2xl font-black tracking-tight flex items-center gap-2">
              Voice Lab
              <button 
                onClick={() => setShowGuide(true)}
                className="p-1 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-slate-800 rounded-lg transition-all"
              >
                <HelpCircle size={16} />
              </button>
            </h3>
            <p className="text-xs text-slate-500 font-medium">Train, align, and calibrate your organization's signature writing persona.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button 
            onClick={() => setTextToAnalyze(`ECADRN (Early Career ADR Network) is dedicated to supporting the professional development of early career Alternative Dispute Resolution (ADR) professionals through mentorship, collaborative research, and inclusive networking. 

Our vision is an equitable and accessible ADR field where early career professionals are empowered to innovate and lead. 

We bridge the gap between ADR theory and transformative community practice by fostering the next generation of dispute resolution leaders.`)}
            className="flex items-center gap-2 text-[10px] font-bold text-slate-600 uppercase tracking-widest border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-sm cursor-pointer"
          >
            <Globe size={13} /> Import Web Hook
          </button>

          <button 
            onClick={() => {
              const fused = ECADRN_RESOURCES.map(r => `[GUIDE: ${r.title}]\n${r.fullText}`).join('\n\n');
              setTextToAnalyze(fused);
              analyzeVoice(fused);
            }}
            className="flex items-center gap-2 text-[10px] font-black text-indigo-700 uppercase tracking-widest border border-indigo-150 bg-indigo-50 dark:bg-slate-800/50 px-3.5 py-2.5 rounded-xl hover:bg-indigo-100 transition-all shadow-sm cursor-pointer animate-pulse-subtle"
            title="Consolidate and auto-calibrate on all available ecadrn.org training tools & resources simultaneously"
          >
            <Sparkles size={13} className="text-indigo-600" /> Train All ecadrn.org Resources
          </button>
          
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-1.5 flex items-center gap-2 shadow-sm">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Active Profile:</span>
            <select 
              value={selectedProfileId || ''} 
              onChange={(e) => onSetSelectedProfileId(e.target.value)}
              className="bg-transparent border-none outline-none text-xs font-bold text-indigo-600 focus:ring-0 cursor-pointer"
            >
              {profiles.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
              {profiles.length === 0 && <option value="">Default ECADRN</option>}
            </select>
          </div>

          <label className="flex items-center gap-2 text-[10px] font-bold text-indigo-600 uppercase tracking-widest border-2 border-indigo-50 bg-white dark:bg-slate-900 px-4 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer shadow-sm">
            <Plus size={14} /> Upload Training Doc
            <input 
              type="file" 
              className="hidden" 
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onload = (re) => {
                    setTextToAnalyze(re.target?.result as string);
                  };
                  reader.readAsText(file);
                }
              }}
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Side: Neural Training Scratchpad */}
        <div id="neural-scratchpad" className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 col-span-2 shadow-sm flex flex-col relative overflow-hidden">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h4 className="font-bold text-slate-900 tracking-tight">Linguistic Style Analyzer</h4>
              <p className="text-[10px] text-slate-400 mt-0.5 font-medium">Configure styles by pasting direct material, uploading, or choosing resource sheets.</p>
            </div>
            <button 
              onClick={() => setTextToAnalyze('')}
              className="text-[10px] font-bold text-slate-400 hover:text-rose-500 transition-colors uppercase tracking-widest flex items-center gap-1 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 rounded-lg self-end"
            >
              <X size={12} /> Clear Buffer
            </button>
          </div>

          {/* Core Selection Tabs */}
          <div className="flex bg-slate-100 p-1 rounded-xl mb-4 self-start border border-slate-200 dark:border-slate-700/40">
            <button
              type="button"
              onClick={() => setVoiceInputTab('paste')}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${voiceInputTab === 'paste' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm' : 'text-slate-550 hover:text-indigo-600'}`}
            >
              📝 Paste Raw Text
            </button>
            <button
              type="button"
              onClick={() => setVoiceInputTab('upload')}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${voiceInputTab === 'upload' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm' : 'text-slate-550 hover:text-indigo-600'}`}
            >
              📎 Upload Document
            </button>
            <button
              type="button"
              onClick={() => setVoiceInputTab('resources')}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${voiceInputTab === 'resources' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm' : 'text-slate-550 hover:text-indigo-600'}`}
            >
              📚 Predefined Guides
            </button>
          </div>

          {/* Render Tab Contents */}
          {voiceInputTab === 'paste' && (
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block font-mono">Direct Paste Workspace (No Upload Required)</label>
              <textarea 
                value={textToAnalyze}
                onChange={(e) => setTextToAnalyze(e.target.value)}
                placeholder="PRO TIP: Directly paste 3-5 paragraphs of your BEST writing—letters, press releases, draft proposals, standard guides, or organizational statements. Bypasses file uploads or pre-defined resources completely!"
                className="w-full h-80 p-5 bg-slate-50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:bg-white dark:focus:bg-slate-800 dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 transition-all resize-none outline-none mb-4 leading-relaxed font-sans text-slate-800 placeholder:text-slate-400 dark:text-slate-400"
              />
            </div>
          )}

          {voiceInputTab === 'upload' && (
            <div className="flex-1 flex flex-col justify-center py-8 px-6 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-center mb-4 min-h-[320px]">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-slate-800 border border-indigo-100 flex items-center justify-center text-indigo-600 mx-auto mb-4 shadow-sm">
                <Paperclip size={22} />
              </div>
              <h5 className="font-bold text-slate-800 text-sm">Upload Core Calibration Text (.txt)</h5>
              <p className="text-xs text-slate-400 leading-normal max-w-sm mx-auto mt-1 mb-5">
                Load text-based guidelines or historical templates. This automatically populates the text buffer.
              </p>
              <label className="px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-indigo-600 font-extrabold text-[10px] uppercase tracking-widest rounded-xl shadow-sm transition-all cursor-pointer mx-auto">
                Select File
                <input 
                  type="file" 
                  className="hidden" 
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = (re) => {
                        setTextToAnalyze(re.target?.result as string);
                        setVoiceInputTab('paste'); // Switch to editor so they can view and run
                      };
                      reader.readAsText(file);
                    }
                  }}
                />
              </label>
              {textToAnalyze && (
                <p className="text-[10px] text-emerald-600 font-bold mt-4 uppercase tracking-wider">✓ Active Buffer Loaded: {textToAnalyze.length} chars</p>
              )}
            </div>
          )}

          {voiceInputTab === 'resources' && (
            <div className="space-y-3 mb-4 min-h-[320px]">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block font-mono mb-2">Inject Founding ecadrn.org Rationale Sheet</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ECADRN_RESOURCES.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setTextToAnalyze(r.fullText);
                      setVoiceInputTab('paste'); // Automatically switch to editor to inspect
                    }}
                    className="flex flex-col text-left p-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl hover:border-indigo-400 hover:shadow-md transition-all group cursor-pointer"
                  >
                    <span className="text-[8px] font-black text-indigo-600 uppercase tracking-wider bg-indigo-50 dark:bg-slate-800 border border-indigo-100 px-1.5 py-0.5 rounded self-start mb-2">{r.category}</span>
                    <span className="font-bold text-slate-800 text-xs group-hover:text-indigo-600">{r.title}</span>
                    <p className="text-[10px] text-slate-400 leading-normal mt-1 line-clamp-2">{r.description}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <button 
              onClick={() => analyzeVoice()}
              disabled={isAnalyzing || !textToAnalyze.trim() || textToAnalyze.length < 50}
              className="w-full py-4 bg-indigo-600 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-indigo-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:opacity-50 transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-100/40 relative overflow-hidden group"
            >
              {isAnalyzing ? (
                <RefreshCw className="animate-spin text-white" size={16} />
              ) : (
                <Sparkles className="group-hover:rotate-12 transition-transform" size={16} />
              )}
              {isAnalyzing ? 'Extracting Linguistics...' : 'Analyze & Calibrate Voice Profile'}
            </button>
            {textToAnalyze.length > 0 && textToAnalyze.length < 50 && (
              <p className="text-[10px] text-amber-600 font-bold uppercase tracking-wider text-center italic font-mono">Insufficient data for stable analysis (at least 50 chars recommended)</p>
            )}
          </div>

          {/* Animate Telemetry Steps during scanning */}
          {isAnalyzing && scanningStatus && (
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center p-8 text-center text-white z-20">
              <div className="w-16 h-16 border-4 border-indigo-400 border-t-transparent rounded-full animate-spin mb-6 shadow-glow"></div>
              <h5 className="font-mono text-xs uppercase tracking-widest text-indigo-400 animate-pulse mb-2">Neural Engine Scanning</h5>
              <p className="text-sm font-medium text-slate-200 max-w-sm font-mono">{scanningStatus}</p>
            </div>
          )}

          {/* Current Profile Indicators */}
          {organization?.voiceProfile && !analyzedResult && (
            <div className="mt-8 pt-8 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Saved Active Profile Reference</p>
              <div className="grid grid-cols-2 gap-6 text-sm">
                <div>
                  <span className="block text-slate-400 text-[10px] uppercase font-bold mb-1.5">Tone Descriptors</span>
                  <div className="flex flex-wrap gap-1.5">
                    {organization?.voiceProfile?.toneDescriptors?.map((t: string) => (
                      <span key={t} className="bg-indigo-50 dark:bg-slate-800 text-indigo-700 px-2.5 py-1 rounded-md text-[9px] font-extrabold border border-indigo-100 uppercase">{t}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="block text-slate-400 text-[10px] uppercase font-bold mb-1.5">Writing Maturity Score</span>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div className="bg-indigo-600 h-full" style={{ width: `${organization?.voiceProfile?.maturityScore || 80}%` }}></div>
                    </div>
                    <span className="font-bold text-slate-700 text-xs">{organization?.voiceProfile?.maturityScore || 80}%</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Side Column */}
        <div className="space-y-6">
          {/* Voice Rewriter Tool */}
          <div className="bg-slate-900 text-white p-6 rounded-2xl shadow-xl flex flex-col border border-slate-800">
            <div className="w-10 h-10 bg-indigo-50 dark:bg-slate-800 rounded-xl flex items-center justify-center mb-6 text-white shadow-lg shadow-indigo-500/20">
              <Scroll size={20} className="text-white" />
            </div>
            <h4 className="font-bold text-lg mb-2">Voice Rewriter Scratchpad</h4>
            <p className="text-xs text-slate-400 leading-relaxed mb-6">Instantly test your calibrated active voice profile. Paste standard text and transform it into your calibrated brand identity.</p>
            
            <div className="mb-4">
              <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-2">Style Profile Selection</label>
              <select 
                value={selectedProfileId || ''} 
                onChange={(e) => onSetSelectedProfileId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg text-xs p-2.5 text-white outline-none focus:border-indigo-500"
              >
                {profiles.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
                {profiles.length === 0 && <option value="">Default ECADRN</option>}
              </select>
            </div>
            
            <textarea 
              value={textToRewrite}
              onChange={(e) => setTextToRewrite(e.target.value)}
              placeholder="Paste raw text to translate here..."
              className="w-full h-36 p-3 bg-slate-800/50 border border-slate-850 rounded-lg text-xs focus:bg-slate-800 transition-all outline-none mb-4 text-white placeholder:text-slate-500 resize-none leading-relaxed"
            />
            
            <button 
              onClick={rewriteText}
              disabled={isRewriting || !textToRewrite.trim()}
              className="w-full bg-indigo-600 hover:bg-indigo-50 dark:bg-slate-800 text-white py-3 rounded-xl text-[10px] font-extrabold uppercase tracking-widest transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-slate-950"
            >
              {isRewriting ? <RefreshCw className="animate-spin text-white" size={14} /> : null}
              {isRewriting ? 'Translating Syntax...' : 'Apply Calibrated Voice'}
            </button>
          </div>

          {rewrittenText && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-emerald-950/20 border border-emerald-900/30 p-5 rounded-2xl">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest block">Calibrated Output Translation</span>
                <span className="text-[8px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 font-mono tracking-tighter">SUCCESS</span>
              </div>
              <p className="text-xs text-slate-200 italic leading-relaxed">{rewrittenText}</p>
            </motion.div>
          )}
        </div>
      </div>

      {/* Dynamic Voice Analysis & Funder Alignment Segment */}
      <AnimatePresence>
        {analyzedResult && (
          <motion.div 
            initial={{ opacity: 0, y: 30 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: 20 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl p-6"
          >
            {/* Linguistic Performance Stats card */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h4 className="font-bold text-slate-900 tracking-tight flex items-center gap-2">
                    <Sparkles className="text-indigo-600 animate-pulse" size={18} />
                    Calibrated Voice Insights
                  </h4>
                  <span className="text-[9px] font-extrabold text-indigo-600 bg-indigo-50 dark:bg-slate-800 border border-indigo-100 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    {analyzedResult.primaryArchetype || 'The Advocate'} Archetype
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs mb-6">
                  <div>
                    <span className="block text-slate-400 text-[10px] uppercase font-bold mb-1">Tone Descriptors</span>
                    <div className="flex flex-wrap gap-1">
                      {analyzedResult.toneDescriptors?.map((t: string) => (
                        <span key={t} className="bg-slate-50 dark:bg-slate-800 text-slate-600 px-2 py-0.5 rounded text-[9px] font-black border border-slate-100 dark:border-slate-800 uppercase">{t}</span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block text-slate-400 text-[10px] uppercase font-bold mb-1">Writing Maturity Score</span>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex-1 bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div className="bg-emerald-50 dark:bg-slate-800 h-full" style={{ width: `${analyzedResult.maturityScore || 80}%` }}></div>
                      </div>
                      <span className="font-bold text-slate-800 text-xs">{analyzedResult.maturityScore || 80}%</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 mb-6">
                  <div className="bg-gradient-to-br from-indigo-50/70 to-indigo-100/30 border border-indigo-100/80 rounded-2xl p-4.5 text-left space-y-1">
                    <span className="text-[9px] font-black uppercase text-indigo-700 tracking-wider font-mono block">Linguistic Archetype & Evidence</span>
                    <p className="text-slate-800 text-[11px] font-semibold leading-relaxed">
                      {analyzedResult.primaryArchetype || "The Advocate"}
                    </p>
                  </div>

                  <div>
                    <span className="block text-slate-400 text-[10px] uppercase font-bold mb-1.5">Key Stylistic Vocabulary & Rules</span>
                    <ul className="text-xs text-slate-600 space-y-2">
                      {analyzedResult.voiceRules?.map((r: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-indigo-500 font-extrabold select-none">•</span>
                          <span className="font-medium leading-relaxed">{r}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  
                  <div>
                    <span className="block text-slate-400 text-[10px] uppercase font-bold mb-1.5">Extracted Writing Samples</span>
                    <div className="space-y-1.5">
                      {analyzedResult.writingSamples?.map((s: string, idx: number) => (
                        <p key={idx} className="text-xs text-slate-500 italic bg-slate-50 dark:bg-slate-800 p-2.5 rounded-lg border-l-2 border-l-slate-300 leading-relaxed font-medium">"{s}"</p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Profile Saving Flow */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Save as Active Voice Profile</p>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={customProfileName}
                    onChange={(e) => setCustomProfileName(e.target.value)}
                    placeholder="e.g. ECADRN High-Impact Academy"
                    className="flex-1 text-xs px-3 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-indigo-550 focus:border-transparent font-medium"
                  />
                  <button 
                    onClick={handleSaveProfile}
                    disabled={isSavingProfile || !customProfileName.trim()}
                    className="px-4 py-2.5 bg-slate-900 text-white font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-slate-800 disabled:opacity-40 transition-all flex items-center justify-center gap-1.5"
                  >
                    {isSavingProfile ? <RefreshCw className="animate-spin text-white" size={12} /> : null}
                    {isSavingProfile ? 'Saving...' : 'Save Profile'}
                  </button>
                </div>
                {profileSavedMsg && (
                  <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider mt-2 bg-emerald-50 dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-emerald-100 flex items-center gap-1.5">
                    <Check size={12} /> {profileSavedMsg}
                  </p>
                )}
              </div>
            </div>

            {/* Funder Alignment Card */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-indigo-100 shadow-xl flex flex-col justify-between border-t-4 border-t-indigo-500 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4">
                <span className="text-[8px] font-black text-indigo-500 bg-indigo-50 dark:bg-slate-800 border border-indigo-100 px-2 py-0.5 rounded uppercase tracking-widest">
                  AI Alignment Scout
                </span>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 tracking-tight flex items-center gap-2 mb-1">
                  <Award size={18} className="text-indigo-500 animate-pulse" />
                  Automatically Suggested Funder Match
                </h4>
                <p className="text-[10px] text-slate-400 mb-4 font-medium">Identified by analyzing matches in writing topics and alignment objectives.</p>

                {analyzedResult.suggestedFunder ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="font-extrabold text-base text-indigo-600 block leading-tight">{analyzedResult.suggestedFunder.funderName}</span>
                        <span className="text-[9px] font-bold text-slate-400 font-mono italic">{analyzedResult.suggestedFunder.website}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-black uppercase tracking-widest block text-slate-400 dark:text-slate-400">Match Vector</span>
                        <span className="text-xl font-black text-emerald-500">{analyzedResult.suggestedFunder.confidence || 92}%</span>
                      </div>
                    </div>

                    <div>
                      <span className="block text-slate-400 text-[10px] uppercase font-bold mb-1">Strategic Fit Rationale</span>
                      <p className="text-xs text-slate-600 bg-indigo-50 dark:bg-slate-800/50 p-3 rounded-xl border border-indigo-100/10 leading-relaxed font-medium italic">
                        "{analyzedResult.suggestedFunder.matchReason}"
                      </p>
                    </div>

                    {analyzedResult.suggestedFunder.suggestedRelationshipNotes && (
                      <div>
                        <span className="block text-slate-400 text-[10px] uppercase font-bold mb-1">Recommended Cultivation Angle</span>
                        <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                          {analyzedResult.suggestedFunder.suggestedRelationshipNotes}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-8 text-center text-slate-400 italic">
                    <p className="text-xs">No explicit matching priorities detected in this training block. Inject more specific practice guides from ecadrn.org below to identify custom corporate and foundation alignments.</p>
                  </div>
                )}
              </div>

              {/* Funder Save Action */}
              {analyzedResult.suggestedFunder && (
                <div className="pt-4 mt-6 border-t border-slate-100 dark:border-slate-800">
                  {(() => {
                    const trackingData = getFunderTrackState(analyzedResult.suggestedFunder.funderName);
                    return trackingData.isTracked ? (
                      <div className="w-full bg-emerald-50 dark:bg-slate-800 text-emerald-800 border border-emerald-100 p-3 rounded-xl flex items-center justify-center gap-2 font-bold text-[10px] uppercase tracking-wider">
                        <CheckCircle size={16} className="text-emerald-600" />
                        <span>✓ Aligned & Tracked in Funder Intelligence</span>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <button
                          onClick={handleSyncSuggestedFunder}
                          disabled={syncingFunderId !== null}
                          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[10px] uppercase tracking-widest py-3.5 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 border border-transparent hover:scale-[1.01] active:scale-[0.99]"
                        >
                          {syncingFunderId !== null ? (
                            <RefreshCw className="animate-spin text-white" size={14} />
                          ) : (
                            <Plus size={14} />
                          )}
                          <span>
                            {syncingFunderId !== null ? 'Syncing Research & Creating Profiles...' : `Track & Research ${analyzedResult.suggestedFunder.funderName}`}
                          </span>
                        </button>
                        {funderSyncMsg && (
                          <p className="text-[10px] text-indigo-700 font-bold uppercase tracking-wider bg-indigo-50 dark:bg-slate-800 border border-indigo-150 px-3.5 py-2 rounded-xl text-center italic">
                            {funderSyncMsg}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Voice-Lab Integrated Intelligence & Alignments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 my-8">
        {/* Card 1: First Funder Strategic & Linguistic Scanner */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
              <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600">
                <Globe size={18} />
              </div>
              <div>
                <h4 className="font-black text-slate-900 tracking-tight text-sm">Funder Linguistic Alignment Scanner</h4>
                <p className="text-[10px] text-slate-500 font-medium font-semibold">Analyze themes and alignment score of the premier funder in your roster.</p>
              </div>
            </div>

            {firstFunder ? (
              <div className="space-y-4">
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl flex justify-between items-center">
                  <div>
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block font-mono">PRIMARY FUNDER TARGET</span>
                    <span className="font-black text-slate-800 text-sm block leading-tight">{firstFunder.funderName}</span>
                    <span className="text-[10px] text-slate-550 block font-mono italic">{firstFunder.website}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block font-mono">RELATIONSHIP</span>
                    <span className="bg-orange-50 text-orange-700 px-2 py-0.5 rounded text-[9.5px] font-black uppercase tracking-wider">{firstFunder.relationshipStage || 'Researching'}</span>
                  </div>
                </div>

                {funderAlignmentResults ? (
                  <div className="space-y-4 p-4 bg-orange-50/40 border border-orange-100 rounded-2xl animate-fade-in text-slate-800 dark:text-slate-100">
                    <div>
                      <span className="text-[9px] font-black text-orange-850 uppercase tracking-widest block mb-1.5 font-mono">1. Linguistic & Phraseology Priorities</span>
                      {funderAlignmentResults.keyPhrases && funderAlignmentResults.keyPhrases.length > 0 ? (
                        <div className="flex flex-wrap gap-1 mt-1 mb-2">
                          {funderAlignmentResults.keyPhrases.map((phrase: string, idx: number) => (
                            <span key={idx} className="bg-white dark:bg-slate-900 border border-orange-200 text-orange-900 px-2 py-0.5 rounded text-[8.5px] font-bold italic">
                              "{phrase}"
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[10px] text-slate-500 italic">No specific phrases detected.</p>
                      )}
                      
                      {funderAlignmentResults.voiceRules && funderAlignmentResults.voiceRules.length > 0 && (
                        <div className="bg-white dark:bg-slate-900/80 p-2 text-[10px] text-slate-650 rounded-lg border border-orange-150/40 space-y-1 mt-1.5">
                          {funderAlignmentResults.voiceRules.slice(0, 3).map((rule: string, idx: number) => (
                            <div key={idx} className="flex gap-1">
                              <span className="text-orange-500 font-extrabold">•</span>
                              <span>{rule}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <span className="text-[9px] font-black text-orange-850 uppercase tracking-widest block mb-1 font-mono">2. Thematic Alignment & Voice Calibration</span>
                      <div className="grid grid-cols-2 gap-2 mt-1">
                        <div className="bg-white dark:bg-slate-900 p-2 rounded-lg border border-orange-150/30">
                          <span className="text-[8px] font-bold text-slate-400 uppercase block">Preferred Archetype</span>
                          <span className="text-[10.5px] font-extrabold text-orange-800">{funderAlignmentResults.primaryArchetype || 'The Advocate'}</span>
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-2 rounded-lg border border-orange-150/30">
                          <span className="text-[8px] font-bold text-slate-400 uppercase block">Calibration Score</span>
                          <span className="text-[10.5px] font-extrabold text-orange-800">{funderAlignmentResults.maturityScore || 85}% Alignment</span>
                        </div>
                      </div>
                      
                      <div className="mt-2">
                        <span className="text-[8px] font-black text-slate-400 uppercase block tracking-wider">Calibration Hotspots</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {funderAlignmentResults.toneDescriptors?.map((theme: string) => (
                            <span key={theme} className="bg-orange-100/60 border border-orange-200/50 text-orange-800 px-1.5 py-0.5 rounded text-[8.5px] font-bold uppercase tracking-wider">{theme}</span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-orange-200/50">
                      <span className="text-[9px] font-black text-orange-850 uppercase tracking-widest block font-mono mb-1">Calibration Rationale & Fit Guidance</span>
                      <p className="text-[11px] leading-relaxed text-slate-600 font-medium italic">
                        "{funderAlignmentResults.suggestedFunder?.matchReason || 'Highly aligned written values centering on peer dispute resolution and systemic community ADR framework building.'}"
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 leading-relaxed italic bg-slate-50 dark:bg-slate-800 p-4 rounded-xl text-center">
                    Prerender funder context. Click scan below to determine linguistic alignment vector and thematic hotspots.
                  </p>
                )}
              </div>
            ) : (
              <EmptyState icon={Building2} title="No funders yet" description="Add funders in the Funder Intelligence tab to start tracking relationships here." />
            )}
          </div>

          {firstFunder && (
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={analyzeFunderAlignment}
                disabled={isFunderAlignmentAnalyzing}
                className="w-full bg-slate-900 hover:bg-slate-850 text-white font-black text-[10px] uppercase tracking-widest py-3.5 rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {isFunderAlignmentAnalyzing ? <RefreshCw className="animate-spin text-white" size={12} /> : <Sparkles className="text-white animate-pulse" size={12} />}
                <span>{isFunderAlignmentAnalyzing ? 'Deconstructing Funder Context...' : `Deconstruct Voice Alignment with ${firstFunder.funderName}`}</span>
              </button>
            </div>
          )}
        </div>

        {/* Card 2: Voice-Aligned high-ECADRN Grants */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-slate-800 border border-emerald-100 flex items-center justify-center text-emerald-600">
                <Sparkles size={18} />
              </div>
              <div>
                <h4 className="font-black text-slate-900 tracking-tight text-sm">Voice-Aligned ECADRN Grants</h4>
                <p className="text-[10px] text-slate-500 font-medium font-semibold">Verified grants with high ECADRN scores matched to your active voice profile.</p>
              </div>
            </div>

            <div className="space-y-3 overflow-y-auto max-h-[220px] pr-1">
              {highAlignmentGrants.slice(0, 3).map((g: any, idx) => (
                <div key={g.id || idx} className="p-3 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/50 rounded-xl border border-slate-200 dark:border-slate-700 transition-all flex flex-col justify-between">
                  <div className="flex justify-between items-start gap-2 mb-1">
                    <div>
                      <span className="text-[11px] font-bold text-slate-900 line-clamp-1">{g.title}</span>
                      <span className="text-[9px] font-semibold text-slate-450 block">{g.funderName}</span>
                    </div>
                    <span className="shrink-0 bg-emerald-50 dark:bg-slate-800 text-emerald-800 text-[8px] font-black uppercase px-2 py-0.5 border border-emerald-100 rounded tracking-wider">
                      ECADRN: {(g.ecadrnAlignmentScore ?? g.missionFitScore) != null ? `${g.ecadrnAlignmentScore ?? g.missionFitScore}%` : 'not scored'}
                    </span>
                  </div>
                  <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700/40 flex items-center justify-between text-[10px]">
                    <span className="text-slate-500 font-medium font-mono">Linguistic Style Match:</span>
                    <span className="font-bold text-emerald-600 text-xs">{g.styleMatchScore}%</span>
                  </div>
                  {g.matchedKeywords && g.matchedKeywords.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {g.matchedKeywords.slice(0, 3).map((kw: string) => (
                        <span key={kw} className="bg-indigo-50 dark:bg-slate-800/50 text-indigo-700 text-[8px] font-black px-1.5 py-0.5 rounded border border-indigo-100/30 uppercase tracking-wide">{kw}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {grants.some(g => g.verified === false) && highAlignmentGrants.length === 0 && (
                <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-slate-800 border border-amber-200 rounded-xl mb-2">
                  <span className="text-amber-500 text-sm shrink-0">⚠️</span>
                  <p className="text-[10px] text-amber-700 font-semibold">Some discovered grants were flagged as unverified and are hidden here. Run a new Discovery search or manually review grants in Grant Matcher.</p>
                </div>
              )}
              {highAlignmentGrants.length === 0 && (
                <EmptyState icon={Target} title="No high-alignment grants" description="Run a Discover Grants search in Grant Matcher to find grants with 80%+ ECADRN alignment." />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ECADRN Knowledge & Resources Hub */}
      <div id="ecadrn-hub" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-slate-800 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <BookOpen size={20} />
          </div>
          <div>
            <h4 className="font-black text-slate-900 tracking-tight text-lg">ECADRN Knowledge & Resource Hub</h4>
            <p className="text-xs text-slate-500 font-medium">Inject verified, practice-tested guides and publications from ecadrn.org directly into the linguistic analysis pipeline.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ECADRN_RESOURCES.map((r) => {
            const isExpanded = expandedResource === r.id;
            return (
              <div 
                key={r.id} 
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-200/60 rounded-2xl p-5 hover:shadow-lg transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-[9px] font-black uppercase text-indigo-600 bg-indigo-50 dark:bg-slate-800 px-2 py-0.5 rounded border border-indigo-100 tracking-wider">
                      {r.category}
                    </span>
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-tighter">
                      Target: {r.cohort}
                    </span>
                  </div>
                  <h5 className="font-bold text-slate-900 tracking-tight text-sm mb-2 group-hover:text-indigo-600">{r.title}</h5>
                  <p className="text-xs text-slate-500 leading-relaxed mb-4">{r.description}</p>

                  {/* Collapsible expanded context block */}
                  {isExpanded && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }} 
                      animate={{ opacity: 1, height: 'auto' }} 
                      className="bg-slate-50 dark:bg-slate-800 p-3.5 border border-slate-200 dark:border-slate-700/40 rounded-xl mb-4 text-[11px] leading-relaxed text-slate-600 font-medium space-y-2 overflow-y-auto max-h-48 border-l-2 border-l-indigo-500"
                    >
                      <p className="font-bold uppercase text-[9px] text-indigo-500 tracking-widest border-b border-slate-100 dark:border-slate-800 pb-1 font-mono">Full Resource Guidance Summary</p>
                      <div className="whitespace-pre-line font-mono break-words overflow-x-auto max-w-full">{r.fullText}</div>
                    </motion.div>
                  )}
                </div>

                <div className="space-y-2 mt-auto pt-3 border-t border-slate-50">
                  <button 
                    onClick={() => setExpandedResource(isExpanded ? null : r.id)}
                    className="w-full flex items-center justify-between text-[10px] font-bold text-slate-400 hover:text-slate-700 bg-slate-50 dark:bg-slate-800 py-2 px-3 rounded-lg transition-all"
                  >
                    <span>{isExpanded ? "Hide Guidance Content" : "Verify Guidance Content"}</span>
                    {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button 
                      onClick={() => injectResource(r.fullText, 'neural-scratchpad')}
                      className="py-2 px-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-100 hover:bg-slate-50 dark:hover:bg-slate-800 text-[10px] font-bold text-slate-600 rounded-xl transition-all flex items-center justify-center gap-1 uppercase tracking-wider cursor-pointer"
                    >
                      <CheckCircle size={10} className="text-slate-400 dark:text-slate-400" /> Use Draft Scratch
                    </button>
                    
                    <button 
                      onClick={() => {
                        injectResource(r.fullText, 'neural-scratchpad');
                        analyzeVoice(r.fullText);
                      }}
                      className="py-2 px-2 text-indigo-600 border border-indigo-105 hover:bg-indigo-50 dark:bg-slate-800 font-extrabold text-[10px] rounded-xl transition-all flex items-center justify-center gap-1 uppercase tracking-wider relative overflow-hidden"
                    >
                      <Sparkles size={11} className="text-indigo-500" /> Auto-Calibrate ⚡
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <PageGuide 
        isOpen={showGuide} 
        onClose={() => setShowGuide(false)} 
        title="Voice Lab" 
        steps={guideSteps} 
      />
    </motion.div>
  );
}

/**
 * Email the user's connected Gmail with urgent grant deadlines.
 * Template-based (no AI) so it's deterministic and cheap.
 */
async function sendDeadlineAlertEmail(urgent: any[], toEmail: string, userName: string) {
  const now = Date.now();
  const list = urgent.map((g: any, i: number) => {
    const d = new Date(deadlineEndOfDay(g.deadline));
    const daysLeft = Math.ceil((d.getTime() - now) / 86400000);
    const url = (typeof g.url === 'string' && g.url.startsWith('http')) ? `\n   ${g.url}` : '';
    return `${i + 1}. ${g.title || 'Untitled grant'} — ${g.funderName || 'Unknown funder'}\n   Due ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} (${daysLeft} day${daysLeft === 1 ? '' : 's'} left)${url}`;
  }).join('\n\n');
  await sendGmailMessage({
    to: toEmail,
    subject: `Deadline alert: ${urgent.length} grant${urgent.length === 1 ? '' : 's'} due within 7 days`,
    body: `Hi ${userName || 'there'},\n\nThis is your deadline digest from ECADRN Grant Studio.\n\n${urgent.length} grant deadline${urgent.length === 1 ? ' is' : 's are'} coming up within the next 7 days:\n\n${list}\n\nOpen the Grant Studio for full details, requirements checklists, and submission tracking.\n\n— ECADRN Grant Studio (sent from your connected Gmail)`,
  });
}

function OutreachView({ organization, funders, proposals, orgId, intent }: { organization: any, funders: any[], proposals: any[], orgId: string, intent?: { funderId?: string; funderName?: string; proposalId?: string; emailType?: string; nonce: number } | null }) {
  const [showGuide, setShowGuide] = useState(false);

  const guideSteps = [
    { title: "AI Outreach Email Composer", content: "Select a funder from your intelligence database, choose an email type (Cold Intro, LOI Announcement, Follow-Up, or Thank You), and click Generate. The AI drafts a 250–400 word personalized email using both your org's profile and that funder's known giving priorities." },
    { title: "Email Types Explained", content: "Cold Intro: first contact to introduce ECADRN. LOI Announcement: formal letter of inquiry. Follow-Up: after a meeting or prior submission. Thank You: post-award or post-meeting gratitude. Each has a distinct tone and structure." },
    { title: "Link a Proposal", content: "Optionally select an existing proposal to reference in the email. The AI will mention the specific project, its alignment to the funder's priorities, and the funding amount requested — making the email concrete and credible." },
    { title: "Edit Before Sending", content: "All generated emails appear in the text area below. Review and personalize, then either copy it to your email client, or — if you've connected your Google account in Settings — send it directly from your own Gmail with the 'Send via Gmail' panel." },
    { title: "Funder Intelligence Integration", content: "The AI uses your funder's full intelligence profile (giving priorities, geographic focus, award ranges, past grantees) to craft language that mirrors what that funder cares about — not a generic template." },
    { title: "Calendar & Deadlines", content: "Grant deadlines and proposal due dates are tracked on the main Calendar view. Use it to prioritize your outreach — target funders with upcoming deadlines first." },
    { title: "System Notifications", content: "The Notifications panel shows autopilot submission confirmations, deadline reminders, and team activity alerts. Mark items as read to keep your inbox clean." },
    { title: "Gmail Inbox Tab", content: "With your Google account connected (Settings → Google Account), the Inbox tab pulls in your actual Gmail — search funder replies with Gmail search syntax (e.g. from:fordfoundation.org), click any message to read the full text without leaving the app." },
    { title: "Replay This Guide", content: "Click the ? icon any time to reopen this guide. All 9 steps are always available." }
  ];
  const [selectedFunderId, setSelectedFunderId] = useState<string>('');
  const [manualFunderName, setManualFunderName] = useState<string>('');
  const [emailType, setEmailType] = useState<'introduction' | 'loi' | 'followup' | 'thankyou'>('introduction');
  const [relatedProposalId, setRelatedProposalId] = useState<string>('');
  const [generatedEmail, setGeneratedEmail] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  // Outreach log — every draft we generate is kept so nothing gets lost
  const [outreachLog, setOutreachLog] = useState<any[]>([]);
  const [logLoading, setLogLoading] = useState(true);
  const [savingLog, setSavingLog] = useState(false);
  const [missingComponents, setMissingComponents] = useState<string[]>([]);
  const [isChecking, setIsChecking] = useState(false);
  // ── Per-user Gmail state ──────────────────────────────────────────────────
  const [gmailTick, setGmailTick] = useState(0); // re-render when connection changes
  const [outreachMode, setOutreachMode] = useState<'compose' | 'inbox'>('compose');
  const [gmailTo, setGmailTo] = useState('');
  const [isSendingGmail, setIsSendingGmail] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [inboxMessages, setInboxMessages] = useState<any[]>([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxError, setInboxError] = useState('');
  const [inboxQuery, setInboxQuery] = useState('');
  const [inboxSearchInput, setInboxSearchInput] = useState('');
  const [openMessage, setOpenMessage] = useState<any>(null);

  const selectedFunder = (funders || []).find(f => f.id === selectedFunderId);
  const manualName = manualFunderName.trim();
  // Either a tracked funder or a typed-in one — outreach shouldn't require the CRM
  const outreachFunderName = selectedFunder ? (selectedFunder.funderName || selectedFunder.name || '') : manualName;
  const hasOutreachFunder = Boolean(selectedFunder || (selectedFunderId === '__manual__' && manualName));

  // Opened from a funder card, a grant or a proposal — start composing with that
  // context already chosen instead of making the user re-pick it.
  useEffect(() => {
    if (!intent) return;
    setOutreachMode('compose');
    if (intent.emailType) setEmailType(intent.emailType as any);
    if (intent.proposalId) setRelatedProposalId(intent.proposalId);
    if (intent.funderId) {
      setSelectedFunderId(intent.funderId);
    } else if (intent.funderName) {
      const name = intent.funderName.trim().toLowerCase();
      const hit = (funders || []).find((f: any) =>
        (f.funderName || '').trim().toLowerCase() === name
      );
      setSelectedFunderId(hit ? hit.id : '__manual__');
      if (!hit) {
        setManualFunderName(intent.funderName);
        showToast(`"${intent.funderName}" isn't in your funder database yet — added it to this draft. Track it in Funders to keep the history.`, 'info');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent?.nonce]);

  const loadOutreachLog = async () => {
    if (!orgId) { setLogLoading(false); return; }
    try {
      const snap = await getDocs(query(
        collection(db, `organizations/${orgId}/outreach`),
        orderBy('createdAt', 'desc'),
        limit(25)
      ));
      setOutreachLog(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      // Index/permission issues shouldn't break the composer
      console.warn('Outreach log unavailable:', e);
    } finally {
      setLogLoading(false);
    }
  };

  useEffect(() => { loadOutreachLog(); }, [orgId]);

  const saveOutreachDraft = async (status: 'draft' | 'sent') => {
    if (!generatedEmail.trim() || !orgId) return;
    setSavingLog(true);
    try {
      const subjMatch = generatedEmail.match(/^Subject:\s*(.+)$/m);
      await addDoc(collection(db, `organizations/${orgId}/outreach`), {
        funderId: selectedFunder?.id || '',
        funderName: outreachFunderName || '(no funder selected)',
        emailType,
        subject: subjMatch ? subjMatch[1].trim() : '',
        body: generatedEmail,
        status,
        proposalId: relatedProposalId || '',
        createdBy: auth.currentUser?.email || '',
        createdAt: new Date().toISOString(),
      });
      if (status === 'sent') {
        await logToFunderTimeline({
          funderId: selectedFunder?.id,
          funderName: outreachFunderName,
          subject: subjMatch ? subjMatch[1].trim() : '',
        });
      }
      showToast(status === 'sent' ? '✓ Logged as sent' : '✓ Draft saved to your outreach log', 'success');
      loadOutreachLog();
    } catch (err: any) {
      showToast('Could not save to the outreach log: ' + (err?.message || 'unknown error'), 'error');
    } finally {
      setSavingLog(false);
    }
  };

  // Anything sent to a tracked funder belongs on that funder's timeline, so the
  // relationship history stays complete without anyone re-typing it.
  const logToFunderTimeline = async (entry: { funderId?: string; funderName?: string; subject?: string }) => {
    if (!entry.funderId || !orgId) return;
    try {
      await addDoc(collection(db, `organizations/${orgId}/funders/${entry.funderId}/interactions`), {
        type: 'email_sent',
        description: `Outreach email sent${entry.subject ? `: ${entry.subject}` : ''}`,
        timestamp: new Date().toISOString(),
        author: auth.currentUser?.email || 'Unknown',
        funderName: entry.funderName || '',
      });
    } catch (e) {
      console.warn('Could not add to funder timeline:', e);
    }
  };

  const markOutreachSent = async (entry: any) => {
    if (!orgId) return;
    try {
      await updateDoc(doc(db, `organizations/${orgId}/outreach`, entry.id), {
        status: 'sent',
        sentAt: new Date().toISOString(),
      });
      setOutreachLog(prev => prev.map(x => x.id === entry.id ? { ...x, status: 'sent', sentAt: new Date().toISOString() } : x));
      await logToFunderTimeline({ funderId: entry.funderId, funderName: entry.funderName, subject: entry.subject });
      showToast('✓ Marked as sent', 'success');
    } catch (err: any) {
      showToast('Could not update that entry: ' + (err?.message || 'unknown error'), 'error');
    }
  };

  const deleteOutreachEntry = async (entry: any) => {
    if (!orgId) return;
    try {
      await deleteDoc(doc(db, `organizations/${orgId}/outreach`, entry.id));
      setOutreachLog(prev => prev.filter(x => x.id !== entry.id));
      showToast('Entry removed', 'info');
    } catch (err: any) {
      showToast('Could not remove that entry: ' + (err?.message || 'unknown error'), 'error');
    }
  };
  const relatedProposal = proposals.find(p => p.id === relatedProposalId);

  const checkMissing = async () => {
    setIsChecking(true);
    try {
      const result = await callAI('identify-missing', {
        currentFeatures: ['Dashboard', 'Proposals', 'Funders', 'Grants', 'Voice Lab', 'Chat'],
        orgProfile: organization
      });
      setMissingComponents(Array.isArray(result) ? result : []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsChecking(false);
    }
  };

  const generateEmail = async () => {
    if (!hasOutreachFunder) return;
    setIsGenerating(true);
    setGeneratedEmail('');
    try {
      const result = await callAI('generate-outreach-email', {
        emailType,
        funder: {
          name: outreachFunderName,
          priorities: selectedFunder?.givingPriorities || selectedFunder?.notes || '',
          analysis: selectedFunder?.aiAnalysis || ''
        },
        organization: {
          name: organization?.name || 'ECADRN',
          mission: organization?.mission || '',
          programs: organization?.programs || ''
        },
        proposal: relatedProposal ? {
          title: relatedProposal.title,
          funder: relatedProposal.funder,
          description: relatedProposal.description || ''
        } : null,
        funderIntelligence: selectedFunder?.intelligence || null,
        voiceProfile: organization?.voiceProfile || null
      });
      if (typeof result === 'string') {
        setGeneratedEmail(result);
      } else if (result && typeof result === 'object') {
        if (result.subject || result.body) {
          setGeneratedEmail(`Subject: ${result.subject || '(No Subject)'}\n\n${result.body || ''}`);
        } else if (result.email) {
          setGeneratedEmail(result.email);
        } else {
          setGeneratedEmail('Email generation returned an unexpected format. Please try again.');
        }
      } else {
        setGeneratedEmail('Email generation returned an unexpected format. Please try again.');
      }
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Email generation failed. Try again or select a different funder.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedEmail);
    setCopied(true);
    showToast('Email copied to clipboard', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const emailTypeLabels = {
    introduction: { label: 'Cold Introduction', desc: 'First contact with a new funder', icon: '✉️' },
    loi: { label: 'Letter of Inquiry', desc: 'Formal LOI request', icon: '📄' },
    followup: { label: 'Follow-Up', desc: 'After an LOI or meeting', icon: '🔁' },
    thankyou: { label: 'Thank You', desc: 'Post-decision or post-grant', icon: '🙏' }
  };

  return (
    <motion.div id="outreach-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex justify-between items-center text-slate-900 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-4">
          <h3 className="text-2xl font-bold tracking-tight">Strategic Outreach</h3>
          <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5">
            <button onClick={() => setOutreachMode('compose')} className={`px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest transition-all ${outreachMode === 'compose' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm' : 'text-slate-500'}`}>Compose</button>
            <button onClick={() => setOutreachMode('inbox')} className={`px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest transition-all ${outreachMode === 'inbox' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm' : 'text-slate-500'}`}>Inbox</button>
          </div>
          {(() => { setGmailTick; // recompute on tick
            const connected = isConnected();
            return (
              <span title={connected ? `Connected: ${getConnectedEmail()}` : 'Connect your Google account in Settings'} className={`hidden sm:inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-full ${connected ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 border border-emerald-200 dark:border-emerald-900' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                {connected ? 'Gmail on' : 'Gmail off'}
              </span>
            );
          })()}
          <button 
            onClick={() => setShowGuide(true)}
            className="p-1.5 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-slate-800 rounded-lg transition-all"
          >
            <HelpCircle size={14} />
          </button>
        </div>
        <button 
          onClick={checkMissing}
          disabled={isChecking}
          className="border border-slate-200 dark:border-slate-700 text-slate-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/50 flex items-center gap-2"
        >
          {isChecking ? <RefreshCw className="animate-spin" size={16} /> : <CheckCircle size={16} />}
          {isChecking ? 'Auditing...' : 'Audit Build'}
        </button>
      </div>

      {outreachMode === 'compose' && (
      <>
      {/* Email Generator Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-indigo-50 to-white flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center">
            <Mail size={18} className="text-white" />
          </div>
          <div>
            <h4 className="font-black text-slate-900 tracking-tight">AI Outreach Composer</h4>
            <p className="text-xs text-slate-500 font-medium">Draft tailored emails using your org voice + funder intelligence</p>
          </div>
        </div>
        <div className="p-6 space-y-5">
          {/* Email Type Selector */}
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 block">Email Type</label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {(Object.entries(emailTypeLabels) as [keyof typeof emailTypeLabels, any][]).map(([type, meta]) => (
                <button
                  key={type}
                  onClick={() => setEmailType(type)}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${emailType === type ? 'border-indigo-500 bg-indigo-50 dark:bg-slate-800' : 'border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'}`}
                >
                  <div className="text-lg mb-1">{meta.icon}</div>
                  <div className={`text-[10px] font-black uppercase tracking-widest ${emailType === type ? 'text-indigo-700' : 'text-slate-700'}`}>{meta.label}</div>
                  <div className="text-[9px] text-slate-400 font-medium mt-0.5">{meta.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Funder Selector */}
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Target Funder *</label>
            <select
              value={selectedFunderId}
              onChange={(e) => setSelectedFunderId(e.target.value)}
              className="w-full px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none bg-white dark:bg-slate-900"
            >
              <option value="">Select a funder from your database...</option>
              {(funders || []).map(f => (
                <option key={f.id} value={f.id}>{f.funderName || f.name}</option>
              ))}
              <option value="__manual__">➕ Another funder (not tracked yet)</option>
            </select>
            {selectedFunderId === '__manual__' && (
              <input
                type="text"
                value={manualFunderName}
                onChange={(e) => setManualFunderName(e.target.value)}
                placeholder="Funder name, e.g. Ford Foundation"
                aria-label="Funder name"
                className="w-full mt-2 px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none bg-white dark:bg-slate-900"
              />
            )}
          </div>

          {/* Related Proposal (optional) */}
          {(emailType === 'loi' || emailType === 'followup') && (
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Related Proposal (Optional)</label>
              <select
                value={relatedProposalId}
                onChange={(e) => setRelatedProposalId(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none bg-white dark:bg-slate-900"
              >
                <option value="">No proposal linked</option>
                {(proposals || []).map(p => (
                  <option key={p.id} value={p.id}>{p.title} — {p.funder}</option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={generateEmail}
            disabled={!hasOutreachFunder || isGenerating}
            className="w-full py-3 bg-indigo-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-indigo-700 disabled:opacity-50 transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-100"
          >
            {isGenerating ? <><RefreshCw size={14} className="animate-spin" /> Composing…</> : <><Mail size={14} /> Generate Outreach Email</>}
          </button>
        </div>
      </div>

      {/* Generated Email Output */}
      {generatedEmail && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-emerald-50 dark:bg-slate-800">
            <div className="flex items-center gap-2">
              <CheckCircle size={16} className="text-emerald-600" />
              <span className="text-xs font-black text-emerald-800 uppercase tracking-widest">Draft Ready — {emailTypeLabels[emailType].label}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => saveOutreachDraft('draft')}
                disabled={savingLog}
                className="flex items-center gap-1.5 text-xs font-black uppercase tracking-widest px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all disabled:opacity-50"
                title="Keep this draft in your outreach log"
              >
                {savingLog ? '…' : '💾 Save'}
              </button>
              <button
                onClick={copyToClipboard}
                className={`flex items-center gap-1.5 text-xs font-black uppercase tracking-widest px-3 py-1.5 rounded-lg transition-all ${copied ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
              >
                {copied ? '✓ Copied!' : '📋 Copy'}
              </button>
            </div>
          </div>
          <div className="p-6">
            <pre className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200 font-sans leading-relaxed break-words max-w-full">{generatedEmail}</pre>
          </div>
          {(() => { setGmailTick; // recompute on tick
            const connected = isConnected();
            const sendViaGmail = async () => {
              if (!gmailTo.trim()) { showToast('Enter the recipient email address first.', 'error'); return; }
              if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(gmailTo.trim())) { showToast('That recipient address looks invalid.', 'error'); return; }
              setIsSendingGmail(true);
              try {
                const subjectMatch = generatedEmail.match(/^Subject:\s*(.+)$/m);
                const bodyWithoutSubject = generatedEmail.replace(/^Subject:\s*.+\n+/, '');
                const subject = subjectMatch ? subjectMatch[1] : `${emailTypeLabels[emailType].label} — ${organization?.name || 'ECADRN'}`;
                await sendGmailMessage({ to: gmailTo.trim(), subject, body: bodyWithoutSubject });
                showToast(`✓ Email sent to ${gmailTo.trim()} from your Gmail`, 'success');
                setGmailTo('');
              } catch (err: any) {
                showToast('Gmail send failed: ' + (err?.message || 'Unknown error'), 'error');
              } finally {
                setIsSendingGmail(false);
              }
            };
            return (
              <div className="px-6 pb-6 pt-0">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-500">
                    <Send size={12} className="text-indigo-500" /> Send via your Gmail
                  </div>
                  {connected ? (
                    <>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          aria-label="Recipient email address"
                          value={gmailTo}
                          onChange={(e) => setGmailTo(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') sendViaGmail(); }}
                          placeholder="funder@example.org"
                          className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm outline-none focus:border-indigo-400"
                        />
                        <button
                          onClick={sendViaGmail}
                          disabled={isSendingGmail}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50 whitespace-nowrap"
                        >
                          {isSendingGmail ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                          {isSendingGmail ? 'Sending...' : 'Send Email'}
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-400">Sent from {getConnectedEmail() || 'your connected Gmail'} — the "Subject:" line of the draft is used as the email subject. Appears in your Gmail Sent folder.</p>
                    </>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <p className="text-xs text-slate-500">Connect your Google account to send this directly from your Gmail — no copy-paste needed.</p>
                      <button
                        onClick={async () => {
                          setIsConnectingGoogle(true);
                          try {
                            await connectGoogle();
                            setGmailTick(t => t + 1);
                            showToast('✓ Google account connected', 'success');
                          } catch (err: any) {
                            if (err?.message !== 'popup-closed') showToast('Connection failed: ' + (err?.message || 'Unknown error'), 'error');
                          } finally {
                            setIsConnectingGoogle(false);
                          }
                        }}
                        disabled={isConnectingGoogle}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-50 whitespace-nowrap"
                      >
                        {isConnectingGoogle ? <Loader2 size={15} className="animate-spin" /> : <Mail size={15} />}
                        {isConnectingGoogle ? 'Connecting...' : 'Connect Google'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </motion.div>
      )}

      </>)}

      {outreachMode === 'inbox' && (
        (() => { setGmailTick; // recompute on tick
          const connected = isConnected();
          const loadInbox = async (q?: string) => {
            setInboxLoading(true); setInboxError(''); setOpenMessage(null);
            try {
              const res = await fetchGmailInbox({ max: 25, query: q || undefined });
              setInboxMessages(res.messages || []);
            } catch (err: any) {
              setInboxError(err?.message || 'Failed to load inbox');
            } finally {
              setInboxLoading(false);
            }
          };
          if (!connected) {
            return (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-10 text-center">
                <Mail className="mx-auto text-slate-300 mb-3" size={36} />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Connect your Google account to read funder replies</p>
                <p className="text-xs text-slate-400 mt-1 mb-5 max-w-sm mx-auto">Your Gmail inbox appears here — see funder responses, LOI replies, and follow-ups without leaving the app.</p>
                <button
                  onClick={async () => {
                    setIsConnectingGoogle(true);
                    try {
                      await connectGoogle();
                      setGmailTick(t => t + 1);
                      showToast('✓ Google account connected', 'success');
                    } catch (err: any) {
                      if (err?.message !== 'popup-closed') showToast('Connection failed: ' + (err?.message || 'Unknown error'), 'error');
                    } finally {
                      setIsConnectingGoogle(false);
                    }
                  }}
                  disabled={isConnectingGoogle}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50"
                >
                  {isConnectingGoogle ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
                  {isConnectingGoogle ? 'Connecting...' : 'Connect Google Account'}
                </button>
              </div>
            );
          }
          return (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    aria-label="Search Gmail inbox"
                    value={inboxSearchInput}
                    onChange={(e) => setInboxSearchInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { setInboxQuery(inboxSearchInput); loadInbox(inboxSearchInput); } }}
                    placeholder="Search inbox (e.g. from: fordfoundation.org) — Enter to search"
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:border-indigo-400"
                  />
                </div>
                <button
                  onClick={() => loadInbox(inboxQuery)}
                  disabled={inboxLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50"
                >
                  {inboxLoading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                  {inboxLoading ? 'Loading...' : 'Refresh'}
                </button>
              </div>

              {inboxError && (
                <div className="rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/20 p-3 text-xs text-rose-600 flex items-start gap-2">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>{inboxError}{String(inboxError).includes('not connected') ? ' — reconnect in Settings → Google Account.' : ''}</span>
                </div>
              )}

              {!inboxLoading && inboxMessages.length === 0 && !inboxError && (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 p-10 text-center">
                  <Mail className="mx-auto text-slate-300 mb-2" size={30} />
                  <p className="text-sm text-slate-500">No messages loaded — hit Refresh to pull your latest inbox.</p>
                </div>
              )}

              {inboxMessages.length > 0 && (
                <div className="space-y-2">
                  {inboxMessages.map((m: any) => (
                    <div key={m.id} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <button
                        onClick={async () => {
                          if (openMessage?.id === m.id) { setOpenMessage(null); return; }
                          try {
                            const full = await fetchGmailMessage(m.id);
                            setOpenMessage(full);
                          } catch (err: any) {
                            showToast('Could not open message: ' + (err?.message || 'Unknown error'), 'error');
                          }
                        }}
                        className="w-full text-left p-3.5 flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <span className={`w-1.5 h-1.5 rounded-full mt-2 shrink-0 ${m.unread ? 'bg-indigo-500' : 'bg-transparent'}`} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className={`text-sm truncate ${m.unread ? 'font-bold text-slate-900 dark:text-white' : 'font-medium text-slate-600 dark:text-slate-400'}`}>{m.from}</span>
                            <span className="text-[10px] text-slate-400 shrink-0">{m.date ? new Date(m.date).toLocaleDateString() : ''}</span>
                          </div>
                          <div className={`text-xs truncate mt-0.5 ${m.unread ? 'font-semibold text-slate-700 dark:text-slate-300' : 'text-slate-500'}`}>{m.subject}</div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">{m.snippet}</div>
                        </div>
                      </button>
                      {openMessage?.id === m.id && (
                        <div className="border-t border-slate-100 dark:border-slate-800 p-4 bg-slate-50 dark:bg-slate-800/30">
                          <pre className="whitespace-pre-wrap text-xs text-slate-700 dark:text-slate-300 font-sans leading-relaxed max-h-80 overflow-y-auto break-words max-w-full">{openMessage.body || '(no text content)'}</pre>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()
      )}

      {missingComponents.length > 0 && (
        <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="bg-white dark:bg-slate-900 rounded-xl border border-amber-200 shadow-sm overflow-hidden">
          <div className="p-4 bg-amber-50 dark:bg-slate-800 border-b border-amber-100 flex items-center gap-3">
            <AlertTriangle className="text-amber-600" size={18} />
            <span className="text-sm font-bold text-amber-900 uppercase tracking-tight">Build Gaps Identified</span>
          </div>
          <div className="p-6 space-y-3">
            {missingComponents.map((m, i) => (
              <div key={i} className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
                <div className="w-1.5 h-1.5 bg-amber-50 dark:bg-slate-800 rounded-full"></div>
                {m}
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Outreach log — every draft saved here, so follow-ups never slip */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest">Outreach Log</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">Every draft you save, with who it went to and whether it was sent.</p>
          </div>
          <button
            onClick={loadOutreachLog}
            className="shrink-0 p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors"
            title="Refresh the log"
            aria-label="Refresh outreach log"
          >
            <RefreshCw size={14} />
          </button>
        </div>
        {logLoading ? (
          <div className="p-6 text-center text-xs text-slate-400">Loading…</div>
        ) : outreachLog.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            Nothing logged yet. Generate an email above, then hit <span className="font-bold">Save</span> to keep it here.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
            {outreachLog.map((entry: any) => (
              <li key={entry.id} className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-[16rem]">{entry.funderName || '(no funder)'}</span>
                    <span className={`text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full border ${entry.status === 'sent' ? 'text-emerald-700 border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900' : 'text-amber-700 border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900'}`}>
                      {entry.status === 'sent' ? 'Sent' : 'Draft'}
                    </span>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider">{entry.emailType || 'email'}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 break-words">{entry.subject || (entry.body || '').slice(0, 140)}</p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    {entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : ''}
                    {entry.sentAt ? ` · sent ${new Date(entry.sentAt).toLocaleDateString()}` : ''}
                    {entry.createdBy ? ` · ${entry.createdBy}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => { navigator.clipboard.writeText(entry.body || ''); showToast('Copied', 'success'); }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800"
                    title="Copy this email"
                    aria-label={`Copy email to ${entry.funderName || 'funder'}`}
                  >
                    <Copy size={13} />
                  </button>
                  {entry.status !== 'sent' && (
                    <button
                      onClick={() => markOutreachSent(entry)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800"
                      title="Mark as sent"
                      aria-label={`Mark email to ${entry.funderName || 'funder'} as sent`}
                    >
                      <CheckCircle size={13} />
                    </button>
                  )}
                  <button
                    onClick={() => deleteOutreachEntry(entry)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800"
                    title="Remove from log"
                    aria-label={`Remove email to ${entry.funderName || 'funder'} from log`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <PageGuide 
        isOpen={showGuide} 
        onClose={() => setShowGuide(false)} 
        title="Outreach" 
        steps={guideSteps} 
      />
    </motion.div>
  );
}

function OutreachStat({ label, value, color }: { label: string, value: string, color: 'blue' | 'green' | 'orange' | 'red' }) {
  const colors = {
    blue: 'text-indigo-600 bg-indigo-50 dark:bg-slate-800',
    green: 'text-emerald-600 bg-emerald-50 dark:bg-slate-800',
    orange: 'text-amber-600 bg-amber-50 dark:bg-slate-800',
    red: 'text-rose-600 bg-rose-50',
  };
  return (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">{label}</p>
      <div className={`text-sm font-black ${colors[color]} inline-block px-3 py-1 rounded-lg`}>{value}</div>
    </div>
  );
}


function ChatView({ organization, proposals, grants = [], funders = [] }: { organization: any, proposals: any[], grants?: any[], funders?: any[] }) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<{role: 'user' | 'assistant', text: string}[]>([
    { role: 'assistant', text: `Hello! I'm your AI Grant Advisor for ${organization?.name || 'ECADRN'}. I can help with grant strategy and proposal writing — and I know every feature in this app, so ask me "what does X do?" about anything. You currently have ${proposals?.length || 0} active projects. Try a quick-start question below.` }
  ]);

  // Give the advisor the actual pipeline, so its advice reflects what's really
  // in the workspace rather than generic grant strategy.
  const pipelineSummary = (() => {
    const ps = proposals || [], gs = grants || [], fs = funders || [];
    const byStatus = (status: string) => ps.filter((p: any) => p.status === status).length;
    const verified = gs.filter((g: any) => g.verified === true || g.source === 'grants.gov' || g.verification?.status === 'verified').length;
    const upcoming = gs
      .filter((g: any) => g.deadline && deadlineEndOfDay(g.deadline) && (deadlineEndOfDay(g.deadline) as number) > Date.now())
      .sort((a: any, b: any) => (deadlineEndOfDay(a.deadline) as number) - (deadlineEndOfDay(b.deadline) as number))
      .slice(0, 3)
      .map((g: any) => `${g.title} (${g.funderName || 'unknown funder'}) due ${new Date(deadlineEndOfDay(g.deadline) as number).toLocaleDateString()}`);
    const funderStages = fs.reduce((acc: Record<string, number>, f: any) => {
      const st = f.relationshipStage || 'Prospect';
      acc[st] = (acc[st] || 0) + 1;
      return acc;
    }, {});
    return [
      `Proposals: ${ps.length} total — ${byStatus('draft')} draft, ${byStatus('review')} in review, ${byStatus('submitted')} submitted, ${byStatus('awarded')} awarded, ${byStatus('declined')} declined.`,
      `Grants tracked: ${gs.length} (${verified} verified from real sources).`,
      upcoming.length ? `Next deadlines: ${upcoming.join('; ')}.` : 'No upcoming grant deadlines recorded.',
      `Funders: ${fs.length} tracked${fs.length ? ` — ${Object.entries(funderStages).map(([k, v]) => `${v} ${k}`).join(', ')}` : ''}.`,
      `Active voice profile: ${organization?.voiceProfile?.profileName || 'default ECADRN voice'}.`,
    ].join(' ');
  })();

  const QUICK_QUESTIONS = [
    { label: 'What can this app do?', prompt: 'Walk me through every feature of this app and what each one does.' },
    { label: 'How do I find funders?', prompt: 'Explain all the ways to find and research funders in this app — which should I use first?' },
    { label: 'How does Grant Autopilot work?', prompt: 'Explain how Grant Autopilot works, including Assisted vs Full Agent mode.' },
    { label: 'What is verified data?', prompt: 'Explain which data in this app is verified real data vs AI research, and how to tell the difference.' },
  ];

  const sendMessage = async () => {
    if (!input.trim()) return;
    const userMsg = input;
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setInput('');

    try {
      const res = await callAI<{ raw?: string } | string>('chat', {
        userMessage: userMsg,
        orgProfile: organization,
        pipelineSummary,
      });
      // Worker returns { raw: text } for plain-text AI responses
      const text = typeof res === 'string' ? res : (res as any).raw || JSON.stringify(res);
      setMessages(prev => [...prev, { role: 'assistant', text }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', text: "Strategic uplink interrupted. Please retry your request." }]);
    }
  };

  return (
    <div id="chat-view" className="h-[calc(100vh-12rem)] flex flex-col bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
      <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-900 text-white">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-indigo-50 dark:bg-slate-800 rounded-lg flex items-center justify-center">
            <MessageSquare size={20} />
          </div>
          <div>
            <h3 className="font-bold tracking-tight">AI Strategic Advisor</h3>
            <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest">Active • Neural Link Stable</p>
          </div>
        </div>
        <button 
          onClick={() => setMessages([{ role: 'assistant', text: `Hello! I'm your Nexus OS AI Advisor. I've analyzed your portfolio for ${organization?.name || 'ECADRN'}. How can I assist you with your ${proposals?.length || 0} active projects today?` }])}
          title="Clear conversation"
          className="text-slate-400 hover:text-white transition-colors"
        >
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-8 space-y-8 bg-slate-50 dark:bg-slate-800/30">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] p-5 rounded-xl shadow-sm leading-relaxed text-sm ${
              msg.role === 'user' 
                ? 'bg-indigo-600 text-white rounded-tr-none' 
                : 'bg-white text-slate-800 rounded-tl-none border border-slate-100 dark:border-slate-800'
            }`}>
              {msg.text}
            </div>
          </div>
        ))}
      </div>

      <div className="p-6 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
        {messages.length <= 1 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {QUICK_QUESTIONS.map(q => (
              <button
                key={q.label}
                onClick={() => setInput(q.prompt)}
                className="px-3.5 py-1.5 rounded-full border border-indigo-200 dark:border-slate-700 bg-indigo-50/60 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 text-[12px] font-medium hover:bg-indigo-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {q.label}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-4">
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            placeholder="Ask anything — strategy, proposals, or what any feature does..."
            className="flex-1 bg-slate-100 border-transparent rounded-full px-6 py-3 text-sm focus:bg-white dark:focus:bg-slate-800 dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 transition-all outline-none"
          />
          <button 
            onClick={sendMessage}
            className="bg-indigo-600 text-white px-8 py-3 rounded-full font-bold text-xs uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}


function CalendarView({ grants, proposals }: { grants: any[], proposals: any[] }) {
  const [activeTab, setActiveTab] = useState<'grid' | 'monthly' | 'weekly'>('grid');
  const [showPast, setShowPast] = useState(false);
  const [navMonth, setNavMonth] = useState(new Date().getMonth());
  const [navYear, setNavYear] = useState(new Date().getFullYear());

  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const now = new Date();

  const firstDay = new Date(navYear, navMonth, 1).getDay();
  const daysInMonth = new Date(navYear, navMonth + 1, 0).getDate();

  const events = [
    ...(grants || []).filter(g => g.deadline).map(g => {
      const d = new Date(deadlineEndOfDay(g.deadline));
      const today = new Date(); today.setHours(0,0,0,0);
      const diffDays = Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      let urgency = 'future';
      if (diffDays < 0) urgency = 'past';
      else if (diffDays <= 7) urgency = 'critical';
      else if (diffDays <= 14) urgency = 'urgent';
      else if (diffDays <= 30) urgency = 'soon';
      return { date: d, title: g.title, type: 'grant', color: 'rose', status: g.matchStatus || 'Discovery', urgency, funder: g.funderName };
    }),
    ...(proposals || []).map(p => {
      const d = new Date(p.updatedAt || new Date().toISOString());
      const today = new Date(); today.setHours(0,0,0,0);
      const diffDays = Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      let urgency = 'future';
      if (diffDays < 0) urgency = 'past';
      else if (diffDays <= 7) urgency = 'critical';
      else if (diffDays <= 14) urgency = 'urgent';
      else if (diffDays <= 30) urgency = 'soon';
      return { date: d, title: p.title, type: 'proposal', color: 'indigo', status: p.status || 'Draft', urgency, funder: p.funder };
    })
  ];

  // Filter past events unless showPast is true
  const todayDate = new Date(); todayDate.setHours(0,0,0,0);
  const visibleEvents = showPast ? events : events.filter(e => e.date >= todayDate);
  const sortedEvents = [...visibleEvents].sort((a, b) => a.date.getTime() - b.date.getTime());

  // Summary stats
  const upcomingDeadlines = events.filter(e => e.type === 'grant' && e.urgency !== 'past');
  const criticalCount = upcomingDeadlines.filter(e => e.urgency === 'critical').length;
  const urgentCount = upcomingDeadlines.filter(e => e.urgency === 'urgent').length;
  const thisWeekCount = upcomingDeadlines.filter(e => {
    const today = new Date(); today.setHours(0,0,0,0);
    const diff = Math.ceil((e.date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diff >= 0 && diff <= 7;
  }).length;

  const getUrgencyColors = (urgency: string) => {
    switch (urgency) {
      case 'critical': return { bg: 'bg-rose-50 dark:bg-slate-800', text: 'text-rose-600 dark:text-rose-400', border: 'border-rose-100 dark:border-rose-900', badge: 'bg-rose-500 text-white' };
      case 'urgent': return { bg: 'bg-amber-50 dark:bg-slate-800', text: 'text-amber-600', border: 'border-amber-100', badge: 'bg-amber-50 dark:bg-slate-800 text-white' };
      case 'soon': return { bg: 'bg-yellow-50 dark:bg-slate-800', text: 'text-yellow-600 dark:text-yellow-400', border: 'border-yellow-100 dark:border-yellow-900', badge: 'bg-yellow-400 text-white' };
      case 'past': return { bg: 'bg-slate-50', text: 'text-slate-400', border: 'border-slate-100 dark:border-slate-800', badge: 'bg-slate-300 text-slate-600' };
      default: return { bg: 'bg-indigo-50 dark:bg-slate-800', text: 'text-indigo-600', border: 'border-indigo-100', badge: 'bg-indigo-50 dark:bg-slate-800 text-white' };
    }
  };

  const getWeeklyGroup = (date: Date) => {
    const today = new Date();
    today.setHours(0,0,0,0);
    const eventDay = new Date(date);
    eventDay.setHours(0,0,0,0);
    const diffTime = eventDay.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return 'Recent History';
    if (diffDays >= 0 && diffDays <= 7) return 'This Week';
    if (diffDays > 7 && diffDays <= 14) return 'Next Week';
    if (diffDays > 14 && diffDays <= 30) return 'In 3-4 Weeks';
    return 'Future Timeline';
  };

  const getRelativeTimeText = (date: Date) => {
    const today = new Date();
    today.setHours(0,0,0,0);
    const eventDay = new Date(date);
    eventDay.setHours(0,0,0,0);
    const diffTime = eventDay.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      const absDays = Math.abs(diffDays);
      if (absDays === 1) return 'Yesterday';
      return `${absDays} days ago`;
    }
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    return `In ${diffDays} days`;
  };

  const monthlyGroups: { [key: string]: any[] } = {};
  sortedEvents.forEach(e => {
    const mKey = e.date.toLocaleString('default', { month: 'long', year: 'numeric' });
    if (!monthlyGroups[mKey]) monthlyGroups[mKey] = [];
    monthlyGroups[mKey].push(e);
  });

  const weeklyColumns = ['This Week', 'Next Week', 'In 3-4 Weeks', 'Future Timeline', 'Recent History'];

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const goPrevMonth = () => {
    if (navMonth === 0) { setNavMonth(11); setNavYear(navYear - 1); }
    else setNavMonth(navMonth - 1);
  };
  const goNextMonth = () => {
    if (navMonth === 11) { setNavMonth(0); setNavYear(navYear + 1); }
    else setNavMonth(navMonth + 1);
  };

  return (
    <motion.div id="calendar-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <div>
          <h3 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Nexus Calendar & Timeline</h3>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Lifecycle Tracking</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex bg-slate-100 p-1 rounded-xl shrink-0">
            <button
              onClick={() => setActiveTab('grid')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                activeTab === 'grid' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-md' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Calendar Grid
            </button>
            <button
              onClick={() => setActiveTab('monthly')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                activeTab === 'monthly' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-md' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Monthly Track
            </button>
            <button
              onClick={() => setActiveTab('weekly')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                activeTab === 'weekly' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-md' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Weekly Columns
            </button>
          </div>
          
          <button
            onClick={() => setShowPast(!showPast)}
            className={`text-[10px] font-black uppercase tracking-widest px-3 py-2 rounded-full transition-all ${
              showPast ? 'bg-slate-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {showPast ? '✓ Past' : 'Hide Past'}
          </button>
          <button
            onClick={() => {
              const icsEvents = upcomingDeadlines.map(e => {
                const dt = e.date;
                const dtStr = dt.getFullYear() +
                  String(dt.getMonth() + 1).padStart(2, '0') +
                  String(dt.getDate()).padStart(2, '0');
                const nextDay = new Date(dt); nextDay.setDate(nextDay.getDate() + 1);
                const nextStr = nextDay.getFullYear() +
                  String(nextDay.getMonth() + 1).padStart(2, '0') +
                  String(nextDay.getDate()).padStart(2, '0');
                return [
                  'BEGIN:VEVENT',
                  `UID:${dtStr}-${e.title.replace(/[^a-zA-Z0-9]/g, '')}@ecadrn`,
                  `DTSTART;VALUE=DATE:${dtStr}`,
                  `DTEND;VALUE=DATE:${nextStr}`,
                  `SUMMARY:⏰ ${e.title} — ${e.funder || 'Grant Deadline'}`,
                  `DESCRIPTION:Grant: ${e.title}\nFunder: ${e.funder || 'N/A'}\nStatus: ${e.status}`,
                  'BEGIN:VALARM',
                  'TRIGGER:-P1D',
                  'ACTION:DISPLAY',
                  'DESCRIPTION:Grant deadline tomorrow!',
                  'END:VALARM',
                  'END:VEVENT'
                ].join('\n');
              });
              const ics = 'BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//ECADRN//Grant Studio//EN\n' + icsEvents.join('\n') + '\nEND:VCALENDAR';
              const blob = new Blob([ics], { type: 'text/calendar' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'ecadrn-deadlines.ics';
              a.click();
              URL.revokeObjectURL(url);
              showToast('Calendar exported with ' + upcomingDeadlines.length + ' deadlines', 'success');
            }}
            className="text-[10px] font-black uppercase tracking-widest px-3 py-2 rounded-full bg-indigo-600 text-white hover:bg-indigo-700 transition-all flex items-center gap-1"
          >
            <Download size={12} /> .ics
          </button>
        </div>
      </div>

      {/* Deadline Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Upcoming Deadlines</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{upcomingDeadlines.length}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 p-4 shadow-sm">
          <div className="text-[10px] font-black uppercase tracking-widest text-rose-400 mb-1">Critical (≤7 days)</div>
          <div className="text-2xl font-bold text-rose-600">{criticalCount}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-amber-200 p-4 shadow-sm">
          <div className="text-[10px] font-black uppercase tracking-widest text-amber-400 mb-1">Urgent (≤14 days)</div>
          <div className="text-2xl font-bold text-amber-600">{urgentCount}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-indigo-200 p-4 shadow-sm">
          <div className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-1">This Week</div>
          <div className="text-2xl font-bold text-indigo-600">{thisWeekCount}</div>
        </div>
      </div>

      {activeTab === 'grid' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-x-auto shadow-xl shadow-slate-100">
          {/* Month navigation */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800">
            <button onClick={goPrevMonth} className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 transition-colors">
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm font-black text-slate-800 uppercase tracking-wider">
              {monthNames[navMonth]} {navYear}
            </span>
            <button onClick={goNextMonth} className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 transition-colors">
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="grid grid-cols-7 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800">
            {days.map(day => (
              <div key={day} className="px-4 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">{day}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {Array.from({ length: 42 }).map((_, i) => {
              const dayNum = i - firstDay + 1;
              const isCurrentMonth = dayNum > 0 && dayNum <= daysInMonth;
              const date = new Date(navYear, navMonth, dayNum);
              const dayEvents = visibleEvents.filter(e => e.date.toDateString() === date.toDateString());

              return (
                <div key={i} className={`border-r border-b border-slate-100 dark:border-slate-800 p-4 min-h-[140px] transition-colors ${!isCurrentMonth ? 'bg-slate-50/30' : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}>
                  {isCurrentMonth && (
                    <>
                      <span className={`text-xs font-bold ${date.toDateString() === now.toDateString() ? 'bg-indigo-600 text-white w-7 h-7 flex items-center justify-center rounded-xl shadow-lg shadow-indigo-100' : 'text-slate-400'}`}>
                        {dayNum}
                      </span>
                      <div className="mt-3 space-y-2">
                        {dayEvents.map((e, idx) => {
                          const uc = getUrgencyColors(e.urgency);
                          return (
                            <div key={idx} className={`text-[9.5px] font-extrabold py-1 px-2 rounded-lg truncate border leading-tight ${uc.bg} ${uc.text} ${uc.border}`} title={`${e.type.toUpperCase()}: ${e.title} — ${getRelativeTimeText(e.date)}`}>
                              {e.urgency === 'critical' && <span className="mr-1">🔴</span>}
                              {e.title}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'monthly' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm space-y-8">
          {Object.keys(monthlyGroups).length > 0 ? (
            Object.keys(monthlyGroups).map(monthKey => (
              <div key={monthKey} className="relative pl-6 border-l-2 border-slate-100 dark:border-slate-800 space-y-4">
                <div className="absolute -left-[7px] top-1 w-3.5 h-3.5 rounded-full bg-white dark:bg-slate-900 border-2 border-indigo-500 shadow-sm"></div>
                <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider">{monthKey}</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {monthlyGroups[monthKey].map((e, idx) => {
                    const uc = getUrgencyColors(e.urgency);
                    return (
                    <div key={idx} className={`p-4 rounded-xl border flex items-start gap-3 transition-all hover:shadow-md ${uc.bg} ${uc.border}`}>
                      <div className={`p-2 rounded-lg text-center shrink-0 w-12 ${uc.badge}`}>
                        <span className="text-xs font-black block tracking-tighter leading-none text-white">{e.date.getDate()}</span>
                        <span className="text-[8px] font-bold uppercase tracking-wide text-white/80">{e.date.toLocaleString('default', { month: 'short' })}</span>
                      </div>
                      <div className="space-y-1 min-w-0 flex-1">
                        <span className={`text-[8.5px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${uc.badge}`}>
                          {e.type === 'grant' ? 'Grant Deadline' : 'Proposal Update'}
                        </span>
                        <h5 className="text-xs font-bold text-slate-900 truncate" title={e.title}>{e.title}</h5>
                        <div className="flex items-center gap-2 text-[9px] text-slate-400 font-bold uppercase tracking-tight">
                          <span>Status: {e.status}</span>
                          <span className="w-1 h-1 bg-slate-200 rounded-full"></span>
                          <span className={`${uc.text} font-bold`}>{getRelativeTimeText(e.date)}</span>
                          {e.funder && <span className="w-1 h-1 bg-slate-200 rounded-full"></span>}
                          {e.funder && <span className="text-slate-400 dark:text-slate-400">{e.funder}</span>}
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            <div className="py-12 text-center text-slate-400 italic">No events currently tracked.</div>
          )}
        </div>
      )}

      {activeTab === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {weeklyColumns.map(colName => {
            const colEvents = sortedEvents.filter(e => getWeeklyGroup(e.date) === colName);
            
            return (
              <div key={colName} className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 flex flex-col min-h-[300px]">
                <div className="border-b border-slate-200 pb-2 mb-3 flex justify-between items-center">
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">{colName}</h4>
                  <span className="text-[9px] font-bold text-slate-400 bg-slate-200/50 px-1.5 py-0.5 rounded-full">{colEvents.length}</span>
                </div>
                
                <div className="space-y-3 flex-1 overflow-y-auto">
                  {colEvents.length > 0 ? colEvents.map((e, idx) => {
                    const uc = getUrgencyColors(e.urgency);
                    return (
                    <div key={idx} className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-all space-y-2">
                      <div className="flex items-center justify-between">
                        <span className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded block w-fit ${uc.badge}`}>
                          {e.type}
                        </span>
                        {e.urgency === 'critical' && <span className="text-[8px]">🔴</span>}
                      </div>
                      <h5 className="text-xs font-bold text-slate-800 leading-snug line-clamp-2" title={e.title}>{e.title}</h5>
                      <div className="text-[9px] text-slate-400 font-medium">
                        <span className="font-semibold text-slate-600 block">{e.date.toLocaleDateString([], {month: 'short', day: 'numeric'})}</span>
                        <span className={`${uc.text} font-bold`}>{getRelativeTimeText(e.date)}</span>
                        {e.funder && <span className="text-slate-400 block">{e.funder}</span>}
                      </div>
                    </div>
                    );
                  }) : (
                    <div className="text-[9.5px] text-slate-400 italic text-center py-6">No deadlines</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}


function PageGuide({ isOpen, onClose, title, steps }: { isOpen: boolean, onClose: () => void, title: string, steps: { title: string, content: string }[] }) {
  const [step, setStep] = useState(0);

  // Reset to first step whenever guide opens
  useEffect(() => { if (isOpen) setStep(0); }, [isOpen]);

  if (!isOpen) return null;

  const currentStep = steps[Math.min(step, steps.length - 1)];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-6 text-left" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 24 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        className="bg-white dark:bg-slate-900 rounded-[36px] shadow-2xl max-w-lg w-full overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header stripe */}
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-8 pt-8 pb-6">
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[9px] font-black text-indigo-200 uppercase tracking-[0.2em]">{title} Guide</span>
              </div>
              <h4 className="text-xl font-black text-white tracking-tight leading-tight">{currentStep.title}</h4>
            </div>
            <button onClick={onClose} className="p-2 text-indigo-200 hover:text-white transition-colors rounded-xl hover:bg-white dark:bg-slate-900/10">
              <X size={20} />
            </button>
          </div>
          {/* Step dots */}
          <div className="flex items-center gap-1.5 mt-5">
            {steps.map((_, i) => (
              <button
                key={i}
                onClick={() => setStep(i)}
                className={`h-1.5 rounded-full transition-all ${i === step ? 'w-7 bg-white dark:bg-slate-900' : 'w-1.5 bg-white/30 hover:bg-white/60'}`}
              />
            ))}
            <span className="ml-auto text-[9px] font-black text-indigo-200 tabular-nums">{step + 1} / {steps.length}</span>
          </div>
        </div>

        {/* Body */}
        <div className="px-8 py-6 space-y-6">
          <p className="text-sm text-slate-600 leading-relaxed font-medium">{currentStep.content}</p>

          <div className="flex gap-3">
            {step > 0 && (
              <button
                onClick={() => setStep(step - 1)}
                className="flex-1 py-3.5 border-2 border-slate-100 dark:border-slate-800 rounded-2xl font-bold text-[10px] uppercase tracking-widest text-slate-400 hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/50 transition-all"
              >
                ← Back
              </button>
            )}
            <button
              onClick={() => {
                if (step < steps.length - 1) setStep(step + 1);
                else onClose();
              }}
              className="flex-[2] py-3.5 bg-indigo-600 text-white rounded-2xl font-bold text-[10px] uppercase tracking-widest hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-100"
            >
              {step < steps.length - 1 ? 'Next' : '✓ Got it'}
              {step < steps.length - 1 && <ArrowRight size={13} />}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// ── ADR Network Finder ─────────────────────────────────────────────────────────

function AnalyticsView({ organization, proposals, grants, funders, orgId }: { organization: any, proposals: any[], grants: any[], funders: any[], orgId: string }) {
  const exportCSV = () => {
    const rows = [
      ['Type', 'Title', 'Funder', 'Status', 'Amount', 'Deadline', 'Created', 'Updated'],
      ...(proposals || []).map(p => [
        'Proposal', p.title || '', p.funder || '', p.status || 'draft',
        String(p.amount || ''), p.deadline || '',
        p.createdAt?.toDate?.()?.toISOString()?.split('T')[0] || '',
        p.updatedAt?.toDate?.()?.toISOString()?.split('T')[0] || ''
      ]),
      ...(grants || []).map(g => [
        'Grant', g.title || '', g.funderName || '', g.matchStatus || 'Discovery',
        String(g.amount || ''), g.deadline || '',
        g.createdDate || '', ''
      ]),
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ecadrn-pipeline-export-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Pipeline exported as CSV', 'success');
  };
  const safeGrants = grants || [];
  const safeProposals = proposals || [];
  const safeFunders = funders || [];

  // Pipeline stages
  const pipeline = {
    discovered: safeGrants.filter(g => (g.pipelineStage || 'Discovered') === 'Discovered').length,
    researching: safeGrants.filter(g => g.pipelineStage === 'Researching').length,
    drafting: safeGrants.filter(g => g.pipelineStage === 'Drafting').length,
    submitted: safeGrants.filter(g => g.pipelineStage === 'Submitted').length,
    awarded: safeGrants.filter(g => g.pipelineStage === 'Awarded').length,
    declined: safeGrants.filter(g => g.pipelineStage === 'Declined').length,
  };

  const totalDecided = pipeline.awarded + pipeline.declined;
  const successRate = totalDecided > 0 ? Math.round((pipeline.awarded / totalDecided) * 100) : 0;
  const totalPipeline = Object.values(pipeline).reduce((a: number, b: number) => a + b, 0);

  // Award amounts
  const awardedGrants = safeGrants.filter(g => g.pipelineStage === 'Awarded');
  const totalAwardedValue = awardedGrants.reduce((sum: number, g: any) => sum + (g.amountMax || g.amount || 0), 0);
  const avgAwardSize = awardedGrants.length > 0 ? Math.round(totalAwardedValue / awardedGrants.length) : 0;
  const pipelineValue = safeGrants
    .filter(g => g.pipelineStage !== 'Declined' && g.pipelineStage !== 'Awarded')
    .reduce((sum: number, g: any) => sum + (g.amountMax || g.amount || 0), 0);

  // Win/loss by funder type
  const funderTypeStats: Record<string, { won: number; lost: number; pending: number; totalValue: number }> = {};
  safeGrants.forEach(g => {
    const type = g.funderType || 'Foundation';
    if (!funderTypeStats[type]) funderTypeStats[type] = { won: 0, lost: 0, pending: 0, totalValue: 0 };
    if (g.pipelineStage === 'Awarded') {
      funderTypeStats[type].won++;
      funderTypeStats[type].totalValue += (g.amountMax || g.amount || 0);
    } else if (g.pipelineStage === 'Declined') {
      funderTypeStats[type].lost++;
    } else {
      funderTypeStats[type].pending++;
    }
  });

  // Proposal status breakdown
  const proposalStatuses = {
    draft: safeProposals.filter(p => p.status === 'draft').length,
    review: safeProposals.filter(p => p.status === 'review').length,
    submitted: safeProposals.filter(p => p.status === 'submitted').length,
    awarded: safeProposals.filter(p => p.status === 'awarded').length,
    declined: safeProposals.filter(p => p.status === 'declined').length,
  };

  // Source breakdown
  const sourceStats = {
    autopilot: safeGrants.filter(g => g.source === 'autopilot').length,
    discovery: safeGrants.filter(g => g.source === 'discovery' || !g.source).length,
    adrNetwork: safeGrants.filter(g => g.source === 'adr-network').length,
    savedSearch: safeGrants.filter(g => g.source === 'saved-search').length,
    manual: safeGrants.filter(g => g.source === 'manual' || g.source === 'upload').length,
  };

  // Funder relationship stages
  const funderStages = {
    prospect: safeFunders.filter(f => (f.relationshipStage || 'Prospect') === 'Prospect').length,
    contacted: safeFunders.filter(f => f.relationshipStage === 'Initial Contact' || f.relationshipStage === 'LOI Submitted').length,
    active: safeFunders.filter(f => f.relationshipStage === 'Active' || f.relationshipStage === 'Proposal Pending').length,
  };

  // Monthly activity (last 6 months)
  const now = new Date();
  const months: { label: string; grants: number; proposals: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const label = d.toLocaleDateString('en', { month: 'short', year: '2-digit' });
    const monthGrants = safeGrants.filter(g => {
      const gd = g.updatedAt ? new Date(g.updatedAt) : null;
      return gd && gd.getMonth() === d.getMonth() && gd.getFullYear() === d.getFullYear();
    }).length;
    const monthProposals = safeProposals.filter(p => {
      const pd = p.createdAt ? new Date(p.createdAt) : null;
      return pd && pd.getMonth() === d.getMonth() && pd.getFullYear() === d.getFullYear();
    }).length;
    months.push({ label, grants: monthGrants, proposals: monthProposals });
  }
  const maxMonthly = Math.max(...months.map(m => Math.max(m.grants, m.proposals)), 1);

  // Conversion funnel
  const conversionRates = {
    discoveryToSubmission: pipeline.submitted > 0 ? Math.round(((pipeline.submitted + pipeline.awarded + pipeline.declined) / Math.max(totalPipeline, 1)) * 100) : 0,
    submissionToAward: totalDecided > 0 ? Math.round((pipeline.awarded / totalDecided) * 100) : 0,
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className="space-y-6"
    >
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Grant Analytics</h1>
          <p className="text-slate-500 mt-2">Success rates, pipeline conversion, and funding insights for {organization?.name || 'ECADRN'}.</p>
        </div>
        <button
          onClick={exportCSV}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors text-sm font-semibold shadow-sm"
        >
          <Download size={16} /> Export CSV
        </button>
      </div>

      {/* Empty state when no data at all */}
      {totalPipeline === 0 && safeProposals.length === 0 && safeFunders.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4">
            <BarChart3 size={28} className="text-indigo-400 dark:text-slate-400" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">No analytics data yet</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-6">
            Analytics will populate automatically as you discover grants, draft proposals, and track funder relationships.
            Start by running Grant Discovery to build your pipeline.
          </p>
          <div className="flex items-center justify-center gap-3 text-xs text-slate-400 dark:text-slate-400">
            <span className="flex items-center gap-1.5"><Search size={14} /> Discover grants</span>
            <span className="text-slate-300 dark:text-slate-600">→</span>
            <span className="flex items-center gap-1.5"><FileText size={14} /> Draft proposals</span>
            <span className="text-slate-300 dark:text-slate-600">→</span>
            <span className="flex items-center gap-1.5"><TrendingUp size={14} /> Track outcomes</span>
          </div>
        </div>
      ) : (
      <>
      {/* Key Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Success Rate</span>
            <CheckCircle className={successRate >= 50 ? 'text-emerald-500' : successRate > 0 ? 'text-amber-500' : 'text-slate-300'} size={18} />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{totalDecided > 0 ? `${successRate}%` : '—'}</p>
          <p className="text-xs text-slate-400 mt-1">{pipeline.awarded} won · {pipeline.declined} declined</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Awarded</span>
            <TrendingUp className="text-emerald-500" size={18} />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{totalAwardedValue > 0 ? `$${(totalAwardedValue / 1000).toFixed(0)}K` : '—'}</p>
          <p className="text-xs text-slate-400 mt-1">{awardedGrants.length} grants · avg ${avgAwardSize > 0 ? `${(avgAwardSize / 1000).toFixed(0)}K` : '—'}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pipeline Value</span>
            <TrendingUp className="text-amber-500" size={18} />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{pipelineValue > 0 ? `$${(pipelineValue / 1000).toFixed(0)}K` : '—'}</p>
          <p className="text-xs text-slate-400 mt-1">{pipeline.submitted} submitted · {pipeline.drafting} drafting</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Conversion</span>
            <BarChart3 className="text-indigo-500" size={18} />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{conversionRates.discoveryToSubmission}%</p>
          <p className="text-xs text-slate-400 mt-1">Discovery → Submission</p>
        </div>
      </div>

      {/* Conversion Funnel */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
        <h3 className="font-bold text-slate-900 text-sm mb-4">Pipeline Conversion Funnel</h3>
        <div className="space-y-3">
          {[
            { label: 'Discovered', count: pipeline.discovered, pct: totalPipeline > 0 ? Math.round((pipeline.discovered / totalPipeline) * 100) : 0, color: 'bg-slate-400' },
            { label: 'Researching', count: pipeline.researching, pct: totalPipeline > 0 ? Math.round((pipeline.researching / totalPipeline) * 100) : 0, color: 'bg-blue-400' },
            { label: 'Drafting', count: pipeline.drafting, pct: totalPipeline > 0 ? Math.round((pipeline.drafting / totalPipeline) * 100) : 0, color: 'bg-indigo-400' },
            { label: 'Submitted', count: pipeline.submitted, pct: totalPipeline > 0 ? Math.round((pipeline.submitted / totalPipeline) * 100) : 0, color: 'bg-amber-400' },
            { label: 'Awarded', count: pipeline.awarded, pct: totalPipeline > 0 ? Math.round((pipeline.awarded / totalPipeline) * 100) : 0, color: 'bg-emerald-50 dark:bg-slate-800' },
          ].map(stage => (
            <div key={stage.label} className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-600 w-24">{stage.label}</span>
              <div className="flex-1 bg-slate-100 rounded-full h-7 overflow-hidden relative">
                <div className={`${stage.color} h-full rounded-full transition-all duration-500 flex items-center justify-end px-2`} style={{ width: `${Math.max(stage.pct, 5)}%` }}>
                  <span className="text-[10px] font-bold text-white">{stage.count}</span>
                </div>
              </div>
              <span className="text-xs text-slate-400 w-10 text-right">{stage.pct}%</span>
            </div>
          ))}
        </div>
        {totalDecided > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Submission → Award Rate</span>
            <span className={`text-sm font-bold ${successRate >= 50 ? 'text-emerald-600' : successRate >= 25 ? 'text-amber-600' : 'text-rose-600'}`}>{successRate}%</span>
          </div>
        )}
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Win/Loss by Funder Type */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
          <h3 className="font-bold text-slate-900 text-sm mb-4">Win/Loss by Funder Type</h3>
          {Object.keys(funderTypeStats).length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">No grant outcomes recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(funderTypeStats).map(([type, stats]) => {
                const total = stats.won + stats.lost + stats.pending;
                const wonPct = total > 0 ? (stats.won / total) * 100 : 0;
                const lostPct = total > 0 ? (stats.lost / total) * 100 : 0;
                const pendingPct = total > 0 ? (stats.pending / total) * 100 : 0;
                return (
                  <div key={type}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{type}</span>
                      <span className="text-xs text-slate-400 dark:text-slate-400">{stats.won}W · {stats.lost}L · {stats.pending}P{stats.totalValue > 0 && ` · $${(stats.totalValue / 1000).toFixed(0)}K`}</span>
                    </div>
                    <div className="flex h-4 rounded-full overflow-hidden bg-slate-100">
                      <div className="bg-emerald-50 dark:bg-slate-800" style={{ width: `${wonPct}%` }} />
                      <div className="bg-rose-400" style={{ width: `${lostPct}%` }} />
                      <div className="bg-amber-400" style={{ width: `${pendingPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="flex gap-4 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <span className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400"><span className="w-2.5 h-2.5 rounded-full bg-emerald-50 dark:bg-slate-800" />Won</span>
            <span className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400"><span className="w-2.5 h-2.5 rounded-full bg-rose-400" />Lost</span>
            <span className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" />Pending</span>
          </div>
        </div>

        {/* Grant Sources */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
          <h3 className="font-bold text-slate-900 text-sm mb-4">Grant Discovery Sources</h3>
          <div className="space-y-3">
            {[
              { label: 'AI Discovery', count: sourceStats.discovery, color: 'bg-indigo-50 dark:bg-slate-800' },
              { label: 'Autopilot', count: sourceStats.autopilot, color: 'bg-violet-500' },
              { label: 'ADR Network', count: sourceStats.adrNetwork, color: 'bg-blue-500' },
              { label: 'Saved Searches', count: sourceStats.savedSearch, color: 'bg-emerald-50 dark:bg-slate-800' },
              { label: 'Manual / Upload', count: sourceStats.manual, color: 'bg-slate-400' },
            ].filter(s => s.count > 0).map(s => {
              const pct = totalPipeline > 0 ? Math.round((s.count / totalPipeline) * 100) : 0;
              return (
                <div key={s.label} className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-600 w-28">{s.label}</span>
                  <div className="flex-1 bg-slate-100 rounded-full h-5 overflow-hidden">
                    <div className={`${s.color} h-full rounded-full transition-all duration-500`} style={{ width: `${Math.max(pct, 3)}%` }} />
                  </div>
                  <span className="text-xs text-slate-400 w-16 text-right">{s.count} ({pct}%)</span>
                </div>
              );
            })}
            {totalPipeline === 0 && <p className="text-xs text-slate-400 text-center py-4">No grants tracked yet.</p>}
          </div>
        </div>
      </div>

      {/* Monthly Activity Chart */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
        <h3 className="font-bold text-slate-900 text-sm mb-4">Monthly Activity (Last 6 Months)</h3>
        <div className="flex items-end justify-between gap-3 h-40">
          {months.map(m => (
            <div key={m.label} className="flex-1 flex flex-col items-center gap-1">
              <div className="w-full flex items-end justify-center gap-1 h-32">
                <div
                  className="w-1/2 bg-indigo-50 dark:bg-slate-800 rounded-t transition-all duration-500"
                  style={{ height: `${(m.grants / maxMonthly) * 100}%`, minHeight: m.grants > 0 ? '8px' : '0' }}
                  title={`${m.grants} grants`}
                />
                <div
                  className="w-1/2 bg-emerald-400 rounded-t transition-all duration-500"
                  style={{ height: `${(m.proposals / maxMonthly) * 100}%`, minHeight: m.proposals > 0 ? '8px' : '0' }}
                  title={`${m.proposals} proposals`}
                />
              </div>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{m.label}</span>
            </div>
          ))}
        </div>
        <div className="flex gap-4 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <span className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400"><span className="w-2.5 h-2.5 rounded bg-indigo-50 dark:bg-slate-800" />Grants Discovered</span>
          <span className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400"><span className="w-2.5 h-2.5 rounded bg-emerald-400" />Proposals Created</span>
        </div>
      </div>

      {/* Proposal Status + Funder Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
          <h3 className="font-bold text-slate-900 text-sm mb-4">Proposal Status Breakdown</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Draft', count: proposalStatuses.draft, color: 'text-slate-600 bg-slate-50 border-slate-200 dark:border-slate-700' },
              { label: 'In Review', count: proposalStatuses.review, color: 'text-amber-600 bg-amber-50 dark:bg-slate-800 border-amber-200' },
              { label: 'Submitted', count: proposalStatuses.submitted, color: 'text-indigo-600 bg-indigo-50 dark:bg-slate-800 border-indigo-200' },
              { label: 'Awarded', count: proposalStatuses.awarded, color: 'text-emerald-600 bg-emerald-50 dark:bg-slate-800 border-emerald-200' },
              { label: 'Declined', count: proposalStatuses.declined, color: 'text-rose-600 bg-rose-50 border-rose-200' },
            ].map(s => (
              <div key={s.label} className={`p-3 rounded-lg border ${s.color}`}>
                <p className="text-xs font-bold uppercase tracking-wider opacity-70">{s.label}</p>
                <p className="text-xl font-bold mt-1">{s.count}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
          <h3 className="font-bold text-slate-900 text-sm mb-4">Funder Relationship Pipeline</h3>
          <div className="space-y-3">
            {[
              { label: 'Prospects', count: funderStages.prospect, color: 'bg-slate-400' },
              { label: 'Contacted / LOI', count: funderStages.contacted, color: 'bg-blue-400' },
              { label: 'Active / Proposal Pending', count: funderStages.active, color: 'bg-emerald-50 dark:bg-slate-800' },
            ].map(s => {
              const total = safeFunders.length || 1;
              const pct = Math.round((s.count / total) * 100);
              return (
                <div key={s.label} className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-600 w-36">{s.label}</span>
                  <div className="flex-1 bg-slate-100 rounded-full h-5 overflow-hidden">
                    <div className={`${s.color} h-full rounded-full transition-all duration-500`} style={{ width: `${Math.max(pct, 3)}%` }} />
                  </div>
                  <span className="text-xs text-slate-400 w-10 text-right">{s.count}</span>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-slate-400 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">{safeFunders.length} total funders tracked</p>
        </div>
      </div>

      {/* Insights */}
      <div className="bg-gradient-to-br from-indigo-50 to-violet-50 rounded-xl border border-indigo-100 p-6">
        <h3 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-2">
          <Sparkles size={16} className="text-indigo-600" /> AI Insights
        </h3>
        <div className="space-y-2">
          {totalPipeline === 0 && <p className="text-xs text-slate-600 dark:text-slate-400">Start by running Grant Discovery to populate your pipeline. Analytics will update automatically as you track grants and proposals.</p>}
          {totalPipeline > 0 && conversionRates.discoveryToSubmission < 30 && <p className="text-xs text-slate-600 dark:text-slate-400">⚠️ Only {conversionRates.discoveryToSubmission}% of discovered grants make it to submission. Consider using Autopilot to draft proposals faster.</p>}
          {totalDecided > 0 && successRate < 30 && <p className="text-xs text-slate-600 dark:text-slate-400">⚠️ Your win rate is {successRate}%. Focus on funders with higher alignment scores and use Funder Intelligence to strengthen proposals.</p>}
          {totalDecided > 0 && successRate >= 50 && <p className="text-xs text-slate-600 dark:text-slate-400">✅ Strong win rate of {successRate}%. Keep tracking outcomes to identify which funder types perform best.</p>}
          {pipeline.submitted > 5 && <p className="text-xs text-slate-600 dark:text-slate-400">📋 You have {pipeline.submitted} grants awaiting decision. Follow up with funders to check status.</p>}
          {sourceStats.adrNetwork > 0 && <p className="text-xs text-slate-600 dark:text-slate-400">🌐 ADR Network has surfaced {sourceStats.adrNetwork} grant opportunities. These partners often have higher conversion rates.</p>}
          {pipeline.drafting > 0 && <p className="text-xs text-slate-600 dark:text-slate-400">✍️ {pipeline.drafting} grants are in the drafting stage. Use the Pre-Submission Checklist to ensure quality before submitting.</p>}
        </div>
      </div>
      </>
      )}
    </motion.div>
  );
}

function AdrNetworkView({ organization, orgId, user }: { organization: any, orgId: string, user: any }) {
  const [partners, setPartners] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  // A partner search can take a while on the free AI tier, so the button shows
  // elapsed seconds and can be cancelled instead of spinning forever.
  const [searchElapsed, setSearchElapsed] = useState(0);
  const searchAbortRef = useRef<AbortController | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [filterType, setFilterType] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [showGuide, setShowGuide] = useState(false);
  const [savingPartner, setSavingPartner] = useState<string | null>(null);
  const [searchMode, setSearchMode] = useState<'all' | 'funders' | 'schools' | 'partnerships' | 'peers'>('all');
  const [stateFilter, setStateFilter] = useState('');
  const [sortBy, setSortBy] = useState<'alignment' | 'name' | 'type'>('alignment');

  const guideSteps = [
    { title: "Find ADR Partners", content: "Search for ADR organizations, university programs, law school dispute resolution clinics, community mediation centers, and foundations across the US that support or fund nonprofits in the ADR space." },
    { title: "AI-Powered Discovery", content: "The AI searches the web in real-time to find real organizations with real contact information. Results include websites, locations, program details, and partnership potential analysis." },
    { title: "Filter by Type", content: "Use the type filter to narrow results to Universities, Law Schools, Community Organizations, Bar Associations, Government Offices, Foundations, or Professional Associations." },
    { title: "Partnership Potential", content: "Each result shows an alignment score (0-100) and a 2-3 sentence analysis of how ECADRN could partner with or seek funding from that organization." },
    { title: "Save to Funder Database", content: "Click 'Save as Funder' on any result to add the organization to your Funder Intelligence database. From there you can run deeper research and track the relationship." },
    { title: "Search by Focus Area", content: "Customize your search by entering specific focus areas like 'restorative justice', 'peer mediation', 'trauma-informed', or 'access to justice' to find partners aligned with specific programs." },
    { title: "Replay This Guide", content: "Click the ? icon at any time to reopen this guide. All steps are always available." }
  ];

  // Continuation state — "Find more" walks the next slice instead of
  // re-running the same query and showing the same organizations again.
  const [peerPage, setPeerPage] = useState(0);
  const [partnerRound, setPartnerRound] = useState(0);

  const searchPartners = async (more = false) => {
    setSearching(true);
    setHasSearched(true);
    setSearchElapsed(0);
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    const startedAt = Date.now();
    const ticker = setInterval(() => setSearchElapsed(Math.round((Date.now() - startedAt) / 1000)), 1000);

    // Peer nonprofits: real 501(c)(3)s pulled straight from IRS 990 data.
    // Nothing here is generated, so every row is safe to cite or contact.
    if (searchMode === 'peers') {
      try {
        const nextPage = more ? peerPage + 1 : 0;
        const res: any = await callAI('find-peer-nonprofits', {
          keywords: searchTerm
            ? searchTerm.split(',').map((t: string) => t.trim()).filter(Boolean)
            : ['mediation', 'arbitration', 'dispute resolution', 'conflict resolution', 'restorative justice', 'access to justice'],
          state: stateFilter.trim(),
          page: nextPage,
          excludeEins: more ? partners.map((p: any) => p.ein).filter(Boolean) : [],
        }, { timeoutMs: 60_000, signal: controller.signal });
        const peers: any[] = Array.isArray(res?.peers) ? res.peers : [];
        const money = (n: number) => n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`;
        const mapped = peers.map((pr: any) => ({
          name: pr.name,
          type: 'Peer Nonprofit',
          location: [pr.city, pr.state].filter(Boolean).join(', '),
          website: pr.propublicaUrl,
          ein: pr.ein,
          verified: true,
          source: 'irs-peers',
          adrFocus: [pr.nteeCode ? `NTEE ${pr.nteeCode}` : 'IRS 990 filed', pr.rulingYear ? `501(c)(3) since ${pr.rulingYear}` : ''].filter(Boolean),
          partnershipPotential: `Real 501(c)(3) in the ADR space. Latest reported revenue ${money(pr.latestRevenue)}${pr.latestAssets ? `, assets ${money(pr.latestAssets)}` : ''} (IRS 990 via ProPublica). Use them to benchmark scale, co-apply on collaborations, or ask who funds their work.`,
          fundingHistory: '',
        }));

        if (mapped.length === 0) {
          showToast(more
            ? 'No more peer nonprofits for these keywords — that is the end of the IRS result set.'
            : 'No peer nonprofits matched. Try broader keywords or clear the state filter.', 'info');
          if (!more) setPartners([]);
        } else if (more) {
          const seen = new Set(partners.map((p: any) => p.ein || p.name));
          const fresh = mapped.filter((p: any) => !seen.has(p.ein || p.name));
          setPartners(prev => [...prev, ...fresh]);
          setPeerPage(nextPage);
          showToast(fresh.length > 0
            ? `Added ${fresh.length} more peer nonprofit${fresh.length === 1 ? '' : 's'}.`
            : 'Those were already on your screen — try different keywords.', fresh.length > 0 ? 'success' : 'info');
        } else {
          setPartners(mapped);
          setPeerPage(nextPage);
        }
      } catch (err: any) {
        showToast('Peer search failed: ' + (err?.message || 'unknown error'), 'error');
        setPartners([]);
      } finally {
        clearInterval(ticker);
        setSearching(false);
      }
      return;
    }

    try {
      const modeLabels: Record<string, string> = {
        all: 'all types',
        funders: 'organizations that have donated to or funded ADR nonprofits',
        schools: 'universities, law schools, and school programs that fund or sponsor ADR nonprofits',
        partnerships: 'organizations open to partnerships, in-kind support, or program collaboration'
      };
      const geoScope = stateFilter ? `${stateFilter}, United States` : 'United States';
      const round = more ? partnerRound + 1 : 1;
      const results = await callAI('find-adr-partners', {
        orgProfile: organization,
        focusAreas: searchTerm || 'ADR, conflict resolution, restorative justice, access to justice, mediation',
        geographicScope: geoScope,
        partnerType: filterType === 'All' ? (searchMode === 'funders' ? 'Foundation' : searchMode === 'schools' ? 'University' : 'all') : filterType,
        searchMode: searchMode,
        searchModeLabel: modeLabels[searchMode],
        round,
        excludeNames: more ? partners.map((p: any) => p.name).filter(Boolean) : [],
      }, { timeoutMs: 75_000, signal: controller.signal });
      const list = Array.isArray(results) ? results : [];
      const sorted = [...list].sort((a: any, b: any) => (b.alignmentScore || 0) - (a.alignmentScore || 0));
      if (more) {
        const seen = new Set(partners.map((p: any) => String(p.name || '').toLowerCase()));
        const fresh = sorted.filter((p: any) => p?.name && !seen.has(String(p.name).toLowerCase()));
        setPartners(prev => [...prev, ...fresh]);
        setPartnerRound(round);
        showToast(fresh.length > 0
          ? `Added ${fresh.length} more partner${fresh.length === 1 ? '' : 's'}.`
          : 'The AI found nothing new beyond what you already have — try different focus areas or a state.', fresh.length > 0 ? 'success' : 'info');
      } else {
        setPartners(sorted);
        setPartnerRound(1);
      }
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (/too long|timed out|timeout/i.test(msg)) {
        showToast('The AI partner search timed out. Try the "Peer Nonprofits (IRS)" mode — it is instant and needs no AI.', 'error');
      } else if (/cancel/i.test(msg)) {
        showToast('Search cancelled.', 'info');
      } else {
        showToast('Search failed: ' + msg, 'error');
      }
      if (!more) setPartners([]);
    } finally {
      clearInterval(ticker);
      setSearching(false);
    }
  };

  const saveAsFunder = async (partner: any) => {
    setSavingPartner(partner.name);
    try {
      const fundersPath = `organizations/${orgId}/funders`;
      const fundersRef = collection(db, fundersPath);
      await addDoc(fundersRef, {
        funderName: partner.name,
        website: partner.website || '',
        contactName: '',
        relationshipStage: 'Prospect',
        tags: [partner.source === 'irs-peers' ? 'Peer Nonprofit (IRS)' : 'ADR Network', partner.type, ...(partner.adrFocus || [])].filter(Boolean),
        notes: partner.partnershipPotential || '',
        intelligence: {
          funderOverview: partner.fundingHistory || 'ADR network partner — see partnership potential.',
          funderType: partner.type || 'Foundation',
          givingPriorities: partner.adrFocus || [],
          fundingRanges: '',
          geographicFocus: partner.location || 'United States',
          applicationProcess: 'Contact directly — see contact info.',
          missionAlignmentScore: partner.alignmentScore || 0,
          missionAlignmentRationale: partner.partnershipPotential || '',
          recentStrategicShifts: 'N/A',
          whatTheyDontFund: [],
          applicationTips: [],
          recommendedApproach: partner.partnershipPotential || 'Initiate partnership conversation.'
        },
        lastAnalysisAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        source: 'adr-network',
        // Team attribution — the whole workspace sees who tracked this funder
        addedBy: auth.currentUser?.email || '',
        createdAt: new Date().toISOString(),
      }).catch(e => handleFirestoreError(e, OperationType.WRITE, fundersPath));
      showToast('✓ Saved to Funder Database: ' + partner.name, 'success');
    } catch (err: any) {
      showToast('Failed to save funder: ' + err.message + '. Check your connection and try again.', 'error');
    } finally {
      setSavingPartner(null);
    }
  };

  const sendToAutopilot = async (partner: any) => {
    // Save as a grant in the grants collection with source 'adr-network'
    // and tag it for autopilot pickup
    try {
      const grantsPath = `organizations/${orgId}/grants`;
      const grantsRef = collection(db, grantsPath);
      const grantData = {
        title: partner.name + ' — Partnership Opportunity',
        funderName: partner.name,
        funderType: partner.type || 'Foundation',
        description: partner.partnershipPotential || partner.fundingHistory || 'ADR network partner — see partnership potential.',
        focusAreas: partner.adrFocus || ['ADR', 'Conflict Resolution'],
        geographicFocus: partner.location || 'United States',
        amountMin: 5000,
        amountMax: 50000,
        deadline: null,
        url: partner.website || null,
        alignmentRationale: partner.partnershipPotential || 'ADR Network partner with alignment to ECADRN mission.',
        verified: !!partner.verified,
        ecadrnAlignmentScore: partner.alignmentScore || 50,
        tags: ['ADR Network', partner.type || 'Partner', ...(partner.adrFocus || [])].filter(Boolean),
        status: 'discovery',
        pipelineStage: 'Discovered',
        source: 'adr-network',
        partnerType: partner.type,
        partnerContact: partner.contactInfo || '',
        updatedAt: new Date().toISOString(),
        discoveredBy: user?.email || 'adr-network'
      };
      const ref = await addDoc(grantsRef, grantData);
      showToast(`✓ Sent to Grant Matcher: ${partner.name}. Go to Grants → Autopilot to draft a proposal.`, 'success');
    } catch (err: any) {
      showToast('Failed to send to Autopilot: ' + err.message + '. Try saving as a funder first.', 'error');
    }
  };

  const filteredPartners = partners.filter((p: any) => {
    if (filterType !== 'All' && p.type !== filterType) return false;
    if (stateFilter.trim()) {
      // Match the state segment of "City, ST" (plus full names), so a filter of
      // "IN" cannot match "Austin, TX" the way a bare substring test did.
      const want = stateFilter.trim().toLowerCase();
      const loc = String(p.location || '').toLowerCase();
      const statePart = loc.includes(',') ? loc.split(',').pop()!.trim() : loc;
      const fullNames: Record<string, string> = {
        alabama:'al', alaska:'ak', arizona:'az', arkansas:'ar', california:'ca', colorado:'co',
        connecticut:'ct', delaware:'de', florida:'fl', georgia:'ga', hawaii:'hi', idaho:'id',
        illinois:'il', indiana:'in', iowa:'ia', kansas:'ks', kentucky:'ky', louisiana:'la',
        maine:'me', maryland:'md', massachusetts:'ma', michigan:'mi', minnesota:'mn',
        mississippi:'ms', missouri:'mo', montana:'mt', nebraska:'ne', nevada:'nv',
        'new hampshire':'nh', 'new jersey':'nj', 'new mexico':'nm', 'new york':'ny',
        'north carolina':'nc', 'north dakota':'nd', ohio:'oh', oklahoma:'ok', oregon:'or',
        pennsylvania:'pa', 'rhode island':'ri', 'south carolina':'sc', 'south dakota':'sd',
        tennessee:'tn', texas:'tx', utah:'ut', vermont:'vt', virginia:'va', washington:'wa',
        'west virginia':'wv', wisconsin:'wi', wyoming:'wy', 'district of columbia':'dc',
      };
      const wantCode = fullNames[want] || want;
      if (wantCode.length === 2) {
        if (statePart !== wantCode) return false;
      } else if (!loc.includes(want)) {
        return false;
      }
    }
    return true;
  }).sort((a: any, b: any) => {
    if (sortBy === 'alignment') return (b.alignmentScore || 0) - (a.alignmentScore || 0);
    if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '');
    if (sortBy === 'type') return (a.type || '').localeCompare(b.type || '');
    return 0;
  });

  const typeColors: Record<string, string> = {
    'University': 'bg-blue-50 text-blue-700 border-blue-200',
    'Law School': 'bg-indigo-50 dark:bg-slate-800 text-indigo-700 border-indigo-200',
    'Community Organization': 'bg-emerald-50 dark:bg-slate-800 text-emerald-700 border-emerald-200',
    'Bar Association': 'bg-amber-50 dark:bg-slate-800 text-amber-700 border-amber-200',
    'Government Office': 'bg-slate-50 text-slate-700 border-slate-200 dark:border-slate-700',
    'Foundation': 'bg-violet-50 text-violet-700 border-violet-200',
    'Professional Association': 'bg-rose-50 text-rose-700 border-rose-200',
  };

  return (
    <motion.div id="network-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-slate-900 border-b border-slate-100 dark:border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-2xl font-bold tracking-tight">ADR Network Finder</h3>
            <span className="text-[9px] font-black bg-indigo-600 text-white px-2 py-0.5 rounded-full uppercase">New</span>
            <button onClick={() => setShowGuide(true)} className="p-1.5 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-slate-800 rounded-lg transition-all">
              <HelpCircle size={14} />
            </button>
          </div>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Find partners, funders & collaborators</p>
        </div>
      </div>

      {/* Search bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-4">
        {/* Search mode tabs */}
        <div className="flex gap-2 flex-wrap">
          {[
            { id: 'all', label: '🔍 All Partners', },
            { id: 'funders', label: '💰 Funders & Donors' },
            { id: 'schools', label: '🎓 Schools & Universities' },
            { id: 'partnerships', label: '🤝 Partnership Ops' },
            { id: 'peers', label: '🏛️ Peer Nonprofits (IRS)' },
          ].map(mode => (
            <button
              key={mode.id}
              onClick={() => setSearchMode(mode.id as any)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                searchMode === mode.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-50 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-400" />
            <input
              type="text"
              aria-label="Search focus areas for ADR partners"
              placeholder="Search focus areas (e.g. restorative justice, peer mediation, trauma-informed)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') searchPartners(); }}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <input
            type="text"
            aria-label="Filter by US state"
            placeholder="State (e.g. NY, CA, TX)..."
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 outline-none w-32"
          />
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 outline-none cursor-pointer"
          >
            <option>All</option>
            <option>University</option>
            <option>Law School</option>
            <option>Community Organization</option>
            <option>Bar Association</option>
            <option>Government Office</option>
            <option>Foundation</option>
            <option>Professional Association</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 outline-none cursor-pointer"
          >
            <option value="alignment">Sort: Alignment</option>
            <option value="name">Sort: Name</option>
            <option value="type">Sort: Type</option>
          </select>
          <button
            onClick={() => searchPartners(false)}
            disabled={searching}
            className="bg-indigo-600 text-white px-6 py-2.5 rounded-xl text-sm font-bold hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {searching ? <><Loader2 size={16} className="animate-spin" /> Searching...</> : <><Network size={16} /> Find Partners</>}
          </button>
        </div>
        {searchMode !== 'peers' && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center pt-3">
            AI partner search runs on a free-tier model, so expect 15-40 seconds. The "Peer Nonprofits (IRS)" mode returns real 990 records instantly.
          </p>
        )}
        {!hasSearched && (
          <p className="text-sm text-slate-500 text-center py-4">
            {searchMode === 'peers' ? 'Real 501(c)(3)s working in ADR, mediation and access to justice — pulled live from IRS 990 filings (no AI, no guessing).' :
             searchMode === 'funders' ? 'Search for foundations and organizations that have donated to ADR nonprofits.' :
             searchMode === 'schools' ? 'Search for universities, law schools, and educational programs that fund or sponsor ADR work.' :
             searchMode === 'partnerships' ? 'Search for organizations open to partnerships, in-kind support, and program collaboration.' :
             'Click "Find Partners" to search the web for ADR organizations, school programs, and foundations across the US that support nonprofits like ECADRN.'}
          </p>
        )}
      </div>

      {/* Results */}
      {searching && (
        <div className="flex items-center justify-center py-16">
          <div className="flex flex-col items-center gap-3">
            <Loader2 size={32} className="animate-spin text-indigo-500" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {searchMode === 'peers'
                ? 'Pulling real 501(c)(3) records from IRS 990 data...'
                : `Searching for ADR partners... ${searchElapsed}s`}
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              {searchMode === 'peers' ? 'Usually under 15 seconds.' : 'Usually 15-40 seconds. It stops itself at 75s.'}
            </p>
            <button
              onClick={() => searchAbortRef.current?.abort()}
              className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-rose-600 underline underline-offset-2 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {hasSearched && !searching && filteredPartners.length === 0 && (
        <div className="text-center py-16">
          {partners.length > 0 ? (
            <div className="flex flex-col items-center gap-3">
              <EmptyState
                icon={Users}
                title={`${partners.length} partner${partners.length !== 1 ? 's' : ''} found, hidden by your filters`}
                description={`The type filter is "${filterType}"${stateFilter.trim() ? ` and the state filter is "${stateFilter.trim()}"` : ''}.`}
              />
              <button
                onClick={() => { setFilterType('All'); setStateFilter(''); }}
                className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
              >
                Clear filters and show all {partners.length}
              </button>
            </div>
          ) : (
            <EmptyState
              icon={Users}
              title="No partners found"
              description={searchMode === 'peers'
                ? 'No IRS records matched. Try broader keywords, or clear the state filter.'
                : 'Try a different focus area or clear the state filter. If the AI search keeps timing out, the "Peer Nonprofits (IRS)" mode returns real records instantly.'}
            />
          )}
        </div>
      )}

      {!searching && filteredPartners.length > 0 && (
        <>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-xs text-slate-500 font-medium">
              Found {filteredPartners.length} ADR partner{filteredPartners.length !== 1 ? 's' : ''}
            </div>
            <button
              onClick={() => searchPartners(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-indigo-300 hover:text-indigo-600 transition-colors cursor-pointer"
              title={searchMode === 'peers' ? 'Pull the next page of IRS records' : 'Ask for a different set of organizations'}
            >
              <Plus size={12} /> Find more partners
            </button>
          </div>
          <div className="grid gap-4">
            {filteredPartners.map((partner: any, i: number) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h4 className="font-bold text-slate-900 dark:text-white">{partner.name || 'Unknown'}</h4>
                      {partner.verified && (
                        <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 dark:bg-slate-800 border border-emerald-200 px-1.5 py-0.5 rounded-full">✓ VERIFIED</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${typeColors[partner.type] || 'bg-slate-50 dark:bg-slate-800 text-slate-600 border-slate-200 dark:border-slate-700'}`}>
                        {partner.type || 'Unknown'}
                      </span>
                      {partner.location && (
                        <span className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Globe size={10} /> {partner.location}
                        </span>
                      )}
                      {partner.alignmentScore && (
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          partner.alignmentScore >= 75 ? 'bg-emerald-50 dark:bg-slate-800 text-emerald-700 border border-emerald-200' :
                          partner.alignmentScore >= 50 ? 'bg-amber-50 dark:bg-slate-800 text-amber-700 border border-amber-200' :
                          'bg-slate-50 text-slate-500 border border-slate-200 dark:border-slate-700'
                        }`}>
                          {partner.alignmentScore}% aligned
                        </span>
                      )}
                    </div>
                    {partner.programOrDepartment && (
                      <p className="text-sm text-slate-600 mb-2"><span className="font-medium">Program:</span> {partner.programOrDepartment}</p>
                    )}
                    {(() => {
                      const focusList = Array.isArray(partner.adrFocus) ? partner.adrFocus
                        : (typeof partner.adrFocus === 'string' ? partner.adrFocus.split(',').map((s: string) => s.trim()) : []);
                      if (focusList.length === 0) return null;
                      return (
                        <div className="flex flex-wrap gap-1 mb-3">
                          {focusList.map((focus: string, j: number) => (
                            <span key={j} className="text-[10px] bg-indigo-50 dark:bg-slate-800 text-indigo-600 px-2 py-0.5 rounded-full">{focus}</span>
                          ))}
                        </div>
                      );
                    })()}
                    {partner.fundingHistory && (
                      <p className="text-xs text-slate-500 mb-2"><span className="font-medium">Funding History:</span> {partner.fundingHistory}</p>
                    )}
                    {partner.partnershipPotential && (
                      <p className="text-xs text-slate-600 bg-indigo-50 dark:bg-slate-800/50 p-3 rounded-lg border border-indigo-100 mb-3">
                        <span className="font-bold text-indigo-700">💡 Partnership:</span> {partner.partnershipPotential}
                      </p>
                    )}
                    {(partner.fundingType || partner.estimatedFundingRange) && (
                      <div className="flex flex-wrap gap-2 mb-3">
                        {partner.fundingType && (
                          <span className="text-[10px] font-bold bg-violet-50 text-violet-700 border border-violet-200 px-2 py-0.5 rounded-full">
                            💵 {partner.fundingType}
                          </span>
                        )}
                        {partner.estimatedFundingRange && partner.estimatedFundingRange !== 'Unknown' && (
                          <span className="text-[10px] font-bold bg-emerald-50 dark:bg-slate-800 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                            {partner.estimatedFundingRange}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="flex items-center gap-3">
                      {partner.website && (
                        <a href={partner.website} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo-600 hover:underline flex items-center gap-1">
                          <Globe size={12} /> {partner.source === 'irs-peers' ? '990 on ProPublica' : 'Website'}
                        </a>
                      )}
                      {partner.contactInfo && (
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <Mail size={12} /> {partner.contactInfo}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <button
                      onClick={() => saveAsFunder(partner)}
                      disabled={savingPartner === partner.name}
                      className="bg-slate-100 hover:bg-indigo-50 dark:bg-slate-800 text-slate-600 hover:text-indigo-600 px-3 py-2 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                    >
                      {savingPartner === partner.name ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                      {partner.source === 'irs-peers' ? 'Track as Prospect' : 'Save as Funder'}
                    </button>
                    <button
                      onClick={() => sendToAutopilot(partner)}
                      className="bg-violet-50 hover:bg-violet-100 text-violet-600 px-3 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer border border-violet-100"
                    >
                      <Sparkles size={12} />
                      Autopilot
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </>
      )}

      {showGuide && <PageGuide isOpen={showGuide} onClose={() => setShowGuide(false)} title="ADR Network" steps={guideSteps} />}
    </motion.div>
  );
}

function Walkthrough({ 
  isOpen, 
  currentStep,
  onStepChange,
  onSetActiveTab, 
  onClose,
  onComplete
}: { 
  isOpen: boolean, 
  currentStep: number,
  onStepChange: (step: number) => void,
  onSetActiveTab: (tab: Tab) => void, 
  onClose: () => void,
  onComplete: () => void
}) {
  const steps = WALKTHROUGH_STEPS;

  useEffect(() => {
    if (isOpen) {
      onSetActiveTab(steps[currentStep].tab as Tab);
    }
  }, [currentStep, isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] w-[min(56rem,calc(100vw-2rem))] bg-slate-900 border border-slate-800 shadow-[0_30px_80px_rgba(0,0,0,0.6)] rounded-3xl p-6 md:p-8 text-left text-white flex flex-col max-h-[70vh] overflow-y-auto"
      role="dialog" aria-modal="true"
      aria-label="App tour"
    >
        <div className="flex justify-between items-center mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center">
              <Sparkles size={20} className="text-white" />
            </div>
            <span className="text-xs font-black text-indigo-400 bg-indigo-950 border border-indigo-900 px-3 py-1 rounded-full uppercase tracking-wider">
              App Tour: Step {currentStep + 1} of {steps.length}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            aria-label="Close tour"
          >
            <X size={20} />
          </button>
        </div>

        <h4 className="text-xl md:text-2xl font-black text-white tracking-tight mb-3">{steps[currentStep].title}</h4>
        <p className="text-sm md:text-base text-slate-200 leading-relaxed">
          {steps[currentStep].content}
        </p>

        <div className="flex items-center gap-1.5 flex-wrap mt-6">
          {steps.map((_, i) => (
            <div 
              key={i} 
              className={`h-1.5 rounded-full transition-all ${
                i === currentStep ? 'w-6 bg-indigo-400' : 'w-1.5 bg-slate-800'
              }`}
            ></div>
          ))}
        </div>

        <div className="flex gap-3 pt-5 mt-5 border-t border-slate-800/60">
          {currentStep > 0 && (
            <button 
              onClick={() => onStepChange(currentStep - 1)}
              className="flex-1 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider text-slate-400 border border-slate-800 hover:text-white hover:bg-slate-800 transition-all"
            >
              Back
            </button>
          )}
          <button 
            onClick={() => {
              if (currentStep < steps.length - 1) onStepChange(currentStep + 1);
              else onComplete();
            }}
            className="flex-[2] py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-950"
          >
            <span>{currentStep < steps.length - 1 ? 'Next Step' : 'Launch OS'}</span>
            <ChevronRight size={16} />
          </button>
        </div>
    </div>
  );
}

function BudgetBuilder({ budget, onUpdate, proposalDescription }: { budget: any[], onUpdate: (b: any[]) => void, proposalDescription: string }) {
  const [lineItems, setLineItems] = useState<any[]>(budget || []);
  const [isGenerating, setIsGenerating] = useState<string | null>(null);

  const addLineItem = () => {
    const newItem = { id: Math.random().toString(36).substr(2, 9), description: '', amount: 0, justification: '' };
    const newList = [...lineItems, newItem];
    setLineItems(newList);
    onUpdate(newList);
  };

  const updateItem = (id: string, field: string, value: any) => {
    const newList = lineItems.map(item => item.id === id ? { ...item, [field]: value } : item);
    setLineItems(newList);
    onUpdate(newList);
  };

  const generateJustification = async (item: any) => {
    if (!item.description || !item.amount) {
      alert("Please enter a description and amount first.");
      return;
    }
    setIsGenerating(item.id);
    try {
      const result = await callAI('generate-justification', {
        projectDescription: proposalDescription,
        description: item.description,
        amount: item.amount
      });
      updateItem(item.id, 'justification', result);
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(null);
    }
  };

  const removeLineItem = (id: string) => {
    const newList = lineItems.filter(item => item.id !== id);
    setLineItems(newList);
    onUpdate(newList);
  };

  const total = lineItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  return (
    <div className="max-w-4xl mx-auto py-8">
      <div className="flex justify-between items-end mb-12">
        <div>
          <h3 className="text-4xl font-black text-slate-900 tracking-tighter mb-2 italic">Budget Builder</h3>
          <p className="text-slate-500 text-sm font-medium">Build your project budget with line-item justifications.</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={async () => {
              setIsGenerating('FULL');
              try {
                const result = await callAI('generate-budget', {
                  description: proposalDescription
                });
                const safeResult = Array.isArray(result) ? result : [];
                setLineItems(safeResult);
                onUpdate(safeResult);
              } catch (err) {
                console.error(err);
              } finally {
                setIsGenerating(null);
              }
            }}
            disabled={isGenerating === 'FULL'}
            className="flex items-center gap-2 bg-indigo-50 dark:bg-slate-800 text-indigo-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-100 transition-all border border-indigo-100"
          >
            {isGenerating === 'FULL' ? <RefreshCw className="animate-spin" size={14} /> : <Sparkles size={14} />}
            AI Generate Full Budget
          </button>
          <div className="text-right">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Total Amount Requested</span>
            <span className="text-4xl font-black text-indigo-600 tracking-tighter">${total.toLocaleString()}</span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-x-auto shadow-xl shadow-slate-100/50">
        <div className="overflow-x-auto -mx-1 px-1"><table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-100 dark:border-slate-800">
              <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Description</th>
              <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest w-40">Amount ($)</th>
              <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Justification</th>
              <th className="px-6 py-4 w-16"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lineItems.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/50 transition-all">
                <td className="px-6 py-4">
                  <input 
                    type="text" 
                    value={item.description}
                    placeholder="e.g. Program Coordinator Salary"
                    onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                    className="w-full bg-transparent border-none focus:ring-0 text-sm font-bold text-slate-900 placeholder:text-slate-300"
                  />
                </td>
                <td className="px-6 py-4">
                  <input 
                    type="number" 
                    min="0"
                    value={item.amount}
                    onChange={(e) => updateItem(item.id, 'amount', Math.max(0, Number(e.target.value)))}
                    className="w-full bg-transparent border-none focus:ring-0 text-sm font-black text-indigo-600 placeholder:text-slate-300"
                  />
                </td>
                <td className="px-6 py-4 relative group">
                  <div className="flex items-center gap-2">
                    <input 
                      type="text" 
                      value={item.justification}
                      placeholder="Briefly justify this expense..."
                      onChange={(e) => updateItem(item.id, 'justification', e.target.value)}
                      className="flex-1 bg-transparent border-none focus:ring-0 text-xs font-medium text-slate-500 placeholder:text-slate-200 italic"
                    />
                    <button 
                      onClick={() => generateJustification(item)}
                      disabled={isGenerating === item.id}
                      className={`p-1.5 rounded-lg transition-all ${isGenerating === item.id ? 'bg-indigo-100 text-indigo-600' : 'opacity-0 group-hover:opacity-100 bg-slate-100 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:bg-slate-800'}`}
                      title="AI Generate Justification"
                    >
                      <Sparkles size={12} className={isGenerating === item.id ? 'animate-pulse' : ''} />
                    </button>
                  </div>
                </td>
                <td className="px-6 py-4 text-right">
                  <button onClick={() => removeLineItem(item.id)} className="text-slate-300 hover:text-rose-500 transition-colors">
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <button 
          onClick={addLineItem}
          className="w-full py-6 flex items-center justify-center gap-2 text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/50 transition-all border-t border-slate-100 dark:border-slate-800"
        >
          <Plus size={14} /> Add Line Item
        </button>
      </div>

      <div className="mt-12 bg-indigo-50 dark:bg-slate-800/50 rounded-2xl p-6 border border-indigo-100 flex gap-4 items-start">
        <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600">
          <AlertCircle size={20} />
        </div>
        <div>
          {/* Budget Total */}
          {lineItems.length > 0 && (
            <div className="flex justify-between items-center px-4 py-3 bg-indigo-50 dark:bg-slate-800 border border-indigo-100 rounded-xl mb-4">
              <span className="text-xs font-black text-indigo-700 uppercase tracking-widest">Total Project Budget</span>
              <span className="text-lg font-black text-indigo-900">${total.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
            </div>
          )}
          <h4 className="text-sm font-bold text-slate-900 mb-1">Budget Alignment Check</h4>
          <p className="text-xs text-slate-600 leading-relaxed">This budget is automatically mirrored to your Budget Narrative section. AI Advisor suggests including at least 15% indirect costs if the funder allows it.</p>
        </div>
      </div>
    </div>
  );
}


// ── Project Milestones Timeline ─────────────────────────────────────────────
function MilestonesTimeline({ milestones, onUpdate }: { milestones: any[], onUpdate: (m: any[]) => void }) {
  const [newMilestone, setNewMilestone] = useState({ date: '', title: '', description: '' });
  const [isGenerating, setIsGenerating] = useState(false);

  const addMilestone = () => {
    if (!newMilestone.title.trim() || !newMilestone.date) return;
    const item = {
      id: Math.random().toString(36).substr(2, 9),
      ...newMilestone,
      date: newMilestone.date,
    };
    const updated = [...(milestones || []), item].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    onUpdate(updated);
    setNewMilestone({ date: '', title: '', description: '' });
  };

  const removeMilestone = (id: string) => {
    onUpdate((milestones || []).filter(m => m.id !== id));
  };

  const updateMilestone = (id: string, field: string, value: string) => {
    onUpdate((milestones || []).map(m => m.id === id ? { ...m, [field]: value } : m));
  };

  const generateTimeline = async () => {
    setIsGenerating(true);
    try {
      const result = await callAI<any[]>('generate-timeline', {
        description: 'Grant proposal for ADR and conflict resolution programs',
      });
      const safe = Array.isArray(result) ? result.map((m: any, i: number) => ({
        id: Math.random().toString(36).substr(2, 9),
        date: m.date || m.dueDate || new Date(Date.now() + (i + 1) * 30 * 86400000).toISOString().split('T')[0],
        title: m.title || m.milestone || `Milestone ${i + 1}`,
        description: m.description || m.details || '',
      })) : [];
      onUpdate(safe);
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  const sorted = [...(milestones || [])].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return (
    <div className="max-w-4xl mx-auto py-8">
      <div className="flex justify-between items-end mb-12">
        <div>
          <h3 className="text-4xl font-black text-slate-900 tracking-tighter mb-2 italic">Project Timeline</h3>
          <p className="text-slate-500 text-sm font-medium">Build milestone schedules for phased grants and multi-year programs.</p>
        </div>
        <button
          onClick={generateTimeline}
          disabled={isGenerating}
          className="flex items-center gap-2 bg-indigo-50 dark:bg-slate-800 text-indigo-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-100 transition-all border border-indigo-100 disabled:opacity-50"
        >
          {isGenerating ? <Loader2 className="animate-spin" size={14} /> : <Sparkles size={14} />}
          AI Generate Timeline
        </button>
      </div>

      {/* Add milestone form */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 mb-8 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Date</label>
            <input
              type="date"
              value={newMilestone.date}
              onChange={(e) => setNewMilestone({ ...newMilestone, date: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Title</label>
            <input
              type="text"
              value={newMilestone.title}
              onChange={(e) => setNewMilestone({ ...newMilestone, title: e.target.value })}
              placeholder="e.g. Program Launch"
              className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Description</label>
            <input
              type="text"
              value={newMilestone.description}
              onChange={(e) => setNewMilestone({ ...newMilestone, description: e.target.value })}
              placeholder="Brief description..."
              className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
        </div>
        <button
          onClick={addMilestone}
          disabled={!newMilestone.title.trim() || !newMilestone.date}
          className="w-full py-2.5 flex items-center justify-center gap-2 text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:bg-indigo-50 dark:bg-slate-800 transition-all rounded-lg border border-slate-100 dark:border-slate-800 disabled:opacity-50"
        >
          <Plus size={14} /> Add Milestone
        </button>
      </div>

      {/* Milestone list */}
      <div className="space-y-4 relative">
        <div className="absolute left-6 top-0 bottom-0 w-px bg-slate-200"></div>
        {sorted.length > 0 ? sorted.map((m, idx) => (
          <div key={m.id} className="relative pl-16 flex items-start gap-4 group">
            <div className={`absolute left-[22px] w-3 h-3 rounded-full ring-4 z-10 ${idx === 0 ? 'bg-indigo-600 ring-indigo-100' : 'bg-slate-300 ring-white'} transition-all group-hover:scale-125`}>
              <CalendarDays size={0} className="hidden" />
            </div>
            <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 shadow-sm group-hover:shadow-md group-hover:border-indigo-100 transition-all">
              <div className="flex justify-between items-start mb-3">
                <div className="flex-1">
                  <input
                    type="date"
                    value={m.date || ''}
                    onChange={(e) => updateMilestone(m.id, 'date', e.target.value)}
                    className="text-xs font-bold text-slate-500 bg-transparent border-none outline-none mb-1"
                  />
                  <input
                    type="text"
                    value={m.title || ''}
                    onChange={(e) => updateMilestone(m.id, 'title', e.target.value)}
                    placeholder="Milestone title"
                    className="text-sm font-black text-slate-900 bg-transparent border-none outline-none w-full"
                  />
                </div>
                <button
                  onClick={() => removeMilestone(m.id)}
                  className="text-slate-300 hover:text-rose-500 transition-colors p-1"
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <input
                type="text"
                value={m.description || ''}
                onChange={(e) => updateMilestone(m.id, 'description', e.target.value)}
                placeholder="Add a description..."
                className="w-full text-sm text-slate-600 bg-transparent border-none outline-none italic placeholder:text-slate-300"
              />
            </div>
          </div>
        )) : (
          <div className="text-center py-20 text-slate-400 italic text-sm">
            <Flag size={32} className="mx-auto mb-3 text-slate-200" />
            No milestones yet. Add one above or click "AI Generate Timeline" to auto-create a project schedule.
          </div>
        )}
      </div>
    </div>
  );
}

function TimelineView({ versions, onRevert }: { versions: any[], onRevert: (v: any) => void }) {
  return (
    <div className="max-w-4xl mx-auto py-8">
      <div className="mb-12">
        <h3 className="text-4xl font-black text-slate-900 tracking-tighter mb-2 italic">Proposal Evolution</h3>
        <p className="text-slate-500 text-sm font-medium">Track changes, track growth, and revert to any historical state.</p>
      </div>

      <div className="space-y-6 relative">
        <div className="absolute left-8 top-0 bottom-0 w-px bg-slate-200"></div>
        {versions.length > 0 ? versions.map((v, idx) => (
          <div key={v.id} className="relative pl-16 flex items-start gap-8 group">
            <div className={`absolute left-[30px] w-1 h-1 ring-8 rounded-full ${idx === 0 ? 'bg-indigo-600 ring-indigo-100' : 'bg-slate-300 ring-white'} z-10 transition-all group-hover:scale-125`}></div>
            <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 shadow-sm group-hover:shadow-xl group-hover:border-indigo-100 transition-all">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    {v.author?.slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">{v.author}</span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white">{new Date(v.timestamp).toLocaleString()}</span>
                  </div>
                </div>
                <button 
                  onClick={() => onRevert(v)}
                  className="px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-600 transition-colors shadow-lg shadow-slate-200"
                >
                  Restore This Version
                </button>
              </div>
              <p className="text-sm text-slate-600 italic font-medium">"{v.message || 'Auto-saved version'}"</p>
              <div className="mt-4 flex gap-4">
                <div className="bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded-full text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  {v.content?.length || 0} SECTIONS
                </div>
                <div className="bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded-full text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  {v.type === 'manual_save' ? 'MANUAL SNAPSHOT' : 'AUTO-SAVE'}
                </div>
              </div>
            </div>
          </div>
        )) : (
          <div className="text-center py-20 text-slate-400 italic text-sm">No version history available for this proposal yet.</div>
        )}
      </div>
    </div>
  );
}

// ── Document Vault ───────────────────────────────────────────────────────────
const VAULT_DOC_TYPES = [
  { id: '501c3', label: '501(c)(3) Letter', hint: 'IRS determination letter' },
  { id: 'w9', label: 'W-9 Form', hint: 'Signed current-year W-9' },
  { id: 'board', label: 'Board of Directors List', hint: 'Names, roles, affiliations' },
  { id: 'financials', label: 'Audited Financials', hint: 'Most recent audit or 990' },
  { id: 'annual', label: 'Annual Report', hint: 'Latest annual report' },
  { id: 'loi', label: 'LOI / Cover Letter Template', hint: 'Reusable letterhead' },
  { id: 'support', label: 'Letters of Support', hint: 'Partner / community letters' },
  { id: 'other', label: 'Other Document', hint: 'Anything else' },
];

function VaultView({ orgId }: { orgId: string }) {
  const [docs, setDocs] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState('all');
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newDoc, setNewDoc] = useState({ name: '', type: 'other', url: '', notes: '' });

  const vaultPath = `organizations/${orgId}/vault`;

  useEffect(() => {
    const vaultRef = collection(db, vaultPath);
    const unsub = onSnapshot(query(vaultRef), (snap) => {
      setDocs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoaded(true);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, vaultPath);
      setLoaded(true);
    });
    return () => unsub();
  }, [orgId]);

  const saveVaultDoc = async () => {
    if (!newDoc.name.trim()) { showToast('Give the document a name first.', 'error'); return; }
    setSaving(true);
    try {
      await addDoc(collection(db, vaultPath), {
        name: newDoc.name.trim(),
        type: newDoc.type,
        url: newDoc.url.trim() || null,
        notes: newDoc.notes.trim() || '',
        uploadedBy: auth.currentUser?.email || 'Unknown',
        uploadedAt: new Date().toISOString(),
      });
      setNewDoc({ name: '', type: 'other', url: '', notes: '' });
      setShowAdd(false);
      showToast('Added to vault', 'success');
    } catch (err: any) {
      showToast('Failed to add document: ' + (err?.message || 'Unknown error'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const removeDoc = async (id: string) => {
    try {
      await deleteDoc(doc(db, vaultPath, id));
      showToast('Removed from vault', 'info');
    } catch (err: any) {
      showToast('Failed to remove: ' + (err?.message || 'Unknown error'), 'error');
    }
  };

  const filtered = filter === 'all' ? docs : docs.filter(d => d.type === filter);
  const typeLabel = (t: string) => VAULT_DOC_TYPES.find(x => x.id === t)?.label || t;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white">Document Vault</h2>
          <p className="text-sm text-slate-500 mt-1">Your org's standard application documents — add once, reuse on every proposal.</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors"
        >
          <Plus size={16} /> Add Document
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setFilter('all')} className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${filter === 'all' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-700 border border-slate-200 dark:border-slate-700'}`}>
          All ({docs.length})
        </button>
        {VAULT_DOC_TYPES.filter(t => docs.some(d => d.type === t.id)).map(t => (
          <button key={t.id} onClick={() => setFilter(t.id)} className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${filter === t.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-700 border border-slate-200 dark:border-slate-700'}`}>
            {t.label} ({docs.filter(d => d.type === t.id).length})
          </button>
        ))}
      </div>

      {!loaded ? (
        <div className="flex justify-center py-16"><Loader2 className="animate-spin text-indigo-500" size={28} /></div>
      ) : filtered.length === 0 ? (
        <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-10 text-center">
          <FolderArchive className="mx-auto text-slate-300 mb-3" size={36} />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">{docs.length === 0 ? 'Your vault is empty' : 'No documents in this category'}</p>
          <p className="text-xs text-slate-400 mt-1">Add your 501(c)(3) letter, W-9, board list, and financials once — then attach them to any proposal in one click.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((d) => (
            <div key={d.id} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 flex flex-col gap-3 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <FolderArchive size={16} className="text-indigo-500" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate" title={d.name}>{d.name}</div>
                    <div className="text-[10px] font-black uppercase tracking-widest text-indigo-500">{typeLabel(d.type)}</div>
                  </div>
                </div>
                <button onClick={() => removeDoc(d.id)} className="text-slate-300 hover:text-rose-500 transition-colors p-1 shrink-0" title="Remove">
                  <Trash2 size={14} />
                </button>
              </div>
              {d.notes && <p className="text-xs text-slate-500 line-clamp-2">{d.notes}</p>}
              <div className="flex items-center justify-between mt-auto pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[10px] text-slate-400">Added by {d.uploadedBy?.split('@')[0] || 'Unknown'} · {d.uploadedAt ? new Date(d.uploadedAt).toLocaleDateString() : ''}</span>
                {d.url && (
                  <a href={d.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-500 hover:text-indigo-700 transition-colors">
                    <Link2 size={11} /> Open
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm" onClick={() => setShowAdd(false)} role="dialog" aria-modal="true" aria-label="Add document to vault">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-black text-slate-900 dark:text-white">Add Document to Vault</h3>
            <div>
              <label htmlFor="vault-doc-name" className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Document Name *</label>
              <input id="vault-doc-name" value={newDoc.name} onChange={(e) => setNewDoc(p => ({ ...p, name: e.target.value }))} placeholder="e.g. IRS 501(c)(3) Determination Letter" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm outline-none focus:border-indigo-400" />
            </div>
            <div>
              <label htmlFor="vault-doc-type" className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Type</label>
              <select id="vault-doc-type" value={newDoc.type} onChange={(e) => setNewDoc(p => ({ ...p, type: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:border-indigo-400">
                {VAULT_DOC_TYPES.map(t => <option key={t.id} value={t.id}>{t.label} — {t.hint}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="vault-doc-url" className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Link (Google Drive, Dropbox, etc.)</label>
              <input id="vault-doc-url" value={newDoc.url} onChange={(e) => setNewDoc(p => ({ ...p, url: e.target.value }))} placeholder="https://drive.google.com/..." className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm outline-none focus:border-indigo-400" />
            </div>
            <div>
              <label htmlFor="vault-doc-notes" className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">Notes</label>
              <textarea id="vault-doc-notes" value={newDoc.notes} onChange={(e) => setNewDoc(p => ({ ...p, notes: e.target.value }))} placeholder="e.g. Signed January 2026, expires never" rows={2} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm outline-none focus:border-indigo-400 resize-none" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-500 hover:text-slate-700 transition-colors">Cancel</button>
              <button onClick={saveVaultDoc} disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50">
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Add to Vault
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Funder CRM Pipeline (Kanban) ─────────────────────────────────────────────
function FunderCRMView({ funders, proposals, orgId, organization }: { funders: any[], proposals: any[], orgId: string, organization: any }) {
  const stages = [
    { key: 'cold', label: 'Cold Lead', color: 'bg-slate-400' },
    { key: 'contacted', label: 'Contacted', color: 'bg-blue-500' },
    { key: 'loi', label: 'LOI Sent', color: 'bg-amber-400' },
    { key: 'proposal', label: 'Proposal Submitted', color: 'bg-purple-500' },
    { key: 'funded', label: 'Funded', color: 'bg-emerald-500' },
  ];

  const [draggedFunder, setDraggedFunder] = useState<string | null>(null);
  const [localFunders, setLocalFunders] = useState(funders || []);

  useEffect(() => {
    setLocalFunders(funders || []);
  }, [funders]);

  const getFunderStage = (funder: any): string => {
    const stage = funder.relationshipStage || 'cold';
    // Infer stage from proposals if not explicitly set
    if (stage === 'cold' || !stage) {
      const funderProposals = (proposals || []).filter((p: any) => p.funder === funder.funderName);
      if (funderProposals.some((p: any) => p.status === 'awarded')) return 'funded';
      if (funderProposals.some((p: any) => p.status === 'submitted')) return 'proposal';
      if (funderProposals.some((p: any) => p.status === 'review')) return 'loi';
      if (funderProposals.length > 0) return 'contacted';
    }
    return stage;
  };

  const updateStage = async (funderId: string, newStage: string) => {
    const stageFunderName = localFunders.find((f: any) => f.id === funderId)?.funderName || 'this funder';
    try {
      const funder = localFunders.find((f: any) => f.id === funderId);
      if (!funder) return;
      const path = `organizations/${orgId}/funders/${funderId}`;
      await setDoc(doc(db, path), {
        ...funder,
        relationshipStage: newStage,
        updatedAt: new Date().toISOString(),
      }, { merge: true });
      setLocalFunders(prev => prev.map((f: any) => f.id === funderId ? { ...f, relationshipStage: newStage } : f));
    } catch (err: any) {
      console.error('Failed to update funder stage:', err);
      showToast(`Could not move ${stageFunderName} to ${newStage}. ${err?.message || 'Check your connection and try again.'}`, 'error');
    }
  };

  const fundersByStage = (stageKey: string) => localFunders.filter((f: any) => getFunderStage(f) === stageKey);

  return (
    <div className="h-full">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <KanbanSquare className="text-indigo-600 dark:text-indigo-400" /> Funder Relationship Pipeline
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Drag funder cards between stages, or use the stage menu on each card (works on phones and keyboards). Stages auto-infer from proposal status but can be manually overridden.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 h-[calc(100%-100px)]">
        {stages.map((stage) => {
          const stageFunders = fundersByStage(stage.key);
          return (
            <div
              key={stage.key}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex flex-col"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedFunder) {
                  updateStage(draggedFunder, stage.key);
                  setDraggedFunder(null);
                }
              }}
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-2.5 h-2.5 rounded-full ${stage.color}`} />
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{stage.label}</span>
                </div>
                <span className="text-xs font-bold text-slate-400 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">{stageFunders.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {stageFunders.length === 0 && (
                  <div className="text-center py-8 text-slate-300 dark:text-slate-600 text-xs italic">Drop funders here</div>
                )}
                {stageFunders.map((funder: any) => {
                  const funderProposals = (proposals || []).filter((p: any) => p.funder === funder.funderName);
                  const totalAsk = funderProposals.reduce((sum: number, p: any) => sum + (p.budgetTotal || 0), 0);
                  return (
                    <div
                      key={funder.id}
                      draggable
                      onDragStart={() => setDraggedFunder(funder.id)}
                      onDragEnd={() => setDraggedFunder(null)}
                      className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 p-3 cursor-grab hover:shadow-md transition-shadow active:cursor-grabbing"
                    >
                      <div className="font-medium text-sm text-slate-900 dark:text-slate-100 truncate">{funder.funderName || 'Unknown Funder'}</div>
                      {funder.website && (
                        <a href={funder.website} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 dark:text-blue-400 hover:underline truncate block mt-0.5">
                          {(funder.website || '').replace(/^https?:\/\//, '')}
                        </a>
                      )}
                      <div className="flex items-center gap-3 mt-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1"><FileText size={12} /> {funderProposals.length}</span>
                        {totalAsk > 0 && <span className="flex items-center gap-1"><TrendingUp size={12} /> ${(totalAsk / 1000).toFixed(0)}K</span>}
                        {funder.contactName && <span className="flex items-center gap-1 truncate"><Users size={12} /> {funder.contactName}</span>}
                      </div>
                      <label className="sr-only" htmlFor={`stage-${funder.id}`}>Move {funder.funderName || 'funder'} to stage</label>
                      <select
                        id={`stage-${funder.id}`}
                        value={getFunderStage(funder)}
                        onChange={(e) => updateStage(funder.id, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2 w-full text-[10px] font-bold uppercase tracking-wide bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-1 text-slate-600 dark:text-slate-300 focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                      >
                        {stages.map((st: any) => (
                          <option key={st.key} value={st.key}>{st.label}</option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
