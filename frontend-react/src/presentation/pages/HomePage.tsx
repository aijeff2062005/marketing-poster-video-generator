import React from 'react';
import type { AnalyticsOverview, Platform, PublishJob } from '../../domain/models';
import type { CampaignItem, ContentItem, LeadItem, MasterPlan } from '../../application/useCampaignStore';
import type { ViewKey } from '../components/Sidebar';
import { Icon, Sparkline, type IconName } from '../components/Icons';

const QUICK_ITEMS: Array<{ key: string; label: string; icon: IconName; target: ViewKey }> = [
  { key: 'article', label: 'Bài viết', icon: 'file-text', target: 'studio' },
  { key: 'poster', label: 'Poster', icon: 'image', target: 'studio' },
  { key: 'video', label: 'Video', icon: 'clapperboard', target: 'studio' },
  { key: 'email', label: 'Email template', icon: 'mail', target: 'broadcasts' },
  { key: 'brochure', label: 'Brochure', icon: 'book-open', target: 'studio' },
  { key: 'leaflet', label: 'Leaflet', icon: 'newspaper', target: 'studio' },
];

const MOCK_SPARKS: Record<string, number[]> = {
  views: [18, 16, 86, 56, 32, 50, 42, 22, 16, 8, 22, 26, 34, 20],
  inter: [12, 10, 88, 52, 24, 40, 34, 20, 12, 6, 16, 20, 26, 14],
  clicks: [20, 20, 86, 50, 26, 52, 46, 22, 16, 8, 24, 24, 34, 18],
  leads: [14, 8, 6, 20, 10, 36, 22, 44, 32, 40, 28, 86, 34, 52],
};

const MOCK_TODOS: Array<{ count: number; title: string; desc: string; target: ViewKey; tip: string; icon: IconName }> = [
  { count: 2, title: 'nội dung chờ duyệt', desc: 'Video nhắc lịch Open Day', target: 'library', tip: 'Duyệt nội dung', icon: 'badge-check' },
  { count: 3, title: 'bài bị giữ lại hoặc đăng lỗi', desc: 'Kết nối LinkedIn đã hết hạn. Kết nối lại rồi đăng lại bài.', target: 'cal', tip: 'Xem lịch đăng', icon: 'calendar-days' },
  { count: 7, title: 'bình luận chưa xử lý', desc: 'Bảo Ngọc: Ngành CNTT học phí một năm bao nhiêu vậy ạ?', target: 'eng', tip: 'Trả lời', icon: 'send' },
  { count: 1, title: 'quảng cáo vượt trần chi phí', desc: 'Mời tham dự Open Day: 520,000 đ mỗi lead', target: 'camps', tip: 'Xem quảng cáo', icon: 'chart-column' },
  { count: 1, title: 'thông báo cần xử lý', desc: 'Mời phụ huynh dự Open Day', target: 'broadcasts', tip: 'Mở thông báo', icon: 'send' },
  { count: 22, title: 'lead chưa chuyển được sang CRM', desc: 'Thiếu số điện thoại, thiếu đồng ý hoặc bị trùng', target: 'leads', tip: 'Xem lead', icon: 'users' },
];

const MOCK_TODAY_POSTS: Array<{ id: string; platform: Platform; time: string; title: string; state: string }> = [
  { id: 'mock_p1', platform: 'zalo', time: '18:00', title: 'Poster Open Day', state: 'scheduled' },
  { id: 'mock_p2', platform: 'fb', time: '20:00', title: 'Video hỏi đáp Quản trị kinh doanh', state: 'scheduled' },
];

const PLAN_SUBTITLES: Record<string, string> = {
  'Kế hoạch tuyển sinh đại học 2027': 'Tuyển sinh cho học sinh lớp 12',
  'Kế hoạch Open Day 17/01/2027': 'Open Day cho học sinh lớp 12',
  'Kế hoạch tuyển sinh thạc sĩ 2027': 'Tuyển sinh cho cử nhân, người đi làm',
};

