import React, { useMemo, useState } from 'react';
import { PLATFORM_LABELS, type Platform, type SocialAccount } from '../../domain/models';
import type { ComposeSubmitInput } from '../../application/useSocialCampaign';

const FOLD_LIMIT: Record<Platform, number> = { fb: 200, ig: 125, tt: 120, yt: 150, li: 140, zalo: 220 };

function defaultLocalDateTime(): string {
  const d = new Date(Date.now() + 15 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ComposePage({
  accounts = [],
  defaultCampaignId = '',
  onSubmit,
}: {
  accounts?: SocialAccount[];
  defaultCampaignId?: string;
  onSubmit: (input: ComposeSubmitInput) => Promise<void>;
}) {
  const [platform, setPlatform] = useState<Platform>('fb');
  const [accountId, setAccountId] = useState('');
  const [campaignId, setCampaignId] = useState(defaultCampaignId);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [scheduledAt, setScheduledAt] = useState(defaultLocalDateTime);
  const [zaloAuthor, setZaloAuthor] = useState('');
  const [zaloCoverUrl, setZaloCoverUrl] = useState('');
  const [firstComment, setFirstComment] = useState('');
  const [autoUtm, setAutoUtm] = useState(true);
  const [repeatDays, setRepeatDays] = useState<number>(0);

  const platformAccounts = useMemo(
    () => accounts.filter((a) => a.platform === platform && a.is_active),
    [accounts, platform],
  );

  const fold = FOLD_LIMIT[platform];
  const previewText = message.length > fold ? `${message.slice(0, fold)}... Xem thêm` : message;

  const handleSubmit = (publishNow: boolean) => {
    void onSubmit({
      platform,
      title,
      message,
      publishNow,
      campaignId: campaignId || defaultCampaignId || undefined,
      accountId: accountId || undefined,
      mediaUrl: mediaUrl || undefined,
      scheduledAt: publishNow ? new Date().toISOString() : scheduledAt,
      firstComment: firstComment || undefined,
      autoUtm,
      repeatDays,
      zaloAuthor: zaloAuthor || undefined,
      zaloCoverUrl: zaloCoverUrl || undefined,
    });
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 20, alignItems: 'start' }}>
      <section className="form-card">
        <h1 style={{ marginTop: 0, fontSize: 20 }}>Tạo bài & Kiểm tra Validator 5 lớp</h1>
        <label className="field">
          <div>Kênh đăng</div>
          <select
            value={platform}
            onChange={(e) => {
              setPlatform(e.target.value as Platform);
              setAccountId('');
            }}
          >
            {(Object.keys(PLATFORM_LABELS) as Platform[]).map((k) => (
              <option key={k} value={k}>
                {PLATFORM_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <div>Tài khoản đăng ({platformAccounts.length} khả dụng)</div>
          <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">Mặc định theo kênh</option>
            {platformAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.handle})
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <div>Campaign ID</div>
          <input value={campaignId} onChange={(e) => setCampaignId(e.target.value)} placeholder="VD: c1" />
        </label>
        <label className="field">
          <div>Tiêu đề (YouTube ≤ 100, Zalo OA ≤ 150)</div>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nhập tiêu đề bài viết..." />
        </label>
        <label className="field">
          <div>Nội dung bài viết</div>
          <textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Nhập nội dung..." />
        </label>
        <label className="field">
          <div>Media URL (bắt buộc với Instagram, TikTok, YouTube)</div>
          <input value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="https://..." />
        </label>
        {platform === 'zalo' && (
          <>
            <label className="field">
              <div>Tác giả Zalo OA (≤ 50 ký tự)</div>
              <input value={zaloAuthor} onChange={(e) => setZaloAuthor(e.target.value)} placeholder="Tên tác giả / đơn vị" />
            </label>
            <label className="field">
              <div>Ảnh bìa Zalo OA (URL)</div>
              <input value={zaloCoverUrl} onChange={(e) => setZaloCoverUrl(e.target.value)} placeholder="https://.../cover.jpg" />
            </label>
          </>
        )}
        <label className="field">
          <div>Thời gian hẹn đăng</div>
          <input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
        </label>
        <label className="field">
          <div>Auto First Comment (Bình luận link tự động dưới bài)</div>
          <input value={firstComment} onChange={(e) => setFirstComment(e.target.value)} placeholder="Link form tư vấn..." />
        </label>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 16, fontSize: 13 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={autoUtm} onChange={(e) => setAutoUtm(e.target.checked)} />
            Tự gắn UTM Tracking
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            Lặp lại (ngày):
            <select value={repeatDays} onChange={(e) => setRepeatDays(Number(e.target.value))} style={{ padding: 4 }}>
              <option value={0}>Không lặp</option>
              <option value={7}>Mỗi 7 ngày</option>
              <option value={14}>Mỗi 14 ngày</option>
              <option value={30}>Mỗi 30 ngày</option>
            </select>
          </label>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn" onClick={() => handleSubmit(false)}>
            Lưu lịch
          </button>
          <button className="btn btn-primary" onClick={() => handleSubmit(true)}>
            Đăng ngay qua Prefect
          </button>
        </div>
      </section>

      <aside className="card">
        <div className="kpi-label" style={{ marginBottom: 8 }}>
          LIVE PREVIEW — {PLATFORM_LABELS[platform]}
        </div>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>{zaloAuthor || 'Xem trước bài đăng'}</div>
        <div style={{ fontSize: 12, color: '#64748B', marginBottom: 10 }}>
          {scheduledAt ? `Hẹn đăng: ${scheduledAt}` : 'Vừa xong'} • Công khai
        </div>
        {(platform === 'yt' || platform === 'zalo') && <div style={{ fontWeight: 700, marginBottom: 6 }}>{title}</div>}
        <div style={{ whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.5 }}>{previewText}</div>
        {firstComment && (
          <div style={{ marginTop: 12, padding: 10, background: '#F1F5F9', borderRadius: 8, fontSize: 12 }}>
            <b>Auto First Comment:</b> {firstComment}
          </div>
        )}
      </aside>
    </div>
  );
}
