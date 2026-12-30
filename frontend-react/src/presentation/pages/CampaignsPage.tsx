import React, { useState } from 'react';
import type { CampaignItem } from '../../application/useCampaignStore';

export function CampaignsPage({
  camps,
  onToggle,
  onAdd,
}: {
  camps: CampaignItem[];
  onToggle: (id: string) => void;
  onAdd: (c: Omit<CampaignItem, 'id'>) => void;
}) {
  const [name, setName] = useState('');

  const handleAdd = () => {
    if (!name.trim()) return;
    onAdd({
      planId: 'mp1',
      name: name.trim(),
      topic: 'Tuyển sinh',
      aud: 'Học sinh lớp 12',
      from: '2027-01-01',
      to: '2027-06-30',
      target: 100,
      on: true,
      owner: 'Nguyễn Thu Hà',
      channels: ['fb', 'ig', 'zalo'],
    });
    setName('');
  };

  return (
    <>
      <div className="head">
        <div>
          <h1>Chiến dịch</h1>
          <p className="sub">Bật/tắt chiến dịch sẽ trực tiếp quyết định bước Pre-flight Check của Social Publishing Service.</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <input className="in" placeholder="Tên chiến dịch mới..." value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn p" onClick={handleAdd}>
            + Tạo chiến dịch
          </button>
        </div>
      </div>

      <section className="panel">
        <div className="tw">
          <table className="ltb">
            <thead>
              <tr>
                <th>Chiến dịch</th>
                <th>Đối tượng</th>
                <th>Kênh triển khai</th>
                <th>Thời gian</th>
                <th>Trạng thái</th>
                <th>Hành động</th>
              </tr>
            </thead>
            <tbody>
              {camps.map((c) => (
                <tr key={c.id}>
                  <td>
                    <b>{c.name}</b>
                    <div className="sm mute">{c.owner}</div>
                  </td>
                  <td>{c.aud}</td>
                  <td>
                    <span className="row" style={{ gap: 4 }}>
                      {c.channels.map((ch) => (
                        <span key={ch} className={`ch c-${ch}`}>{ch.toUpperCase()}</span>
                      ))}
                    </span>
                  </td>
                  <td className="sm">{c.from} → {c.to}</td>
                  <td>
                    <span className={`tag ${c.on ? 'good' : 'warn'}`}>{c.on ? 'Đang chạy' : 'Tạm dừng'}</span>
                  </td>
                  <td>
                    <button className="btn s" onClick={() => onToggle(c.id)}>
                      {c.on ? 'Tạm dừng' : 'Kích hoạt'}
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