const PLAN_CAMP_TIPS: Record<string, string> = {
  'Kế hoạch tuyển sinh đại học 2027':
    '• Giới thiệu ngành trên mạng xã hội (Organic Social)\n• Quảng cáo thu lead tuyển sinh (Paid Media)\n• Nhắc bổ sung hồ sơ (Direct Marketing)\n• Trang đăng ký và form tư vấn (Web & Event)',
  'Kế hoạch Open Day 17/01/2027':
    '• Truyền thông Open Day trên Social (Organic Social)\n• Quảng cáo đăng ký Open Day (Paid Media)\n• Gửi thư mời phụ huynh (Direct Marketing)\n• Trang đăng ký giữ chỗ Open Day (Web & Event)',
  'Kế hoạch tuyển sinh thạc sĩ 2027':
    '• Chuỗi bài viết chương trình Thạc sĩ (Organic Social)\n• Quảng cáo LinkedIn & Facebook (Paid Media)\n• Tư vấn tuyển sinh Sau đại học (Web & Event)',
};

const OWNER_INFO: Record<string, string> = {
  TH: 'Nguyễn Thu Hà\nthuha@gdu.example',
  QN: 'Trần Quốc Nam\nquocnam@gdu.example',
  MC: 'Lê Minh Châu\nminhchau@gdu.example',
};

