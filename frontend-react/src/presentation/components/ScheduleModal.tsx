import React, { useEffect, useMemo, useState } from 'react';
import {
  formatDisplayDate,
  todayIsoDay,
  type CampaignItem,
  type ContentItem,
  type LocalAccountItem,
  type LocalPostItem,
} from '../../application/useCampaignStore';
import type { Platform, SocialAccount } from '../../domain/models';
import { campaignSocialApi } from '../../infrastructure/api/campaignSocialApi';

export type ScheduleSubmitPayload = {
  contentId?: string;
  platform: Platform;
  postType: string;
  title: string;
  message: string;
  mediaUrl?: string;
  firstComment?: string;
  autoUtm?: boolean;
  repeatDays?: number;
  zaloAuthor?: string;
  zaloCoverUrl?: string;
  contentExpiresAt?: string;
};

export type ScheduleSubmitOpts = {
  campId: string;
  accountId?: string;
  scheduledAt: string;
  publishNow?: boolean;
  silent?: boolean;
};

type FormatOption = [value: string, label: string, apiPostType: string];

const GOLD_TIME: Record<Platform, string> = {
  fb: '20:00',
  ig: '12:00',
  tt: '19:30',
  yt: '18:00',
  zalo: '09:00',
  li: '08:30',
};

const CH_LABEL: Record<Platform, string> = {
  fb: 'Facebook',
  ig: 'Instagram',
  tt: 'TikTok',
  yt: 'YouTube',
  zalo: 'Zalo OA',
  li: 'LinkedIn',
};

