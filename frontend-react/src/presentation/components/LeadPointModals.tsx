import React, { useState } from 'react';
import type { LeadItem, LeadPointItem } from '../../application/useCampaignStore';
import { Icon } from './Icons';

const TYPE_LABEL: Record<LeadPointItem['type'], string> = {
  landing: 'Landing page',
  qr: 'QR sự kiện / trường THPT',
  web: 'Form nhúng website',
};

const PROGRAMS = [
  'Công nghệ thông tin',
  'Marketing',
  'Quản trị kinh doanh',
  'Ngôn ngữ Anh',
  'Tài chính - Ngân hàng',
  'Thiết kế đồ họa',
  'Kế toán',
  'Thạc sĩ Quản trị kinh doanh',
];

function buildUtmUrl(pt: LeadPointItem): string {
  const medium = pt.type === 'qr' ? 'offline' : 'website';
  return `https://tuyensinh.giadinh.edu.vn/form?utm_source=${pt.type}&utm_medium=${medium}&utm_campaign=${encodeURIComponent(
    pt.campId,
  )}&utm_content=${encodeURIComponent(pt.id)}`;
}

function QrSvg({ text, id }: { text: string; id: string }) {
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
        dark =
          lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else {
        dark = (((r * 17 + c * 31 + hash) % 7) & 1) === 1;
      }
      if (dark) {
        cells.push(<rect key={`${r}_${c}`} x={c} y={r} width={1} height={1} fill="#14294A" />);
      }
    }
  }
  return (
    <svg
      id={id}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${size} ${size}`}
      width={200}
      height={200}
      style={{
        background: '#fff',
        padding: 12,
        borderRadius: 12,
        border: '1px solid var(--line)',
      }}
    >
      {cells}
    </svg>
  );
}

export function LeadPointDrawer({
  point,
  onClose,
  onOpenTestForm,
  onToast,
}: {
  point: LeadPointItem;
  onClose: () => void;
  onOpenTestForm: (pt: LeadPointItem) => void;
  onToast?: (msg: string) => void;
}) {
  const url = buildUtmUrl(point);
  const svgId = `qr_svg_${point.id}`;
  const iframeCode = `<iframe src="${url}" width="100%" height="520" title="Đăng ký tư vấn"></iframe>`;

  const handleDownloadSvg = () => {
    const el = document.getElementById(svgId);
    if (!el) return;
    const raw = new XMLSerializer().serializeToString(el);
    const blob = new Blob([raw], { type: 'image/svg+xml;charset=utf-8' });
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = dlUrl;
    a.download = `qr-${point.id}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);
    onToast?.(`Đã tải qr-${point.id}.svg`);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.45)',
        display: 'flex',
        justifyContent: 'flex-end',
        zIndex: 135,
      }}
      onClick={onClose}
    >
      <div
        className="panel"
        style={{
          width: 'min(480px, 96vw)',
          height: '100vh',
          borderRadius: 0,
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '-8px 0 36px rgba(15, 23, 42, 0.18)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="dh row sp"
          style={{ padding: '18px 22px', borderBottom: '1px solid var(--line)' }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>{point.name}</h2>
            <p className="sm mute" style={{ margin: '2px 0 0' }}>
              {TYPE_LABEL[point.type]}
              {point.schoolName ? `, ${point.schoolName}` : ''}
            </p>
          </div>
          <button type="button" className="btn s" onClick={onClose}>
            Đóng
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 22, display: 'grid', gap: 16, alignContent: 'start' }}>
          <div className="stage qrb" style={{ display: 'flex', justifyContent: 'center', padding: 20 }}>
            <QrSvg text={url} id={svgId} />
          </div>

          <label className="f">
            Link theo dõi
            <textarea rows={4} readOnly value={url} />
          </label>

          {point.type === 'web' && (
            <label className="f">
              Mã nhúng website
              <textarea rows={3} readOnly value={iframeCode} />
            </label>
          )}

          <p className="sm mute" style={{ margin: 0 }}>
            Đường dẫn là mẫu, cần tạo trang đăng ký thật trên website của trường trước khi in QR.
          </p>
        </div>

        <div
          className="df row"
          style={{
            padding: '14px 22px',
            borderTop: '1px solid var(--line)',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <button type="button" className="btn" onClick={handleDownloadSvg}>
            <Icon name="download" size={14} /> Tải QR dạng SVG
          </button>
          <button type="button" className="btn p" onClick={() => onOpenTestForm(point)}>
            Điền thử form
          </button>
        </div>
      </div>
    </div>
  );
}

export function LeadTestFormModal({
  point,
  onClose,
  onSubmitLead,
  onToast,
}: {
  point: LeadPointItem;
  onClose: () => void;
  onSubmitLead: (lead: Omit<LeadItem, 'id' | 'sentiment' | 'score'>, ptId: string) => void;
  onToast?: (msg: string) => void;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [prog, setProg] = useState(PROGRAMS[0]);
  const [consent, setConsent] = useState(false);
  const [mkt, setMkt] = useState(true);
  const [err, setErr] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErr('Vui lòng nhập họ tên.');
      return;
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 9) {
      setErr('Vui lòng nhập số điện thoại hợp lệ.');
      return;
    }
    if (!consent) {
      setErr('Cần đồng ý xử lý dữ liệu cá nhân để gửi form tư vấn.');
      return;
    }

    onSubmitLead(
      {
        name: name.trim(),
        phone: digits.length === 10 ? digits.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3') : phone.trim(),
        email: email.trim(),
        src: point.type === 'qr' ? 'Sự kiện' : 'Form',
        fromCh: point.type === 'qr' ? 'qr' : 'gg',
        fromTitle: point.name,
        prog,
        campId: point.campId,
        crm: true,
        stage: 'Mới',
        at: new Date().toISOString().slice(0, 16),
        consent: true,
        mkt,
        soc: [],
        fb: [],
      },
      point.id,
    );
    onToast?.(`Đã ghi nhận 1 lead mới từ “${point.name}”`);
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 145,
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="panel"
        style={{ width: 'min(520px, 95vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="dh row sp"
          style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Đăng ký tư vấn tuyển sinh</h2>
            <p className="sm mute" style={{ margin: '2px 0 0' }}>
              Nguồn: {point.name}
            </p>
          </div>
          <button type="button" className="btn s" onClick={onClose}>
            Đóng
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div style={{ padding: 20, display: 'grid', gap: 12 }}>
            <label className="f">
              Họ và tên
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nguyễn Minh Anh"
              />
            </label>
            <div className="fg">
              <label className="f">
                Số điện thoại
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0901 234 567"
                />
              </label>
              <label className="f">
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="minhanh@vidu.example"
                />
              </label>
            </div>
            <label className="f">
              Ngành quan tâm
              <select value={prog} onChange={(e) => setProg(e.target.value)}>
                {PROGRAMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="ck">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              <span>
                Tôi đồng ý để Đại học Gia Định xử lý dữ liệu cá nhân nhằm mục đích tư vấn tuyển
                sinh (Luật 91/2025/QH15).
              </span>
            </label>
            <label className="ck">
              <input type="checkbox" checked={mkt} onChange={(e) => setMkt(e.target.checked)} />
              <span>Tôi đồng ý nhận thông tin học bổng, sự kiện qua Email/Zalo/SMS.</span>
            </label>
            {err && (
              <p className="note bad" style={{ margin: 0 }}>
                {err}
              </p>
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
            <button type="button" className="btn" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn p">
              Gửi đăng ký
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
