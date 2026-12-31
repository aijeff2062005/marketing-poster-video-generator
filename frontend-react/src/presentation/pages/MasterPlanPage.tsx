import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatDisplayDate,
  todayIsoDay,
  type AdItem,
  type CampaignItem,
  type CampaignKind,
  type CastItem,
  type LeadItem,
  type MasterPlan,
} from '../../application/useCampaignStore';
import { exportLeadsCsv } from '../../domain/sentimentHelpers';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Icon, type IconName } from '../components/Icons';
import { LeadTable } from '../components/LeadTable';

const STATUS_META: Record<MasterPlan['status'], [string, string]> = {
  active: ['Đang thực hiện', 'good'],
  paused: ['Tạm dừng', 'warn'],
  draft: ['Bản nháp', ''],
  done: ['Đã kết thúc', ''],
};

const KIND_META: Record<CampaignKind, { label: string; icon: IconName; desc: string }> = {
  social: {
    label: 'Organic Social',
    icon: 'megaphone',
    desc: 'Đăng bài tự nhiên trên các mạng xã hội của trường',
  },
  ads: {
    label: 'Paid Media',
    icon: 'wallet',
    desc: 'Quảng cáo trả phí, đo theo chi phí mỗi lead',
  },
  cast: {
    label: 'Direct Marketing',
    icon: 'send',
    desc: 'Gửi email, Zalo, SMS trực tiếp tới tệp đối tượng',
  },
  lead: {
    label: 'Web & Event',
    icon: 'qr-code',
    desc: 'Landing page, form web và QR tại sự kiện, trường THPT',
  },
};

const OWNER_META: Record<string, [string, string, string]> = {
  'Nguyễn Thu Hà': ['TH', 'thuha@gdu.example', '#7C3AED'],
  'Trần Quốc Nam': ['QN', 'quocnam@gdu.example', '#BE5504'],
  'Lê Minh Châu': ['MC', 'minhchau@gdu.example', '#15803D'],
  TH: ['TH', 'thuha@gdu.example', '#7C3AED'],
  QN: ['QN', 'quocnam@gdu.example', '#BE5504'],
  MC: ['MC', 'minhchau@gdu.example', '#15803D'],
};

