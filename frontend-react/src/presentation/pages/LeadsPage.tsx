import React, { useMemo, useState } from 'react';
import {
  formatDisplayTimestamp,
  type CampaignItem,
  type LeadItem,
} from '../../application/useCampaignStore';
import { PLATFORM_LABELS } from '../../domain/models';
import { exportLeadsCsv, type SentimentKey } from '../../domain/sentimentHelpers';
import { Icon } from '../components/Icons';

const SN_META: Record<SentimentKey, { label: string; tag: string; icon: 'smile' | 'meh' | 'frown' }> = {
  pos: { label: 'Tích cực', tag: 'good', icon: 'smile' },
  neu: { label: 'Trung tính', tag: '', icon: 'meh' },
  neg: { label: 'Tiêu cực', tag: 'bad', icon: 'frown' },
};

const SOURCES = ['Quảng cáo', 'Form', 'Inbox', 'Bình luận', 'Sự kiện', 'Email', 'Nhập file'];

const PAGE_SIZE = 20;
const SCT_TOOLTIP =
  'Tài khoản mà lead dùng để bình luận hoặc nhắn tin trên bài đăng, quảng cáo ở cột Đến từ.\n\nLead chỉ bấm link rồi điền form thì mạng xã hội không cho biết tài khoản.';

function leadSentimentKey(l: LeadItem): SentimentKey | 'none' {
  if (l.fb && l.fb.length > 0) return l.fb[0].s;
  return 'none';
}

function formatLeadTimeParts(ts?: string): { date: string; time: string } {
  if (!ts) return { date: '–', time: '' };
  const formatted = formatDisplayTimestamp(ts);
  const [date = '–', time = ''] = formatted.split(' ');
  return { date, time: time.slice(0, 5) };
}

function renderEmailBreak(email?: string) {
  if (!email) return <span className="mute">Chưa có</span>;
  const idx = email.indexOf('@');
  if (idx < 0) return email;
  return (
    <>
      {email.slice(0, idx)}
      <wbr />
      {email.slice(idx)}
    </>
  );
}

