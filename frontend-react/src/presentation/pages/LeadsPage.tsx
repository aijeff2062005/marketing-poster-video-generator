import React, { useState } from 'react';
import type { LeadItem } from '../../application/useCampaignStore';

const SENTIMENT_MAP: Record<LeadItem['sentiment'], [string, string]> = {
  pos: ['Tích cực', 'good'],
  neu: ['Trung tính', ''],
  neg: ['Tiêu cực', 'bad'],
};

export function LeadsPage({
  leads,
  onPushCrm,
}: {
  leads: LeadItem[];
  onPushCrm: (id: string) => void;
}) {
  const [sen, setSen] = useState<string>('');
  const [q, setQ] = useState('');

  const filtered = leads.filter(
    (l) =>
      (!sen || l.sentiment === sen) &&
      (!q.trim() || l.name.toLowerCase().includes(q.toLowerCase()) || l.phone.includes(q))
  );

  return (
    <>
      <div className="head">
        <div>
          <h1>Lead thu được</h1>
          <p className="sub">Theo dõi lead từ bài đăng, bình luận, form tư vấn và chuyển sang Smart CRM.</p>
        </div>
      </div>

      <div className="lbar">
        <div className="seg">
          {(['', 'pos', 'neu', 'neg'] as const).map((k) => (
            <button key={k} aria-pressed={sen === k} onClick={() => setSen(k)}>
              {k === '' ? 'Tất cả' : SENTIMENT_MAP[k][0]}
            </button>
          ))}
        </div>
        <span className="gap" />
        <input className="in" type="search" placeholder="Tìm tên hoặc SĐT..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <section className="panel mt">
        <div className="tw">
          <table className="ltb">
            <thead>
              <tr>
                <th className="n">STT</th>
                <th>Lead</th>
                <th>Số điện thoại</th>
                <th>Email</th>
                <th>Nguồn</th>
                <th>Ngành quan tâm</th>
                <th>Cảm xúc</th>
                <th className="n">Điểm</th>
                <th>Smart CRM</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l, i) => (
                <tr key={l.id}>
                  <td className="n">{i + 1}</td>
                  <td><b>{l.name}</b></td>
                  <td className="tm">{l.phone}</td>
                  <td className="sm">{l.email}</td>
                  <td>{l.src}</td>
                  <td>{l.prog}</td>
                  <td><span className={`tag ${SENTIMENT_MAP[l.sentiment][1]}`}>{SENTIMENT_MAP[l.sentiment][0]}</span></td>
                  <td className="n"><b>{l.score}</b></td>
                  <td>
                    {l.crm ? (
                      <span className="tag good">Đã chuyển ({l.stage})</span>
                    ) : (
                      <button className="btn s p" onClick={() => onPushCrm(l.id)}>
                        Chuyển CRM
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