const AVATAR_COLORS = ['#6D28D9', '#B45309', '#15803D', '#1D4ED8', '#BE123C'];

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export function HomePage({
  analytics,
  posts,
  contents = [],
  plans = [],
  camps = [],
  leads = [],
  onGo,
}: {
  analytics: AnalyticsOverview;
  posts: PublishJob[];
  contents?: ContentItem[];
  plans?: MasterPlan[];
  camps?: CampaignItem[];
  leads?: LeadItem[];
  onGo: (v: ViewKey) => void;
  onSync: () => void;
}) {
  const hasLiveAnalytics =
    analytics.total_views > 0 ||
    analytics.total_likes > 0 ||
    analytics.total_shares > 0 ||
    analytics.total_comments > 0 ||
    analytics.total_clicks > 0;

  const liveInteractions = analytics.total_likes + analytics.total_shares + analytics.total_comments;

  const kpis: Array<{ title: string; icon: IconName; value: number; growth: number; spark: number[] }> = [
    {
      title: 'Lượt xem',
      icon: 'eye',
      value: hasLiveAnalytics ? analytics.total_views : 24509,
      growth: hasLiveAnalytics ? 12 : -42,
      spark: MOCK_SPARKS.views,
    },
    {
      title: 'Tương tác',
      icon: 'heart',
      value: hasLiveAnalytics ? liveInteractions : 1236,
      growth: hasLiveAnalytics ? 8 : -49,
      spark: MOCK_SPARKS.inter,
    },
    {
      title: 'Bấm vào form',
      icon: 'mouse-pointer-click',
      value: hasLiveAnalytics ? analytics.total_clicks : 419,
      growth: hasLiveAnalytics ? 15 : -40,
      spark: MOCK_SPARKS.clicks,
    },
    {
      title: 'Lead mới',
      icon: 'user-plus',
      value: hasLiveAnalytics ? leads.length : 95,
      growth: hasLiveAnalytics ? 5 : 86,
      spark: MOCK_SPARKS.leads,
    },
  ];

  const reviewItems = contents.filter((c) => c.status === 'review');
  const problemPosts = posts.filter((p) => p.state === 'FAILED' || p.state === 'HELD' || p.state === 'UNCONFIRMED');
  const pendingLeads = leads.filter((l) => !l.crm);

  const rawLiveTodos: Array<{ count: number; title: string; desc: string; target: ViewKey; tip: string; icon: IconName }> = [
    {
      count: reviewItems.length,
      title: 'nội dung chờ duyệt',
      desc: reviewItems[0]?.title || '',
      target: 'library',
      tip: 'Duyệt nội dung',
      icon: 'badge-check',
    },
    {
      count: problemPosts.length,
      title: 'bài bị giữ lại hoặc đăng lỗi',
      desc: problemPosts[0]?.error_message || problemPosts[0]?.content_id || '',
      target: 'cal',
      tip: 'Xem lịch đăng',
      icon: 'calendar-days',
    },
    {
      count: pendingLeads.length,
      title: 'lead chưa chuyển được sang CRM',
      desc: 'Thiếu số điện thoại, thiếu đồng ý hoặc bị trùng',
      target: 'leads',
      tip: 'Xem lead',
      icon: 'users',
    },
  ];
  const liveTodos = rawLiveTodos.filter((t) => t.count > 0);

  const todos = posts.length > 0 ? liveTodos : MOCK_TODOS;

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayPosts = posts.filter((p) => (p.scheduled_at || '').startsWith(todayStr));
  const liveDisplayPosts = todayPosts.length > 0 ? todayPosts : posts.slice(0, 5);

  return (
    <>
      <div className="head">
        <div>
          <h1>Tổng quan chiến dịch</h1>
          <p>Kết quả 7 ngày gần nhất trên các mạng xã hội. Đường nhỏ thể hiện 14 ngày.</p>
        </div>
        <div className="row">
          <button className="btn p" onClick={() => onGo('camps')}>
            Tạo chiến dịch
          </button>
        </div>
      </div>

      <div className="kpis">
        {kpis.map((k) => (
          <div key={k.title} className="kpi">
            <div className="row sp">
              <span>{k.title}</span>
              <span className="ib">
                <Icon name={k.icon} />
              </span>
            </div>
            <b>{k.value.toLocaleString('en-US')}</b>
            <div className={`sm ${k.growth < 0 ? 'dn' : 'up'}`}>
              {k.growth < 0 ? 'Giảm' : 'Tăng'} {Math.abs(k.growth)}%{' '}
              <span className="mute">so với 7 ngày trước</span>
            </div>
            <Sparkline data={k.spark} />
          </div>
        ))}
      </div>

      <section className="quick">
        <h2>Tạo nhanh</h2>
        <div>
          {QUICK_ITEMS.map((item) => (
            <button key={item.key} className={`t-${item.key}`} onClick={() => onGo(item.target)}>
              <span className="ib">
                <Icon name={item.icon} />
              </span>
              {item.label}
            </button>
          ))}
        </div>
      </section>

      <div className="g2">
        <section className="panel">
          <h2>Việc cần xử lý</h2>
          {todos.length > 0 ? (
            <ul className="todo">
              {todos.map((t) => (
                <li key={t.title}>
                  <span className="num">{t.count}</span>
                  <div>
                    <h3>{t.title}</h3>
                    <p className="sm mute">{t.desc}</p>
                  </div>
                  <button
                    className="btn tdi"
                    onClick={() => onGo(t.target)}
                    data-tip={t.tip}
                    aria-label={t.tip}
                    title={t.tip}
                  >
                    <Icon name={t.icon} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mute">Không còn việc tồn đọng.</p>
          )}
        </section>

        <section className="panel">
          <h2>Lịch đăng hôm nay</h2>
          {liveDisplayPosts.length > 0
            ? liveDisplayPosts.map((p) => {
                const cls =
                  p.state === 'PUBLISHED'
                    ? 'published'
                    : p.state === 'FAILED'
                    ? 'failed'
                    : p.state === 'HELD' || p.state === 'UNCONFIRMED'
                    ? 'held'
                    : 'scheduled';
                const statusLabel =
                  p.state === 'PUBLISHED'
                    ? ' Đã đăng'
                    : p.state === 'FAILED'
                    ? ' Lỗi'
                    : p.state === 'HELD'
                    ? ' Chờ duyệt'
                    : p.state === 'UNCONFIRMED'
                    ? ' Chờ xác nhận'
                    : '';
                return (
                  <button key={p.id} className={`pc ${cls}`} onClick={() => onGo('cal')}>
                    <span className="row">
                      <span className={`ch c-${p.platform}`} />
                      {formatTime(p.scheduled_at)}
                      {statusLabel}
                    </span>
                    {p.public_url || p.content_id}
                  </button>
                );
              })
            : MOCK_TODAY_POSTS.map((p) => (
                <button key={p.id} className={`pc ${p.state}`} onClick={() => onGo('cal')}>
                  <span className="row">
                    <span className={`ch c-${p.platform}`} />
                    {p.time}
                  </span>
                  {p.title}
                </button>
              ))}
        </section>
      </div>

      <section className="panel mt lpn">
        <h2 style={{ padding: '8px 8px 0' }}>Hiệu quả theo Master Plan</h2>
        <div className="tw">
          <table className="ltb">
            <thead>
              <tr>
                <th>Master Plan</th>
                <th>Trạng thái</th>
                <th>Thời gian</th>
                <th className="ct">Chiến dịch</th>
                <th>Lead</th>
                <th>Đã chi</th>
                <th className="ct">Phụ trách</th>
              </tr>
            </thead>
            <tbody>
              {plans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="mute">
                    Chưa có Master Plan nào.
                  </td>
                </tr>
              ) : (
                plans.map((pl, idx) => {
                  const pct = pl.leadTarget > 0 ? Math.min(100, Math.round((pl.leads / pl.leadTarget) * 100)) : 0;
                  const spentPct = pl.budgetM > 0 ? Math.min(100, Math.round((pl.spentM / pl.budgetM) * 100)) : 0;
                  const avColor = AVATAR_COLORS[idx % AVATAR_COLORS.length];
                  return (
                    <tr key={pl.id} onClick={() => onGo('plan')} style={{ cursor: 'pointer' }}>
                      <td>
                        <div style={{ color: '#1D4ED8', fontWeight: 600 }}>{pl.name}</div>
                        <div className="sm mute">{PLAN_SUBTITLES[pl.name] || 'Kế hoạch tuyển sinh trọng điểm'}</div>
                      </td>
                      <td>
                        <span className={`tag ${pl.status === 'active' ? 'good' : ''}`}>
                          {pl.status === 'active' ? 'Đang thực hiện' : 'Bản nháp'}
                        </span>
                      </td>
                      <td className="sm mute" style={{ lineHeight: 1.4 }}>
                        <div>{pl.from}</div>
                        <div>{pl.to}</div>
                      </td>
                      <td className="ct">
                        <span
                          className="gdu-tip"
                          data-tip={
                            PLAN_CAMP_TIPS[pl.name] ||
                            camps
                              .filter((c) => c.planId === pl.id)
                              .map((c) => `• ${c.name}`)
                              .join('\n') ||
                            `${pl.campaignsCount || camps.length} chiến dịch`
                          }
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            minWidth: 26,
                            height: 26,
                            borderRadius: 6,
                            background: '#EFF6FF',
                            color: '#1D4ED8',
                            fontWeight: 700,
                            fontSize: 12,
                          }}
                        >
                          {pl.campaignsCount || camps.length}
                        </span>
                      </td>
                      <td>
                        <div className="sm">
                          {pl.leads.toLocaleString('en-US')}/{pl.leadTarget.toLocaleString('en-US')} lead
                        </div>
                        <div className="bar">
                          <i style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td>
                        <div className="sm">
                          {pl.spentM}/{pl.budgetM} triệu đồng
                        </div>
                        <div className="bar">
                          <i style={{ width: `${spentPct}%` }} />
                        </div>
                      </td>
                      <td className="ct">
                        <span
                          className="gdu-tip gdu-tip-right"
                          data-tip={OWNER_INFO[pl.owner] || pl.owner}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 30,
                            height: 30,
                            borderRadius: '50%',
                            background: avColor,
                            color: '#fff',
                            fontWeight: 700,
                            fontSize: 11,
                          }}
                        >
                          {pl.owner}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
