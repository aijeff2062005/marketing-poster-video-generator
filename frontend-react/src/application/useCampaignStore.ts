import { useCallback, useEffect, useState } from 'react';
import type { Platform } from '../domain/models';
import { analyzeSentiment, type SentimentKey } from '../domain/sentimentHelpers';
import { LEGACY_SEED } from './legacySeedData';

export type ContentType = 'article' | 'poster' | 'video' | 'email' | 'brochure' | 'leaflet';
export type ContentStatus = 'draft' | 'review' | 'approved' | 'exp';
export type IntegrationChannel = Platform | 'email' | 'gg' | 'sms';
export type CampaignKind = 'social' | 'ads' | 'cast' | 'lead';

export interface ContentBrief {
  topic: string;
  prog: string;
  aud: string;
  tone: string;
  msg: string;
  designNotes?: string;
}

export interface VideoSceneData {
  tx: string;
  vo: string;
  sh: string;
  d: number;
}

export interface PanelData {
  slot?: string;
  h: string;
  t: string;
}

export interface PosterData {
  tpl: string;
  size: string;
  title: string;
  sub: string;
  info: string;
  cta: string;
  img?: string;
}

export interface EmailData {
  sa: string;
  sb: string;
  pre: string;
  head: string;
  body: string;
  pts: string;
  cta: string;
  end: string;
  src: '' | 'html';
  html: string;
}

export interface ContentStructuredData {
  articleByCh?: Partial<Record<Platform, string>>;
  poster?: PosterData;
  video?: { ratio: '9:16' | '16:9'; scenes: VideoSceneData[] };
  email?: EmailData;
  panels?: PanelData[];
  aiView?: boolean;
  aiZoom?: number;
}

export interface MasterPlan {
  id: string;
  name: string;
  from: string;
  to: string;
  fromIso?: string;
  toIso?: string;
  goal?: string;
  status: 'active' | 'draft' | 'paused' | 'done';
  campaignsCount: number;
  leads: number;
  leadTarget: number;
  spentM: number;
  budgetM: number;
  owner: string;
}

export interface CampaignItem {
  id: string;
  planId: string;
  name: string;
  kind?: CampaignKind;
  desc?: string;
  topic: string;
  aud: string;
  from: string;
  to: string;
  target: number;
  budget?: number;
  on: boolean;
  owner: string;
  channels: Platform[];
}

export interface AdItem {
  id: string;
  campId: string;
  name: string;
  ch: Platform | 'gg';
  audId?: string;
  contentId?: string;
  budget: number; // VND/day
  spend: number;
  imp: number;
  clk: number;
  leads: number;
  maxCpl: number;
  autoStop: boolean;
  targetType?: 'sim' | 'area' | 'aud';
  area?: string;
  from: string;
  to: string;
  st: 'on' | 'pause' | 'auto' | 'review';
}

export interface CastItem {
  id: string;
  campId: string;
  audId: string;
  name: string;
  ch: 'email' | 'zalo' | 'sms';
  contentId?: string;
  at: string;
  st: 'scheduled' | 'sent' | 'review';
  sentCount?: number;
  failedCount?: number;
  openCount?: number;
  replyCount?: number;
  remoteBroadcastId?: string;
  subject?: string;
  subjectB?: string;
  text?: string;
  attachments?: Array<{ id?: string; name: string; size?: number }>;
}

export interface LeadPointItem {
  id: string;
  campId: string;
  name: string;
  type: 'landing' | 'qr' | 'web';
  schoolId?: string;
  schoolName?: string;
  views: number;
  leadsCount: number;
}

export interface AudienceMember {
  id: string;
  name: string;
  phone: string;
  email: string;
  group?: string;
  prog?: string;
  prov?: string;
  crmStage?: string;
  mkt?: boolean;
}

export interface AudienceRule {
  groups: string[];
  progs: string[];
  provs: string[];
  stages?: string[];
  actDays?: number;
}

