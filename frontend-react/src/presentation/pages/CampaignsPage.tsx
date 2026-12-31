import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatDisplayDate,
  todayIsoDay,
  type AdItem,
  type AudienceItem,
  type CampaignItem,
  type CampaignKind,
  type CastItem,
  type ContentItem,
  type LeadItem,
  type LeadPointItem,
  type LocalAccountItem,
  type LocalPostItem,
  type MasterPlan,
} from '../../application/useCampaignStore';
import { collectAllTags } from '../../domain/contentHelpers';
import { PLATFORM_LABELS, type Platform, type PublishJob, type SocialAccount } from '../../domain/models';
import { exportLeadsCsv } from '../../domain/sentimentHelpers';
import { apiUrl } from '../../infrastructure/api/apiBase';
import { campaignSocialApi } from '../../infrastructure/api/campaignSocialApi';
import { AdCreateModal } from '../components/AdCreateModal';
import { CastSendConfirmModal, CastTestModal } from '../components/CastActionModals';
import { CastDetailView } from '../components/CastDetailView';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Icon } from '../components/Icons';
import { LeadPointDrawer, LeadTestFormModal } from '../components/LeadPointModals';
import { LeadTable } from '../components/LeadTable';
import {
  ScheduleModal,
  type ScheduleSubmitOpts,
  type ScheduleSubmitPayload,
} from '../components/ScheduleModal';
import { GDU_LOGO } from '../gduLogo';

function renderPickCover(c: ContentItem) {
  if (c.type === 'video') {
    const firstTx = c.data?.video?.scenes?.[0]?.tx || c.title;
    const totalSec = (c.data?.video?.scenes || []).reduce((acc, s) => acc + (Number(s.d) || 0), 0) || 30;
    if (c.videoUrl) {
      const videoSrc = /^https?:|^data:|^blob:/i.test(c.videoUrl) ? c.videoUrl : apiUrl(c.videoUrl);
      return (
        <span className="cv v has-media">
          <video src={videoSrc} muted playsInline preload="metadata" />
        </span>
      );
    }
    return (
      <span className="cv v tpl">
        <span className="cv-v-glow" aria-hidden="true" />
        <b>{firstTx}</b>
        <i className="cv-dur">{totalSec}s</i>
      </span>
    );
  }
  if (c.type === 'poster') {
    const rawImg = c.posterUrl || c.data?.poster?.img;
    if (rawImg) {
      const imgSrc = /^https?:|^data:|^blob:/i.test(rawImg) ? rawImg : apiUrl(rawImg);
      return (
        <span className="cv-poster-img">
          <img src={imgSrc} alt={c.title} />
        </span>
      );
    }
    const tpl = c.data?.poster?.tpl || 'navy';
    return (
      <span className={`cv cv-poster-tpl tpl-${tpl}`}>
        <span className="cv-p-head">{GDU_LOGO && <img src={GDU_LOGO} alt="" />}</span>
        <span className="cv-p-body">
          <b>{c.data?.poster?.title || c.title}</b>
        </span>
      </span>
    );
  }
  return (
    <span className="cv a">
      <span className="hdr">
        {GDU_LOGO && <img src={GDU_LOGO} alt="" />}
        <b>Đại học Gia Định</b>
      </span>
      <span className="bx">{c.data?.articleByCh?.fb || c.articleByCh?.fb || c.body}</span>
    </span>
  );
}

const KIND_META: Record<CampaignKind, { label: string; desc: string; icon: 'megaphone' | 'wallet' | 'send' | 'qr-code' }> = {
  social: { label: 'Organic Social', desc: 'Đăng bài tự nhiên, không trả phí, trên các kênh mạng xã hội của trường', icon: 'megaphone' },
  ads: { label: 'Paid Media', desc: 'Quảng cáo trả phí trên Facebook, TikTok, Google, Zalo, đo theo chi phí mỗi lead', icon: 'wallet' },
  cast: { label: 'Direct Marketing', desc: 'Gửi email, Zalo, SMS trực tiếp tới một tệp đối tượng', icon: 'send' },
  lead: { label: 'Web & Event', desc: 'Landing page, form trên website và QR tại sự kiện, hội chợ, trường THPT', icon: 'qr-code' },
};

const SCHOOLS: Array<[string, string]> = [
  ['gd', 'THPT Gia Định, TP. Hồ Chí Minh'],
  ['nth', 'THPT Nguyễn Thượng Hiền, TP. Hồ Chí Minh'],
  ['tp', 'THPT Trần Phú, TP. Hồ Chí Minh'],
  ['nct', 'THPT Nguyễn Công Trứ, TP. Hồ Chí Minh'],
  ['pn', 'THPT Phú Nhuận, TP. Hồ Chí Minh'],
  ['nhc', 'THPT Nguyễn Hữu Cầu, TP. Hồ Chí Minh'],
  ['ltv', 'THPT chuyên Lương Thế Vinh, Đồng Nai'],
  ['nq', 'THPT Ngô Quyền, Đồng Nai'],
  ['hlk', 'THPT chuyên Hoàng Lê Kha, Tây Ninh'],
  ['ndc', 'THPT Nguyễn Đình Chiểu, Đồng Tháp'],
  ['ltt', 'THPT chuyên Lý Tự Trọng, Cần Thơ'],
  ['cvl', 'THPT Châu Văn Liêm, Cần Thơ'],
];

function QrPreviewBox({ text }: { text: string }) {
  // Deterministic visual QR-style matrix SVG for quick preview (offline safe).
  const size = 21;
  const cells: React.ReactNode[] = [];
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  const finder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      let dark = false;
      if (finder(r, c)) {
        const lr = r >= size - 7 ? r - (size - 7) : r;
        const lc = c >= size - 7 ? c - (size - 7) : c;
        dark = lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else {
        dark = (((r * 17 + c * 31 + hash) % 7) & 1) === 1;
      }
      if (dark) cells.push(<rect key={`${r}_${c}`} x={c} y={r} width={1} height={1} fill="#14294A" />);
    }
  }
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={180} height={180} style={{ background: '#fff', padding: 10, borderRadius: 10, border: '1px solid var(--line)' }}>
      {cells}
    </svg>
  );
}

