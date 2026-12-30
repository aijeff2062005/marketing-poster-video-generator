import React from 'react';
import { PLATFORM_LABELS, type SocialAccount } from '../../domain/models';

export function AccountsPage({
  accounts,
  onToggle,
}: {
  accounts: SocialAccount[];
  onToggle: (id: string) => void;
}) {
  return (
    <section>
      <h1 style={{ marginTop: 0, fontSize: 20 }}>Tài khoản kết nối ({accounts.length})</h1>
      <div className="acc-grid">
        {accounts.map((a) => (
          <div key={a.id} className="card">
            <div style={{ fontWeight: 700 }}>{a.name}</div>
            <div className="kpi-label" style={{ margin: '4px 0 12px' }}>
              {PLATFORM_LABELS[a.platform]} • {a.handle}
            </div>
            <button
              className="btn"
              style={{ background: a.is_active ? '#DCFCE7' : '#FEE2E2' }}
              onClick={() => onToggle(a.id)}
            >
              {a.is_active ? 'Đang kết nối (Ngắt)' : 'Đã ngắt (Kết nối lại)'}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