export interface ContentItem {
  id: string;
  type: ContentType;
  title: string;
  campId: string;
  status: ContentStatus;
  by: string;
  at: string;
  created?: string;
  ver?: number;
  mode?: 'ai' | 'manual';
  exp?: string;
  tags: string[];
  aiLabeled: boolean;
  body: string;
  firstComment?: string;
  brief?: ContentBrief;
  data?: ContentStructuredData;
  contentId?: string;
  designId?: string;
  designPreviewUrl?: string;
  aiHtml?: string;
  posterId?: string;
  posterUrl?: string;
  videoJobId?: string;
  videoUrl?: string;
  articleByCh?: Partial<Record<Platform, string>>;
}

export interface AudienceItem {
  id: string;
  name: string;
  source: 'Smart CRM' | 'Nhập ngoài';
  desc: string;
  total: number;
  emailOk: number;
  zaloOk: number;
  smsOk: number;
  members?: AudienceMember[];
  rule?: AudienceRule;
}

export interface LeadSocialAccount {
  ch: Platform;
  n: string;
  by: string;
  postTitle?: string;
}

export interface LeadFeedbackItem {
  t: string;
  ch?: string;
  at: string;
  via: string;
  s: SentimentKey;
  w?: string[];
  ed?: boolean;
}

export interface LeadItem {
  id: string;
  name: string;
  phone: string;
  email: string;
  src: string;
  fromCh?: string;
  fromTitle?: string;
  prog: string;
  campId: string;
  sentiment: SentimentKey;
  score: number;
  crm: boolean;
  stage: string;
  at?: string;
  prov?: string;
  consent?: boolean;
  mkt?: boolean;
  soc?: LeadSocialAccount[];
  fb?: LeadFeedbackItem[];
}

export interface LocalPostItem {
  id: string;
  contentId?: string;
  title: string;
  campId: string;
  ch: Platform;
  at: string; // YYYY-MM-DDTHH:mm
  status: 'scheduled' | 'published' | 'failed' | 'held';
  publicUrl?: string;
  error?: string;
  metrics?: { v: number; l: number; s: number; c: number; k: number };
}

export interface LocalLogItem {
  id: string;
  at: string;
  t: string;
}

export interface LocalCommentItem {
  id: string;
  postId?: string;
  postTitle: string;
  ch: Platform;
  campId: string;
  who: string;
  text: string;
  at: string;
  st: 'new' | 'done' | 'skip';
}

export interface LocalAccountItem {
  id: string;
  ch: IntegrationChannel;
  name: string;
  handle: string;
  on: boolean;
  def?: boolean;
}

interface PersistedStore {
  v: number;
  plans: MasterPlan[];
  camps: CampaignItem[];
  contents: ContentItem[];
  audiences: AudienceItem[];
  leads: LeadItem[];
  localPosts?: LocalPostItem[];
  localLogs?: LocalLogItem[];
  localComments?: LocalCommentItem[];
  localAccounts?: LocalAccountItem[];
  ads?: AdItem[];
  casts?: CastItem[];
  leadPoints?: LeadPointItem[];
}

const STORAGE_KEY = 'gdu_campaign_react_store_v1';
const STORAGE_VERSION = 3;

export function formatStamp(date = new Date()): string {
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p2(date.getMonth() + 1)}-${p2(date.getDate())} ${p2(date.getHours())}:${p2(date.getMinutes())}:${p2(date.getSeconds())}`;
}

export function todayIsoDay(date = new Date()): string {
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p2(date.getMonth() + 1)}-${p2(date.getDate())}`;
}

