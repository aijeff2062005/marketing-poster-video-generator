import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AdItem,
  AudienceItem,
  AudienceMember,
  CampaignItem,
  CastItem,
  LeadItem,
} from '../../application/useCampaignStore';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Icon } from '../components/Icons';

const GROUPS = ['Học sinh lớp 12', 'Phụ huynh', 'Cử nhân, người đi làm', 'Sinh viên đang học', 'Cựu sinh viên'];
const PROGS = ['Công nghệ thông tin', 'Marketing', 'Quản trị kinh doanh', 'Thạc sĩ Quản trị kinh doanh'];
const PROVS = ['TP. Hồ Chí Minh', 'Đồng Nai', 'Tây Ninh', 'Đồng Tháp', 'Cần Thơ', 'Lâm Đồng', 'Đắk Lắk'];
const STAGES = ['Mới', 'Đã liên hệ', 'Quan tâm', 'Đã nộp hồ sơ', 'Đã nhập học'];

function ruleSummary(a: AudienceItem): string {
  if (a.source === 'Nhập ngoài') {
    return a.desc || 'Nhập từ danh sách ngoài';
  }
  const r = a.rule;
  if (!r) return 'Toàn bộ lead trong Smart CRM';
  const parts: string[] = [];
  if (r.groups?.length) parts.push(r.groups.join(', '));
  if (r.progs?.length) parts.push(r.progs.join(', '));
  if (r.provs?.length) parts.push(r.provs.join(', '));
  if (r.stages?.length) parts.push(r.stages.join(', '));
  if (r.actDays) parts.push(`Tương tác ${r.actDays} ngày qua`);
  return parts.length > 0 ? parts.join(' • ') : 'Toàn bộ lead trong Smart CRM';
}

