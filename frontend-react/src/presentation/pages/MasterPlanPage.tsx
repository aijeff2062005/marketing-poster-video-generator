import React, { useState } from 'react';
import type { MasterPlan } from '../../application/useCampaignStore';

export function MasterPlanPage({
  plans,
  onAddPlan,
}: {
  plans: MasterPlan[];
  onAddPlan: (p: Omit<MasterPlan, 'id'>) => void;
}) {
  const [name, setName] = useState('');

  const handleCreate = () => {
    if (!name.trim()) return;
    onAddPlan({
      name: name.trim(),
      from: '01/01/2027',
      to: '31/08/2027',
      status: 'active',
      campaignsCount: 0,
      leads: 0,
      leadTarget: 100,
      spentM: 0,
      budgetM: 20,
      owner: 'TH',
    });
    setName('');
  };

  return (
    <>
      <div className="head">
        <div>
          <h1>Master Plan</h1>
          <p className="sub">Theo dõi tiến độ mục tiêu Lead và ngân sách theo từng kế hoạch lớn.</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <input className="in" placeholder="Tên kế hoạch mới..." value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn p" onClick={handleCreate}>
            + Tạo Master Plan
          </button>
        </div>
      </div>

      <section className="panel">
        <div className="tw">
          <table className="ltb">
            <thead>
              <tr>
                <th>Master Plan</th>
                <th>Trạng thái</th>
                <th>Thời gian</th>
                <th className="n">Chiến dịch</th>
                <th>Lead</th>
                <th>Đã chi</th>
                <th>Phụ trách</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.id}>
                  <td><b>{p.name}</b></td>
                  <td><span className="tag good">{p.status === 'active' ? 'Đang thực hiện' : 'Nháp'}</span></td>
                  <td className="sm">{p.from} – {p.to}</td>
                  <td className="n">{p.campaignsCount}</td>
                  <td><b>{p.leads}/{p.leadTarget}</b> lead</td>
                  <td><b>{p.spentM}/{p.budgetM}</b> triệu đồng</td>
                  <td><span className="tag v">{p.owner}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
