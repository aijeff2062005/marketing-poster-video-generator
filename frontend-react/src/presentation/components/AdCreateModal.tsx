import React, { useMemo, useState } from 'react';
import {
  todayIsoDay,
  type AdItem,
  type AudienceItem,
  type CampaignItem,
  type ContentItem,
} from '../../application/useCampaignStore';
import type { Platform } from '../../domain/models';

const AD_CHANNELS: Array<{ key: Platform | 'gg'; label: string }> = [
  { key: 'fb', label: 'Facebook' },
  { key: 'ig', label: 'Instagram' },
  { key: 'tt', label: 'TikTok' },
  { key: 'gg', label: 'Google Ads' },
  { key: 'zalo', label: 'Zalo OA' },
];

export function AdCreateModal({
  camp,
  contents = [],
  audiences = [],
  onClose,
  onCreateAd,
  onToast,
}: {
  camp: CampaignItem;
  contents?: ContentItem[];
  audiences?: AudienceItem[];
  onClose: () => void;
  onCreateAd: (ad: Omit<AdItem, 'id'>) => void;
  onToast?: (msg: string) => void;
}) {
  const today = todayIsoDay();
  const eligibleContents = useMemo(
    () =>
      contents.filter(
        (c) => c.status === 'approved' && ['article', 'poster', 'video'].includes(c.type),
      ),
    [contents],
  );

  const [name, setName] = useState('');
  const [ch, setCh] = useState<Platform | 'gg'>('fb');
  const [contentId, setContentId] = useState(eligibleContents[0]?.id || '');
  const [targetType, setTargetType] = useState<'aud' | 'lookalike' | 'area'>('aud');
  const [audId, setAudId] = useState(audiences[0]?.id || '');
  const [area, setArea] = useState('TP. Hồ Chí Minh, Đồng Nai');
  const [budget, setBudget] = useState(300_000);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(camp.to >= today ? camp.to : today);
  const [maxCpl, setMaxCpl] = useState(300_000);
  const [autoStop, setAutoStop] = useState(true);

  const days = useMemo(() => {
    const start = new Date(`${from}T00:00:00`).getTime();
    const end = new Date(`${to}T00:00:00`).getTime();
    if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 1;
    return Math.max(1, Math.round((end - start) / 86400000) + 1);
  }, [from, to]);

  const totalBudget = Math.max(0, Number(budget) || 0) * days;
  const estLeads = Math.max(1, Math.round(totalBudget / (Number(maxCpl) > 0 ? Number(maxCpl) : 250_000)));
  const selectedAud = audiences.find((a) => a.id === audId);
  const isUnder18Warning =
    (camp.aud || '').toLowerCase().includes('12') ||
    (selectedAud?.name || '').toLowerCase().includes('12');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onToast?.('Nhập tên quảng cáo.');
      return;
    }
    if (to < from) {
      onToast?.('Ngày kết thúc phải sau ngày bắt đầu.');
      return;
    }
    onCreateAd({
      campId: camp.id,
      name: name.trim(),
      ch,
      audId: targetType === 'area' ? undefined : audId || undefined,
      contentId: contentId || undefined,
      budget: Number(budget) || 0,
      spend: 0,
      imp: 0,
      clk: 0,
      leads: 0,
      maxCpl: Number(maxCpl) || 0,
      autoStop,
      from,
      to,
      st: 'on',
    });
    onToast?.(`Đã tạo quảng cáo “${name.trim()}”`);
    onClose();
  };

  return (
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
      onClick={onClose}
    >
      <div
        className="panel"
        style={{
          width: 'min(820px, 96vw)',
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: 0,
          borderRadius: 16,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="dh row sp"
          style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Tạo quảng cáo</h2>
            <p className="sm mute" style={{ margin: '2px 0 0' }}>
              {camp.name}
            </p>
          </div>
          <button type="button" className="btn s" onClick={onClose}>
            Đóng
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="db" style={{ padding: 20 }}>
            <div className="edit">
              <div style={{ display: 'grid', gap: 12 }}>
                <label className="f">
                  Tên quảng cáo
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ví dụ: Form tư vấn ngành Marketing"
                  />
                </label>

                <div>
                  <div className="sub">Nền tảng</div>
                  <div className="chips">
                    {AD_CHANNELS.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        aria-pressed={ch === c.key}
                        onClick={() => setCh(c.key)}
                      >
                        <span className={`ch c-${c.key}`} />
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="f">
                  Nội dung đã duyệt
                  <select value={contentId} onChange={(e) => setContentId(e.target.value)}>
                    <option value="">Chọn nội dung từ kho...</option>
                    {eligibleContents.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="f">
                  Nhắm đến
                  <select
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value as 'aud' | 'lookalike' | 'area')}
                  >
                    <option value="aud">Tệp đối tượng có sẵn</option>
                    <option value="lookalike">Đối tượng tương tự (Lookalike)</option>
                    <option value="area">Theo khu vực địa lý</option>
                  </select>
                </label>

                {targetType === 'area' ? (
                  <label className="f">
                    Khu vực
                    <input
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="Ví dụ: TP. Hồ Chí Minh, Đồng Nai"
                    />
                  </label>
                ) : (
                  <label className="f">
                    Tệp đối tượng
                    <select value={audId} onChange={(e) => setAudId(e.target.value)}>
                      {audiences.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.total.toLocaleString('vi-VN')} người)
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="fg">
                  <label className="f">
                    Ngân sách/ngày (đ)
                    <input
                      type="number"
                      min={50000}
                      step={50000}
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                    />
                  </label>
                  <label className="f">
                    Trần CPL (đ)
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={maxCpl}
                      onChange={(e) => setMaxCpl(Number(e.target.value))}
                    />
                  </label>
                  <label className="f">
                    Từ ngày
                    <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
                  </label>
                  <label className="f">
                    Đến ngày
                    <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
                  </label>
                </div>

                <label className="ck">
                  <input
                    type="checkbox"
                    checked={autoStop}
                    onChange={(e) => setAutoStop(e.target.checked)}
                  />
                  <span>Tự dừng khi vượt trần chi phí mỗi lead</span>
                </label>
              </div>

              <div className="sumbox">
                <span>Tổng ngân sách dự kiến</span>
                <b>{totalBudget.toLocaleString('en-US')} đ</b>
                <span className="sm">
                  {days} ngày × {(Number(budget) || 0).toLocaleString('en-US')} đ/ngày
                </span>

                <dl className="mt" style={{ marginTop: 14 }}>
                  <dt>Nền tảng</dt>
                  <dd>{AD_CHANNELS.find((x) => x.key === ch)?.label}</dd>
                  <dt>Ước tính lead</dt>
                  <dd>~{estLeads.toLocaleString('en-US')} lead</dd>
                  <dt>Ngân sách chiến dịch</dt>
                  <dd>{((camp.budget || 0) / 1_000_000).toLocaleString('en-US')} triệu đ</dd>
                </dl>

                {isUnder18Warning && (
                  <p className="note mt" style={{ marginTop: 14 }}>
                    Đối tượng có thể bao gồm học sinh dưới 18 tuổi. Meta và TikTok hạn chế nhắm
                    mục tiêu chi tiết theo hành vi/tệp đối với người dưới 18 tuổi.
                  </p>
                )}
              </div>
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
            <button type="button" className="btn" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn p">
              Chạy quảng cáo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