export function addDaysIso(isoDay: string, delta: number): string {
  const d = new Date(`${isoDay}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return todayIsoDay(d);
}

export function isExpired(c: ContentItem, nowDay = todayIsoDay()): boolean {
  return Boolean(c.exp && nowDay > c.exp);
}

export function isExpiringSoon(c: ContentItem, nowDay = todayIsoDay()): boolean {
  if (!c.exp || isExpired(c, nowDay)) return false;
  const target = new Date(`${c.exp}T00:00:00`).getTime();
  const base = new Date(`${nowDay}T00:00:00`).getTime();
  const diffDays = (target - base) / 86400000;
  return diffDays >= 0 && diffDays <= 7;
}

export function effectiveStatus(c: ContentItem, nowDay = todayIsoDay()): ContentStatus {
  return isExpired(c, nowDay) ? 'exp' : c.status;
}

export function formatDisplayDate(isoDate?: string): string {
  if (!isoDate) return '';
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : isoDate;
}

export function formatDisplayTimestamp(ts?: string): string {
  if (!ts) return '';
  const m = ts.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2})(:\d{2})?/);
  if (!m) return ts;
  return `${m[3]}/${m[2]}/${m[1]} ${m[4]}${m[5] || ''}`;
}

const INITIAL_PLANS: MasterPlan[] = LEGACY_SEED.plans;
const INITIAL_CAMPS: CampaignItem[] = LEGACY_SEED.camps;
const INITIAL_CONTENTS: ContentItem[] = LEGACY_SEED.contents;
const INITIAL_ADS: AdItem[] = LEGACY_SEED.ads;
const INITIAL_CASTS: CastItem[] = LEGACY_SEED.casts;
const INITIAL_LEAD_POINTS: LeadPointItem[] = LEGACY_SEED.leadPoints;
const INITIAL_AUDIENCES: AudienceItem[] = LEGACY_SEED.audiences;
const INITIAL_LEADS: LeadItem[] = LEGACY_SEED.leads;
const buildInitialLocalPosts = (): LocalPostItem[] => LEGACY_SEED.localPosts;
const INITIAL_LOCAL_COMMENTS: LocalCommentItem[] = LEGACY_SEED.localComments;
const INITIAL_LOCAL_ACCOUNTS: LocalAccountItem[] = LEGACY_SEED.localAccounts;

function normalizeContentItem(item: ContentItem): ContentItem {
  return {
    ...item,
    created: item.created || item.at,
    ver: item.ver ?? 1,
    mode: item.mode || (item.contentId || item.designId || item.posterUrl || item.videoUrl ? 'ai' : 'manual'),
    tags: Array.isArray(item.tags) ? item.tags : [],
  };
}

function loadStore(): Partial<PersistedStore> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<PersistedStore>;
    if (parsed && parsed.v === STORAGE_VERSION) {
      return {
        ...parsed,
        contents: Array.isArray(parsed.contents) ? parsed.contents.map(normalizeContentItem) : [],
      };
    }
  } catch {
    // Ignore storage read errors and fall back to defaults.
  }
  return {};
}

function saveStore(state: Omit<PersistedStore, 'v'>): void {
  const payload: PersistedStore = {
    v: STORAGE_VERSION,
    ...state,
    contents: state.contents.map((item) => {
      const next: ContentItem = item.aiHtml ? { ...item, aiHtml: undefined } : item;
      if (next.data?.poster?.img && next.data.poster.img.length > 400_000) {
        return {
          ...next,
          data: {
            ...next.data,
            poster: { ...next.data.poster, img: undefined },
          },
        };
      }
      return next;
    }),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore QuotaExceededError or private-mode restrictions.
  }
}

export function useCampaignStore() {
  const initial = loadStore();
  const [plans, setPlans] = useState<MasterPlan[]>(() => initial.plans || INITIAL_PLANS);
  const [camps, setCamps] = useState<CampaignItem[]>(() => initial.camps || INITIAL_CAMPS);
  const [contents, setContents] = useState<ContentItem[]>(() => initial.contents ?? INITIAL_CONTENTS);
  const [audiences, setAudiences] = useState<AudienceItem[]>(() => {
    const stored = initial.audiences || INITIAL_AUDIENCES;
    return stored.map((a) => {
      const seed = INITIAL_AUDIENCES.find((s) => s.id === a.id);
      if (!seed || a.source !== 'Smart CRM') return a;
      const needsRule = !a.rule?.stages;
      const needsMembers =
        Boolean(a.members?.length) &&
        a.members!.some((m) => m.group === undefined || m.crmStage === undefined || m.mkt === undefined);
      if (!needsRule && !needsMembers) return a;
      const seedMemberById = new Map((seed.members || []).map((m) => [m.id, m]));
      return {
        ...a,
        rule: needsRule && seed.rule
          ? {
              ...a.rule,
              groups: a.rule?.groups || seed.rule.groups,
              progs: a.rule?.progs || seed.rule.progs,
              provs: a.rule?.provs || seed.rule.provs,
              stages: a.rule?.stages || seed.rule.stages,
              actDays: a.rule?.actDays ?? seed.rule.actDays,
            }
          : a.rule,
        members: needsMembers
          ? (a.members || []).map((m) => {
              const sm = seedMemberById.get(m.id);
              if (!sm) return m;
              return {
                ...m,
                group: m.group ?? sm.group,
                prog: m.prog ?? sm.prog,
                prov: m.prov ?? sm.prov,
                crmStage: m.crmStage ?? sm.crmStage,
                mkt: m.mkt ?? sm.mkt,
              };
            })
          : a.members,
      };
    });
  });
  const [leads, setLeads] = useState<LeadItem[]>(() => initial.leads || INITIAL_LEADS);
  const [localPosts, setLocalPosts] = useState<LocalPostItem[]>(
    () => (initial.localPosts && initial.localPosts.length >= 0 ? initial.localPosts : buildInitialLocalPosts()),
  );
  const [localLogs, setLocalLogs] = useState<LocalLogItem[]>(() => initial.localLogs || []);
  const [localComments, setLocalComments] = useState<LocalCommentItem[]>(
    () => (initial.localComments ? initial.localComments : INITIAL_LOCAL_COMMENTS),
  );
  const [localAccounts, setLocalAccounts] = useState<LocalAccountItem[]>(
    () => (initial.localAccounts && initial.localAccounts.length > 0 ? initial.localAccounts : INITIAL_LOCAL_ACCOUNTS),
  );
  const [ads, setAds] = useState<AdItem[]>(() => {
    const stored = initial.ads ? initial.ads : INITIAL_ADS;
    return stored.map((a) => {
      if (a.audId !== undefined) return a;
      const seed = INITIAL_ADS.find((s) => s.id === a.id);
      return seed?.audId ? { ...a, audId: seed.audId } : a;
    });
  });
  const [casts, setCasts] = useState<CastItem[]>(() => (initial.casts ? initial.casts : INITIAL_CASTS));
  const [leadPoints, setLeadPoints] = useState<LeadPointItem[]>(
    () => (initial.leadPoints ? initial.leadPoints : INITIAL_LEAD_POINTS),
  );

  useEffect(() => {
    saveStore({
      plans,
      camps,
      contents,
      audiences,
      leads,
      localPosts,
      localLogs,
      localComments,
      localAccounts,
      ads,
      casts,
      leadPoints,
    });
  }, [plans, camps, contents, audiences, leads, localPosts, localLogs, localComments, localAccounts, ads, casts, leadPoints]);

  const addContent = useCallback((item: Omit<ContentItem, 'id' | 'at'>): ContentItem => {
    const stamp = formatStamp();
    const created: ContentItem = normalizeContentItem({
      ...item,
      id: `n_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      at: stamp,
      created: item.created || stamp,
    });
    setContents((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateContent = useCallback((id: string, patch: Partial<ContentItem>): ContentItem | null => {
    let updated: ContentItem | null = null;
    const stamp = formatStamp();
    setContents((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        updated = normalizeContentItem({
          ...c,
          ...patch,
          id: c.id,
          created: c.created || c.at,
          at: stamp,
        });
        return updated;
      }),
    );
    return updated;
  }, []);

  const duplicateContent = useCallback(
    (id: string, opts: { title: string; campId: string; exp?: string }): ContentItem | null => {
      const src = contents.find((c) => c.id === id);
      if (!src) return null;
      const stamp = formatStamp();
      const clone: ContentItem = normalizeContentItem({
        ...JSON.parse(JSON.stringify(src)),
        id: `n_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        title: opts.title.trim() || `${src.title} (bản sao)`,
        campId: opts.campId || src.campId,
        exp: opts.exp ?? '',
        status: 'draft',
        ver: 1,
        by: 'Bạn',
        at: stamp,
        created: stamp,
      });
      setContents((prev) => [clone, ...prev]);
      return clone;
    },
    [contents],
  );

  const updateContentTags = useCallback((id: string, tags: string[]) => {
    setContents((prev) => prev.map((c) => (c.id === id ? { ...c, tags } : c)));
  }, []);

  const updateContentStatus = useCallback((id: string, status: ContentStatus) => {
    const stamp = formatStamp();
    setContents((prev) => prev.map((c) => (c.id === id ? { ...c, status, at: stamp } : c)));
  }, []);

  const deleteContent = useCallback((id: string) => {
    setContents((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const toggleCampaign = useCallback((id: string) => {
    setCamps((prev) => prev.map((c) => (c.id === id ? { ...c, on: !c.on } : c)));
  }, []);

  const addCampaign = useCallback((c: Omit<CampaignItem, 'id'>) => {
    setCamps((prev) => [{ ...c, id: `c_${Date.now()}` }, ...prev]);
  }, []);

  const addLead = useCallback((lead: Omit<LeadItem, 'id'>) => {
    const created: LeadItem = {
      ...lead,
      id: `L${Date.now().toString().slice(-5)}`,
      at: lead.at || new Date().toISOString().slice(0, 16),
    };
    setLeads((prev) => [created, ...prev]);
    return created;
  }, []);

  const pushLeadToCrm = useCallback((id: string) => {
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, crm: true, stage: 'Đã liên hệ' } : l)));
  }, []);

  const mergeDuplicateLead = useCallback((id: string) => {
    setLeads((prev) => {
      const target = prev.find((l) => l.id === id);
      if (!target || !target.phone.trim()) return prev;
      const normPhone = target.phone.replace(/\D/g, '');
      const dup = prev.find((l) => l.id !== id && l.phone.replace(/\D/g, '') === normPhone);
      if (!dup) return prev;
      const mergedSoc = [...(target.soc || [])];
      for (const s of dup.soc || []) {
        if (!mergedSoc.some((x) => x.ch === s.ch && x.n === s.n)) mergedSoc.push(s);
      }
      const mergedFb = [...(target.fb || []), ...(dup.fb || [])].sort((a, b) => b.at.localeCompare(a.at));
      const merged: LeadItem = {
        ...target,
        score: Math.max(target.score, dup.score),
        consent: Boolean(target.consent || dup.consent),
        mkt: Boolean(target.mkt || dup.mkt),
        soc: mergedSoc,
        fb: mergedFb,
        sentiment: mergedFb[0]?.s || target.sentiment,
        crm: Boolean(target.phone && (target.consent || dup.consent)),
      };
      return prev.filter((l) => l.id !== dup.id).map((l) => (l.id === target.id ? merged : l));
    });
  }, []);

  const addLeadFeedback = useCallback((leadId: string, text: string, via: string) => {
    const sent = analyzeSentiment(text);
    const ch = via === 'Zalo' ? 'zalo' : via === 'Email' ? 'email' : '';
    const item: LeadFeedbackItem = {
      t: text.trim(),
      ch: ch || undefined,
      at: new Date().toISOString().slice(0, 16),
      via,
      s: sent.s,
      w: sent.w,
    };
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? { ...l, sentiment: sent.s, fb: [item, ...(l.fb || [])] }
          : l,
      ),
    );
    return sent.s;
  }, []);

  const updateLeadFeedbackSentiment = useCallback((leadId: string, fbIndex: number, sentiment: SentimentKey) => {
    setLeads((prev) =>
      prev.map((l) => {
        if (l.id !== leadId) return l;
        const nextFb = (l.fb || []).map((f, idx) => (idx === fbIndex ? { ...f, s: sentiment, ed: true } : f));
        return {
          ...l,
          sentiment: nextFb[0]?.s || l.sentiment,
          fb: nextFb,
        };
      }),
    );
  }, []);

  const rescheduleLocalPost = useCallback((id: string, nextAt: string) => {
    setLocalPosts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, at: nextAt, status: p.status === 'failed' ? 'scheduled' : p.status, error: undefined } : p)),
    );
  }, []);

  const publishLocalPostNow = useCallback((id: string) => {
    const now = new Date().toISOString().slice(0, 16);
    setLocalPosts((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        setLocalLogs((logs) => [
          { id: `lg_${Date.now()}`, at: now, t: `Đã đăng “${target.title}” lên ${target.ch.toUpperCase()}` },
          ...logs,
        ]);
      }
      return prev.map((p) =>
        p.id === id
          ? {
              ...p,
              status: 'published',
              at: now,
              publicUrl: p.publicUrl || `https://giadinh.edu.vn/post/${p.id}`,
              metrics: p.metrics || { v: 1850, l: 96, s: 18, c: 9, k: 22 },
              error: undefined,
            }
          : p,
      );
    });
  }, []);

  const removeLocalPost = useCallback((id: string) => {
    setLocalPosts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const tickNextScheduled = useCallback((): string => {
    const scheduled = localPosts
      .filter((p) => p.status === 'scheduled')
      .sort((a, b) => a.at.localeCompare(b.at));
    if (scheduled.length === 0) {
      return 'Không còn bài nào đang chờ trong lịch đăng.';
    }
    const next = scheduled[0];
    setLocalPosts((prev) =>
      prev.map((p) =>
        p.id === next.id
          ? {
              ...p,
              status: 'published',
              publicUrl: `https://giadinh.edu.vn/post/${p.id}`,
              metrics: p.metrics || { v: 2420, l: 138, s: 24, c: 15, k: 31 },
            }
          : p,
      ),
    );
    setLocalLogs((prev) => [
      { id: `lg_${Date.now()}`, at: next.at, t: `Tự động đăng “${next.title}” (${next.ch.toUpperCase()})` },
      ...prev,
    ]);
    return `Đã đăng tự động: “${next.title}” (${next.ch.toUpperCase()})`;
  }, [localPosts]);

  const replyLocalComment = useCallback((id: string) => {
    setLocalComments((prev) => prev.map((c) => (c.id === id ? { ...c, st: 'done' } : c)));
  }, []);

  const skipLocalComment = useCallback((id: string) => {
    setLocalComments((prev) => prev.map((c) => (c.id === id ? { ...c, st: 'skip' } : c)));
  }, []);

  const convertCommentToLead = useCallback(
    (id: string) => {
      const target = localComments.find((c) => c.id === id);
      if (!target) return;
      setLocalComments((prev) => prev.map((c) => (c.id === id ? { ...c, st: 'done' } : c)));
      const sent = analyzeSentiment(target.text);
      const created: LeadItem = {
        id: `L${Date.now().toString().slice(-5)}`,
        name: target.who,
        phone: '',
        email: '',
        src: 'Bình luận',
        prog: 'Công nghệ thông tin',
        campId: target.campId || camps[0]?.id || 'c1',
        sentiment: sent.s,
        score: 60,
        crm: false,
        stage: 'Mới',
        at: new Date().toISOString().slice(0, 16),
        consent: false,
        mkt: false,
        soc: [{ ch: target.ch, n: target.who, by: 'Đã bình luận', postTitle: target.postTitle }],
        fb: [{ t: target.text, ch: target.ch, at: target.at, via: 'Bình luận', s: sent.s, w: sent.w }],
      };
      setLeads((prev) => [created, ...prev]);
    },
    [localComments, camps],
  );

  const toggleLocalAccount = useCallback((id: string) => {
    setLocalAccounts((prev) => prev.map((a) => (a.id === id ? { ...a, on: !a.on } : a)));
  }, []);

  const setDefaultLocalAccount = useCallback((id: string) => {
    setLocalAccounts((prev) => {
      const target = prev.find((a) => a.id === id);
      if (!target) return prev;
      return prev.map((a) => (a.ch === target.ch ? { ...a, def: a.id === id } : a));
    });
  }, []);

  const addLocalAccount = useCallback(
    (input: { ch: IntegrationChannel; name: string; handle: string; setDefault: boolean }) => {
      const id = `ac_${Date.now()}`;
      setLocalAccounts((prev) => {
        const nextList = input.setDefault
          ? prev.map((a) => (a.ch === input.ch ? { ...a, def: false } : a))
          : prev;
        return [
          ...nextList,
          { id, ch: input.ch, name: input.name.trim(), handle: input.handle.trim(), on: true, def: input.setDefault || !prev.some((a) => a.ch === input.ch && a.on) },
        ];
      });
    },
    [],
  );

  const removeLocalAccount = useCallback((id: string) => {
    setLocalAccounts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const addAudience = useCallback((a: Omit<AudienceItem, 'id'>) => {
    setAudiences((prev) => [{ ...a, id: `a_${Date.now()}` }, ...prev]);
  }, []);

  const updateAudience = useCallback((id: string, patch: Partial<AudienceItem>) => {
    setAudiences((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch, id: a.id } : a)));
  }, []);

  const duplicateAudience = useCallback(
    (id: string) => {
      const src = audiences.find((a) => a.id === id);
      if (!src) return;
      const clone: AudienceItem = {
        ...JSON.parse(JSON.stringify(src)),
        id: `a_${Date.now()}`,
        name: `${src.name} (bản sao)`,
      };
      setAudiences((prev) => [clone, ...prev]);
    },
    [audiences],
  );

  const deleteAudience = useCallback((id: string) => {
    setAudiences((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const addAudienceMember = useCallback(
    (audId: string, member: Omit<AudienceMember, 'id'>) => {
      const m: AudienceMember = { ...member, id: `m_${Date.now()}_${Math.floor(Math.random() * 100)}` };
      setAudiences((prev) =>
        prev.map((a) => {
          if (a.id !== audId) return a;
          const members = [m, ...(a.members || [])];
          return { ...a, members, total: Math.max(a.total + 1, members.length) };
        }),
      );
    },
    [],
  );

  const removeAudienceMember = useCallback((audId: string, memberId: string) => {
    setAudiences((prev) =>
      prev.map((a) => {
        if (a.id !== audId) return a;
        const members = (a.members || []).filter((m) => m.id !== memberId);
        return { ...a, members, total: Math.max(0, a.total - 1) };
      }),
    );
  }, []);

  const addPlan = useCallback((p: Omit<MasterPlan, 'id'>): MasterPlan => {
    const created: MasterPlan = { ...p, id: `mp_${Date.now()}` };
    setPlans((prev) => [created, ...prev]);
    return created;
  }, []);

  const updatePlan = useCallback((id: string, patch: Partial<MasterPlan>) => {
    setPlans((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch, id: p.id } : p)));
  }, []);

  const deletePlan = useCallback((id: string) => {
    setPlans((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const updateCampaign = useCallback((id: string, patch: Partial<CampaignItem>) => {
    setCamps((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch, id: c.id } : c)));
  }, []);

  const deleteCampaign = useCallback((id: string) => {
    setCamps((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const addLocalPost = useCallback((post: Omit<LocalPostItem, 'id'>) => {
    const created: LocalPostItem = { ...post, id: `lp_${Date.now()}_${Math.floor(Math.random() * 100)}` };
    setLocalPosts((prev) => [created, ...prev]);
    return created;
  }, []);

  const addAd = useCallback((ad: Omit<AdItem, 'id'>) => {
    const created: AdItem = { ...ad, id: `ad_${Date.now()}` };
    setAds((prev) => [created, ...prev]);
    return created;
  }, []);

  const toggleAd = useCallback((id: string) => {
    setAds((prev) =>
      prev.map((a) => (a.id === id ? { ...a, st: a.st === 'on' ? 'pause' : 'on' } : a)),
    );
  }, []);

  const addCast = useCallback((cast: Omit<CastItem, 'id'>) => {
    const created: CastItem = { ...cast, id: `cs_${Date.now()}` };
    setCasts((prev) => [created, ...prev]);
    return created;
  }, []);

  const sendCastNow = useCallback(
    (
      id: string,
      stats?: { sentCount?: number; failedCount?: number; openCount?: number; replyCount?: number },
    ) => {
      setCasts((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                st: 'sent',
                sentCount: stats?.sentCount ?? c.sentCount ?? 320,
                failedCount: stats?.failedCount ?? c.failedCount ?? 0,
                openCount: stats?.openCount ?? c.openCount ?? 118,
                replyCount: stats?.replyCount ?? c.replyCount ?? 14,
              }
            : c,
        ),
      );
    },
    [],
  );

  const updateCast = useCallback((id: string, patch: Partial<CastItem>) => {
    setCasts((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch, id: c.id } : c)));
  }, []);

  const deleteCast = useCallback((id: string) => {
    setCasts((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const addLeadPoints = useCallback((items: Array<Omit<LeadPointItem, 'id'>>) => {
    const created: LeadPointItem[] = items.map((it, idx) => ({
      ...it,
      id: `pt_${Date.now()}_${idx}`,
    }));
    setLeadPoints((prev) => [...created, ...prev]);
    return created;
  }, []);

  const incrementLeadPoint = useCallback((ptId: string) => {
    setLeadPoints((prev) =>
      prev.map((pt) =>
        pt.id === ptId ? { ...pt, views: pt.views + 1, leadsCount: pt.leadsCount + 1 } : pt,
      ),
    );
  }, []);

  const importLeadsCsv = useCallback(
    (text: string, campId: string): { ok: number; dup: number; bad: number } => {
      let ok = 0;
      let dup = 0;
      let bad = 0;
      const existingPhones = new Set(leads.map((l) => l.phone.replace(/\D/g, '')).filter(Boolean));
      const newLeads: LeadItem[] = [];
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      lines.forEach((line, idx) => {
        const cols = line.split(/[,;\t]/).map((x) => x.trim().replace(/^"|"$/g, ''));
        const digits = (cols[1] || '').replace(/\D/g, '');
        if (idx === 0 && !digits) return;
        if (!cols[0] || !/^0\d{9}$/.test(digits)) {
          bad += 1;
          return;
        }
        if (existingPhones.has(digits)) {
          dup += 1;
          return;
        }
        existingPhones.add(digits);
        const formatted = digits.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
        const email = cols.find((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) || '';
        newLeads.push({
          id: `L${Date.now().toString().slice(-4)}${idx}`,
          name: cols[0],
          phone: formatted,
          email,
          src: 'Nhập file',
          prog: cols[2] && !cols[2].includes('@') ? cols[2] : 'Chưa chọn ngành',
          campId,
          sentiment: 'neu',
          score: 50,
          crm: true,
          stage: 'Mới',
          at: new Date().toISOString().slice(0, 16),
          consent: true,
          mkt: false,
          soc: [],
          fb: [],
        });
        ok += 1;
      });
      if (newLeads.length > 0) setLeads((prev) => [...newLeads, ...prev]);
      return { ok, dup, bad };
    },
    [leads],
  );

  const resetStore = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setPlans(INITIAL_PLANS);
    setCamps(INITIAL_CAMPS);
    setContents(INITIAL_CONTENTS);
    setAudiences(INITIAL_AUDIENCES);
    setLeads(INITIAL_LEADS);
    setLocalPosts(buildInitialLocalPosts());
    setLocalLogs([]);
    setLocalComments(INITIAL_LOCAL_COMMENTS);
    setLocalAccounts(INITIAL_LOCAL_ACCOUNTS);
    setAds(INITIAL_ADS);
    setCasts(INITIAL_CASTS);
    setLeadPoints(INITIAL_LEAD_POINTS);
  }, []);

  const clearMockData = useCallback(() => {
    setContents([]);
    setLocalPosts([]);
    setLocalLogs([]);
    setLocalComments([]);
  }, []);

  return {
    plans,
    camps,
    contents,
    audiences,
    leads,
    localPosts,
    localLogs,
    localComments,
    localAccounts,
    ads,
    casts,
    leadPoints,
    addContent,
    updateContent,
    duplicateContent,
    updateContentTags,
    updateContentStatus,
    deleteContent,
    toggleCampaign,
    addCampaign,
    updateCampaign,
    deleteCampaign,
    addLead,
    pushLeadToCrm,
    mergeDuplicateLead,
    addLeadFeedback,
    updateLeadFeedbackSentiment,
    rescheduleLocalPost,
    publishLocalPostNow,
    removeLocalPost,
    addLocalPost,
    tickNextScheduled,
    replyLocalComment,
    skipLocalComment,
    convertCommentToLead,
    toggleLocalAccount,
    setDefaultLocalAccount,
    addLocalAccount,
    removeLocalAccount,
    addAd,
    toggleAd,
    addCast,
    sendCastNow,
    updateCast,
    deleteCast,
    addLeadPoints,
    incrementLeadPoint,
    importLeadsCsv,
    addAudience,
    updateAudience,
    duplicateAudience,
    deleteAudience,
    addAudienceMember,
    removeAudienceMember,
    addPlan,
    updatePlan,
    deletePlan,
    resetStore,
    clearMockData,
  };
}