function addDaysIso(isoDay: string, days: number): string {
  const [y, m, d] = isoDay.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function getChannelFormats(content: ContentItem): Array<{ ch: Platform; formats: FormatOption[] }> {
  const isVertical = content.data?.video?.ratio !== '16:9';
  if (content.type === 'article') {
    return [
      { ch: 'fb', formats: [['post', 'Bài viết', 'feed']] },
      { ch: 'zalo', formats: [['post', 'Bài viết OA', 'article']] },
      { ch: 'li', formats: [['post', 'Bài viết', 'feed']] },
    ];
  }
  if (content.type === 'poster') {
    return [
      { ch: 'fb', formats: [['photo', 'Ảnh', 'photo'], ['story', 'Story', 'story']] },
      { ch: 'ig', formats: [['post', 'Bài viết', 'feed'], ['story', 'Story', 'story']] },
      { ch: 'zalo', formats: [['post', 'Bài viết OA', 'article']] },
      { ch: 'li', formats: [['photo', 'Ảnh', 'photo']] },
    ];
  }
  if (content.type === 'video') {
    const rows: Array<{ ch: Platform; formats: FormatOption[] }> = [
      { ch: 'tt', formats: [['video', 'Video', 'video']] },
    ];
    if (isVertical) {
      rows.push({ ch: 'ig', formats: [['reel', 'Reels', 'reel'], ['story', 'Story', 'story']] });
      rows.push({
        ch: 'fb',
        formats: [
          ['reel', 'Reels', 'reel'],
          ['video', 'Video', 'video'],
          ['story', 'Story', 'story'],
        ],
      });
      rows.push({ ch: 'yt', formats: [['short', 'Shorts', 'short']] });
    } else {
      rows.push({ ch: 'fb', formats: [['video', 'Video', 'video']] });
      rows.push({ ch: 'yt', formats: [['video', 'Video', 'video']] });
    }
    return rows;
  }
  return [];
}

function buildDefaultTimes(
  camp: CampaignItem | undefined,
  rows: Array<{ ch: Platform; formats: FormatOption[] }>,
): Record<string, string> {
  const tomorrow = addDaysIso(todayIsoDay(), 1);
  const startDay = camp && camp.from > tomorrow ? camp.from : tomorrow;
  const out: Record<string, string> = {};
  rows.forEach((row, i) => {
    out[row.ch] = `${addDaysIso(startDay, i)}T${GOLD_TIME[row.ch]}`;
  });
  return out;
}

export function ScheduleModal({
  content,
  camps,
  defaultCampId,
  accounts = [],
  localAccounts = [],
  onClose,
  onScheduleContent,
  onAddLocalPost,
  onToast,
}: {
  content: ContentItem;
  camps: CampaignItem[];
  defaultCampId?: string;
  accounts?: SocialAccount[];
  localAccounts?: LocalAccountItem[];
  onClose: () => void;
  onScheduleContent?: (payload: ScheduleSubmitPayload, opts: ScheduleSubmitOpts) => Promise<void>;
  onAddLocalPost?: (p: Omit<LocalPostItem, 'id'>) => void;
  onToast?: (msg: string) => void;
}) {
  const socialCamps = useMemo(() => camps.filter((c) => (c.kind || 'social') === 'social'), [camps]);

  const initialCampId = useMemo(() => {
    if (defaultCampId && socialCamps.some((c) => c.id === defaultCampId)) return defaultCampId;
    if (content.campId && socialCamps.some((c) => c.id === content.campId)) return content.campId;
    return socialCamps[0]?.id || '';
  }, [socialCamps, defaultCampId, content.campId]);

  const [campId, setCampId] = useState(initialCampId);
  const rows = useMemo(() => getChannelFormats(content), [content]);

  const isConnected = (ch: Platform) =>
    accounts.some((a) => a.platform === ch && a.is_active) ||
    localAccounts.some((a) => a.ch === ch && a.on);

  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    const out: Record<string, boolean> = {};
    let autoCount = 0;
    rows.forEach(({ ch }) => {
      if (isConnected(ch) && autoCount < 2) {
        out[ch] = true;
        autoCount += 1;
      } else {
        out[ch] = false;
      }
    });
    return out;
  });

  const [formatByCh, setFormatByCh] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    rows.forEach(({ ch, formats }) => {
      out[ch] = formats[0]?.[0] || '';
    });
    return out;
  });

  const selectedCamp = socialCamps.find((c) => c.id === campId) || socialCamps[0];

  const [timeByCh, setTimeByCh] = useState<Record<string, string>>(() =>
    buildDefaultTimes(selectedCamp, rows),
  );
  const [suggestedLoaded, setSuggestedLoaded] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!selectedCamp || rows.length === 0) return;
    const pad = (n: number) => String(n).padStart(2, '0');
    const toLocalInput = (iso: string): string | null => {
      const dt = new Date(iso);
      if (Number.isNaN(dt.getTime())) return null;
      return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
    };
    void (async () => {
      const results = await Promise.allSettled(
        rows.map((r) => campaignSocialApi.suggestSlot(r.ch).then((res) => ({ ch: r.ch, res }))),
      );
      if (cancelled) return;
      const updates: Record<string, string> = {};
      results.forEach((r) => {
        if (r.status !== 'fulfilled') return;
        const raw = r.value.res.suggested_at;
        if (!raw) return;
        const localVal = toLocalInput(raw);
        if (!localVal) return;
        const d = localVal.slice(0, 10);
        if (d < selectedCamp.from || d > selectedCamp.to) return;
        if (content.exp && d > content.exp.slice(0, 10)) return;
        updates[r.value.ch] = localVal;
      });
      if (Object.keys(updates).length > 0) {
        setTimeByCh((prev) => ({ ...prev, ...updates }));
        setSuggestedLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedCamp, rows, content.exp]);

  const handleCampChange = (nextId: string) => {
    setCampId(nextId);
    const nextCamp = socialCamps.find((c) => c.id === nextId);
    setTimeByCh(buildDefaultTimes(nextCamp, rows));
  };

  const tomorrow = addDaysIso(todayIsoDay(), 1);
  const startDay = selectedCamp && selectedCamp.from > tomorrow ? selectedCamp.from : tomorrow;
  const maxDate = [selectedCamp?.to, content.exp].filter(Boolean).sort()[0] || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCamp) {
      onToast?.('Chưa có chiến dịch Organic Social phù hợp.');
      return;
    }
    const selectedChannels = rows.map((r) => r.ch).filter((ch) => checked[ch]);
    if (selectedChannels.length === 0) {
      onToast?.('Chọn ít nhất một kênh.');
      return;
    }
    for (const ch of selectedChannels) {
      const val = timeByCh[ch] || '';
      const d = val.slice(0, 10);
      if (!val || !d) {
        onToast?.(`Chọn giờ đăng cho ${CH_LABEL[ch]}.`);
        return;
      }
      if (d < selectedCamp.from || d > selectedCamp.to) {
        onToast?.(
          `Giờ đăng phải nằm trong thời gian chiến dịch, ${formatDisplayDate(selectedCamp.from)} đến ${formatDisplayDate(selectedCamp.to)}.`,
        );
        return;
      }
      if (content.exp && d > content.exp.slice(0, 10)) {
        onToast?.(
          `Nội dung hết hạn ngày ${formatDisplayDate(content.exp)}. Chọn ngày sớm hơn hoặc gia hạn nội dung.`,
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      for (const ch of selectedChannels) {
        const row = rows.find((r) => r.ch === ch);
        const fmtVal = formatByCh[ch] || row?.formats[0]?.[0] || '';
        const fmtTuple = row?.formats.find((f) => f[0] === fmtVal) || row?.formats[0];
        const apiPostType = fmtTuple?.[2] || 'feed';
        const message =
          content.data?.articleByCh?.[ch] ||
          content.articleByCh?.[ch] ||
          content.body;
        const rawMediaUrl =
          content.videoUrl || content.posterUrl || content.data?.poster?.img || '';
        const isHttpMedia = /^https?:\/\//i.test(rawMediaUrl);
        const mediaUrl = isHttpMedia
          ? rawMediaUrl
          : ch === 'tt' || ch === 'yt'
            ? 'https://giadinh.edu.vn/videos/gdu-demo.mp4'
            : ch === 'ig'
              ? content.type === 'video'
                ? 'https://giadinh.edu.vn/videos/gdu-demo.mp4'
                : 'https://giadinh.edu.vn/images/logo-gdu.png'
              : rawMediaUrl;
        const title = content.title;
        const scheduledAt = timeByCh[ch];

        if (onScheduleContent) {
          try {
            await onScheduleContent(
              {
                contentId: content.id,
                platform: ch,
                postType: apiPostType,
                title,
                message,
                mediaUrl: mediaUrl || undefined,
                firstComment: content.firstComment || undefined,
                autoUtm: true,
                repeatDays: 0,
                zaloAuthor: 'Đại học Gia Định',
                zaloCoverUrl: undefined,
                contentExpiresAt: content.exp || undefined,
              },
              {
                campId: selectedCamp.id,
                scheduledAt,
                publishNow: false,
                silent: true,
              },
            );
          } catch {
            onAddLocalPost?.({
              contentId: content.id,
              title,
              campId: selectedCamp.id,
              ch,
              at: scheduledAt,
              status: 'scheduled',
            });
          }
        } else {
          onAddLocalPost?.({
            contentId: content.id,
            title,
            campId: selectedCamp.id,
            ch,
            at: scheduledAt,
            status: 'scheduled',
          });
        }
      }
      onToast?.(`Đã lên lịch ${selectedChannels.length} bài cho “${selectedCamp.name}”`);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 140,
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="panel"
        style={{
          width: 'min(760px, 95vw)',
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: 0,
          borderRadius: 18,
          boxShadow: '0 10px 50px rgba(20, 41, 74, 0.35)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dh">
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Xếp lịch đăng</h2>
            <p className="sm mute" style={{ margin: '2px 0 0' }}>
              {content.title}
            </p>
          </div>
          <button type="button" className="btn s" onClick={onClose}>
            Đóng
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div className="db">
            <label className="f" style={{ marginBottom: 10 }}>
              Đăng cho chiến dịch
              <select value={campId} onChange={(e) => handleCampChange(e.target.value)}>
                {socialCamps.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            {selectedCamp && (
              <>
                <p className="sm mute" style={{ margin: '0 0 8px' }}>
                  Chiến dịch chạy từ {formatDisplayDate(selectedCamp.from)} đến{' '}
                  {formatDisplayDate(selectedCamp.to)}.
                  {content.exp ? ` Nội dung hết hạn ${formatDisplayDate(content.exp)}.` : ''} Kết
                  quả và lead của bài được tính cho chiến dịch này.
                </p>
                {!selectedCamp.on && (
                  <p className="note mts">
                    Chiến dịch chưa kích hoạt. Bài chỉ được đăng sau khi kích hoạt.
                  </p>
                )}
                {maxDate && maxDate < startDay && (
                  <p className="note bad mts">
                    Không còn ngày nào phù hợp: nội dung hoặc chiến dịch kết thúc trước ngày có thể
                    đăng.
                  </p>
                )}
              </>
            )}

            <div style={{ marginTop: 8 }}>
              {rows.map(({ ch, formats }) => {
                const connected = isConnected(ch);
                return (
                  <div key={ch} className="pick">
                    <input
                      type="checkbox"
                      id={`sched_ch_${ch}`}
                      checked={Boolean(checked[ch])}
                      onChange={(e) =>
                        setChecked((prev) => ({ ...prev, [ch]: e.target.checked }))
                      }
                    />
                    <span className={`ch c-${ch}`} />
                    <label
                      htmlFor={`sched_ch_${ch}`}
                      style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, minWidth: 120 }}
                    >
                      <b>{CH_LABEL[ch]}</b>
                      {!connected && <span className="tag bad">Mất kết nối</span>}
                    </label>
                    <select
                      className="in"
                      aria-label={`Loại bài ${CH_LABEL[ch]}`}
                      value={formatByCh[ch] || formats[0]?.[0] || ''}
                      onChange={(e) =>
                        setFormatByCh((prev) => ({ ...prev, [ch]: e.target.value }))
                      }
                      style={{ width: 'auto' }}
                    >
                      {formats.map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <input
                      className="in"
                      type="datetime-local"
                      aria-label={`Giờ đăng ${CH_LABEL[ch]}`}
                      value={timeByCh[ch] || ''}
                      onChange={(e) =>
                        setTimeByCh((prev) => ({ ...prev, [ch]: e.target.value }))
                      }
                      style={{ width: 'auto' }}
                    />
                  </div>
                );
              })}
            </div>

            <p className="sm mute mts" style={{ marginBottom: 0 }}>
              {suggestedLoaded
                ? 'Giờ gợi ý lấy tự động từ Social Publishing Service (hoặc khung giờ vàng mặc định).'
                : 'Giờ gợi ý là giá trị mẫu cho từng kênh.'}
            </p>
          </div>

          <div className="df">
            <button type="button" className="btn" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn p" disabled={submitting}>
              {submitting ? 'Đang lên lịch...' : 'Lên lịch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
