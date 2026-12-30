import React from 'react';
import type { AnalyticsOverview } from '../../domain/models';

export function OverviewPage({ analytics, onSync }: { analytics: AnalyticsOverview; onSync: () => void }) {
  const items: [string, number][] = [
    ['Lượt xem', analytics.total_views],
    ['Like', analytics.total_likes],
    ['Share', analytics.total_shares],
    ['Bình luận', analytics.total_comments],
    ['Bấm link', analytics.total_clicks],
  ];
  return (
    <section>
      <div className="header-row">
        <h1 style={{ margin: 0, fontSize: 22 }}>Tổng quan tương tác</h1>
        <button className="btn btn-primary" onClick={onSync}>
          Đồng bộ chỉ số ngay
        </button>
      </div>
      <div className="kpi-grid">
        {items.map(([label, val]) => (
          <div key={label} className="card">
            <div className="kpi-label">{label}</div>
            <div className="kpi-val">{val.toLocaleString()}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