export function AudiencePage({
  audiences,
  camps = [],
  ads = [],
  casts = [],
  crmLeads = [],
  onOpenCampaign,
  navResetKey,
  onAdd,
  onUpdate,
  onDuplicate,
  onDelete,
  onAddMember,
  onRemoveMember,
  onGoBroadcast,
  onToast,
}: {
  audiences: AudienceItem[];
  camps?: CampaignItem[];
  ads?: AdItem[];
  casts?: CastItem[];
  crmLeads?: LeadItem[];
  onOpenCampaign?: (campId: string) => void;
  navResetKey?: number;
  onAdd: (a: Omit<AudienceItem, 'id'>) => void;
  onUpdate?: (id: string, patch: Partial<AudienceItem>) => void;
  onDuplicate?: (id: string) => void;
  onDelete?: (id: string) => void;
  onAddMember?: (audId: string, m: Omit<AudienceMember, 'id'>) => void;
  onRemoveMember?: (audId: string, memberId: string) => void;
  onGoBroadcast: (audId?: string) => void;
  onToast?: (msg: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQ, setSearchQ] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [menuState, setMenuState] = useState<{ aud: AudienceItem; top: number; left: number } | null>(null);
  const [delAud, setDelAud] = useState<AudienceItem | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Create/Edit modal (`G.aud`)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fSource, setFSource] = useState<'Smart CRM' | 'Nhập ngoài'>('Smart CRM');
  const [fName, setFName] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fGroups, setFGroups] = useState<string[]>([]);
  const [fProgs, setFProgs] = useState<string[]>([]);
  const [fProvs, setFProvs] = useState<string[]>([]);
  const [fStages, setFStages] = useState<string[]>([]);
  const [fActDays, setFActDays] = useState<number>(0);
  const [fRawList, setFRawList] = useState('');
  const [fImportMkt, setFImportMkt] = useState(true);

  // Add member modal (`G.audadd`)
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [mName, setMName] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mEmail, setMEmail] = useState('');
  const [mMkt, setMMkt] = useState(true);
  const [crmPickQuery, setCrmPickQuery] = useState('');
  const [crmPickIds, setCrmPickIds] = useState<string[]>([]);

  useEffect(() => {
    setPage(1);
  }, [selectedId, searchQ, pageSize]);

  useEffect(() => {
    if (navResetKey && navResetKey > 0) {
      setSelectedId(null);
    }
  }, [navResetKey]);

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

  const linkedCampaignsOf = (audId: string): CampaignItem[] => {
    const campIds = new Set<string>();
    casts.forEach((c) => {
      if (c.audId === audId) campIds.add(c.campId);
    });
    ads.forEach((a) => {
      if (a.audId === audId) campIds.add(a.campId);
    });
    return Array.from(campIds)
      .map((id) => camps.find((c) => c.id === id))
      .filter((c): c is CampaignItem => Boolean(c));
  };

  const openCreate = () => {
    setEditingId(null);
    setFSource('Smart CRM');
    setFName('');
    setFDesc('');
    setFGroups([]);
    setFProgs([]);
    setFProvs([]);
    setFStages([]);
    setFActDays(0);
    setFRawList('');
    setFImportMkt(true);
    setModalOpen(true);
  };

  const openEdit = (a: AudienceItem) => {
    setEditingId(a.id);
    setFSource(a.source);
    setFName(a.name);
    setFDesc(a.desc);
    setFGroups(a.rule?.groups || []);
    setFProgs(a.rule?.progs || []);
    setFProvs(a.rule?.provs || []);
    setFStages(a.rule?.stages || []);
    setFActDays(a.rule?.actDays || 0);
    setFRawList('');
    setFImportMkt(true);
    setModalOpen(true);
  };

  const parsedImport = useMemo(() => {
    const lines = fRawList.split(/\r?\n/).filter((l) => l.trim());
    const valid: Array<AudienceMember> = [];
    let bad = 0;
    lines.forEach((line, idx) => {
      const cols = line.split(/[,;\t]/).map((x) => x.trim());
      if (!cols[0]) {
        bad += 1;
        return;
      }
      valid.push({
        id: `imp_${Date.now()}_${idx}`,
        name: cols[0],
        phone: cols[1] || '',
        email: cols[2] || '',
        mkt: fImportMkt,
      });
    });
    return { valid, bad };
  }, [fImportMkt, fRawList]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fName.trim()) return;
    if (editingId && onUpdate) {
      onUpdate(editingId, {
        name: fName.trim(),
        desc: fDesc.trim(),
        rule:
          fSource === 'Smart CRM'
            ? {
                groups: fGroups,
                progs: fProgs,
                provs: fProvs,
                stages: fStages,
                actDays: fActDays,
              }
            : undefined,
      });
      onToast?.(`Đã cập nhật tệp “${fName.trim()}”`);
    } else if (fSource === 'Nhập ngoài') {
      const members = parsedImport.valid;
      const total = members.length;
      onAdd({
        name: fName.trim(),
        source: 'Nhập ngoài',
        desc: fDesc.trim() || `Nhập từ danh sách ngoài (${total} dòng)`,
        total,
        emailOk: fImportMkt ? members.filter((m) => m.email).length : 0,
        zaloOk: 0,
        smsOk: fImportMkt ? members.filter((m) => m.phone).length : 0,
        members,
      });
      onToast?.(`Đã tạo tệp nhập ngoài (${total} lead)`);
    } else {
      onAdd({
        name: fName.trim(),
        source: 'Smart CRM',
        desc: fDesc.trim() || 'Tệp lọc từ Smart CRM',
        total: 120 + fGroups.length * 40 + fProgs.length * 25,
        emailOk: 100 + fGroups.length * 30,
        zaloOk: 80 + fGroups.length * 20,
        smsOk: 110 + fGroups.length * 35,
        rule: {
          groups: fGroups,
          progs: fProgs,
          provs: fProvs,
          stages: fStages,
          actDays: fActDays,
        },
        members: [],
      });
      onToast?.(`Đã tạo tệp Smart CRM “${fName.trim()}”`);
    }
    setModalOpen(false);
  };

  const selected = selectedId ? audiences.find((a) => a.id === selectedId) || null : null;

  // DETAIL VIEW (`V.audv`)
  if (selected) {
    const isImp = selected.source === 'Nhập ngoài';
    const linked = linkedCampaignsOf(selected.id);
    const isLocked = linked.length > 0;
    const filteredMembers = (selected.members || []).filter((m) => {
      const q = searchQ.trim().toLowerCase();
      if (!q) return true;
      const digits = q.replace(/\D/g, '');
      return (
        m.name.toLowerCase().includes(q) ||
        (m.email || '').toLowerCase().includes(q) ||
        (digits.length > 2 && (m.phone || '').replace(/\D/g, '').includes(digits))
      );
    });
    const totalPages = Math.max(1, Math.ceil(filteredMembers.length / pageSize));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * pageSize;
    const pageRows = filteredMembers.slice(startIdx, startIdx + pageSize);
    const colCount = (isImp ? 5 : 9) + (isLocked ? 0 : 1);

    return (
      <>
        <button type="button" className="back" onClick={() => setSelectedId(null)}>
          <Icon name="arrow-left" size={14} /> Tệp đối tượng
        </button>
        <div className="head">
          <div>
            <h1>
              {selected.name}{' '}
              <span className={`tag ${isImp ? 'warn' : 'v'}`}>{selected.source}</span>
            </h1>
            <p>
              {isImp
                ? 'Nhập từ danh sách ngoài'
                : 'Tệp tự cập nhật theo điều kiện lọc bên dưới.'}
            </p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn" onClick={() => openEdit(selected)}>
              <Icon name="pencil" size={14} /> Chỉnh sửa
            </button>
            {isLocked ? (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onDuplicate?.(selected.id);
                  onToast?.('Đã nhân bản tệp. Bản sao có thể thêm, xóa lead.');
                }}
              >
                <Icon name="copy" size={14} /> Nhân bản
              </button>
            ) : (
              onDelete && (
                <button
                  type="button"
                  className="btn dng2"
                  onClick={() => setDelAud(selected)}
                >
                  <Icon name="trash-2" size={14} /> Xóa tệp
                </button>
              )
            )}
            <button type="button" className="btn p" onClick={() => onGoBroadcast(selected.id)}>
              <Icon name="send" size={14} /> Gửi thông báo
            </button>
          </div>
        </div>

        {selected.desc && <p className="cds">{selected.desc}</p>}

        {isLocked && (
          <p className="note" style={{ marginBottom: 16 }}>
            Tệp đang gắn với {linked.length} chiến dịch:{' '}
            {linked.map((c, idx) => (
              <React.Fragment key={c.id}>
                {idx > 0 && ', '}
                <button
                  type="button"
                  className="link"
                  onClick={() => onOpenCampaign?.(c.id)}
                >
                  {c.name}
                </button>
              </React.Fragment>
            ))}
            . Vì vậy không thêm, xóa lead hoặc xóa tệp được. Nhân bản tệp nếu cần danh sách khác.
          </p>
        )}

        {!isImp && selected.rule && (
          <section className="panel rbx" style={{ marginBottom: 16 }}>
            <h2>
              <Icon name="list-filter" size={16} /> Điều kiện lọc
            </h2>
            <dl>
              <div>
                <dt>Nhóm</dt>
                <dd>
                  {selected.rule.groups?.length ? (
                    selected.rule.groups.map((g) => (
                      <span key={g} className="rch">
                        {g}
                      </span>
                    ))
                  ) : (
                    <span className="mute">Tất cả</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Ngành quan tâm</dt>
                <dd>
                  {selected.rule.progs?.length ? (
                    selected.rule.progs.map((g) => (
                      <span key={g} className="rch">
                        {g}
                      </span>
                    ))
                  ) : (
                    <span className="mute">Tất cả</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Tỉnh thành</dt>
                <dd>
                  {selected.rule.provs?.length ? (
                    selected.rule.provs.map((g) => (
                      <span key={g} className="rch">
                        {g}
                      </span>
                    ))
                  ) : (
                    <span className="mute">Tất cả</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Trạng thái trong CRM</dt>
                <dd>
                  {selected.rule.stages?.length ? (
                    selected.rule.stages.map((g) => (
                      <span key={g} className="rch">
                        {g}
                      </span>
                    ))
                  ) : (
                    <span className="mute">Tất cả</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Có tương tác trong</dt>
                <dd>
                  {selected.rule.actDays ? (
                    <span className="rch">{selected.rule.actDays} ngày qua</span>
                  ) : (
                    <span className="mute">Bất kỳ lúc nào</span>
                  )}
                </dd>
              </div>
            </dl>
          </section>
        )}

        <div className="lbar">
          <label className="srch wd2">
            <Icon name="search" size={16} />
            <input
              type="search"
              placeholder="Tên, điện thoại, email"
              aria-label="Tìm trong tệp"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
            />
          </label>
          <span className="sm mute">{filteredMembers.length.toLocaleString('vi-VN')} lead</span>
          <span className="gap" />
          {!isLocked && (
            <button type="button" className="btn" onClick={() => setAddMemberOpen(true)}>
              <Icon name="user-plus" size={14} /> Thêm lead
            </button>
          )}
        </div>

        <div className="panel lpn pgt">
          <div className="tw">
            <table className={`ltb${isLocked ? ' ltl' : ''}`}>
              <thead>
                <tr>
                  <th className="n">STT</th>
                  <th>Họ tên</th>
                  <th>Số điện thoại</th>
                  <th>Email</th>
                  {!isImp && (
                    <>
                      <th>Nhóm</th>
                      <th>Ngành quan tâm</th>
                      <th>Tỉnh thành</th>
                      <th>Trạng thái trong CRM</th>
                    </>
                  )}
                  <th>Nhận quảng cáo</th>
                  {!isLocked && <th />}
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={colCount} className="mute">
                      {searchQ ? 'Không có lead khớp từ khóa.' : 'Tệp chưa có lead nào.'}
                    </td>
                  </tr>
                ) : (
                  pageRows.map((m, idx) => (
                    <tr key={m.id}>
                      <td className="n">{startIdx + idx + 1}</td>
                      <td>
                        <b className="nm1">{m.name}</b>
                      </td>
                      <td className="tm">
                        {m.phone || <span className="mute">Chưa có</span>}
                      </td>
                      <td className="eml">
                        {m.email || <span className="mute">Chưa có</span>}
                      </td>
                      {!isImp && (
                        <>
                          <td>{m.group || <span className="mute">–</span>}</td>
                          <td>{m.prog || <span className="mute">–</span>}</td>
                          <td>{m.prov || <span className="mute">–</span>}</td>
                          <td>{m.crmStage || <span className="mute">–</span>}</td>
                        </>
                      )}
                      <td>
                        {m.mkt ? (
                          <span className="tag good">Đồng ý</span>
                        ) : (
                          <span className="tag">Không</span>
                        )}
                      </td>
                      {!isLocked && (
                        <td>
                          <button
                            type="button"
                            className="dots rd"
                            title="Xóa khỏi tệp"
                            aria-label={`Xóa ${m.name} khỏi tệp`}
                            onClick={() => {
                              onRemoveMember?.(selected.id, m.id);
                              onToast?.(`Đã xóa ${m.name} khỏi tệp`);
                            }}
                          >
                            <Icon name="trash-2" size={16} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {filteredMembers.length > 0 && (
            <div className="pgr">
              <span className="sm mute">
                Hiển thị {startIdx + 1}–{Math.min(startIdx + pageSize, filteredMembers.length)} trên{' '}
                {filteredMembers.length.toLocaleString('vi-VN')}
              </span>
              <span className="gap" />
              <label className="sm mute">
                Mỗi trang{' '}
                <select
                  className="in"
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </label>
              <nav aria-label="Phân trang">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  aria-label="Trang trước"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <Icon name="chevron-left" size={16} />
                </button>
                <span className="sm" style={{ padding: '0 6px' }}>
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  aria-label="Trang sau"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <Icon name="chevron-right" size={16} />
                </button>
              </nav>
            </div>
          )}
        </div>

        {addMemberOpen && (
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
            onClick={() => setAddMemberOpen(false)}
          >
            <div
              className="panel"
              style={{ width: selected.source === 'Smart CRM' ? 'min(560px, 95vw)' : 'min(460px, 94vw)', maxHeight: '90vh', overflowY: 'auto', padding: 0, borderRadius: 16 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="dh row sp"
                style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}
              >
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Thêm lead vào tệp</h2>
                  <p className="sm mute" style={{ margin: '2px 0 0' }}>{selected.name}</p>
                </div>
                <button type="button" className="btn s" onClick={() => setAddMemberOpen(false)}>
                  Đóng
                </button>
              </div>
              {selected.source === 'Nhập ngoài' ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!mName.trim()) return;
                    onAddMember?.(selected.id, {
                      name: mName.trim(),
                      phone: mPhone.trim(),
                      email: mEmail.trim(),
                      mkt: mMkt,
                    });
                    setMName('');
                    setMPhone('');
                    setMEmail('');
                    setMMkt(true);
                    setAddMemberOpen(false);
                    onToast?.('Đã thêm 1 lead vào tệp');
                  }}
                >
                  <div style={{ padding: 20, display: 'grid', gap: 12 }}>
                    <label className="f">
                      Họ tên
                      <input type="text" required value={mName} onChange={(e) => setMName(e.target.value)} />
                    </label>
                    <label className="f">
                      Số điện thoại
                      <input type="text" value={mPhone} onChange={(e) => setMPhone(e.target.value)} />
                    </label>
                    <label className="f">
                      Email
                      <input type="email" value={mEmail} onChange={(e) => setMEmail(e.target.value)} />
                    </label>
                    <label className="ck">
                      <input
                        type="checkbox"
                        checked={mMkt}
                        onChange={(e) => setMMkt(e.target.checked)}
                      />
                      <span>Người này đã đồng ý để trường xử lý thông tin và nhận tin quảng cáo.</span>
                    </label>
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
                    <button type="button" className="btn" onClick={() => setAddMemberOpen(false)}>
                      Hủy
                    </button>
                    <button type="submit" className="btn p">
                      Thêm vào tệp
                    </button>
                  </div>
                </form>
              ) : (() => {
                const existingPhones = new Set(
                  (selected.members || []).map((m) => m.phone.replace(/\D/g, '')).filter(Boolean),
                );
                const qLow = crmPickQuery.trim().toLowerCase();
                const candidates = crmLeads.filter((l) => {
                  const digits = l.phone.replace(/\D/g, '');
                  if (digits && existingPhones.has(digits)) return false;
                  if (!qLow) return true;
                  return (
                    l.name.toLowerCase().includes(qLow) ||
                    l.phone.includes(qLow) ||
                    (l.email || '').toLowerCase().includes(qLow)
                  );
                });
                return (
                  <>
                    <div style={{ padding: 20, display: 'grid', gap: 12 }}>
                      <label className="srch" style={{ width: '100%' }}>
                        <Icon name="search" size={14} />
                        <input
                          type="search"
                          style={{ width: '100%' }}
                          placeholder="Tìm lead trong CRM theo tên, điện thoại, email"
                          value={crmPickQuery}
                          onChange={(e) => setCrmPickQuery(e.target.value)}
                        />
                      </label>
                      <div style={{ maxHeight: 300, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 10 }}>
                        {candidates.length === 0 ? (
                          <p className="sm mute" style={{ padding: 14, margin: 0 }}>
                            Không có lead phù hợp trong CRM.
                          </p>
                        ) : (
                          candidates.slice(0, 40).map((l) => {
                            const checked = crmPickIds.includes(l.id);
                            return (
                              <label
                                key={l.id}
                                className="row sp"
                                style={{
                                  padding: '10px 12px',
                                  borderBottom: '1px solid var(--line)',
                                  cursor: 'pointer',
                                  gap: 10,
                                }}
                              >
                                <span className="row" style={{ gap: 8 }}>
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) =>
                                      setCrmPickIds((prev) =>
                                        e.target.checked
                                          ? [...prev, l.id]
                                          : prev.filter((x) => x !== l.id),
                                      )
                                    }
                                  />
                                  <span>
                                    <b style={{ display: 'block', fontSize: 13.5 }}>{l.name}</b>
                                    <small className="mute">
                                      {l.phone || 'Chưa có SĐT'} {l.email ? `• ${l.email}` : ''}
                                    </small>
                                  </span>
                                </span>
                                <span className="tag sm">{l.prog}</span>
                              </label>
                            );
                          })
                        )}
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
                      <button type="button" className="btn" onClick={() => setAddMemberOpen(false)}>
                        Hủy
                      </button>
                      <button
                        type="button"
                        className="btn p"
                        disabled={crmPickIds.length === 0}
                        onClick={() => {
                          const picked = crmLeads.filter((l) => crmPickIds.includes(l.id));
                          picked.forEach((l) => {
                            onAddMember?.(selected.id, {
                              name: l.name,
                              phone: l.phone,
                              email: l.email,
                              group: 'Học sinh lớp 12',
                              prog: l.prog,
                              prov: l.prov || 'TP. Hồ Chí Minh',
                              crmStage: l.stage || 'Mới',
                              mkt: l.mkt !== false,
                            });
                          });
                          setCrmPickIds([]);
                          setCrmPickQuery('');
                          setAddMemberOpen(false);
                          onToast?.(`Đã thêm ${picked.length} lead từ CRM vào tệp`);
                        }}
                      >
                        {crmPickIds.length > 0 ? `Thêm ${crmPickIds.length} lead` : 'Thêm vào tệp'}
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}
        {delAud && onDelete && (
          <ConfirmDeleteModal
            title="Xóa tệp đối tượng"
            itemName={delAud.name}
            onCancel={() => setDelAud(null)}
            onConfirm={() => {
              const nm = delAud.name;
              onDelete(delAud.id);
              setDelAud(null);
              setSelectedId(null);
              onToast?.(`Đã xóa tệp “${nm}”`);
            }}
          />
        )}
      </>
    );
  }

  // LIST VIEW (`V.aud`)
  return (
    <>
      <div className="head">
        <div>
          <h1>Tệp đối tượng</h1>
          <p>
            Tạo tệp từ lead trong Smart CRM hoặc nhập danh sách bên ngoài, dùng để gửi thông báo và chạy quảng cáo.
          </p>
        </div>
        <button type="button" className="btn p big" onClick={openCreate}>
          <Icon name="plus" size={16} /> Tạo tệp
        </button>
      </div>

      <section className="panel lpn">
        <div className="tw">
          <table className="ltb">
            <thead>
              <tr>
                <th className="n">STT</th>
                <th>Tệp</th>
                <th>Nguồn</th>
                <th className="n">Trong tệp</th>
                <th className="n">Email</th>
                <th className="n">Zalo</th>
                <th className="n">SMS</th>
                <th className="ct">Chiến dịch</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {audiences.map((a, i) => {
                const linked = linkedCampaignsOf(a.id);
                const tip = linked.length
                  ? linked.map((x) => `• ${x.name}`).join('\n')
                  : 'Chưa dùng ở chiến dịch nào';
                return (
                  <tr key={a.id}>
                    <td className="n">{i + 1}</td>
                    <td>
                      <button type="button" className="link" onClick={() => setSelectedId(a.id)}>
                        {a.name}
                      </button>
                      {a.desc && <div className="sm ds1">{a.desc}</div>}
                      {(a.source === 'Smart CRM' || !a.desc) && (
                        <div className="sm mute">{ruleSummary(a)}</div>
                      )}
                    </td>
                    <td>
                      <span className={`tag ${a.source === 'Smart CRM' ? 'v' : 'warn'}`}>
                        {a.source}
                      </span>
                    </td>
                    <td className="n">
                      <b>{a.total.toLocaleString('vi-VN')}</b>
                    </td>
                    <td className="n">{a.emailOk.toLocaleString('vi-VN')}</td>
                    <td className="n">{a.zaloOk.toLocaleString('vi-VN')}</td>
                    <td className="n">{a.smsOk.toLocaleString('vi-VN')}</td>
                    <td className="ct">
                      <span className={`cc${linked.length ? '' : ' z'}`} title={tip}>
                        {linked.length}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="dots"
                        aria-label={`Thao tác với ${a.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          const r = e.currentTarget.getBoundingClientRect();
                          setMenuState({
                            aud: a,
                            left: Math.max(8, Math.min(window.innerWidth - 210, r.right - 200)),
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
        <p className="sm mute" style={{ padding: 8 }}>
          Cột Email, Zalo, SMS là số người có thể nhận tin quảng cáo: đã đồng ý, có thông tin liên hệ, không nằm trong danh sách từ chối và chưa vượt giới hạn số tin mỗi tuần.
        </p>
      </section>

      {menuState && (() => {
        const linked = linkedCampaignsOf(menuState.aud.id);
        const isLocked = linked.length > 0;
        return (
          <div ref={menuRef} id="menu" role="menu" style={{ display: 'block', top: menuState.top, left: menuState.left }}>
            <button type="button" role="menuitem" onClick={() => { setSelectedId(menuState.aud.id); setMenuState(null); }}>
              <Icon name="eye" size={16} /> <span>Xem danh sách lead</span>
            </button>
            {!isLocked && (
              <button type="button" role="menuitem" onClick={() => { setSelectedId(menuState.aud.id); setAddMemberOpen(true); setMenuState(null); }}>
                <Icon name="user-plus" size={16} /> <span>Thêm lead</span>
              </button>
            )}
            <button type="button" role="menuitem" className="b" onClick={() => { onGoBroadcast(menuState.aud.id); setMenuState(null); }}>
              <Icon name="send" size={16} /> <span>Gửi thông báo</span>
            </button>
            <button type="button" role="menuitem" onClick={() => { openEdit(menuState.aud); setMenuState(null); }}>
              <Icon name="pencil" size={16} /> <span>Chỉnh sửa</span>
            </button>
            <button type="button" role="menuitem" onClick={() => { onDuplicate?.(menuState.aud.id); onToast?.('Đã nhân bản tệp'); setMenuState(null); }}>
              <Icon name="copy" size={16} /> <span>Nhân bản</span>
            </button>
            {onDelete && (
              <>
                <hr />
                <button
                  type="button"
                  role="menuitem"
                  className="r"
                  onClick={() => {
                    if (isLocked) {
                      onToast?.(`Chưa xóa được: đang gắn với ${linked.length} chiến dịch.`);
                    } else {
                      setDelAud(menuState.aud);
                    }
                    setMenuState(null);
                  }}
                >
                  <Icon name="trash-2" size={16} /> <span>Xóa</span>
                </button>
              </>
            )}
          </div>
        );
      })()}

      {/* Modal Tạo / Sửa tệp (`G.aud`) */}
      {modalOpen && (() => {
        const editingAud = editingId ? audiences.find((x) => x.id === editingId) : null;
        const editingLocked = Boolean(editingAud && linkedCampaignsOf(editingAud.id).length > 0);
        const factor =
          (fGroups.length ? 0.55 : 1) *
          (fProgs.length ? 0.65 : 1) *
          (fProvs.length ? 0.5 : 1) *
          (fStages.length ? 0.6 : 1) *
          (fActDays > 0 ? Math.min(1, 0.35 + fActDays / 120) : 1);
        const estTotal =
          fSource === 'Smart CRM'
            ? Math.max(8, Math.round(420 * factor))
            : parsedImport.valid.length;
        const estEmail = Math.round(estTotal * 0.68);
        const estZalo = Math.round(estTotal * 0.54);
        const estSms = Math.round(estTotal * 0.72);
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
          onClick={() => setModalOpen(false)}
        >
          <div
            className="panel"
            style={{ width: 'min(820px, 96vw)', maxHeight: '90vh', overflowY: 'auto', padding: 0, borderRadius: 16 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>
                {editingId ? 'Chỉnh sửa tệp' : 'Tạo tệp đối tượng'}
              </h2>
              <button type="button" className="btn s" onClick={() => setModalOpen(false)}>
                Đóng
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div style={{ padding: 20, display: 'grid', gap: 14 }}>
                {!editingId && (
                  <>
                    <div className="sub">Nguồn</div>
                    <div className="ops" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <button
                        type="button"
                        aria-pressed={fSource === 'Smart CRM'}
                        onClick={() => setFSource('Smart CRM')}
                      >
                        <b>Lọc từ Smart CRM</b>
                        <small>Cập nhật tự động theo điều kiện</small>
                      </button>
                      <button
                        type="button"
                        aria-pressed={fSource === 'Nhập ngoài'}
                        onClick={() => setFSource('Nhập ngoài')}
                      >
                        <b>Nhập danh sách ngoài</b>
                        <small>Dán danh sách từ Excel/CSV</small>
                      </button>
                    </div>
                  </>
                )}
                <label className="f">
                  Tên tệp
                  <input
                    type="text"
                    required
                    value={fName}
                    onChange={(e) => setFName(e.target.value)}
                    placeholder="Ví dụ: Học sinh 12 quan tâm CNTT"
                  />
                </label>
                <label className="f">
                  Mô tả <span className="mute" style={{ fontWeight: 400 }}>(không bắt buộc)</span>
                  <input type="text" value={fDesc} onChange={(e) => setFDesc(e.target.value)} />
                </label>

                {editingLocked && (
                  <p className="note" style={{ margin: 0 }}>
                    Tệp đang gắn với chiến dịch nên chỉ có thể sửa tên và mô tả.
                  </p>
                )}

                {!editingLocked && (
                <div className="edit">
                <div style={{ display: 'grid', gap: 12 }}>
                {fSource === 'Smart CRM' ? (
                  <>
                    <div>
                      <div className="sub">Nhóm</div>
                      <div className="chips">
                        {GROUPS.map((g) => (
                          <button
                            key={g}
                            type="button"
                            aria-pressed={fGroups.includes(g)}
                            onClick={() =>
                              setFGroups((prev) =>
                                prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g],
                              )
                            }
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="sub">Ngành quan tâm</div>
                      <div className="chips">
                        {PROGS.map((g) => (
                          <button
                            key={g}
                            type="button"
                            aria-pressed={fProgs.includes(g)}
                            onClick={() =>
                              setFProgs((prev) =>
                                prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g],
                              )
                            }
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="sub">Tỉnh thành</div>
                      <div className="chips">
                        {PROVS.map((g) => (
                          <button
                            key={g}
                            type="button"
                            aria-pressed={fProvs.includes(g)}
                            onClick={() =>
                              setFProvs((prev) =>
                                prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g],
                              )
                            }
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="sub">Trạng thái trong CRM</div>
                      <div className="chips">
                        {STAGES.map((g) => (
                          <button
                            key={g}
                            type="button"
                            aria-pressed={fStages.includes(g)}
                            onClick={() =>
                              setFStages((prev) =>
                                prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g],
                              )
                            }
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="f">
                      Có tương tác trong
                      <select
                        value={fActDays}
                        onChange={(e) => setFActDays(Number(e.target.value))}
                      >
                        <option value={0}>Bất kỳ lúc nào</option>
                        <option value={7}>7 ngày qua</option>
                        <option value={30}>30 ngày qua</option>
                        <option value={90}>90 ngày qua</option>
                      </select>
                    </label>
                  </>
                ) : (
                  <>
                    <label className="f">
                      Dán danh sách (mỗi dòng: Họ tên, SĐT, Email)
                      <textarea
                        rows={5}
                        value={fRawList}
                        onChange={(e) => setFRawList(e.target.value)}
                        placeholder={
                          'Nguyễn Văn A, 0901234567, a@vidu.example\nTrần Thị B, 0912345678, b@vidu.example'
                        }
                      />
                      <span className="sm mute">
                        Nhận diện {parsedImport.valid.length} dòng hợp lệ
                        {parsedImport.bad ? `, ${parsedImport.bad} dòng lỗi` : ''}.
                      </span>
                    </label>
                    <label className="ck">
                      <input
                        type="checkbox"
                        checked={fImportMkt}
                        onChange={(e) => setFImportMkt(e.target.checked)}
                      />
                      <span>Những người trong danh sách đã đồng ý nhận tin quảng cáo</span>
                    </label>
                  </>
                )}
                </div>
                <div className="sumbox">
                  <span>Trong tệp</span>
                  <b>{estTotal.toLocaleString('vi-VN')}</b>
                  <span className="sm">
                    {fSource === 'Smart CRM' ? 'liên hệ ước tính, trên tổng 420' : 'dòng hợp lệ'}
                  </span>
                  <h3 className="mt">Có thể nhận tin quảng cáo</h3>
                  {([
                    ['email', 'Email', estEmail],
                    ['zalo', 'Zalo', estZalo],
                    ['sms', 'SMS', estSms],
                  ] as const).map(([k, lbl, v]) => (
                    <div key={k} className="hb" style={{ gridTemplateColumns: '86px 1fr 44px' }}>
                      <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                        <span className={`ch c-${k}`}>
                          {k === 'email' && <Icon name="mail" size={12} />}
                          {k === 'sms' && <Icon name="send" size={12} />}
                        </span>
                        {lbl}
                      </span>
                      <i style={{ width: `${estTotal ? Math.round((v / estTotal) * 100) : 0}%` }} />
                      <span className="n">{v.toLocaleString('vi-VN')}</span>
                    </div>
                  ))}
                  {fSource === 'Smart CRM' && (
                    <p className="sm mts">Bỏ trống một mục nghĩa là không lọc theo mục đó.</p>
                  )}
                </div>
                </div>
                )}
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
                <button type="button" className="btn" onClick={() => setModalOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn p">
                  {editingId ? 'Lưu thay đổi' : 'Tạo tệp'}
                </button>
              </div>
            </form>
          </div>
        </div>
        );
      })()}
      {delAud && onDelete && (
        <ConfirmDeleteModal
          title="Xóa tệp đối tượng"
          itemName={delAud.name}
          onCancel={() => setDelAud(null)}
          onConfirm={() => {
            const nm = delAud.name;
            onDelete(delAud.id);
            setDelAud(null);
            if (selectedId === delAud.id) setSelectedId(null);
            onToast?.(`Đã xóa tệp “${nm}”`);
          }}
        />
      )}
    </>
  );
}
