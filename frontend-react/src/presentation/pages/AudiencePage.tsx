import React, { useState } from 'react';
import type { AudienceItem } from '../../application/useCampaignStore';

export function AudiencePage({
  audiences,
  onAdd,
  onGoBroadcast,
}: {
  audiences: AudienceItem[];
  onAdd: (a: Omit<AudienceItem, 'id'>) => void;
  onGoBroadcast: () => void;
}) {
  const [name, setName] = useState('');

  const handleCreate = () => {
    if (!name.trim()) return;
    onAdd({
      name: name.trim(),
      source: 'Smart CRM',
      desc: 'Tệp lọc mới tạo từ Smart CRM',
      total: 120,
      emailOk: 100,
      zaloOk: 80,
      smsOk: 110,
    });
    setName('');
  };

  return (
    <>
      <div className="head">
        <div>
          <h1>Tệp đối tượng</h1>
          <p className="sub">Tạo tệp từ lead trong Smart CRM hoặc nhập danh sách bên ngoài, dùng để gửi thông báo và chạy quảng cáo.</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <input className="in" placeholder="Tên tệp mới..." value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn p" onClick={handleCreate}>
            + Tạo tệp
          </button>
        </div>
      </div>

      <section className="panel">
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
                <th></th>
              </tr>
            </thead>
            <tbody>
              {audiences.map((a, i) => (
                <tr key={a.id}>
                  <td className="n">{i + 1}</td>
                  <td>
                    <b>{a.name}</b>
                    <div className="sm mute">{a.desc}</div>
                  </td>
                  <td>
                    <span className={`tag ${a.source === 'Smart CRM' ? 'v' : 'warn'}`}>{a.source}</span>
                  </td>
                  <td className="n"><b>{a.total.toLocaleString()}</b></td>
                  <td className="n">{a.emailOk.toLocaleString()}</td>
                  <td className="n">{a.zaloOk.toLocaleString()}</td>
                  <td className="n">{a.smsOk.toLocaleString()}</td>
                  <td>
                    <button className="btn s" onClick={onGoBroadcast}>
                      Gửi thông báo
                    </button>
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
