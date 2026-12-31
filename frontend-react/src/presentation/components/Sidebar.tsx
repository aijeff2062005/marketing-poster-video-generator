import React from 'react';
import { GDU_LOGO } from '../gduLogo';
import { Icon, type IconName } from './Icons';

export type ViewKey =
  | 'home'
  | 'library'
  | 'pool'
  | 'plan'
  | 'camps'
  | 'cal'
  | 'aud'
  | 'leads'
  | 'eng'
  | 'integ'
  | 'studio'
  | 'broadcasts';

export interface SidebarCounts {
  library?: number;
  pool?: number;
  camps?: number;
  cal?: number;
  leads?: number;
  eng?: number;
  integ?: number;
}

export function Sidebar({
  view,
  onGo,
  counts,
  onResetDemo,
}: {
  view: ViewKey;
  onGo: (v: ViewKey) => void;
  counts: SidebarCounts;
  onResetDemo?: () => void;
}) {
  const navBtn = (k: ViewKey, icon: IconName, label: string, badge?: number) => {
    const active = view === k || (k === 'library' && view === 'studio');
    return (
      <button
        key={k}
        data-v={k}
        aria-current={active ? 'page' : undefined}
        onClick={() => onGo(k)}
      >
        <Icon name={icon} />
        <span>{label}</span>
        {badge ? <b>{badge}</b> : null}
      </button>
    );
  };

  return (
    <aside className="side">
      <div className="brand">
        {GDU_LOGO && <img src={GDU_LOGO} alt="Đại học Gia Định" />}
        <div>
          <b>Đại học Gia Định</b>
          <small>Smart CRM Campaign</small>
        </div>
      </div>
      <nav>
        {navBtn('home', 'layout-dashboard', 'Tổng quan')}
        <div className="grp">Nội dung</div>
        {navBtn('library', 'library', 'Kho nội dung', counts.library)}
        <div className="grp">Kế hoạch</div>
        {navBtn('plan', 'layers', 'Master Plan')}
        {navBtn('camps', 'megaphone', 'Chiến dịch', counts.camps)}
        {navBtn('cal', 'calendar-days', 'Lịch đăng', counts.cal)}
        <div className="grp">Thu hút lead</div>
        {navBtn('aud', 'list-filter', 'Tệp đối tượng')}
        {navBtn('leads', 'users', 'Lead thu được', counts.leads)}
        <div className="grp">Kết quả</div>
        {navBtn('eng', 'chart-column', 'Tương tác', counts.eng)}
        <div className="grp">Hệ thống</div>
        {navBtn('integ', 'plug', 'Kết nối và tích hợp', counts.integ)}
      </nav>
      <div className="foot" style={{ padding: '12px 16px', borderTop: '1px solid var(--line)', display: 'grid', gap: 8 }}>
        <button
          type="button"
          className="link sm"
          onClick={() => (onResetDemo ? onResetDemo() : window.location.reload())}
        >
          Đặt lại dữ liệu mẫu
        </button>
      </div>
    </aside>
  );
}