function renderOwnerAvatar(owner: string) {
  const meta = OWNER_META[owner];
  const parts = (owner || '').trim().split(/\s+/).filter(Boolean);
  const init = meta
    ? meta[0]
    : parts.length > 1
      ? `${parts[parts.length - 2][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : (owner || '?').slice(0, 1).toUpperCase();
  const color = meta ? meta[2] : '#5A5E70';
  const tip = meta
    ? `${owner.length <= 3 ? (owner === 'TH' ? 'Nguyễn Thu Hà' : owner === 'QN' ? 'Trần Quốc Nam' : 'Lê Minh Châu') : owner}\n${meta[1]}`
    : owner;
  return (
    <button
      type="button"
      className="who gdu-tip gdu-tip-right"
      style={{ background: color }}
      data-tip={tip}
      aria-label={tip}
    >
      {init}
    </button>
  );
}

function toIsoFallback(ddmmyyyy: string): string {
  const m = ddmmyyyy.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : ddmmyyyy;
}

export function MasterPlanPage({
  plans,
  camps = [],
  leads = [],
  ads = [],
  casts = [],
  initialSelectedPlanId,
  onClearInitialPlan,
  navResetKey,
  onAddPlan,
  onUpdatePlan,
  onDeletePlan,
  onAddCampaign,
  onToggleCampaign,
  onOpenCampaign,
  onToast,
}: {
  plans: MasterPlan[];
  camps?: CampaignItem[];
  leads?: LeadItem[];
  ads?: AdItem[];
  casts?: CastItem[];
  initialSelectedPlanId?: string | null;
  onClearInitialPlan?: () => void;
  navResetKey?: number;
  onAddPlan: (p: Omit<MasterPlan, 'id'>) => MasterPlan | void;
  onUpdatePlan?: (id: string, patch: Partial<MasterPlan>) => void;
  onDeletePlan?: (id: string) => void;
  onAddCampaign?: (c: Omit<CampaignItem, 'id'>) => void;
  onToggleCampaign?: (id: string) => void;
  onOpenCampaign?: (campId: string) => void;
  onToast?: (msg: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [q, setQ] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(initialSelectedPlanId || null);
  const [detailTab, setDetailTab] = useState<'overview' | 'leads'>('overview');

  useEffect(() => {
    if (navResetKey && navResetKey > 0 && !initialSelectedPlanId) {
      setSelectedPlanId(null);
      setDetailTab('overview');
    }
  }, [navResetKey, initialSelectedPlanId]);

  useEffect(() => {
    if (initialSelectedPlanId) {
      setSelectedPlanId(initialSelectedPlanId);
      setDetailTab('overview');
      onClearInitialPlan?.();
    }
  }, [initialSelectedPlanId, onClearInitialPlan]);

  // Sub-campaign context menu (`MN.camp`) inside Master Plan detail
  const [campMenu, setCampMenu] = useState<{ camp: CampaignItem; top: number; left: number } | null>(null);
  const campMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!campMenu) return;
    const close = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest('.dots') || campMenuRef.current?.contains(t)) return;
      setCampMenu(null);
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [campMenu]);

  // Create/Edit modal (`G.pled`)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [fName, setFName] = useState('');
  const [fGoal, setFGoal] = useState('');
  const [fFrom, setFFrom] = useState('2027-01-01');
  const [fTo, setFTo] = useState('2027-08-31');
  const [fTarget, setFTarget] = useState(120);
  const [fBudget, setFBudget] = useState(30);
  const [fOwner, setFOwner] = useState('Nguyễn Thu Hà');
  const [fPreKinds, setFPreKinds] = useState<CampaignKind[]>([]);

  // Quick child campaign modal inside Master Plan detail
  const [childCampOpen, setChildCampOpen] = useState(false);
  const [ccKind, setCcKind] = useState<CampaignKind>('social');
  const [ccName, setCcName] = useState('');
  const [ccDesc, setCcDesc] = useState('');
  const [ccBudget, setCcBudget] = useState(10);
  const [ccTarget, setCcTarget] = useState(100);

  // Context menu
  const [menuState, setMenuState] = useState<{ plan: MasterPlan; top: number; left: number } | null>(null);
  const [delPlan, setDelPlan] = useState<MasterPlan | null>(null);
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

  const openCreateModal = () => {
    setEditingPlanId(null);
    setFName('');
    setFGoal('');
    setFFrom('2027-01-01');
    setFTo('2027-08-31');
    setFTarget(120);
    setFBudget(30);
    setFOwner('Nguyễn Thu Hà');
    setFPreKinds([]);
    setModalOpen(true);
  };

  const openEditModal = (p: MasterPlan) => {
    setEditingPlanId(p.id);
    setFName(p.name);
    setFGoal(p.goal || '');
    setFFrom(p.fromIso || toIsoFallback(p.from));
    setFTo(p.toIso || toIsoFallback(p.to));
    setFTarget(p.leadTarget);
    setFBudget(p.budgetM);
    setFOwner(p.owner);
    setModalOpen(true);
  };

  const getPlanDisplayStatus = (p: MasterPlan): 'active' | 'upcoming' | 'paused' | 'draft' | 'done' => {
    if (p.status === 'draft') return 'draft';
    if (p.status === 'paused') return 'paused';
    if (p.status === 'done') return 'done';
    const today = todayIsoDay();
    const f = p.fromIso || toIsoFallback(p.from);
    const t = p.toIso || toIsoFallback(p.to);
    if (f && f > today) return 'upcoming';
    if (t && t < today) return 'done';
    return 'active';
  };

  const filtered = useMemo(() => {
    const qLow = q.trim().toLowerCase();
    return plans.filter(
      (p) =>
        (!statusFilter || getPlanDisplayStatus(p) === statusFilter) &&
        (!qLow || p.name.toLowerCase().includes(qLow) || (p.goal || '').toLowerCase().includes(qLow)),
    );
  }, [plans, statusFilter, q]);

  const selectedPlan = selectedPlanId ? plans.find((p) => p.id === selectedPlanId) || null : null;

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fName.trim()) return;
    const fromDisp = formatDisplayDate(fFrom);
    const toDisp = formatDisplayDate(fTo);
    if (editingPlanId && onUpdatePlan) {
      onUpdatePlan(editingPlanId, {
        name: fName.trim(),
        goal: fGoal.trim(),
        from: fromDisp,
        to: toDisp,
        fromIso: fFrom,
        toIso: fTo,
        leadTarget: Number(fTarget) || 100,
        budgetM: Number(fBudget) || 0,
        owner: fOwner.trim() || 'Nguyễn Thu Hà',
      });
      onToast?.(`Đã cập nhật “${fName.trim()}”`);
    } else {
      const created = onAddPlan({
        name: fName.trim(),
        goal: fGoal.trim(),
        from: fromDisp,
        to: toDisp,
        fromIso: fFrom,
        toIso: fTo,
        status: 'draft',
        campaignsCount: fPreKinds.length,
        leads: 0,
        leadTarget: Number(fTarget) || 100,
        spentM: 0,
        budgetM: Number(fBudget) || 0,
        owner: fOwner.trim() || 'Nguyễn Thu Hà',
      });
      if (created && onAddCampaign && fPreKinds.length > 0) {
        fPreKinds.forEach((k) => {
          onAddCampaign({
            planId: created.id,
            kind: k,
            name: `${KIND_META[k].label} - ${fName.trim()}`,
            desc: KIND_META[k].desc,
            topic: 'Tuyển sinh',
            aud: 'Học sinh lớp 12',
            from: fFrom,
            to: fTo,
            target: Math.max(10, Math.round((Number(fTarget) || 100) / fPreKinds.length)),
            budget: k === 'ads' ? Math.round((Number(fBudget) || 0) * 1_000_000) : 0,
            on: false,
            owner: fOwner.trim() || 'Nguyễn Thu Hà',
            channels: k === 'cast' ? ['zalo'] : k === 'lead' ? ['fb'] : ['fb', 'ig'],
          });
        });
      }
      onToast?.(
        fPreKinds.length > 0
          ? `Đã tạo Master Plan “${fName.trim()}” kèm ${fPreKinds.length} chiến dịch khung`
          : `Đã tạo Master Plan “${fName.trim()}”`,
      );
    }
    setModalOpen(false);
  };

  // DETAIL VIEW (`V.plan`)
  if (selectedPlan) {
    const childCamps = camps.filter((c) => c.planId === selectedPlan.id);
    const childIds = new Set(childCamps.map((c) => c.id));
    const planLeads = leads.filter((l) => childIds.has(l.campId));
    const totalLeads = Math.max(planLeads.length, selectedPlan.leads);
    const planAds = ads.filter((a) => childIds.has(a.campId));
    const totalSpent = planAds.reduce((s, a) => s + a.spend, 0) || Math.round(selectedPlan.spentM * 1_000_000);
    const totalBudget = Math.round(selectedPlan.budgetM * 1_000_000);
    const adLeadsCount = planAds.reduce((s, a) => s + a.leads, 0);
    const cpl = adLeadsCount > 0 ? Math.round(totalSpent / adLeadsCount) : 0;

    const allocatedVnd = childCamps.reduce((s, c) => s + (c.budget || 0), 0);
    const allocatedM = Math.round(allocatedVnd / 100_000) / 10;

    const pFromIso = selectedPlan.fromIso || toIsoFallback(selectedPlan.from);
    const pToIso = selectedPlan.toIso || toIsoFallback(selectedPlan.to);
    const pFrom = new Date(`${pFromIso}T00:00:00`).getTime();
    const pTo = Math.max(pFrom + 86400000, new Date(`${pToIso}T23:59:59`).getTime());
    const pctPos = (iso: string) => {
      const ts = new Date(`${iso}T00:00:00`).getTime();
      return Math.max(0, Math.min(100, ((ts - pFrom) / (pTo - pFrom)) * 100));
    };

    const totalDays = Math.max(1, Math.round((pTo - pFrom) / 86400000) + 1);
    const elapsedDays = Math.max(0, Math.min(totalDays, Math.ceil((Date.now() - pFrom) / 86400000)));
    const timePct = Math.round((elapsedDays / totalDays) * 100);

    const months: string[] = [];
    {
      const [y0, m0] = pFromIso.slice(0, 7).split('-').map(Number);
      const d = new Date(y0, (m0 || 1) - 1, 1);
      while (d.getTime() < pTo) {
        const pad = (n: number) => String(n).padStart(2, '0');
        months.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-01T00:00`);
        d.setMonth(d.getMonth() + 1);
      }
    }
    const every = Math.max(1, Math.ceil(months.length / 10));
    const todayIso = todayIsoDay();
    const showToday = todayIso >= pFromIso && todayIso <= pToIso;
    const todayPct = pctPos(todayIso);

    const fmtMoney = (v: number) => `${v.toLocaleString('en-US')} đ`;
    const fmtM = (vnd: number) => {
      const v = vnd / 1_000_000;
      if (v > 0 && v < 0.1) return '<0.1';
      return v.toLocaleString('en-US', { maximumFractionDigits: 1 });
    };

    const kpiCard = (title: string, icon: IconName, value: string, footer: React.ReactNode) => (
      <div className="kpi">
        <div className="row sp">
          <span>{title}</span>
          <span className="ib">
            <Icon name={icon} size={18} />
          </span>
        </div>
        <b>{value}</b>
        <div className="kx">{footer}</div>
      </div>
    );

    const meter = (val: number, max: number, label: string) => (
      <>
        <div className="sm">{label}</div>
        <div className="bar">
          <i style={{ width: `${max ? Math.min(100, (val / max) * 100) : 0}%` }} />
        </div>
      </>
    );

    return (
      <>
        <button type="button" className="back" onClick={() => setSelectedPlanId(null)}>
          <Icon name="arrow-left" size={16} /> Master Plan
        </button>
        <div className="head">
          <div>
            <h1>
              {selectedPlan.name}{' '}
              <span className="sts">
                <span className={`tag ${STATUS_META[selectedPlan.status][1]}`}>
                  {STATUS_META[selectedPlan.status][0]}
                </span>
              </span>
            </h1>
            <p>
              {selectedPlan.goal ? `${selectedPlan.goal}. ` : ''}
              Từ {selectedPlan.from} đến {selectedPlan.to}. Phụ trách: {selectedPlan.owner}.
            </p>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={() => openEditModal(selectedPlan)}>
              <Icon name="pencil" size={15} /> Chỉnh sửa
            </button>
            {onUpdatePlan && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const next = selectedPlan.status === 'active' ? 'paused' : 'active';
                  onUpdatePlan(selectedPlan.id, { status: next });
                  onToast?.(
                    next === 'paused'
                      ? `Đã tạm dừng “${selectedPlan.name}”`
                      : `Đã tiếp tục “${selectedPlan.name}”`,
                  );
                }}
              >
                {selectedPlan.status === 'active' ? 'Tạm dừng' : 'Bắt đầu thực hiện'}
              </button>
            )}
            {onAddCampaign && (
              <button
                type="button"
                className="btn p"
                onClick={() => {
                  setCcKind('social');
                  setCcName('');
                  setCcDesc('');
                  setCcBudget(10);
                  setCcTarget(100);
                  setChildCampOpen(true);
                }}
              >
                <Icon name="plus" size={15} /> Thêm chiến dịch
              </button>
            )}
            {selectedPlan.status === 'draft' && onDeletePlan && (
              <button
                type="button"
                className="btn"
                style={{ color: '#B42318' }}
                onClick={() => setDelPlan(selectedPlan)}
              >
                Xóa
              </button>
            )}
          </div>
        </div>

        {selectedPlan.status !== 'active' && (
          <p className="note" style={{ marginBottom: 18 }}>
            Master Plan chưa thực hiện. Các chiến dịch bên trong sẽ không đăng bài, gửi tin hay chạy quảng cáo cho đến khi bắt đầu.
          </p>
        )}

        {childCampOpen && onAddCampaign && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 135,
              padding: 16,
            }}
            onClick={() => setChildCampOpen(false)}
          >
            <div
              className="panel"
              style={{ width: 'min(520px, 95vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Thêm chiến dịch</h2>
                  <p className="sm mute" style={{ margin: '2px 0 0' }}>
                    Master Plan: <b>{selectedPlan.name}</b>
                  </p>
                </div>
                <button type="button" className="btn s" onClick={() => setChildCampOpen(false)}>
                  Đóng
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!ccName.trim()) return;
                  onAddCampaign({
                    planId: selectedPlan.id,
                    kind: ccKind,
                    name: ccName.trim(),
                    desc: ccDesc.trim(),
                    topic: 'Tuyển sinh',
                    aud: 'Học sinh lớp 12',
                    from: pFromIso || todayIsoDay(),
                    to: pToIso || '2027-08-31',
                    target: Number(ccTarget) || 100,
                    budget: Number(ccBudget) * 1_000_000,
                    on: true,
                    owner: selectedPlan.owner || 'Nguyễn Thu Hà',
                    channels: ccKind === 'cast' ? ['zalo'] : ccKind === 'lead' ? ['fb'] : ['fb', 'ig'],
                  });
                  setChildCampOpen(false);
                  onToast?.(`Đã tạo chiến dịch “${ccName.trim()}”`);
                }}
              >
                <div style={{ padding: 20, display: 'grid', gap: 12 }}>
                  <label className="f">
                    Loại chiến dịch
                    <select value={ccKind} onChange={(e) => setCcKind(e.target.value as CampaignKind)}>
                      <option value="social">Organic Social (Đăng bài mạng xã hội)</option>
                      <option value="ads">Paid Media (Quảng cáo trả phí)</option>
                      <option value="cast">Direct Marketing (Email / Zalo / SMS)</option>
                      <option value="lead">Web &amp; Event (Landing page / QR)</option>
                    </select>
                  </label>
                  <label className="f">
                    Tên chiến dịch
                    <input
                      value={ccName}
                      onChange={(e) => setCcName(e.target.value)}
                      required
                      placeholder="VD: Giới thiệu ngành trên mạng xã hội"
                    />
                  </label>
                  <label className="f">
                    Mô tả ngắn
                    <textarea
                      rows={2}
                      value={ccDesc}
                      onChange={(e) => setCcDesc(e.target.value)}
                      placeholder="Mục tiêu hoặc đối tượng chính..."
                    />
                  </label>
                  <div className="fg">
                    <label className="f">
                      Ngân sách (triệu VND)
                      <input
                        type="number"
                        min={0}
                        value={ccBudget}
                        onChange={(e) => setCcBudget(Number(e.target.value))}
                      />
                    </label>
                    <label className="f">
                      Mục tiêu Lead
                      <input
                        type="number"
                        min={0}
                        value={ccTarget}
                        onChange={(e) => setCcTarget(Number(e.target.value))}
                      />
                    </label>
                  </div>
                </div>
                <div
                  className="df row"
                  style={{
                    padding: '12px 22px',
                    borderTop: '1px solid var(--line)',
                    justifyContent: 'flex-end',
                    gap: 8,
                  }}
                >
                  <button type="button" className="btn" onClick={() => setChildCampOpen(false)}>
                    Hủy
                  </button>
                  <button type="submit" className="btn p">
                    Tạo chiến dịch
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="types" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={detailTab === 'overview'}
            onClick={() => setDetailTab('overview')}
          >
            Tổng quan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={detailTab === 'leads'}
            onClick={() => setDetailTab('leads')}
          >
            Danh sách lead <b className="tn">{totalLeads}</b>
          </button>
        </div>

        {detailTab === 'overview' ? (
          <>
            <div className="kpis pk">
              {kpiCard(
                'Lead',
                'user-plus',
                totalLeads.toLocaleString('en-US'),
                meter(totalLeads, selectedPlan.leadTarget, `Mục tiêu ${selectedPlan.leadTarget.toLocaleString('en-US')}`),
              )}
              {kpiCard(
                'Đã chi quảng cáo',
                'wallet',
                fmtMoney(totalSpent),
                meter(totalSpent, totalBudget, `Ngân sách ${fmtMoney(totalBudget)}`),
              )}
              {kpiCard(
                'Chi phí mỗi lead',
                'mouse-pointer-click',
                cpl ? fmtMoney(cpl) : '–',
                <div className="sm mute">Tính trên {adLeadsCount} lead từ quảng cáo</div>,
              )}
              {kpiCard(
                'Thời gian',
                'calendar-days',
                `${timePct}%`,
                meter(elapsedDays, totalDays, `Ngày ${elapsedDays}/${totalDays}`),
              )}
            </div>

            {/* Monthly Gantt (`Lịch tổng`) */}
            <section className="panel">
              <h2>Lịch tổng</h2>
              {childCamps.length === 0 ? (
                <p className="mute">Chưa có chiến dịch. Bấm “Thêm chiến dịch” để lập kế hoạch.</p>
              ) : (
                <div className="gt">
                  <div className="gh">
                    <span />
                    <div>
                      {months.map((m, idx) => (
                        <i key={m} style={{ left: `${pctPos(m.slice(0, 10))}%` }}>
                          {idx % every === 0 ? `${m.slice(5, 7)}/${m.slice(0, 4)}` : ''}
                        </i>
                      ))}
                    </div>
                  </div>
                  {childCamps.map((c) => {
                    const kind: CampaignKind = c.kind || 'social';
                    const left = pctPos(c.from);
                    const right = pctPos(c.to);
                    const isActive = c.on && selectedPlan.status === 'active';
                    return (
                      <div key={c.id} className={`gr k-${kind}`}>
                        <button
                          type="button"
                          className="link"
                          onClick={() => onOpenCampaign?.(c.id)}
                        >
                          {c.name}
                        </button>
                        <div>
                          {months.map((m) => (
                            <s key={m} style={{ left: `${pctPos(m.slice(0, 10))}%` }} />
                          ))}
                          <button
                            type="button"
                            className={`gb${isActive ? '' : ' off'}`}
                            style={{ left: `${left}%`, width: `${Math.max(1.5, right - left)}%` }}
                            title={`${c.name}\n${KIND_META[kind].label}\n${formatDisplayDate(c.from)} đến ${formatDisplayDate(c.to)}`}
                            aria-label={`${c.name}, ${formatDisplayDate(c.from)} đến ${formatDisplayDate(c.to)}`}
                            onClick={() => onOpenCampaign?.(c.id)}
                          >
                            <Icon name={KIND_META[kind].icon} size={15} />
                          </button>
                          {showToday && <u style={{ left: `${todayPct}%` }} />}
                        </div>
                      </div>
                    );
                  })}
                  {showToday && <p className="sm mute mts">Vạch đỏ là hôm nay.</p>}
                </div>
              )}
            </section>

            {/* Chiến dịch trong kế hoạch */}
            <section className="panel mt">
              <h2>Chiến dịch trong kế hoạch</h2>
              <div className="tw">
                <table className="ltb">
                  <thead>
                    <tr>
                      <th className="n">STT</th>
                      <th>Chiến dịch</th>
                      <th>Loại</th>
                      <th>Trạng thái</th>
                      <th>Thời gian</th>
                      <th>Kết quả</th>
                      <th>Ngân sách</th>
                      <th className="ct">Phụ trách</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {childCamps.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="mute">Chưa có chiến dịch nào.</td>
                      </tr>
                    ) : (
                      childCamps.map((c, idx) => {
                        const kind: CampaignKind = c.kind || 'social';
                        const cLeads = leads.filter((l) => l.campId === c.id).length;
                        const cSpent = ads
                          .filter((a) => a.campId === c.id)
                          .reduce((s, a) => s + a.spend, 0);
                        const cCasts = casts.filter((k) => k.campId === c.id);
                        const openCnt = cCasts.reduce((s, k) => s + (k.openCount || 0), 0);
                        const repCnt = cCasts.reduce((s, k) => s + (k.replyCount || 0), 0);
                        const repTarget = Math.max(1, Math.round((c.target || 60) / 10));
                        return (
                          <tr key={c.id}>
                            <td className="n">{idx + 1}</td>
                            <td>
                              <button
                                type="button"
                                className="link"
                                onClick={() => onOpenCampaign?.(c.id)}
                              >
                                {c.name}
                              </button>
                              {c.desc && <div className="sm mute ds1">{c.desc}</div>}
                            </td>
                            <td>
                              <span
                                className={`lty row k-${kind}`}
                                title={KIND_META[kind].desc}
                              >
                                <Icon name={KIND_META[kind].icon} size={15} />
                                {KIND_META[kind].label}
                              </span>
                            </td>
                            <td>
                              <span className="sts">
                                <span className={`tag ${c.on ? 'good' : 'warn'}`}>
                                  {c.on ? 'Đang chạy' : 'Tạm dừng'}
                                </span>
                              </span>
                            </td>
                            <td className="tm">
                              {formatDisplayDate(c.from)}
                              <br />
                              {formatDisplayDate(c.to)}
                            </td>
                            <td style={{ minWidth: 130 }}>
                              {kind === 'cast' ? (
                                <>
                                  {meter(openCnt, c.target || 60, `${openCnt}/${c.target || 60} lượt xem`)}
                                  <div style={{ height: 7 }} />
                                  {meter(repCnt, repTarget, `${repCnt}/${repTarget} phản hồi`)}
                                </>
                              ) : (
                                meter(cLeads, c.target, `${cLeads}/${c.target} lead`)
                              )}
                            </td>
                            <td style={{ minWidth: 130 }}>
                              {kind === 'ads' && c.budget ? (
                                meter(cSpent, c.budget, `${fmtM(cSpent)}/${fmtM(c.budget)} triệu đồng`)
                              ) : (
                                <span className="sm mute">Không dùng</span>
                              )}
                            </td>
                            <td className="ct">{renderOwnerAvatar(c.owner)}</td>
                            <td>
                              <button
                                type="button"
                                className="dots"
                                aria-label={`Thao tác với ${c.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const r = e.currentTarget.getBoundingClientRect();
                                  setCampMenu((prev) =>
                                    prev?.camp.id === c.id
                                      ? null
                                      : {
                                          camp: c,
                                          left: Math.max(8, Math.min(window.innerWidth - 200, r.right - 190)),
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
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Bottom 2-column summary */}
            <div className="g2 mt">
              <section className="panel">
                <h2>Theo loại chiến dịch</h2>
                <div className="tw">
                  <table>
                    <thead>
                      <tr>
                        <th>Loại</th>
                        <th className="n">Số chiến dịch</th>
                        <th className="n">Lead</th>
                        <th className="n">Mục tiêu lead</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(['social', 'ads', 'cast', 'lead'] as CampaignKind[]).map((q) => {
                        const group = childCamps.filter((c) => (c.kind || 'social') === q);
                        const gLeads = group.reduce(
                          (s, c) => s + leads.filter((l) => l.campId === c.id).length,
                          0,
                        );
                        const gTarget = group.reduce((s, c) => s + (c.target || 0), 0);
                        return (
                          <tr key={q}>
                            <td>
                              <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                                <span className={`lty row k-${q}`}>
                                  <Icon name={KIND_META[q].icon} size={15} />
                                  {KIND_META[q].label}
                                </span>
                                <span
                                  className="inf"
                                  role="img"
                                  title={KIND_META[q].desc}
                                  aria-label={KIND_META[q].desc}
                                >
                                  <Icon name="info" size={14} />
                                </span>
                              </span>
                            </td>
                            <td className="n">{group.length}</td>
                            <td className="n">{q === 'cast' ? '–' : gLeads}</td>
                            <td className="n">{q === 'cast' ? '–' : gTarget}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="panel">
                <h2>Phân bổ ngân sách</h2>
                {meter(allocatedVnd, totalBudget, `Đã phân bổ ${allocatedM}/${selectedPlan.budgetM} triệu đồng`)}
                <dl className="mt">
                  <dt>Còn lại</dt>
                  <dd className={allocatedVnd > totalBudget ? 'dn' : ''}>
                    {allocatedVnd > totalBudget
                      ? `Vượt ${fmtMoney(allocatedVnd - totalBudget)}`
                      : fmtMoney(Math.max(0, totalBudget - allocatedVnd))}
                  </dd>
                  {childCamps
                    .filter((c) => (c.budget || 0) > 0)
                    .map((c) => (
                      <React.Fragment key={c.id}>
                        <dt>{c.name}</dt>
                        <dd>{fmtMoney(c.budget || 0)}</dd>
                      </React.Fragment>
                    ))}
                </dl>
              </section>
            </div>
          </>
        ) : (
          <section className="panel">
            <div className="row sp" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Lead thuộc Master Plan ({planLeads.length})</h2>
              <button
                type="button"
                className="btn s"
                onClick={() => {
                  exportLeadsCsv(
                    planLeads.map((l) => ({
                      id: l.id,
                      name: l.name,
                      phone: l.phone,
                      email: l.email,
                      campName: childCamps.find((c) => c.id === l.campId)?.name || '',
                      src: l.src,
                      prog: l.prog,
                      sentimentLabel: l.sentiment,
                      crm: l.crm,
                      stage: l.stage,
                    })),
                  );
                  onToast?.('Đã xuất lead.csv');
                }}
              >
                <Icon name="download" size={14} /> Tải CSV
              </button>
            </div>
            <LeadTable
              leads={planLeads}
              camps={camps}
              emptyText="Chưa có lead nào trong Master Plan này."
            />
          </section>
        )}
        {campMenu && (
          <div
            ref={campMenuRef}
            id="menu"
            role="menu"
            style={{ display: 'block', top: campMenu.top, left: campMenu.left }}
          >
            {onToggleCampaign && (
              <button
                type="button"
                role="menuitem"
                className={campMenu.camp.on ? 'r' : 'b'}
                onClick={() => {
                  onToggleCampaign(campMenu.camp.id);
                  setCampMenu(null);
                }}
              >
                <Icon name={campMenu.camp.on ? 'pause' : 'play'} size={16} />
                <span>{campMenu.camp.on ? 'Tạm dừng' : 'Kích hoạt'}</span>
              </button>
            )}
            <hr />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onOpenCampaign?.(campMenu.camp.id);
                setCampMenu(null);
              }}
            >
              <Icon name="eye" size={16} />
              <span>Mở</span>
            </button>
          </div>
        )}
        {delPlan && onDeletePlan && (() => {
          const cnt = camps.filter((c) => c.planId === delPlan.id).length;
          return (
            <ConfirmDeleteModal
              title="Xóa Master Plan"
              itemName={delPlan.name}
              warning={cnt > 0 ? `${cnt} chiến dịch bên trong cũng bị xóa.` : undefined}
              onCancel={() => setDelPlan(null)}
              onConfirm={() => {
                const nm = delPlan.name;
                onDeletePlan(delPlan.id);
                setDelPlan(null);
                setSelectedPlanId(null);
                onToast?.(`Đã xóa Master Plan “${nm}”`);
              }}
            />
          );
        })()}
      </>
    );
  }

  // LIST VIEW (`V.plans`)
  return (
    <>
      <div className="head">
        <div>
          <h1>Master Plan</h1>
          <p>Kế hoạch tổng của từng đợt. Mọi chiến dịch đều nằm trong một Master Plan, dùng chung mục tiêu và ngân sách.</p>
        </div>
        <button type="button" className="btn p big" onClick={openCreateModal}>
          <Icon name="plus" size={16} /> Tạo Master Plan
        </button>
      </div>

      <div className="lbar">
        <div className="seg">
          {([
            ['', 'Tất cả'],
            ['active', 'Đang thực hiện'],
            ['upcoming', 'Sắp bắt đầu'],
            ['paused', 'Tạm dừng'],
            ['draft', 'Bản nháp'],
            ['done', 'Đã kết thúc'],
          ] as Array<[string, string]>).map(([k, lb]) => (
            <button key={k} type="button" aria-pressed={statusFilter === k} onClick={() => setStatusFilter(k)}>
              {lb}
              <b>{k ? plans.filter((p) => getPlanDisplayStatus(p) === k).length : plans.length}</b>
            </button>
          ))}
        </div>
      </div>

      <section className="panel">
        <div className="tw">
          <table className="ltb">
            <thead>
              <tr>
                <th className="n">STT</th>
                <th>Master Plan</th>
                <th>Trạng thái</th>
                <th>Thời gian</th>
                <th className="ct">Chiến dịch</th>
                <th>Lead</th>
                <th>Đã chi</th>
                <th className="ct">Phụ trách</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, i) => {
                const countCamps = camps.filter((c) => c.planId === p.id).length || p.campaignsCount;
                const pct = p.leadTarget ? Math.min(100, Math.round((p.leads / p.leadTarget) * 100)) : 0;
                return (
                  <tr key={p.id}>
                    <td className="n">{i + 1}</td>
                    <td>
                      <button type="button" className="link" onClick={() => { setDetailTab('overview'); setSelectedPlanId(p.id); }}>
                        {p.name}
                      </button>
                      {p.goal && <div className="sm mute">{p.goal}</div>}
                    </td>
                    <td>
                      <span className={`tag ${STATUS_META[p.status][1]}`}>{STATUS_META[p.status][0]}</span>
                    </td>
                    <td className="tm sm">
                      {p.from}
                      <br />
                      {p.to}
                    </td>
                    <td className="ct">{countCamps}</td>
                    <td style={{ minWidth: 140 }}>
                      <div className="sm">
                        <b>{p.leads}/{p.leadTarget}</b> lead
                      </div>
                      <div className="bar">
                        <i style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td>
                      <b>{p.spentM}/{p.budgetM}</b> triệu đồng
                    </td>
                    <td className="ct">{renderOwnerAvatar(p.owner)}</td>
                    <td>
                      <button
                        type="button"
                        className="dots"
                        aria-label={`Thao tác với ${p.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          const r = e.currentTarget.getBoundingClientRect();
                          setMenuState({
                            plan: p,
                            left: Math.max(8, Math.min(window.innerWidth - 200, r.right - 190)),
                            top: r.bottom + 6,
                          });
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
          {onUpdatePlan && (
            <button
              type="button"
              role="menuitem"
              className={menuState.plan.status === 'active' ? 'r' : 'b'}
              onClick={() => {
                const next = menuState.plan.status === 'active' ? 'paused' : 'active';
                onUpdatePlan(menuState.plan.id, { status: next });
                onToast?.(next === 'paused' ? 'Đã tạm dừng Master Plan' : 'Đã bắt đầu thực hiện Master Plan');
                setMenuState(null);
              }}
            >
              <Icon name={menuState.plan.status === 'active' ? 'pause' : 'play'} size={16} />
              <span>{menuState.plan.status === 'active' ? 'Tạm dừng' : 'Bắt đầu thực hiện'}</span>
            </button>
          )}
          <hr />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setDetailTab('overview');
              setSelectedPlanId(menuState.plan.id);
              setMenuState(null);
            }}
          >
            <Icon name="eye" size={16} /> <span>Mở</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              openEditModal(menuState.plan);
              setMenuState(null);
            }}
          >
            <Icon name="pencil" size={16} /> <span>Chỉnh sửa</span>
          </button>
          {onAddCampaign && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setDetailTab('overview');
                setSelectedPlanId(menuState.plan.id);
                setCcKind('social');
                setCcName('');
                setCcDesc('');
                setCcBudget(10);
                setCcTarget(100);
                setChildCampOpen(true);
                setMenuState(null);
              }}
            >
              <Icon name="plus" size={16} /> <span>Thêm chiến dịch</span>
            </button>
          )}
          {menuState.plan.status === 'draft' && onDeletePlan && (
            <>
              <hr />
              <button
                type="button"
                role="menuitem"
                className="r"
                onClick={() => {
                  setDelPlan(menuState.plan);
                  setMenuState(null);
                }}
              >
                <Icon name="trash-2" size={16} /> <span>Xóa</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Modal Tạo / Sửa Master Plan (`G.pled`) */}
      {modalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 130,
            padding: 16,
          }}
          onClick={() => setModalOpen(false)}
        >
          <div
            className="panel"
            style={{ width: 'min(560px, 95vw)', maxHeight: '90vh', overflowY: 'auto', padding: 0, borderRadius: 16 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>
                {editingPlanId ? 'Chỉnh sửa Master Plan' : 'Tạo Master Plan'}
              </h2>
              <button type="button" className="btn s" onClick={() => setModalOpen(false)}>Đóng</button>
            </div>
            <form onSubmit={handleSavePlan}>
              <div style={{ padding: 20, display: 'grid', gap: 12 }}>
                <label className="f">
                  Tên Master Plan
                  <input type="text" required value={fName} onChange={(e) => setFName(e.target.value)} placeholder="Ví dụ: Kế hoạch tuyển sinh 2027" />
                </label>
                <label className="f">
                  Mục tiêu
                  <textarea rows={2} value={fGoal} onChange={(e) => setFGoal(e.target.value)} placeholder="Mô tả mục tiêu tổng của đợt..." />
                </label>
                <div className="fg">
                  <label className="f">Từ ngày <input type="date" value={fFrom} onChange={(e) => setFFrom(e.target.value)} /></label>
                  <label className="f">Đến ngày <input type="date" value={fTo} onChange={(e) => setFTo(e.target.value)} /></label>
                </div>
                <div className="fg">
                  <label className="f">Mục tiêu lead <input type="number" min={1} value={fTarget} onChange={(e) => setFTarget(Number(e.target.value))} /></label>
                  <label className="f">Ngân sách (triệu đồng) <input type="number" min={0} value={fBudget} onChange={(e) => setFBudget(Number(e.target.value))} /></label>
                </div>
                <label className="f">
                  Phụ trách
                  <select className="in" value={fOwner} onChange={(e) => setFOwner(e.target.value)}>
                    <option value="Nguyễn Thu Hà">Nguyễn Thu Hà</option>
                    <option value="Trần Quốc Nam">Trần Quốc Nam</option>
                    <option value="Lê Minh Châu">Lê Minh Châu</option>
                  </select>
                </label>
                {!editingPlanId && (
                  <div>
                    <h3 className="oh" style={{ margin: '6px 0 4px', fontSize: 14 }}>
                      Tạo sẵn chiến dịch
                    </h3>
                    <p className="sm mute" style={{ margin: '0 0 10px' }}>
                      Chọn loại cần có, hệ thống tạo khung để bạn điền tiếp.
                    </p>
                    <div className="kck">
                      {(['social', 'ads', 'cast', 'lead'] as CampaignKind[]).map((k) => {
                        const checked = fPreKinds.includes(k);
                        return (
                          <label key={k} className={`k-${k}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setFPreKinds((prev) =>
                                  e.target.checked ? [...prev, k] : prev.filter((x) => x !== k),
                                )
                              }
                            />
                            <span className="ib">
                              <Icon name={KIND_META[k].icon} size={16} />
                            </span>
                            <span>{KIND_META[k].label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
              <div className="df row" style={{ padding: '12px 22px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setModalOpen(false)}>Hủy</button>
                <button type="submit" className="btn p">{editingPlanId ? 'Lưu thay đổi' : 'Tạo Master Plan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {delPlan && onDeletePlan && (() => {
        const cnt = camps.filter((c) => c.planId === delPlan.id).length;
        return (
          <ConfirmDeleteModal
            title="Xóa Master Plan"
            itemName={delPlan.name}
            warning={cnt > 0 ? `${cnt} chiến dịch bên trong cũng bị xóa.` : undefined}
            onCancel={() => setDelPlan(null)}
            onConfirm={() => {
              const nm = delPlan.name;
              onDeletePlan(delPlan.id);
              setDelPlan(null);
              if (selectedPlanId === delPlan.id) setSelectedPlanId(null);
              onToast?.(`Đã xóa Master Plan “${nm}”`);
            }}
          />
        );
      })()}
    </>
  );
}