export function LeadsPage({
  leads,
  camps = [],
  onPushCrm,
  onMergeLead,
  onAddFeedback,
  onUpdateFeedbackSentiment,
  onToast,
}: {
  leads: LeadItem[];
  camps?: CampaignItem[];
  onPushCrm: (id: string) => void;
  onMergeLead?: (id: string) => void;
  onAddFeedback?: (leadId: string, text: string, via: string) => SentimentKey;
  onUpdateFeedbackSentiment?: (leadId: string, fbIndex: number, s: SentimentKey) => void;
  onToast?: (msg: string) => void;
}) {
  const [sen, setSen] = useState<string>('');
  const [campFilter, setCampFilter] = useState<string>('');
  const [srcFilter, setSrcFilter] = useState<string>('');
  const [fromFilter, setFromFilter] = useState<string>('');
  const [crmFilter, setCrmFilter] = useState<string>('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newFbText, setNewFbText] = useState('');
  const [newFbVia, setNewFbVia] = useState('Điện thoại');

  const campNameOf = (id: string) => camps.find((c) => c.id === id)?.name || 'Chưa gán';

  const fromOptions = useMemo(() => {
    const scope = leads.filter(
      (l) => (!campFilter || l.campId === campFilter) && (!srcFilter || l.src === srcFilter),
    );
    return Array.from(new Set(scope.map((l) => l.fromTitle).filter((x): x is string => Boolean(x))));
  }, [leads, campFilter, srcFilter]);

  const baseFiltered = useMemo(() => {
    const qLow = q.trim().toLowerCase();
    return leads.filter(
      (l) =>
        (!campFilter || l.campId === campFilter) &&
        (!srcFilter || l.src === srcFilter) &&
        (!fromFilter || l.fromTitle === fromFilter) &&
        (crmFilter === '' || (crmFilter === '1' ? l.crm : !l.crm)) &&
        (!qLow ||
          l.name.toLowerCase().includes(qLow) ||
          l.phone.includes(qLow) ||
          (l.email || '').toLowerCase().includes(qLow) ||
          (l.soc || []).some((s) => s.n.toLowerCase().includes(qLow))),
    );
  }, [leads, campFilter, srcFilter, fromFilter, crmFilter, q]);

  const filtered = useMemo(
    () => baseFiltered.filter((l) => !sen || leadSentimentKey(l) === sen),
    [baseFiltered, sen],
  );

  const notCrmCount = filtered.filter((l) => !l.crm).length;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pagedLeads = filtered.slice(pageStart, pageStart + PAGE_SIZE);
  const selectedLead = selectedId ? leads.find((l) => l.id === selectedId) || null : null;

  const findDuplicateOf = (l: LeadItem): LeadItem | undefined => {
    const phone = l.phone.replace(/\D/g, '');
    if (!phone) return undefined;
    return leads.find((x) => x.id !== l.id && x.phone.replace(/\D/g, '') === phone);
  };

  const whyNotCrm = (l: LeadItem): string => {
    if (!l.phone.trim()) return 'Thiếu số điện thoại';
    if (l.consent === false) return 'Chưa có đồng ý';
    if (findDuplicateOf(l)) return 'Trùng số điện thoại';
    return '';
  };

  const handleExport = () => {
    exportLeadsCsv(
      filtered.map((l) => {
        const sk = leadSentimentKey(l);
        return {
          id: l.id,
          name: l.name,
          phone: l.phone,
          email: l.email,
          campName: campNameOf(l.campId),
          src: l.src,
          prog: l.prog,
          sentimentLabel: sk === 'none' ? 'Chưa có' : SN_META[sk].label,
          crm: l.crm,
          stage: l.stage,
        };
      }),
    );
    onToast?.('Đã xuất file lead.csv');
  };

  return (
    <>
      <div className="head">
        <div>
          <h1>Lead thu được</h1>
          <p>Campaign chỉ thu lead, giữ nguồn và chuyển sang Smart CRM. Phân công và chăm sóc thực hiện trong CRM.</p>
        </div>
        <button type="button" className="btn" onClick={handleExport}>
          <Icon name="download" size={14} /> Tải CSV
        </button>
      </div>

      <div className="row" style={{ marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
        <input
          className="in"
          type="search"
          aria-label="Tìm lead"
          placeholder="Tên, điện thoại, email, social"
          style={{ minWidth: 230 }}
          value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }}
        />
        <select className="in" aria-label="Chiến dịch" value={campFilter} onChange={(e) => { setCampFilter(e.target.value); setPage(1); }}>
          <option value="">Mọi chiến dịch</option>
          {camps.map((cp) => (
            <option key={cp.id} value={cp.id}>
              {cp.name}
            </option>
          ))}
        </select>
        <select className="in" aria-label="Nguồn" value={srcFilter} onChange={(e) => { setSrcFilter(e.target.value); setPage(1); }}>
          <option value="">Mọi nguồn</option>
          {SOURCES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select className="in" aria-label="Đến từ" value={fromFilter} onChange={(e) => { setFromFilter(e.target.value); setPage(1); }}>
          <option value="">Đến từ: tất cả</option>
          {fromOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
        <select className="in" aria-label="Trạng thái chuyển" value={crmFilter} onChange={(e) => { setCrmFilter(e.target.value); setPage(1); }}>
          <option value="">Mọi trạng thái</option>
          <option value="1">Đã chuyển sang CRM</option>
          <option value="0">Chưa chuyển được</option>
        </select>
        <span className="sm mute">
          {filtered.length} lead, {notCrmCount} chưa chuyển được
        </span>
      </div>

      <div className="seg snf" role="group" aria-label="Cảm xúc của phản hồi gần nhất">
        {([
          ['', 'Tất cả'],
          ['pos', 'Tích cực'],
          ['neu', 'Trung tính'],
          ['neg', 'Tiêu cực'],
          ['none', 'Chưa có phản hồi'],
        ] as Array<[string, string]>).map(([k, labelText]) => {
          const cnt = k ? baseFiltered.filter((l) => leadSentimentKey(l) === k).length : baseFiltered.length;
          return (
            <button key={k} type="button" aria-pressed={sen === k} onClick={() => { setSen(k); setPage(1); }}>
              {labelText}
              <b>{cnt}</b>
            </button>
          );
        })}
      </div>

      <section className="panel lpn pgt">
        <div className="tw">
          <table className="ltb ltl ldt">
            <thead>
              <tr>
                <th className="n">STT</th>
                <th>Lead</th>
                <th>Số điện thoại</th>
                <th>Email</th>
                <th>
                  Tài khoản social{' '}
                  <span className="inf gdu-tip" role="img" data-tip={SCT_TOOLTIP} aria-label={SCT_TOOLTIP}>
                    <Icon name="info" size={14} />
                  </span>
                </th>
                <th>Phản hồi của lead</th>
                <th>Nguồn</th>
                <th>Đến từ</th>
                <th>Ngành quan tâm</th>
                <th>Thời gian</th>
                <th>Smart CRM</th>
              </tr>
            </thead>
            <tbody>
              {pagedLeads.length === 0 ? (
                <tr>
                  <td colSpan={11} className="mute">
                    Không có lead khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                pagedLeads.map((l, i) => {
                  const firstFb = l.fb?.[0];
                  const reason = whyNotCrm(l);
                  const { date, time } = formatLeadTimeParts(l.at);
                  const fromCh = l.fromCh || 'email';
                  const fromTitle = l.fromTitle || campNameOf(l.campId);
                  return (
                    <tr key={l.id}>
                      <td className="n">{pageStart + i + 1}</td>
                      <td>
                        <button type="button" className="link" onClick={() => setSelectedId(l.id)}>
                          {l.name}
                        </button>
                      </td>
                      <td className="tm">{l.phone || <span className="mute">Chưa có</span>}</td>
                      <td className="eml">{renderEmailBreak(l.email)}</td>
                      <td>
                        {l.soc && l.soc.length > 0 ? (
                          <div className="scs">
                            {l.soc.slice(0, 2).map((s, idx) => (
                              <span key={idx} title={PLATFORM_LABELS[s.ch]}>
                                <span className={`ch c-${s.ch}`} />
                                <span>
                                  {s.n}
                                  <small>{s.by}</small>
                                </span>
                              </span>
                            ))}
                            {l.soc.length > 2 && (
                              <button type="button" className="link sm" onClick={() => setSelectedId(l.id)}>
                                Thêm {l.soc.length - 2}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="mute">Chưa có</span>
                        )}
                      </td>
                      <td>
                        {firstFb ? (
                          <button type="button" className="fbc" onClick={() => setSelectedId(l.id)}>
                            <span className={`sn ${firstFb.s}`}>
                              <Icon name={SN_META[firstFb.s].icon} size={14} />
                              {SN_META[firstFb.s].label}
                            </span>
                            {(l.fb?.length || 0) > 1 && <small>{l.fb?.length} phản hồi</small>}
                            <span>{firstFb.t}</span>
                          </button>
                        ) : (
                          <span className="mute">Chưa có</span>
                        )}
                      </td>
                      <td>{l.src}</td>
                      <td>
                        <span className="srcb">
                          {fromCh === 'qr' ? (
                            <span className="ch c-email">
                              <Icon name="qr-code" size={14} />
                            </span>
                          ) : fromCh === 'gg' ? (
                            <span className="ch c-gg">
                              <Icon name="search" size={14} />
                            </span>
                          ) : fromCh === 'email' ? (
                            <span className="ch c-email">
                              <Icon name="users" size={14} />
                            </span>
                          ) : (
                            <span className={`ch c-${fromCh}`} />
                          )}
                          <span>{fromTitle}</span>
                        </span>
                      </td>
                      <td>{l.prog}</td>
                      <td className="tm">
                        {date}
                        <br />
                        {time}
                      </td>
                      <td>
                        {l.crm ? (
                          <>
                            <span className="tag good">Đã chuyển</span>
                            <div className="sm mute" style={{ marginTop: 4 }}>
                              {l.stage}
                            </div>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="tag bad"
                            style={{ border: 0, cursor: 'pointer' }}
                            onClick={() => setSelectedId(l.id)}
                          >
                            {reason || 'Đang chờ'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > 0 && (
          <div className="pgr">
            <span className="sm mute">
              Hiển thị <b>{pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, filtered.length)}</b> trong <b>{filtered.length}</b> lead
            </span>
            <span className="gap" />
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="btn s" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Trước
              </button>
              <span className="sm mute" style={{ padding: '0 6px' }}>
                Trang {safePage}/{totalPages}
              </span>
              <button type="button" className="btn s" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                Sau
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Modal Chi tiết lead (`G.lead`) */}
      {selectedLead && (() => {
        const dup = findDuplicateOf(selectedLead);
        const reason = whyNotCrm(selectedLead);
        const fbList = selectedLead.fb || [];
        const cntPos = fbList.filter((x) => x.s === 'pos').length;
        const cntNeu = fbList.filter((x) => x.s === 'neu').length;
        const cntNeg = fbList.filter((x) => x.s === 'neg').length;
        const leadFromCh = selectedLead.fromCh || 'fb';
        const leadFromTitle = selectedLead.fromTitle || campNameOf(selectedLead.campId);

        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.45)',
              display: 'flex',
              alignItems: 'stretch',
              justifyContent: 'flex-end',
              zIndex: 130,
              padding: 0,
            }}
            onClick={() => setSelectedId(null)}
          >
            <div
              className="panel"
              style={{
                width: 'min(520px, 96vw)',
                height: '100vh',
                maxHeight: '100vh',
                borderRadius: 0,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                padding: 0,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)', flexShrink: 0 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>{selectedLead.name}</h2>
                  <p className="sm mute" style={{ margin: '2px 0 0' }}>
                    {selectedLead.id}, {selectedLead.phone || 'chưa có số điện thoại'}
                    {selectedLead.email ? `, ${selectedLead.email}` : ''}
                    {selectedLead.prov ? `, ${selectedLead.prov}` : ''}
                  </p>
                </div>
                <button type="button" className="btn s" onClick={() => setSelectedId(null)}>
                  Đóng
                </button>
              </div>

              <div className="db" style={{ padding: 20, flex: 1, overflowY: 'auto' }}>
                {dup ? (
                  <div className="note" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <span>
                      Trùng số điện thoại với <b>{dup.name}</b> ({dup.id}).
                    </span>
                    {onMergeLead && (
                      <button
                        type="button"
                        className="btn s p"
                        onClick={() => {
                          onMergeLead(selectedLead.id);
                          onToast?.('Đã gộp hai lead, giữ lại toàn bộ lịch sử tương tác');
                        }}
                      >
                        Gộp hai lead
                      </button>
                    )}
                  </div>
                ) : reason && !selectedLead.crm ? (
                  <p className="note bad" style={{ marginBottom: 14 }}>
                    {reason}. Lead chưa chuyển sang CRM.
                  </p>
                ) : null}

                <dl className="cdl">
                  <dt>Chiến dịch</dt>
                  <dd>{campNameOf(selectedLead.campId)}</dd>
                  <dt>Nguồn</dt>
                  <dd>{selectedLead.src}</dd>
                  <dt>Đến từ</dt>
                  <dd>
                    <span className="srcb">
                      {leadFromCh === 'qr' ? (
                        <span className="ch c-email">
                          <Icon name="qr-code" size={14} />
                        </span>
                      ) : leadFromCh === 'gg' ? (
                        <span className="ch c-gg">
                          <Icon name="search" size={14} />
                        </span>
                      ) : leadFromCh === 'email' ? (
                        <span className="ch c-email">
                          <Icon name="users" size={14} />
                        </span>
                      ) : (
                        <span className={`ch c-${leadFromCh}`} />
                      )}
                      <button
                        type="button"
                        className="link"
                        onClick={() => {
                          setFromFilter(leadFromTitle);
                          setPage(1);
                          setSelectedId(null);
                        }}
                      >
                        {leadFromTitle}
                      </button>
                    </span>
                  </dd>
                  <dt>Ngành quan tâm</dt>
                  <dd>{selectedLead.prog}</dd>
                  <dt>Thời gian</dt>
                  <dd>{formatDisplayTimestamp(selectedLead.at)}</dd>
                  <dt>Xử lý để tư vấn</dt>
                  <dd>{selectedLead.consent === false ? 'Chưa có' : 'Đã đồng ý'}</dd>
                  <dt>Nhận tin quảng cáo</dt>
                  <dd>{selectedLead.mkt ? 'Đã đồng ý' : 'Không'}</dd>
                  <dt>Smart CRM</dt>
                  <dd>{selectedLead.crm ? `Đã chuyển. Trạng thái: ${selectedLead.stage}` : 'Chưa chuyển'}</dd>
                </dl>

                <h3 className="mt">Tài khoản social</h3>
                {selectedLead.soc && selectedLead.soc.length > 0 ? (
                  <ul className="scl">
                    {selectedLead.soc.map((s, idx) => (
                      <li key={idx}>
                        <span className={`ch c-${s.ch}`} />
                        <span>
                          <b>{s.n}</b>
                          <small>
                            {s.by} trên {PLATFORM_LABELS[s.ch]}
                            {s.postTitle ? `, bài “${s.postTitle}”` : ''}
                          </small>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="sm mute">
                    Chưa có. Lead chưa bình luận hoặc nhắn tin trên bài đăng, nên mạng xã hội không cho biết tài khoản.
                  </p>
                )}

                <h3 className="mt">Phản hồi của lead {fbList.length ? `(${fbList.length})` : ''}</h3>
                {fbList.length > 0 ? (
                  <>
                    <div className="snb" role="img" aria-label={`Tích cực ${cntPos}, Trung tính ${cntNeu}, Tiêu cực ${cntNeg}`}>
                      {cntPos > 0 && <i className="pos" style={{ flex: cntPos }} />}
                      {cntNeu > 0 && <i className="neu" style={{ flex: cntNeu }} />}
                      {cntNeg > 0 && <i className="neg" style={{ flex: cntNeg }} />}
                    </div>
                    <p className="sm mute">
                      Tích cực {cntPos}, Trung tính {cntNeu}, Tiêu cực {cntNeg}
                    </p>
                    <ul className="fbl">
                      {fbList.map((f, idx) => (
                        <li key={idx}>
                          <div className="row sp">
                            <span className="row sm" style={{ gap: 6 }}>
                              {f.ch && <span className={`ch c-${f.ch}`} />}
                              <b>{f.via}</b>
                              <span className="mute">{formatDisplayTimestamp(f.at)}</span>
                            </span>
                            <select
                              className={`in sns ${f.s}`}
                              aria-label="Cảm xúc"
                              value={f.s}
                              onChange={(e) => {
                                const nextS = e.target.value as SentimentKey;
                                onUpdateFeedbackSentiment?.(selectedLead.id, idx, nextS);
                                onToast?.(`Đã chuyển sang ${SN_META[nextS].label.toLowerCase()}`);
                              }}
                            >
                              <option value="pos">Tích cực</option>
                              <option value="neu">Trung tính</option>
                              <option value="neg">Tiêu cực</option>
                            </select>
                          </div>
                          <p>{f.t}</p>
                          <small className="mute">
                            {f.ed
                              ? 'Nhân viên đã chỉnh cảm xúc'
                              : f.w?.length
                              ? `Dựa trên: ${f.w.join(', ')}`
                              : 'Không có từ thể hiện cảm xúc rõ'}
                          </small>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="sm mute">Chưa có phản hồi nào.</p>
                )}

                {onAddFeedback && (
                  <form
                    className="fbf"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newFbText.trim()) {
                        onToast?.('Nhập nội dung phản hồi.');
                        return;
                      }
                      const detected = onAddFeedback(selectedLead.id, newFbText, newFbVia);
                      setNewFbText('');
                      onToast?.(`Đã ghi nhận, cảm xúc ${SN_META[detected].label.toLowerCase()}`);
                    }}
                  >
                    <label className="f">
                      Ghi nhận phản hồi mới
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={newFbText}
                        onChange={(e) => setNewFbText(e.target.value)}
                        placeholder="Nhập nguyên văn phản hồi, hệ thống tự phân tích cảm xúc"
                      />
                    </label>
                    <div className="row" style={{ gap: 8 }}>
                      <select className="in" value={newFbVia} onChange={(e) => setNewFbVia(e.target.value)}>
                        <option value="Điện thoại">Điện thoại</option>
                        <option value="Zalo">Zalo</option>
                        <option value="Email">Email</option>
                        <option value="Gặp trực tiếp">Gặp trực tiếp</option>
                      </select>
                      <button type="submit" className="btn p">
                        Ghi nhận
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