export function CampaignsPage({
  camps,
  plans = [],
  contents = [],
  accounts = [],
  localAccounts = [],
  localPosts = [],
  remotePosts = [],
  ads = [],
  casts = [],
  audiences = [],
  leadPoints = [],
  leads = [],
  role = 'lead',
  initialSelectedId,
  onClearInitialSelected,
  initialCastId,
  onClearInitialCast,
  navResetKey,
  onOpenPost,
  onToggle,
  onAdd,
  onUpdateCampaign,
  onDeleteCampaign,
  onAddLocalPost,
  onScheduleContent,
  onOpenContent,
  onGoLibrary,
  onOpenAudience,
  onAddAd,
  onToggleAd,
  onAddCast,
  onSendCastNow,
  onUpdateCast,
  onDeleteCast,
  onEditCast,
  onOpenBroadcastModal,
  onAddLeadPoints,
  onIncrementLeadPoint,
  onAddLead,
  onImportLeadsCsv,
  onToast,
}: {
  camps: CampaignItem[];
  plans?: MasterPlan[];
  contents?: ContentItem[];
  accounts?: SocialAccount[];
  localAccounts?: LocalAccountItem[];
  localPosts?: LocalPostItem[];
  remotePosts?: PublishJob[];
  ads?: AdItem[];
  casts?: CastItem[];
  audiences?: AudienceItem[];
  leadPoints?: LeadPointItem[];
  leads?: LeadItem[];
  role?: 'lead' | 'staff';
  initialSelectedId?: string | null;
  onClearInitialSelected?: () => void;
  initialCastId?: string | null;
  onClearInitialCast?: () => void;
  navResetKey?: number;
  onOpenPost?: (post: LocalPostItem) => void;
  onToggle: (id: string) => void;
  onAdd: (c: Omit<CampaignItem, 'id'>) => void;
  onUpdateCampaign?: (id: string, patch: Partial<CampaignItem>) => void;
  onDeleteCampaign?: (id: string) => void;
  onAddLocalPost?: (p: Omit<LocalPostItem, 'id'>) => void;
  onScheduleContent?: (
    payload: ScheduleSubmitPayload,
    opts: ScheduleSubmitOpts,
  ) => Promise<void>;
  onOpenContent?: (item: ContentItem) => void;
  onGoLibrary?: () => void;
  onOpenAudience?: (audId: string) => void;
  onAddAd?: (a: Omit<AdItem, 'id'>) => void;
  onToggleAd?: (id: string) => void;
  onAddCast?: (c: Omit<CastItem, 'id'>) => void;
  onSendCastNow?: (
    id: string,
    stats?: { sentCount?: number; failedCount?: number; openCount?: number; replyCount?: number },
  ) => void;
  onUpdateCast?: (id: string, patch: Partial<CastItem>) => void;
  onDeleteCast?: (id: string) => void;
  onEditCast?: (cast: CastItem) => void;
  onOpenBroadcastModal?: (campId: string) => void;
  onAddLeadPoints?: (items: Array<Omit<LeadPointItem, 'id'>>) => void;
  onIncrementLeadPoint?: (ptId: string) => void;
  onAddLead?: (lead: Omit<LeadItem, 'id' | 'sentiment' | 'score'>) => void;
  onImportLeadsCsv?: (text: string, campId: string) => { ok: number; dup: number; bad: number };
  onToast?: (msg: string) => void;
}) {
  const [kindFilter, setKindFilter] = useState<string>('');
  const [planFilter, setPlanFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId || null);
  const [detailTab, setDetailTab] = useState<'detail' | 'leads'>('detail');
  const [menuState, setMenuState] = useState<{ camp: CampaignItem; top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuState) return;
    const close = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest('.dots') || menuRef.current?.contains(t)) return;
      setMenuState(null);
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [menuState]);

  React.useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
      setDetailTab('detail');
      onClearInitialSelected?.();
    }
  }, [initialSelectedId, onClearInitialSelected]);

  // Cast detail (`V.castv`), Edit campaign (`G.cedit`), Cast modals (`G.ctest`, `G.csend`), Confirm delete (`G.del`)
  const [selectedCastId, setSelectedCastId] = useState<string | null>(initialCastId || null);
  const [editCamp, setEditCamp] = useState<CampaignItem | null>(null);
  const [ecName, setEcName] = useState('');
  const [ecDesc, setEcDesc] = useState('');
  const [ecPlan, setEcPlan] = useState('');
  const [ecFrom, setEcFrom] = useState('');
  const [ecTo, setEcTo] = useState('');
  const [ecTarget, setEcTarget] = useState(100);
  const [ecBudget, setEcBudget] = useState(0);
  const [ecOwner, setEcOwner] = useState('Nguyễn Thu Hà');
  const [testCast, setTestCast] = useState<CastItem | null>(null);
  const [sendConfirmCast, setSendConfirmCast] = useState<CastItem | null>(null);
  const [delCamp, setDelCamp] = useState<CampaignItem | null>(null);

  React.useEffect(() => {
    if (initialCastId) {
      const target = casts.find((x) => x.id === initialCastId);
      if (target) setSelectedId(target.campId);
      setSelectedCastId(initialCastId);
      onClearInitialCast?.();
    }
  }, [initialCastId, casts, onClearInitialCast]);

  const openEditCamp = (c: CampaignItem) => {
    setEditCamp(c);
    setEcName(c.name);
    setEcDesc(c.desc || '');
    setEcPlan(c.planId);
    setEcFrom(c.from);
    setEcTo(c.to);
    setEcTarget(c.target);
    setEcBudget(c.budget || 0);
    setEcOwner(c.owner || 'Nguyễn Thu Hà');
  };

  // Wizard modal (`V.cwiz`)
  const [wizOpen, setWizOpen] = useState(false);
  const [wizKind, setWizKind] = useState<CampaignKind>('social');
  const [wizName, setWizName] = useState('');
  const [wizDesc, setWizDesc] = useState('');
  const [wizPlan, setWizPlan] = useState(plans[0]?.id || 'mp1');
  const [wizAud, setWizAud] = useState('Học sinh lớp 12');
  const [wizBudget, setWizBudget] = useState(10);
  const [wizTarget, setWizTarget] = useState(100);

  // Pick content modal (`G.pick`) & schedule modal (`G.sched`)
  const [pickOpen, setPickOpen] = useState(false);
  const [pickQuery, setPickQuery] = useState('');
  const [pickTags, setPickTags] = useState<string[]>([]);
  const [schedTarget, setSchedTarget] = useState<ContentItem | null>(null);

  // Ad modal (`G.adnew`)
  const [adOpen, setAdOpen] = useState(false);
  const [adName, setAdName] = useState('');
  const [adCh, setAdCh] = useState<Platform | 'gg'>('fb');
  const [adBudget, setAdBudget] = useState(300_000);
  const [adMaxCpl, setAdMaxCpl] = useState(300_000);
  const [adAuto, setAdAuto] = useState(true);

  // Cast modal (`G.cnew`)
  const [castOpen, setCastOpen] = useState(false);
  const [castName, setCastName] = useState('');
  const [castCh, setCastCh] = useState<'email' | 'zalo' | 'sms'>('email');
  const [castAud, setCastAud] = useState(audiences[0]?.id || 'a1');
  const [castAt, setCastAt] = useState(`${todayIsoDay()}T09:00`);

  // QR modal (`G.ptnew`), QR drawer (`G.pt`), & Test form (`leadForm`)
  const [qrOpen, setQrOpen] = useState(false);
  const [qrName, setQrName] = useState('QR tư vấn tuyển sinh');
  const [qrType, setQrType] = useState<'qr' | 'web' | 'landing'>('qr');
  const [qrSchools, setQrSchools] = useState<string[]>([]);
  const [extraSchools, setExtraSchools] = useState<Array<[string, string]>>([]);
  const [newSchoolName, setNewSchoolName] = useState('');
  const [viewPt, setViewPt] = useState<LeadPointItem | null>(null);
  const [testFormPt, setTestFormPt] = useState<LeadPointItem | null>(null);

  // CSV Import modal (`G.imp`)
  const [impOpen, setImpOpen] = useState(false);
  const [impText, setImpText] = useState(
    'Họ tên,Số điện thoại,Ngành\nTrần Gia Hân,0900 003 101,Marketing\nLê Minh Khôi,0900 003 102,Công nghệ thông tin',
  );
  const [impConsent, setImpConsent] = useState(false);

  // Send rules (`castB`)
  const [ruleFrom, setRuleFrom] = useState(7);
  const [ruleTo, setRuleTo] = useState(22);
  const [ruleCap, setRuleCap] = useState(3);

  React.useEffect(() => {
    if (navResetKey && navResetKey > 0 && !initialSelectedId && !initialCastId) {
      setSelectedId(null);
      setSelectedCastId(null);
      setDetailTab('detail');
    }
  }, [navResetKey, initialSelectedId, initialCastId]);

  const getCampStatusKey = (c: CampaignItem): 'run' | 'soon' | 'draft' | 'paused' | 'wait' | 'done' => {
    const parent = plans.find((p) => p.id === c.planId);
    if (parent && (parent.status === 'draft' || parent.status === 'paused')) return 'wait';
    if (!c.on) return 'paused';
    const today = todayIsoDay();
    if (c.from && c.from > today) return 'soon';
    if (c.to && c.to < today) return 'done';
    return 'run';
  };

  const filtered = useMemo(() => {
    const qLow = q.trim().toLowerCase();
    return camps.filter(
      (c) =>
        (!kindFilter || (c.kind || 'social') === kindFilter) &&
        (!planFilter || c.planId === planFilter) &&
        (!statusFilter || getCampStatusKey(c) === statusFilter) &&
        (!qLow || c.name.toLowerCase().includes(qLow)),
    );
  }, [camps, plans, kindFilter, planFilter, statusFilter, q]);

  const selectedCamp = selectedId ? camps.find((c) => c.id === selectedId) || null : null;
  const selectedCast = selectedCastId ? casts.find((x) => x.id === selectedCastId) || null : null;
  const planNameOf = (id: string) => plans.find((p) => p.id === id)?.name || 'Master Plan';

  if (selectedCast) {
    const parentCamp = camps.find((c) => c.id === selectedCast.campId);
    const aud = audiences.find((a) => a.id === selectedCast.audId);
    return (
      <CastDetailView
        cast={selectedCast}
        camp={parentCamp}
        audience={aud}
        contents={contents}
        role={role}
        backLabel={parentCamp?.name || 'Chiến dịch'}
        onBack={() => setSelectedCastId(null)}
        onOpenAudience={onOpenAudience}
        onSendCastNow={onSendCastNow}
        onUpdateCast={onUpdateCast}
        onDeleteCast={onDeleteCast}
        onEditCast={onEditCast}
        onToast={onToast}
      />
    );
  }

  const handleCreateCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wizName.trim()) return;
    onAdd({
      planId: wizPlan,
      kind: wizKind,
      name: wizName.trim(),
      desc: wizDesc.trim(),
      topic: 'Tuyển sinh',
      aud: wizAud,
      from: todayIsoDay(),
      to: '2027-06-30',
      target: Number(wizTarget) || 100,
      budget: Number(wizBudget) * 1_000_000,
      on: true,
      owner: 'Nguyễn Thu Hà',
      channels: wizKind === 'cast' ? ['zalo'] : wizKind === 'lead' ? ['fb'] : ['fb', 'ig'],
    });
    setWizOpen(false);
    setWizName('');
    setWizDesc('');
    onToast?.(`Đã tạo chiến dịch “${wizName.trim()}”`);
  };

  // DETAIL VIEW (`V.camp`)
  if (selectedCamp) {
    const kind: CampaignKind = selectedCamp.kind || 'social';
    const campLeads = leads.filter((l) => l.campId === selectedCamp.id);
    const campPosts = [
      ...remotePosts
        .filter((p) => (p as PublishJob & { campaign_id?: string }).campaign_id === selectedCamp.id)
        .map((p) => ({
          id: `remote_${p.id}`,
          contentId: undefined as string | undefined,
          campId: selectedCamp.id,
          ch: p.platform,
          title: `${PLATFORM_LABELS[p.platform]} • ${p.state}`,
          at: (p.scheduled_at || '').slice(0, 16),
          status: (p.state === 'PUBLISHED'
            ? 'published'
            : p.state === 'FAILED'
            ? 'failed'
            : 'scheduled') as 'scheduled' | 'published' | 'failed',
        })),
      ...localPosts.filter((p) => p.campId === selectedCamp.id),
    ];
    const campAds = ads.filter((a) => a.campId === selectedCamp.id);
    const campCasts = casts.filter((c) => c.campId === selectedCamp.id);
    const campPts = leadPoints.filter((p) => p.campId === selectedCamp.id);

    const schoolStats = Array.from(
      new Set(campPts.filter((p) => p.schoolId).map((p) => p.schoolId as string)),
    ).map((sid) => {
      const pts = campPts.filter((p) => p.schoolId === sid);
      return {
        id: sid,
        name: pts[0]?.schoolName || sid,
        count: pts.length,
        views: pts.reduce((s, p) => s + p.views, 0),
        leads: pts.reduce((s, p) => s + p.leadsCount, 0),
      };
    });

    const totalAdSpend = campAds.reduce((s, a) => s + a.spend, 0);
    const totalAdLeads = campAds.reduce((s, a) => s + a.leads, 0);
    const avgCpl = totalAdLeads ? Math.round(totalAdSpend / totalAdLeads) : 0;

    return (
      <>
        <button type="button" className="back" onClick={() => setSelectedId(null)}>
          ← {plans.some((p) => p.id === selectedCamp.planId) ? planNameOf(selectedCamp.planId) : 'Chiến dịch'}
        </button>
        <div className="head">
          <div>
            <h1>
              {selectedCamp.name}{' '}
              <span className="sts">
                <span className={`tag ${selectedCamp.on ? 'good' : 'warn'}`}>
                  {selectedCamp.on ? 'Đang chạy' : 'Tạm dừng'}
                </span>
              </span>
            </h1>
            <p>
              {KIND_META[kind].label} • {selectedCamp.aud}, từ {formatDisplayDate(selectedCamp.from)} đến {formatDisplayDate(selectedCamp.to)}. Phụ trách: {selectedCamp.owner}.
            </p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn" onClick={() => openEditCamp(selectedCamp)}>
              <Icon name="pencil" size={14} /> Chỉnh sửa
            </button>
            <button type="button" className="btn" onClick={() => onToggle(selectedCamp.id)}>
              {selectedCamp.on ? 'Tạm dừng' : 'Kích hoạt'}
            </button>
            {kind === 'social' && (
              <button
                type="button"
                className="btn p"
                onClick={() => {
                  const eligible = contents.filter(
                    (c) => c.status === 'approved' && ['article', 'poster', 'video'].includes(c.type),
                  );
                  const availableTags = collectAllTags(eligible).map(([t]) => t);
                  const norm = (s: string) =>
                    s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
                  const ctx1 = ` ${norm([selectedCamp.name, selectedCamp.desc, selectedCamp.aud].filter(Boolean).join(' . '))} `;
                  const ctx2 = ` ${norm(planNameOf(selectedCamp.planId))} `;
                  const matched1 = availableTags.filter((t) => ctx1.includes(` ${norm(t)} `));
                  const matched2 = matched1.length
                    ? matched1
                    : availableTags.filter((t) => ctx2.includes(` ${norm(t)} `));
                  setPickTags(matched2);
                  setPickQuery('');
                  setPickOpen(true);
                }}
              >
                <Icon name="calendar-plus" size={14} /> Chọn nội dung để đăng
              </button>
            )}
            {kind === 'ads' && (
              <button type="button" className="btn p" onClick={() => setAdOpen(true)}>
                <Icon name="plus" size={14} /> Tạo quảng cáo
              </button>
            )}
            {kind === 'cast' && (
              <button
                type="button"
                className="btn p"
                onClick={() => {
                  if (onOpenBroadcastModal) onOpenBroadcastModal(selectedCamp.id);
                  else setCastOpen(true);
                }}
              >
                <Icon name="plus" size={14} /> Soạn thông báo
              </button>
            )}
            {kind === 'lead' && (
              <>
                <button type="button" className="btn" onClick={() => setImpOpen(true)}>
                  Nhập CSV
                </button>
                <button type="button" className="btn p" onClick={() => { setQrSchools([]); setQrOpen(true); }}>
                  <Icon name="plus" size={14} /> Tạo QR
                </button>
              </>
            )}
          </div>
        </div>

        {selectedCamp.desc && <p className="cds">{selectedCamp.desc}</p>}

        {kind !== 'cast' && (
          <div className="types" role="tablist">
            <button type="button" role="tab" aria-selected={detailTab === 'detail'} onClick={() => setDetailTab('detail')}>
              Chi tiết
            </button>
            <button type="button" role="tab" aria-selected={detailTab === 'leads'} onClick={() => setDetailTab('leads')}>
              Danh sách lead <b className="tn">{campLeads.length}</b>
            </button>
          </div>
        )}

        {detailTab === 'leads' ? (
          <section className="panel">
            <div className="row sp" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Lead của chiến dịch ({campLeads.length})</h2>
              <button
                type="button"
                className="btn s"
                onClick={() => {
                  exportLeadsCsv(
                    campLeads.map((l) => ({
                      id: l.id,
                      name: l.name,
                      phone: l.phone,
                      email: l.email,
                      campName: selectedCamp.name,
                      src: l.src,
                      prog: l.prog,
                      sentimentLabel: l.sentiment,
                      crm: l.crm,
                      stage: l.stage,
                    })),
                  );
                  onToast?.('Đã tải lead.csv');
                }}
              >
                <Icon name="download" size={14} /> Tải CSV
              </button>
            </div>
            <LeadTable leads={campLeads} camps={camps} emptyText="Chưa có lead nào." />
          </section>
        ) : (
          <>
            {/* 1. SOCIAL */}
            {kind === 'social' && (() => {
              const campContents = contents.filter((x) => x.campId === selectedCamp.id);
              const typeLabelMap: Record<string, string> = {
                article: 'Bài viết',
                poster: 'Poster',
                video: 'Video',
                email: 'Email template',
                brochure: 'Brochure',
                leaflet: 'Leaflet',
              };
              const stMap: Record<string, [string, string]> = {
                draft: ['Bản nháp', ''],
                review: ['Chờ duyệt', 'warn'],
                approved: ['Đã duyệt', 'good'],
                exp: ['Hết hạn', 'bad'],
              };
              const pct = selectedCamp.target
                ? Math.min(100, (campLeads.length / selectedCamp.target) * 100)
                : 0;
              return (
                <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1.75fr) minmax(0, 1fr)' }}>
                  <div>
                    <section className="panel">
                      <h2>Bài đăng</h2>
                      <div className="tw">
                        <table>
                          <thead>
                            <tr>
                              <th className="n">STT</th>
                              <th>Thời gian</th>
                              <th>Kênh</th>
                              <th>Loại bài</th>
                              <th>Nội dung</th>
                              <th>Trạng thái</th>
                              <th className="n">Lead</th>
                            </tr>
                          </thead>
                          <tbody>
                            {campPosts.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="mute">
                                  Chưa có bài nào. Vào Kho nội dung, chọn nội dung đã duyệt rồi xếp lịch.
                                </td>
                              </tr>
                            ) : (
                              campPosts.map((p, i) => {
                                const low = p.title.toLowerCase();
                                const postTypeLabel =
                                  p.ch === 'zalo'
                                    ? 'Bài viết OA'
                                    : p.ch === 'yt'
                                      ? 'Shorts'
                                      : p.ch === 'tt'
                                        ? 'Video'
                                        : p.ch === 'ig'
                                          ? low.includes('video')
                                            ? 'Story'
                                            : 'Bài viết'
                                          : p.ch === 'fb'
                                            ? low.includes('poster')
                                              ? 'Ảnh'
                                              : low.includes('video')
                                                ? 'Video'
                                                : 'Bài viết'
                                            : 'Bài viết';
                                const postLeadCount = campLeads.filter(
                                  (l) => l.fromTitle === p.title && (!l.fromCh || l.fromCh === p.ch),
                                ).length;
                                return (
                                  <tr key={p.id}>
                                    <td className="n">{i + 1}</td>
                                    <td style={{ whiteSpace: 'nowrap' }}>{p.at.replace('T', ' ')}</td>
                                    <td>
                                      <span className={`ch c-${p.ch}`} title={PLATFORM_LABELS[p.ch]} />
                                    </td>
                                    <td style={{ whiteSpace: 'nowrap' }}>{postTypeLabel}</td>
                                    <td>
                                      {(() => {
                                        const lp = localPosts.find((x) => x.id === p.id);
                                        return lp && onOpenPost ? (
                                          <button
                                            type="button"
                                            className="link"
                                            onClick={() => onOpenPost(lp)}
                                          >
                                            {p.title}
                                          </button>
                                        ) : (
                                          p.title
                                        );
                                      })()}
                                    </td>
                                    <td>
                                      <span className={`tag ${p.status === 'published' ? 'good' : p.status === 'failed' ? 'bad' : 'v'}`}>
                                        {p.status === 'published' ? 'Đã đăng' : p.status === 'failed' ? 'Lỗi' : 'Đã lên lịch'}
                                      </span>
                                    </td>
                                    <td className="n">{postLeadCount || '–'}</td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </section>
                    <section className="panel mt">
                      <h2>Nội dung của chiến dịch</h2>
                      {campContents.length === 0 ? (
                        <p className="mute">Chưa có nội dung.</p>
                      ) : (
                        campContents.map((x) => {
                          const st = stMap[x.status] || ['Bản nháp', ''];
                          return (
                            <div
                              key={x.id}
                              className="row sp"
                              style={{ padding: '8px 0', borderBottom: '1px solid #E8EAF0' }}
                            >
                              <button
                                type="button"
                                className="link"
                                onClick={() => onOpenContent?.(x)}
                              >
                                {x.title}
                              </button>
                              <span className="row">
                                <span className="sm mute">{typeLabelMap[x.type] || x.type}</span>
                                <span className={`tag ${st[1]}`}>{st[0]}</span>
                              </span>
                            </div>
                          );
                        })
                      )}
                    </section>
                  </div>
                  <div>
                    <section className="panel">
                      <h2>Kết quả</h2>
                      <div className="sm">
                        {campLeads.length}/{selectedCamp.target} lead
                      </div>
                      <div className="bar">
                        <i style={{ width: `${pct}%` }} />
                      </div>
                      <h3 className="mt">Phản hồi từ CRM</h3>
                      <dl className="mts">
                        {['Mới', 'Đã liên hệ', 'Quan tâm', 'Đã nộp hồ sơ'].map((stage) => (
                          <React.Fragment key={stage}>
                            <dt>{stage}</dt>
                            <dd>{campLeads.filter((l) => l.crm && l.stage === stage).length} lead</dd>
                          </React.Fragment>
                        ))}
                      </dl>
                    </section>
                  </div>
                </div>
              );
            })()}

            {/* 2. ADS */}
            {kind === 'ads' && (() => {
              const chNames: Record<string, string> = {
                gg: 'Google Ads',
                fb: 'Facebook',
                ig: 'Instagram',
                tt: 'TikTok',
                zalo: 'Zalo OA',
                li: 'LinkedIn',
              };
              const byCh = new Map<string, [number, number]>();
              for (const a of campAds) {
                const cur = byCh.get(a.ch) || [0, 0];
                byCh.set(a.ch, [cur[0] + a.spend, cur[1] + a.leads]);
              }
              const chList = Array.from(byCh.entries())
                .filter(([, x]) => x[1] > 0)
                .map(([ch, x]) => [ch, Math.round(x[0] / x[1])] as [string, number])
                .sort((a, b) => a[1] - b[1]);
              const maxChCpl = Math.max(1, ...chList.map((x) => x[1]));
              const leadCount = Math.max(campLeads.length, totalAdLeads);
              const budgetM = Math.round((selectedCamp.budget || 0) / 1_000_000);
              const spendM = (totalAdSpend / 1_000_000).toFixed(1);
              const budPct = selectedCamp.budget ? Math.min(100, (totalAdSpend / selectedCamp.budget) * 100) : 0;
              const leadPct = selectedCamp.target ? Math.min(100, (leadCount / selectedCamp.target) * 100) : 0;
              const renderAdCh = (ch: string) =>
                ch === 'gg' ? (
                  <span className="ch c-gg">
                    <Icon name="search" size={14} />
                  </span>
                ) : (
                  <span className={`ch c-${ch}`} />
                );

              return (
                <>
                  <div className="met four">
                    <div>Đã chi<b>{totalAdSpend.toLocaleString('en-US')} đ</b></div>
                    <div>Lượt bấm<b>{campAds.reduce((s, a) => s + a.clk, 0).toLocaleString('en-US')}</b></div>
                    <div>Lead từ quảng cáo<b>{totalAdLeads.toLocaleString('en-US')}</b></div>
                    <div>Chi phí mỗi lead<b>{avgCpl ? `${avgCpl.toLocaleString('en-US')} đ` : '–'}</b></div>
                  </div>
                  <section className="panel mt">
                    <div className="tw">
                      <table>
                        <thead>
                          <tr>
                            <th className="n">STT</th>
                            <th>Quảng cáo</th>
                            <th>Trạng thái</th>
                            <th className="n">Ngân sách ngày</th>
                            <th className="n">Đã chi</th>
                            <th className="n">Hiển thị</th>
                            <th className="n">Tỉ lệ bấm</th>
                            <th className="n">Lead</th>
                            <th className="n">Chi phí mỗi lead</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {campAds.length === 0 ? (
                            <tr><td colSpan={10} className="mute">Chưa có quảng cáo. Bấm “Tạo quảng cáo” để bắt đầu.</td></tr>
                          ) : (
                            campAds.map((a, idx) => {
                              const cpl = a.leads ? Math.round(a.spend / a.leads) : 0;
                              const over = Boolean(a.maxCpl && cpl > a.maxCpl);
                              const ctr = a.imp > 0 ? `${((a.clk / a.imp) * 100).toFixed(1)}%` : '–';
                              const linked = a.contentId ? contents.find((c) => c.id === a.contentId) : undefined;
                              const formatLabel =
                                a.ch === 'gg'
                                  ? 'Tìm kiếm'
                                  : a.ch === 'tt'
                                    ? 'Video'
                                    : linked?.type === 'video'
                                      ? 'Video'
                                      : 'Ảnh';
                              const audName = a.audId ? audiences.find((x) => x.id === a.audId)?.name || '' : '';
                              const effType = a.targetType || (a.id === 'd1' || a.id === 'd4' ? 'sim' : a.audId ? 'aud' : 'area');
                              const effArea = a.area || (a.ch === 'gg' ? 'Đông Nam Bộ' : 'TP. Hồ Chí Minh, Đồng Nai');
                              const targetDesc =
                                effType === 'area'
                                  ? effArea
                                  : effType === 'sim' && audName
                                    ? `Người tương tự tệp ${audName}`
                                    : audName
                                      ? `Tệp ${audName}`
                                      : 'Toàn quốc';
                              return (
                                <tr key={a.id}>
                                  <td className="n">{idx + 1}</td>
                                  <td>
                                    <span className="row" style={{ gap: 8, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                                      {renderAdCh(a.ch)}
                                      <span>
                                        <button
                                          type="button"
                                          className="link"
                                          onClick={() => {
                                            if (linked && onOpenContent) onOpenContent(linked);
                                          }}
                                        >
                                          {a.name}
                                        </button>
                                        <br />
                                        <span className="sm mute">{formatLabel}, {targetDesc}</span>
                                      </span>
                                    </span>
                                  </td>
                                  <td>
                                    <span className={`tag ${a.st === 'on' ? 'good' : a.st === 'auto' ? 'bad' : 'warn'}`}>
                                      {a.st === 'on' ? 'Đang chạy' : a.st === 'auto' ? 'Tự dừng vượt trần' : 'Tạm dừng'}
                                    </span>
                                  </td>
                                  <td className="n">{a.budget.toLocaleString('en-US')} đ</td>
                                  <td className="n">{a.spend.toLocaleString('en-US')} đ</td>
                                  <td className="n">{a.imp.toLocaleString('en-US')}</td>
                                  <td className="n">{ctr}</td>
                                  <td className="n">{a.leads}</td>
                                  <td className="n">
                                    {cpl ? `${cpl.toLocaleString('en-US')} đ` : '–'}
                                    {a.maxCpl ? (
                                      <div className={`sm ${over ? 'dn' : 'mute'}`}>
                                        trần {a.maxCpl.toLocaleString('en-US')}
                                      </div>
                                    ) : null}
                                  </td>
                                  <td>
                                    <button type="button" className="btn s" onClick={() => onToggleAd?.(a.id)}>
                                      {a.st === 'on' ? 'Tạm dừng' : 'Chạy lại'}
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                  <div className="g2 mt">
                    <section className="panel">
                      <h2>Chi phí mỗi lead theo kênh</h2>
                      {chList.length === 0 ? (
                        <p className="mute">Chưa có dữ liệu.</p>
                      ) : (
                        chList.map(([ch, val]) => (
                          <div
                            key={ch}
                            className="hb"
                            style={{ gridTemplateColumns: '124px 1fr 90px' }}
                            title={`${chNames[ch] || ch}: ${val.toLocaleString('en-US')} đ mỗi lead`}
                          >
                            <span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                              {renderAdCh(ch)}
                              {chNames[ch] || ch}
                            </span>
                            <i style={{ width: `${(val / maxChCpl) * 100}%` }} />
                            <span className="n">{val.toLocaleString('en-US')} đ</span>
                          </div>
                        ))
                      )}
                      <p className="sm mute mts">Thấp hơn là tốt hơn. Nên đọc cùng phản hồi chất lượng lead từ CRM.</p>
                    </section>
                    <section className="panel">
                      <h2>Ngân sách và kết quả</h2>
                      <div style={{ marginBottom: 14 }}>
                        <b className="sm">{selectedCamp.name}</b>
                        <div className="sm">{spendM}/{budgetM} triệu đồng</div>
                        <div className="bar"><i style={{ width: `${budPct}%` }} /></div>
                        <div className="mts">
                          <div className="sm">{leadCount}/{selectedCamp.target} lead</div>
                          <div className="bar"><i style={{ width: `${leadPct}%` }} /></div>
                        </div>
                      </div>
                    </section>
                  </div>
                </>
              );
            })()}

            {/* 3. CAST */}
            {kind === 'cast' && (
              <>
              <section className="panel">
                <h2>Thông báo gửi tệp ({campCasts.length})</h2>
                <div className="tw">
                  <table className="ltb">
                    <thead>
                      <tr>
                        <th className="n">STT</th>
                        <th>Thông báo</th>
                        <th>Tệp</th>
                        <th>Thời gian</th>
                        <th>Trạng thái</th>
                        <th className="n">Đã gửi</th>
                        <th className="n">Đã đọc</th>
                        <th className="n">Đã phản hồi</th>
                        <th className="n">Gửi lỗi</th>
                        <th className="n">Bấm link</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {campCasts.length === 0 ? (
                        <tr><td colSpan={11} className="mute">Chưa có thông báo nào.</td></tr>
                      ) : (
                        campCasts.map((c, idx) => {
                          const aud = audiences.find((a) => a.id === c.audId);
                          const isSent = c.st === 'sent';
                          const clicks = isSent ? Math.round((c.openCount || 0) * 0.25) : null;
                          return (
                            <tr key={c.id}>
                              <td className="n">{idx + 1}</td>
                              <td>
                                <span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                                  <span className={`ch c-${c.ch}`}>
                                    {c.ch === 'email' && <Icon name="mail" size={13} />}
                                    {c.ch === 'sms' && <Icon name="send" size={13} />}
                                  </span>
                                  <button
                                    type="button"
                                    className="link"
                                    onClick={() => setSelectedCastId(c.id)}
                                  >
                                    {c.name}
                                  </button>
                                </span>
                              </td>
                              <td>{aud?.name || 'Tệp CRM'}</td>
                              <td className="tm">{c.at.replace('T', ' ')}</td>
                              <td>
                                <span className={`tag ${isSent ? 'good' : c.st === 'review' ? 'warn' : 'v'}`}>
                                  {isSent ? 'Đã gửi' : c.st === 'review' ? 'Chờ duyệt' : 'Đã lên lịch'}
                                </span>
                              </td>
                              <td className="n">{isSent && c.sentCount != null ? c.sentCount.toLocaleString('en-US') : '–'}</td>
                              <td className="n">{isSent && c.ch !== 'sms' && c.openCount != null ? c.openCount.toLocaleString('en-US') : '–'}</td>
                              <td className="n">{isSent && c.replyCount != null ? c.replyCount.toLocaleString('en-US') : '–'}</td>
                              <td className="n">
                                {isSent ? (
                                  c.failedCount ? <b className="erx">{c.failedCount.toLocaleString('en-US')}</b> : 0
                                ) : '–'}
                              </td>
                              <td className="n">{clicks != null ? clicks.toLocaleString('en-US') : '–'}</td>
                              <td style={{ whiteSpace: 'nowrap' }}>
                                <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                                  {c.st !== 'sent' && (
                                    <button
                                      type="button"
                                      className="btn s"
                                      onClick={() => setTestCast(c)}
                                    >
                                      Gửi thử
                                    </button>
                                  )}
                                  {c.st !== 'sent' && (
                                    <button
                                      type="button"
                                      className="btn s p"
                                      onClick={() => setSendConfirmCast(c)}
                                    >
                                      Gửi ngay
                                    </button>
                                  )}
                                  {c.remoteBroadcastId && (c.failedCount || 0) > 0 && (
                                    <button
                                      type="button"
                                      className="btn s"
                                      onClick={async () => {
                                        try {
                                          const res = await campaignSocialApi.resendFailedBroadcast(c.remoteBroadcastId!);
                                          onUpdateCast?.(c.id, {
                                            sentCount: (c.sentCount || 0) + res.retried_success,
                                            failedCount: res.still_failed,
                                          });
                                          onToast?.(`Gửi lại tin lỗi: ${res.retried_success} thành công, ${res.still_failed} vẫn lỗi.`);
                                        } catch (err) {
                                          onToast?.(`Lỗi gửi lại: ${(err as Error).message}`);
                                        }
                                      }}
                                    >
                                      Gửi lại lỗi
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="panel mt">
                <h2>Quy tắc gửi</h2>
                <div className="row" style={{ gap: 20, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <label className="sm">
                    Giờ bắt đầu
                    <input
                      className="in"
                      type="number"
                      min={0}
                      max={23}
                      value={ruleFrom}
                      onChange={(e) => setRuleFrom(Number(e.target.value))}
                    />
                  </label>
                  <label className="sm">
                    Giờ kết thúc
                    <input
                      className="in"
                      type="number"
                      min={1}
                      max={24}
                      value={ruleTo}
                      onChange={(e) => setRuleTo(Number(e.target.value))}
                    />
                  </label>
                  <label className="sm">
                    Tối đa tin quảng cáo mỗi người trong 7 ngày
                    <input
                      className="in"
                      type="number"
                      min={1}
                      max={20}
                      value={ruleCap}
                      onChange={(e) => setRuleCap(Number(e.target.value))}
                    />
                  </label>
                </div>
                <p className="sm mute mts">
                  Khung giờ áp dụng cho tin quảng cáo qua SMS và Zalo. Mặc định 7 giờ đến 22 giờ
                  theo quy định về giờ gửi tin nhắn quảng cáo tại Nghị định 91/2020/NĐ-CP. Chỉnh
                  tại đây nếu quy định thay đổi.
                </p>
              </section>
            </>
            )}

            {/* 4. LEAD (WEB & EVENT QR) */}
            {kind === 'lead' && (
              <>
                {schoolStats.length > 0 && (
                  <section className="panel" style={{ marginBottom: 18 }}>
                    <h2>Trường tổ chức event</h2>
                    <div className="tw">
                      <table className="ltb">
                        <thead><tr><th className="n">STT</th><th>Trường</th><th className="n">QR</th><th className="n">Lượt mở</th><th className="n">Lead</th></tr></thead>
                        <tbody>
                          {schoolStats.map((s, idx) => (
                            <tr key={s.id}>
                              <td className="n">{idx + 1}</td>
                              <td><b>{s.name}</b></td>
                              <td className="n">{s.count}</td>
                              <td className="n">{s.views}</td>
                              <td className="n"><b>{s.leads}</b></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
                <section className="panel">
                  <h2>Điểm thu lead / QR ({campPts.length})</h2>
                  <div className="tw">
                    <table className="ltb">
                      <thead><tr><th>Tên điểm thu</th><th>Loại</th><th>Trường</th><th className="n">Lượt mở</th><th className="n">Lead</th><th /></tr></thead>
                      <tbody>
                        {campPts.length === 0 ? (
                          <tr><td colSpan={6} className="mute">Chưa có điểm thu lead nào. Bấm “Tạo QR”.</td></tr>
                        ) : (
                          campPts.map((pt) => (
                            <tr key={pt.id}>
                              <td><b>{pt.name}</b></td>
                              <td><span className={`tag ${pt.type === 'qr' ? 'v' : 'good'}`}>{pt.type === 'landing' ? 'Landing page' : pt.type === 'qr' ? 'QR sự kiện' : 'Form nhúng website'}</span></td>
                              <td className="sm">{pt.schoolName || '-'}</td>
                              <td className="n">{pt.views}</td>
                              <td className="n"><b>{pt.leadsCount}</b></td>
                              <td><button type="button" className="btn s" onClick={() => setViewPt(pt)}>Xem QR</button></td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </>
        )}

        {/* MODAL CHỌN NỘI DUNG ĐỂ ĐĂNG (`G.pick`) */}
        {pickOpen && (() => {
          const typeLabel: Record<string, string> = {
            article: 'Bài viết',
            poster: 'Poster',
            video: 'Video',
            email: 'Email',
            brochure: 'Brochure',
            leaflet: 'Leaflet',
          };
          const eligibleContents = contents.filter(
            (c) => c.status === 'approved' && ['article', 'poster', 'video'].includes(c.type),
          );
          const allTagNames = collectAllTags(eligibleContents).map(([t]) => t);
          const orderedTags = [
            ...allTagNames.filter((t) => pickTags.includes(t)),
            ...allTagNames.filter((t) => !pickTags.includes(t)),
          ].slice(0, 12);

          const norm = (s: string) =>
            s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
          const qNorm = norm(pickQuery.trim());
          const filteredPick = eligibleContents.filter((c) => {
            if (!qNorm) return true;
            const hay = norm(`${c.title} ${typeLabel[c.type] || c.type} ${c.tags.join(' ')}`);
            return hay.includes(qNorm);
          });

          const matchCount = (c: ContentItem) =>
            pickTags.filter((t) => c.tags.some((ct) => norm(ct) === norm(t))).length;
          const suggested = filteredPick
            .filter((c) => matchCount(c) > 0)
            .sort((a, b) => matchCount(b) - matchCount(a));
          const others = filteredPick.filter((c) => matchCount(c) === 0);

          const renderRow = (c: ContentItem) => (
            <div key={c.id} className={`adr t-${c.type}`}>
              <label>
                <span className="cover">{renderPickCover(c)}</span>
                <span>
                  <b>{c.title}</b>
                  <small>
                    {typeLabel[c.type] || c.type}
                    {c.exp ? `, hết hạn ${formatDisplayDate(c.exp)}` : ''}
                  </small>
                  {c.tags.length > 0 && (
                    <span className="tgs">
                      {c.tags.map((t) => (
                        <em key={t}>{t}</em>
                      ))}
                    </span>
                  )}
                </span>
              </label>
              <button
                type="button"
                className="btn s p"
                aria-label={`Xếp lịch ${c.title}`}
                onClick={() => {
                  setPickOpen(false);
                  setSchedTarget(c);
                }}
              >
                Xếp lịch
              </button>
            </div>
          );

          return (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(15,23,42,0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 130,
                padding: 16,
              }}
              onClick={() => setPickOpen(false)}
            >
              <div
                className="panel"
                style={{
                  width: 'min(760px, 95vw)',
                  maxHeight: '90vh',
                  overflowY: 'auto',
                  padding: 0,
                  borderRadius: 18,
                  boxShadow: '0 10px 50px rgba(20, 41, 74, 0.35)',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="dh">
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18 }}>Chọn nội dung để đăng</h2>
                    <p className="sm mute" style={{ margin: '2px 0 0' }}>
                      {selectedCamp.name}
                    </p>
                  </div>
                  <button type="button" className="btn s" onClick={() => setPickOpen(false)}>
                    Đóng
                  </button>
                </div>

                <div className="db">
                  {orderedTags.length > 0 && (
                    <div className="tgp" role="group" aria-label="Đề xuất theo tag">
                      <span className="sm">
                        <b>
                          <Icon name="tag" size={14} /> Đề xuất theo tag
                        </b>
                      </span>
                      {orderedTags.map((t) => {
                        const active = pickTags.includes(t);
                        return (
                          <button
                            key={t}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setPickTags((prev) =>
                                prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
                              )
                            }
                          >
                            {t}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <label className="srch" style={{ width: '100%' }}>
                    <Icon name="search" size={14} />
                    <input
                      type="search"
                      style={{ width: '100%' }}
                      placeholder="Tìm theo tên hoặc tag"
                      aria-label="Tìm nội dung"
                      value={pickQuery}
                      onChange={(e) => setPickQuery(e.target.value)}
                    />
                  </label>

                  <div className="atp pkl">
                    {filteredPick.length === 0 ? (
                      <p className="sm mute" style={{ padding: '12px 0' }}>
                        Không có nội dung phù hợp.
                      </p>
                    ) : suggested.length > 0 ? (
                      <>
                        <h4 className="sgh">
                          Đề xuất <span>{suggested.length}</span>
                        </h4>
                        {suggested.map(renderRow)}
                        {others.length > 0 && (
                          <>
                            <h4 className="sgh o">
                              Nội dung khác <span>{others.length}</span>
                            </h4>
                            {others.map(renderRow)}
                          </>
                        )}
                      </>
                    ) : (
                      filteredPick.map(renderRow)
                    )}
                  </div>
                </div>

                <div className="df">
                  <button type="button" className="btn" onClick={() => setPickOpen(false)}>
                    Đóng
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setPickOpen(false);
                      onGoLibrary?.();
                    }}
                  >
                    Mở Kho nội dung
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* MODAL XẾP LỊCH ĐĂNG (`G.sched`) */}
        {schedTarget && (
          <ScheduleModal
            content={schedTarget}
            camps={camps}
            defaultCampId={selectedCamp.id}
            accounts={accounts}
            localAccounts={localAccounts}
            onClose={() => setSchedTarget(null)}
            onScheduleContent={onScheduleContent}
            onAddLocalPost={onAddLocalPost}
            onToast={onToast}
          />
        )}

        {/* MODAL TẠO QUẢNG CÁO (`G.adnew`) */}
        {adOpen && onAddAd && (
          <AdCreateModal
            camp={selectedCamp}
            contents={contents}
            audiences={audiences}
            onClose={() => setAdOpen(false)}
            onCreateAd={onAddAd}
            onToast={onToast}
          />
        )}

        {/* MODAL TẠO THÔNG BÁO (`G.cnew`) */}
        {castOpen && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 130, padding: 16 }} onClick={() => setCastOpen(false)}>
            <div className="panel" style={{ width: 'min(520px, 95vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
              <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>Tạo thông báo</h2>
                <button type="button" className="btn s" onClick={() => setCastOpen(false)}>Đóng</button>
              </div>
              <form onSubmit={(e) => {
                e.preventDefault();
                if (!castName.trim()) return;
                onAddCast?.({ campId: selectedCamp.id, audId: castAud, name: castName.trim(), ch: castCh, at: castAt, st: 'scheduled' });
                setCastOpen(false);
                setCastName('');
                onToast?.('Đã lên lịch thông báo');
              }}>
                <div style={{ padding: 20, display: 'grid', gap: 12 }}>
                  <label className="f">Tên thông báo<input type="text" required value={castName} onChange={(e) => setCastName(e.target.value)} /></label>
                  <div className="fg">
                    <label className="f">Kênh gửi
                      <select value={castCh} onChange={(e) => setCastCh(e.target.value as 'email' | 'zalo' | 'sms')}>
                        <option value="email">Email</option>
                        <option value="zalo">Zalo OA</option>
                        <option value="sms">SMS</option>
                      </select>
                    </label>
                    <label className="f">Tệp đối tượng
                      <select value={castAud} onChange={(e) => setCastAud(e.target.value)}>
                        {audiences.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    </label>
                  </div>
                  <label className="f">Giờ gửi<input type="datetime-local" value={castAt} onChange={(e) => setCastAt(e.target.value)} /></label>
                </div>
                <div className="df row" style={{ padding: '12px 22px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" className="btn" onClick={() => setCastOpen(false)}>Hủy</button>
                  <button type="submit" className="btn p">Lên lịch gửi</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL TẠO QR NHIỀU TRƯỜNG THPT (`G.ptnew`) */}
        {qrOpen && (() => {
          const allSchools = [...extraSchools, ...SCHOOLS];
          return (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 130, padding: 16 }} onClick={() => setQrOpen(false)}>
              <div className="panel" style={{ width: 'min(580px, 95vw)', maxHeight: '90vh', overflowY: 'auto', padding: 0, borderRadius: 16 }} onClick={(e) => e.stopPropagation()}>
                <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Tạo QR / Form thu lead</h2>
                  <button type="button" className="btn s" onClick={() => setQrOpen(false)}>Đóng</button>
                </div>
                <form onSubmit={(e) => {
                  e.preventDefault();
                  if (!qrName.trim()) return;
                  if (qrType === 'qr' && qrSchools.length > 0) {
                    onAddLeadPoints?.(
                      qrSchools.map((sid) => {
                        const sName = allSchools.find((x) => x[0] === sid)?.[1] || sid;
                        return { campId: selectedCamp.id, name: `${qrName.trim()}, ${sName.split(',')[0]}`, type: 'qr', schoolId: sid, schoolName: sName, views: 0, leadsCount: 0 };
                      }),
                    );
                    onToast?.(`Đã tạo ${qrSchools.length} QR, mỗi trường một QR riêng`);
                  } else {
                    onAddLeadPoints?.([{ campId: selectedCamp.id, name: qrName.trim(), type: qrType, views: 0, leadsCount: 0 }]);
                    onToast?.('Đã tạo điểm thu lead');
                  }
                  setQrOpen(false);
                }}>
                  <div style={{ padding: 20, display: 'grid', gap: 12 }}>
                    <label className="f">Tên<input type="text" required value={qrName} onChange={(e) => setQrName(e.target.value)} /></label>
                    <label className="f">Loại
                      <select value={qrType} onChange={(e) => setQrType(e.target.value as 'qr' | 'web' | 'landing')}>
                        <option value="qr">QR sự kiện / trường THPT</option>
                        <option value="web">Form website (nhúng iframe)</option>
                        <option value="landing">Landing page</option>
                      </select>
                    </label>
                    {qrType === 'qr' && (
                      <div>
                        <div className="sub">Chọn trường THPT (chọn nhiều để tạo mỗi trường 1 QR riêng)</div>
                        <div className="row" style={{ gap: 6, marginBottom: 8 }}>
                          <input
                            type="text"
                            className="in"
                            style={{ flex: 1 }}
                            value={newSchoolName}
                            onChange={(e) => setNewSchoolName(e.target.value)}
                            placeholder="Thêm trường THPT mới (VD: THPT Lê Hồng Phong, TP. HCM)"
                          />
                          <button
                            type="button"
                            className="btn s"
                            onClick={() => {
                              const nm = newSchoolName.trim();
                              if (!nm) return;
                              const sid = `sch_${Date.now()}`;
                              setExtraSchools((prev) => [[sid, nm], ...prev]);
                              setQrSchools((prev) => [...prev, sid]);
                              setNewSchoolName('');
                              onToast?.(`Đã thêm trường “${nm}”`);
                            }}
                          >
                            Thêm trường
                          </button>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, maxHeight: 210, overflowY: 'auto', padding: 8, border: '1px solid var(--line)', borderRadius: 10 }}>
                          {allSchools.map(([sid, sName]) => (
                            <label key={sid} className="row sm" style={{ gap: 6, cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={qrSchools.includes(sid)}
                                onChange={(e) =>
                                  setQrSchools((prev) =>
                                    e.target.checked ? [...prev, sid] : prev.filter((x) => x !== sid),
                                  )
                                }
                              />
                              <span>{sName}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="df row" style={{ padding: '12px 22px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end', gap: 8 }}>
                    <button type="button" className="btn" onClick={() => setQrOpen(false)}>Hủy</button>
                    <button type="submit" className="btn p">
                      {qrType === 'qr' && qrSchools.length > 1 ? `Tạo ${qrSchools.length} QR` : 'Tạo'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
        })()}

        {/* DRAWER XEM QR (`G.pt`) */}
        {viewPt && (
          <LeadPointDrawer
            point={viewPt}
            onClose={() => setViewPt(null)}
            onOpenTestForm={(pt) => {
              setViewPt(null);
              setTestFormPt(pt);
            }}
            onToast={onToast}
          />
        )}

        {/* MODAL ĐIỀN THỬ FORM (`leadForm`) */}
        {testFormPt && (
          <LeadTestFormModal
            point={testFormPt}
            onClose={() => setTestFormPt(null)}
            onSubmitLead={(leadData, ptId) => {
              onAddLead?.(leadData);
              onIncrementLeadPoint?.(ptId);
            }}
            onToast={onToast}
          />
        )}

        {/* MODAL NHẬP CSV (`G.imp`) */}
        {impOpen && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 130, padding: 16 }} onClick={() => setImpOpen(false)}>
            <div className="panel" style={{ width: 'min(560px, 95vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
              <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Nhập danh sách CSV</h2>
                  <p className="sm mute" style={{ margin: '2px 0 0' }}>Dùng cho phiếu thu tại hội chợ hoặc buổi tư vấn ở trường THPT.</p>
                </div>
                <button type="button" className="btn s" onClick={() => setImpOpen(false)}>Đóng</button>
              </div>
              <form onSubmit={(e) => {
                e.preventDefault();
                if (!impConsent) {
                  onToast?.('Cần xác nhận đã có đồng ý xử lý dữ liệu cá nhân (Luật 91/2025/QH15).');
                  return;
                }
                if (!onImportLeadsCsv || !impText.trim()) return;
                const res = onImportLeadsCsv(impText, selectedCamp.id);
                onToast?.(`Đã nhập ${res.ok} lead.${res.dup ? ` Bỏ qua ${res.dup} số trùng.` : ''}${res.bad ? ` ${res.bad} dòng lỗi SĐT.` : ''}`);
                setImpText('');
                setImpConsent(false);
                setImpOpen(false);
              }}>
                <div style={{ padding: 20, display: 'grid', gap: 12 }}>
                  <label className="f">
                    Chọn file CSV
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => setImpText(String(reader.result || ''));
                        reader.readAsText(file, 'utf-8');
                      }}
                    />
                  </label>
                  <label className="f">
                    Hoặc dán dữ liệu: họ tên, số điện thoại, ngành
                    <textarea rows={7} style={{ width: '100%' }} value={impText} onChange={(e) => setImpText(e.target.value)} required />
                  </label>
                  <label className="ck">
                    <input type="checkbox" checked={impConsent} onChange={(e) => setImpConsent(e.target.checked)} required />
                    <span>Những người trong danh sách đã đồng ý để trường xử lý thông tin nhằm tư vấn tuyển sinh, và trường còn lưu phiếu đồng ý.</span>
                  </label>
                </div>
                <div className="df row" style={{ padding: '12px 22px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" className="btn" onClick={() => setImpOpen(false)}>Hủy</button>
                  <button type="submit" className="btn p" disabled={!impConsent || !impText.trim()}>Nhập danh sách</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL CHỈNH SỬA CHIẾN DỊCH (`G.cedit`) */}
        {editCamp && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 135, padding: 16 }} onClick={() => setEditCamp(null)}>
            <div className="panel" style={{ width: 'min(580px, 95vw)', maxHeight: '90vh', overflowY: 'auto', padding: 0, borderRadius: 16 }} onClick={(e) => e.stopPropagation()}>
              <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Chỉnh sửa chiến dịch</h2>
                  <p className="sm mute" style={{ margin: '2px 0 0' }}>{KIND_META[editCamp.kind || 'social'].label}</p>
                </div>
                <button type="button" className="btn s" onClick={() => setEditCamp(null)}>Đóng</button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!ecName.trim()) {
                    onToast?.('Nhập tên chiến dịch để tiếp tục.');
                    return;
                  }
                  if (ecFrom && ecTo && ecTo < ecFrom) {
                    onToast?.('Ngày kết thúc phải sau ngày bắt đầu.');
                    return;
                  }
                  if (!(Number(ecTarget) > 0)) {
                    onToast?.('Mục tiêu phải lớn hơn 0.');
                    return;
                  }
                  onUpdateCampaign?.(editCamp.id, {
                    name: ecName.trim(),
                    desc: ecDesc.trim(),
                    planId: ecPlan || editCamp.planId,
                    from: ecFrom,
                    to: ecTo,
                    target: Number(ecTarget),
                    budget: editCamp.kind === 'ads' ? Number(ecBudget) || 0 : editCamp.budget,
                    owner: ecOwner,
                  });
                  setEditCamp(null);
                  onToast?.('Đã cập nhật chiến dịch');
                }}
              >
                <div style={{ padding: 20, display: 'grid', gap: 12 }}>
                  <label className="f">
                    Tên chiến dịch
                    <input type="text" required value={ecName} onChange={(e) => setEcName(e.target.value)} />
                  </label>
                  <label className="f">
                    Mô tả <span className="mute" style={{ fontWeight: 400 }}>(không bắt buộc)</span>
                    <textarea rows={3} maxLength={500} value={ecDesc} onChange={(e) => setEcDesc(e.target.value)} />
                  </label>
                  <label className="f">
                    Master Plan
                    <select value={ecPlan} onChange={(e) => setEcPlan(e.target.value)}>
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.from} đến {p.to})
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="fg">
                    <label className="f">Bắt đầu<input type="date" required value={ecFrom} onChange={(e) => setEcFrom(e.target.value)} /></label>
                    <label className="f">Kết thúc<input type="date" required value={ecTo} onChange={(e) => setEcTo(e.target.value)} /></label>
                    <label className="f">
                      {editCamp.kind === 'cast' ? 'Mục tiêu số lượt đã xem' : 'Mục tiêu số lead'}
                      <input type="number" min={1} required value={ecTarget} onChange={(e) => setEcTarget(Number(e.target.value))} />
                    </label>
                    {editCamp.kind === 'ads' && (
                      <label className="f">
                        Ngân sách (đồng)
                        <input type="number" min={0} step={500000} required value={ecBudget} onChange={(e) => setEcBudget(Number(e.target.value))} />
                      </label>
                    )}
                    <label className="f">
                      Phụ trách
                      <select value={ecOwner} onChange={(e) => setEcOwner(e.target.value)}>
                        <option value="Nguyễn Thu Hà">Nguyễn Thu Hà</option>
                        <option value="Trần Quốc Nam">Trần Quốc Nam</option>
                        <option value="Lê Minh Châu">Lê Minh Châu</option>
                      </select>
                    </label>
                  </div>
                </div>
                <div className="df row" style={{ padding: '12px 22px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" className="btn" onClick={() => setEditCamp(null)}>Hủy</button>
                  <button type="submit" className="btn p">Lưu thay đổi</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {testCast && (
          <CastTestModal
            cast={testCast}
            contents={contents}
            onClose={() => setTestCast(null)}
            onToast={onToast}
          />
        )}

        {sendConfirmCast && (
          <CastSendConfirmModal
            cast={sendConfirmCast}
            audience={audiences.find((a) => a.id === sendConfirmCast.audId)}
            onClose={() => setSendConfirmCast(null)}
            onConfirmSend={async () => {
              const aud = audiences.find((a) => a.id === sendConfirmCast.audId);
              const members = (aud?.members || []).slice(0, 50);
              const recipients =
                members.length > 0
                  ? members.map((m) => ({
                      lead_id: m.id,
                      destination: sendConfirmCast.ch === 'email' ? m.email || '' : m.phone || '',
                    }))
                  : [
                      { lead_id: 'L101', destination: sendConfirmCast.ch === 'email' ? 'hs1@example.com' : '0900000101' },
                      { lead_id: 'L102', destination: sendConfirmCast.ch === 'email' ? 'hs2@example.com' : '0900000102' },
                      { lead_id: 'L103', destination: '' },
                    ];
              if (!sendConfirmCast.remoteBroadcastId) {
                onSendCastNow?.(sendConfirmCast.id);
                onToast?.(`Đã gửi “${sendConfirmCast.name}”`);
                return;
              }
              try {
                const res = await campaignSocialApi.sendBroadcast(
                  sendConfirmCast.remoteBroadcastId,
                  recipients,
                );
                onSendCastNow?.(sendConfirmCast.id, {
                  sentCount: res.sent,
                  failedCount: res.failed,
                  openCount: Math.round(res.sent * 0.35),
                  replyCount: Math.round(res.sent * 0.05),
                });
                onToast?.(`Đã gửi “${sendConfirmCast.name}”: ${res.sent} thành công, ${res.failed} lỗi.`);
              } catch {
                onSendCastNow?.(sendConfirmCast.id);
                onToast?.(`Đã gửi “${sendConfirmCast.name}” (local)`);
              }
            }}
          />
        )}
      </>
    );
  }

  // LIST VIEW (`V.camps`)
  return (
    <>
      <div className="head">
        <div>
          <h1>Chiến dịch</h1>
          <p>Mỗi chiến dịch thuộc một loại và nằm trong một Master Plan.</p>
        </div>
        <button type="button" className="btn p big" onClick={() => setWizOpen(true)}>
          <Icon name="plus" size={16} /> Tạo chiến dịch
        </button>
      </div>

      <div className="tys k5" role="group" aria-label="Loại chiến dịch">
        <button
          type="button"
          className={`t-all${camps.length ? '' : ' nil'}`}
          aria-pressed={kindFilter === ''}
          onClick={() => setKindFilter('')}
        >
          <span className="ib"><Icon name="megaphone" size={18} /></span>
          <span>Tất cả</span>
          <b>{camps.filter((c) => (!planFilter || c.planId === planFilter) && (!statusFilter || getCampStatusKey(c) === statusFilter)).length}</b>
        </button>
        {(Object.keys(KIND_META) as CampaignKind[]).map((k) => {
          const count = camps.filter(
            (c) =>
              (c.kind || 'social') === k &&
              (!planFilter || c.planId === planFilter) &&
              (!statusFilter || getCampStatusKey(c) === statusFilter),
          ).length;
          return (
            <button
              key={k}
              type="button"
              className={`k-${k}${count ? '' : ' nil'}`}
              aria-pressed={kindFilter === k}
              onClick={() => setKindFilter(k)}
            >
              <span className="ib"><Icon name={KIND_META[k].icon} size={18} /></span>
              <span className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                {KIND_META[k].label}
                <span
                  className="inf gdu-tip"
                  role="img"
                  data-tip={KIND_META[k].desc}
                  aria-label={KIND_META[k].desc}
                >
                  <Icon name="info" size={14} />
                </span>
              </span>
              <b>{count}</b>
            </button>
          );
        })}
      </div>

      <div className="lbar">
        <label className="srch">
          <Icon name="search" size={15} />
          <input type="search" placeholder="Tìm theo tên" aria-label="Tìm theo tên" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className="in wd" aria-label="Master Plan" value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}>
          <option value="">Mọi Master Plan</option>
          {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="in" aria-label="Trạng thái" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Mọi trạng thái</option>
          <option value="run">Đang chạy</option>
          <option value="soon">Sắp chạy</option>
          <option value="draft">Bản nháp</option>
          <option value="paused">Tạm dừng</option>
          <option value="wait">Chờ Master Plan</option>
          <option value="done">Đã kết thúc</option>
        </select>
      </div>

      <section className="panel lpn">
        <div className="tw">
          <table className="ltb">
            <thead>
              <tr>
                <th className="n">STT</th>
                <th>Chiến dịch</th>
                <th>Loại</th>
                <th>Master Plan</th>
                <th>Trạng thái</th>
                <th>Thời gian</th>
                <th>Kết quả</th>
                <th>Ngân sách</th>
                <th className="ct">Phụ trách</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((c, idx) => {
                const k: CampaignKind = c.kind || 'social';
                const OWNER_META: Record<string, [string, string, string]> = {
                  'Nguyễn Thu Hà': ['TH', 'thuha@gdu.example', '#7C3AED'],
                  'Trần Quốc Nam': ['QN', 'quocnam@gdu.example', '#BE5504'],
                  'Lê Minh Châu': ['MC', 'minhchau@gdu.example', '#15803D'],
                };
                const meta = OWNER_META[c.owner];
                const parts = (c.owner || '').trim().split(/\s+/).filter(Boolean);
                const init = meta
                  ? meta[0]
                  : parts.length > 1
                    ? `${parts[parts.length - 2][0]}${parts[parts.length - 1][0]}`.toUpperCase()
                    : (c.owner || '?').slice(0, 1).toUpperCase();
                const tip = meta ? `${c.owner}\n${meta[1]}` : c.owner;
                const cLeadsCount = leads.filter((l) => l.campId === c.id).length;
                const cSpend = ads.filter((a) => a.campId === c.id).reduce((s, a) => s + a.spend, 0);
                const leadPct = c.target ? Math.min(100, (cLeadsCount / c.target) * 100) : 0;
                const budPct = c.budget ? Math.min(100, (cSpend / c.budget) * 100) : 0;
                const cCasts = casts.filter((x) => x.campId === c.id);
                const castOpen = cCasts.reduce((s, x) => s + (x.openCount || 0), 0);
                const castReply = cCasts.reduce((s, x) => s + (x.replyCount || 0), 0);
                return (
                  <tr key={c.id}>
                    <td className="n">{idx + 1}</td>
                    <td>
                      <button type="button" className="link" onClick={() => { setDetailTab('detail'); setSelectedId(c.id); }}>
                        {c.name}
                      </button>
                      {c.desc && <div className="sm mute ds1">{c.desc}</div>}
                    </td>
                    <td>
                      <span className={`lty row k-${k}`}>
                        <Icon name={KIND_META[k].icon} size={15} />
                        {KIND_META[k].label}
                      </span>
                    </td>
                    <td className="sm">{planNameOf(c.planId)}</td>
                    <td>
                      <span className="sts">
                        <span className={`tag ${c.on ? 'good' : 'warn'}`}>{c.on ? 'Đang chạy' : 'Tạm dừng'}</span>
                      </span>
                    </td>
                    <td className="tm sm">
                      {formatDisplayDate(c.from)}
                      <br />
                      {formatDisplayDate(c.to)}
                    </td>
                    <td style={{ minWidth: 120 }}>
                      {k === 'cast' ? (
                        <>
                          <div className="sm">{castOpen}/{c.target} lượt xem</div>
                          <div className="bar"><i style={{ width: `${c.target ? Math.min(100, (castOpen / c.target) * 100) : 0}%` }} /></div>
                          <div style={{ height: 5 }} />
                          <div className="sm">{castReply}/{Math.max(1, Math.round(c.target / 10))} phản hồi</div>
                          <div className="bar"><i style={{ width: `${Math.min(100, (castReply / Math.max(1, Math.round(c.target / 10))) * 100)}%` }} /></div>
                        </>
                      ) : (
                        <>
                          <div className="sm">{cLeadsCount}/{c.target} lead</div>
                          <div className="bar"><i style={{ width: `${leadPct}%` }} /></div>
                        </>
                      )}
                    </td>
                    <td style={{ minWidth: 120 }}>
                      {k === 'ads' && c.budget ? (
                        <>
                          <div className="sm">{(cSpend / 1_000_000).toFixed(1)}/{(c.budget / 1_000_000).toFixed(0)} triệu đồng</div>
                          <div className="bar"><i style={{ width: `${budPct}%` }} /></div>
                        </>
                      ) : (
                        <span className="sm mute">Không dùng</span>
                      )}
                    </td>
                    <td className="ct">
                      <button
                        type="button"
                        className="who gdu-tip gdu-tip-right"
                        style={{ background: meta ? meta[2] : '#5A5E70' }}
                        data-tip={tip}
                        aria-label={tip}
                      >
                        {init}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="dots"
                        aria-label={`Thao tác với ${c.name}`}
                        aria-expanded={menuState?.camp.id === c.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          const r = e.currentTarget.getBoundingClientRect();
                          setMenuState((prev) =>
                            prev?.camp.id === c.id
                              ? null
                              : {
                                  camp: c,
                                  left: Math.max(8, Math.min(window.innerWidth - 210, r.right - 200)),
                                  top: r.bottom + 6,
                                },
                          );
                        }}
                      >
                        <Icon name="ellipsis-vertical" size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {menuState && (
        <div
          ref={menuRef}
          id="menu"
          role="menu"
          style={{ display: 'block', top: menuState.top, left: menuState.left }}
        >
          <button
            type="button"
            role="menuitem"
            className={menuState.camp.on ? 'r' : 'b'}
            onClick={() => {
              onToggle(menuState.camp.id);
              setMenuState(null);
            }}
          >
            <Icon name={menuState.camp.on ? 'pause' : 'play'} size={16} />
            <span>{menuState.camp.on ? 'Tạm dừng' : 'Kích hoạt'}</span>
          </button>
          <hr />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setDetailTab('detail');
              setSelectedId(menuState.camp.id);
              setMenuState(null);
            }}
          >
            <Icon name="eye" size={16} />
            <span>Mở</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              openEditCamp(menuState.camp);
              setMenuState(null);
            }}
          >
            <Icon name="pencil" size={16} />
            <span>Chỉnh sửa</span>
          </button>
          {onDeleteCampaign && (
            <>
              <hr />
              <button
                type="button"
                role="menuitem"
                className="r"
                onClick={() => {
                  setDelCamp(menuState.camp);
                  setMenuState(null);
                }}
              >
                <Icon name="trash-2" size={16} />
                <span>Xóa</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* WIZARD TẠO CHIẾN DỊCH */}
      {wizOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 130, padding: 16 }} onClick={() => setWizOpen(false)}>
          <div className="panel" style={{ width: 'min(640px, 95vw)', maxHeight: '90vh', overflowY: 'auto', padding: 0, borderRadius: 16 }} onClick={(e) => e.stopPropagation()}>
            <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Tạo chiến dịch mới</h2>
              <button type="button" className="btn s" onClick={() => setWizOpen(false)}>Đóng</button>
            </div>
            <form onSubmit={handleCreateCampaign}>
              <div style={{ padding: 20, display: 'grid', gap: 14 }}>
                <div className="sub">Chọn loại chiến dịch</div>
                <div className="ops" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {(Object.keys(KIND_META) as CampaignKind[]).map((k) => (
                    <button key={k} type="button" aria-pressed={wizKind === k} onClick={() => setWizKind(k)}>
                      <b>{KIND_META[k].label}</b>
                      <small>{KIND_META[k].desc}</small>
                    </button>
                  ))}
                </div>
                <label className="f">Tên chiến dịch<input type="text" required value={wizName} onChange={(e) => setWizName(e.target.value)} placeholder="Ví dụ: Truyền thông tuyển sinh CNTT 2027" /></label>
                <label className="f">Mô tả<textarea rows={2} value={wizDesc} onChange={(e) => setWizDesc(e.target.value)} /></label>
                <div className="fg">
                  <label className="f">Master Plan
                    <select value={wizPlan} onChange={(e) => setWizPlan(e.target.value)}>
                      {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </label>
                  <label className="f">Đối tượng
                    <select value={wizAud} onChange={(e) => setWizAud(e.target.value)}>
                      <option>Học sinh lớp 12</option>
                      <option>Phụ huynh</option>
                      <option>Cử nhân, người đi làm</option>
                    </select>
                  </label>
                </div>
                <div className="fg">
                  <label className="f">Mục tiêu lead<input type="number" min={1} value={wizTarget} onChange={(e) => setWizTarget(Number(e.target.value))} /></label>
                  <label className="f">Ngân sách (triệu đồng)<input type="number" min={0} value={wizBudget} onChange={(e) => setWizBudget(Number(e.target.value))} /></label>
                </div>
              </div>
              <div className="df row" style={{ padding: '12px 22px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setWizOpen(false)}>Hủy</button>
                <button type="submit" className="btn p">Tạo chiến dịch</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL CHỈNH SỬA CHIẾN DỊCH TỪ DANH SÁCH (`G.cedit`) */}
      {editCamp && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 135, padding: 16 }} onClick={() => setEditCamp(null)}>
          <div className="panel" style={{ width: 'min(580px, 95vw)', maxHeight: '90vh', overflowY: 'auto', padding: 0, borderRadius: 16 }} onClick={(e) => e.stopPropagation()}>
            <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>Chỉnh sửa chiến dịch</h2>
                <p className="sm mute" style={{ margin: '2px 0 0' }}>{KIND_META[editCamp.kind || 'social'].label}</p>
              </div>
              <button type="button" className="btn s" onClick={() => setEditCamp(null)}>Đóng</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!ecName.trim()) {
                  onToast?.('Nhập tên chiến dịch để tiếp tục.');
                  return;
                }
                if (ecFrom && ecTo && ecTo < ecFrom) {
                  onToast?.('Ngày kết thúc phải sau ngày bắt đầu.');
                  return;
                }
                if (!(Number(ecTarget) > 0)) {
                  onToast?.('Mục tiêu phải lớn hơn 0.');
                  return;
                }
                onUpdateCampaign?.(editCamp.id, {
                  name: ecName.trim(),
                  desc: ecDesc.trim(),
                  planId: ecPlan || editCamp.planId,
                  from: ecFrom,
                  to: ecTo,
                  target: Number(ecTarget),
                  budget: editCamp.kind === 'ads' ? Number(ecBudget) || 0 : editCamp.budget,
                  owner: ecOwner,
                });
                setEditCamp(null);
                onToast?.('Đã cập nhật chiến dịch');
              }}
            >
              <div style={{ padding: 20, display: 'grid', gap: 12 }}>
                <label className="f">
                  Tên chiến dịch
                  <input type="text" required value={ecName} onChange={(e) => setEcName(e.target.value)} />
                </label>
                <label className="f">
                  Mô tả <span className="mute" style={{ fontWeight: 400 }}>(không bắt buộc)</span>
                  <textarea rows={3} maxLength={500} value={ecDesc} onChange={(e) => setEcDesc(e.target.value)} />
                </label>
                <label className="f">
                  Master Plan
                  <select value={ecPlan} onChange={(e) => setEcPlan(e.target.value)}>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.from} đến {p.to})
                      </option>
                    ))}
                  </select>
                </label>
                <div className="fg">
                  <label className="f">Bắt đầu<input type="date" required value={ecFrom} onChange={(e) => setEcFrom(e.target.value)} /></label>
                  <label className="f">Kết thúc<input type="date" required value={ecTo} onChange={(e) => setEcTo(e.target.value)} /></label>
                  <label className="f">
                    {editCamp.kind === 'cast' ? 'Mục tiêu số lượt đã xem' : 'Mục tiêu số lead'}
                    <input type="number" min={1} required value={ecTarget} onChange={(e) => setEcTarget(Number(e.target.value))} />
                  </label>
                  {editCamp.kind === 'ads' && (
                    <label className="f">
                      Ngân sách (đồng)
                      <input type="number" min={0} step={500000} required value={ecBudget} onChange={(e) => setEcBudget(Number(e.target.value))} />
                    </label>
                  )}
                  <label className="f">
                    Phụ trách
                    <select value={ecOwner} onChange={(e) => setEcOwner(e.target.value)}>
                      <option value="Nguyễn Thu Hà">Nguyễn Thu Hà</option>
                      <option value="Trần Quốc Nam">Trần Quốc Nam</option>
                      <option value="Lê Minh Châu">Lê Minh Châu</option>
                    </select>
                  </label>
                </div>
              </div>
              <div className="df row" style={{ padding: '12px 22px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setEditCamp(null)}>Hủy</button>
                <button type="submit" className="btn p">Lưu thay đổi</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {delCamp && onDeleteCampaign && (() => {
        const innerCount =
          localPosts.filter((p) => p.campId === delCamp.id).length +
          ads.filter((a) => a.campId === delCamp.id).length +
          casts.filter((k) => k.campId === delCamp.id).length +
          leadPoints.filter((pt) => pt.campId === delCamp.id).length;
        return (
          <ConfirmDeleteModal
            title="Xóa chiến dịch"
            itemName={delCamp.name}
            warning={innerCount > 0 ? `${innerCount} mục đã lập bên trong cũng bị xóa.` : undefined}
            onCancel={() => setDelCamp(null)}
            onConfirm={() => {
              const nm = delCamp.name;
              onDeleteCampaign(delCamp.id);
              setDelCamp(null);
              onToast?.(`Đã xóa “${nm}”`);
            }}
          />
        );
      })()}
    </>
  );
}
