import React, { useEffect, useMemo, useState } from 'react';
import {
  formatDisplayDate,
  todayIsoDay,
  addDaysIso,
  type CampaignItem,
  type LeadItem,
  type LocalCommentItem,
  type LocalPostItem,
} from '../../application/useCampaignStore';
import { PLATFORM_LABELS, type Platform } from '../../domain/models';
import { analyzeCommentIntent } from '../../domain/sentimentHelpers';
import { campaignSocialApi } from '../../infrastructure/api/campaignSocialApi';

type MetricKey = 'v' | 'l' | 's' | 'c';

function postFormatLabel(p: LocalPostItem): string {
  const low = p.title.toLowerCase();
  if (p.ch === 'zalo') return 'Bài viết OA';
  if (p.ch === 'yt') return 'Shorts';
  if (p.ch === 'tt') return 'Video';
  if (p.ch === 'ig') return low.includes('video') ? 'Story' : 'Bài viết';
  if (p.ch === 'fb') return low.includes('poster') ? 'Ảnh' : low.includes('video') ? 'Video' : 'Bài viết';
  return 'Bài viết';
}

const METRIC_LABELS: Record<MetricKey, string> = {
  v: 'Lượt xem',
  l: 'Like',
  s: 'Share',
  c: 'Bình luận',
};

interface RemoteCommentItem {
  id: string;
  job_id: string;
  author_name: string;
  text: string;
  intent_tag: string;
  status: string;
}

export function CommentsPage({
  camps = [],
  localPosts = [],
  leads = [],
  localComments = [],
  onOpenPost,
  onReplyLocal,
  onSkipLocal,
  onConvertToLead,
  onNotice,
}: {
  camps?: CampaignItem[];
  localPosts?: LocalPostItem[];
  leads?: LeadItem[];
  localComments?: LocalCommentItem[];
  onOpenPost?: (post: LocalPostItem) => void;
  onReplyLocal?: (id: string) => void;
  onSkipLocal?: (id: string) => void;
  onConvertToLead?: (id: string) => void;
  onNotice: (msg: string) => void;
}) {
  const [campFilter, setCampFilter] = useState('');
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [metricKey, setMetricKey] = useState<MetricKey>('v');
  const [remoteComments, setRemoteComments] = useState<RemoteCommentItem[]>([]);
  const [replies, setReplies] = useState<Record<string, string>>({});

  const loadRemote = async () => {
    try {
      const list = await campaignSocialApi.listComments('new');
      setRemoteComments(Array.isArray(list) ? list : []);
    } catch {
      // Ignore when external social proxy is offline; fall back to local comments.
    }
  };

  useEffect(() => {
    void loadRemote();
  }, []);

  const publishedPosts = useMemo(
    () =>
      localPosts
        .filter((p) => p.status === 'published' && (!campFilter || p.campId === campFilter))
        .sort((a, b) => b.at.localeCompare(a.at)),
    [localPosts, campFilter],
  );

  const totals = useMemo(() => {
    const acc = { v: 0, l: 0, s: 0, c: 0, k: 0 };
    for (const p of publishedPosts) {
      if (!p.metrics) continue;
      acc.v += p.metrics.v;
      acc.l += p.metrics.l;
      acc.s += p.metrics.s;
      acc.c += p.metrics.c;
      acc.k += p.metrics.k;
    }
    return acc;
  }, [publishedPosts]);

  const byChannel = useMemo(() => {
    const map = new Map<Platform, number>();
    for (const p of publishedPosts) {
      if (!p.metrics) continue;
      map.set(p.ch, (map.get(p.ch) || 0) + p.metrics[metricKey]);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [publishedPosts, metricKey]);

  const dailySeries = useMemo(() => {
    const today = todayIsoDay();
    const list: Array<{ day: string; value: number }> = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const d = addDaysIso(today, -i);
      let val = 0;
      for (const p of publishedPosts) {
        if (!p.metrics) continue;
        const seed = (i + p.id.charCodeAt(p.id.length - 1)) % 5;
        if (d >= p.at.slice(0, 10)) {
          val += Math.round((p.metrics[metricKey] / Math.max(1, days)) * (0.7 + seed * 0.25));
        }
      }
      list.push({ day: d, value: val });
    }
    return list;
  }, [days, publishedPosts, metricKey]);

  const maxDayVal = Math.max(1, ...dailySeries.map((x) => x.value));
  const maxChVal = Math.max(1, ...byChannel.map((x) => x[1]));
  const leadsCount = leads.filter((l) => !campFilter || l.campId === campFilter).length;

  const pendingLocal = localComments.filter((c) => c.st === 'new' && (!campFilter || c.campId === campFilter));

  const handleReplyRemote = async (id: string) => {
    const text = (replies[id] || '').trim();
    if (!text) return onNotice('Nhập nội dung trả lời trước khi gửi.');
    try {
      await campaignSocialApi.replyComment(id, text);
      onNotice('Đã gửi trả lời bình luận thành công.');
      await loadRemote();
    } catch (err) {
      onNotice(`Lỗi gửi trả lời: ${(err as Error).message}`);
    }
  };

  return (
    <>
      <div className="head">
        <div>
          <h1>Tương tác</h1>
          <p>Gộp chỉ số từ các mạng xã hội. Bấm vào từng chỉ số để xem theo ngày và theo kênh.</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <select className="in" aria-label="Chiến dịch" value={campFilter} onChange={(e) => setCampFilter(e.target.value)}>
            <option value="">Mọi chiến dịch</option>
            {camps.map((cp) => (
              <option key={cp.id} value={cp.id}>
                {cp.name}
              </option>
            ))}
          </select>
          <select
            className="in"
            aria-label="Khoảng thời gian"
            value={days}
            onChange={(e) => setDays(Number(e.target.value) as 7 | 14 | 30)}
          >
            <option value={7}>7 ngày qua</option>
            <option value={14}>14 ngày qua</option>
            <option value={30}>30 ngày qua</option>
          </select>
        </div>
      </div>

      {/* 5 Metric Cards */}
      <div className="met">
        {(['v', 'l', 's', 'c'] as MetricKey[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={metricKey === k}
            onClick={() => setMetricKey(k)}
          >
            {METRIC_LABELS[k]}
            <b>{totals[k].toLocaleString('en-US')}</b>
          </button>
        ))}
        <div>
          Lead
          <b>{leadsCount}</b>
        </div>
      </div>

      {/* Charts row */}
      <div className="g2 mt">
        <section className="panel">
          <h2>{METRIC_LABELS[metricKey]} theo ngày</h2>
          <div className="cols" style={{ alignItems: 'flex-end', gap: 6, minHeight: 160, display: 'flex' }}>
            {dailySeries.map((pt) => (
              <div
                key={pt.day}
                title={`${formatDisplayDate(pt.day)}: ${pt.value.toLocaleString('en-US')}`}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  height: 150,
                  gap: 4,
                }}
              >
                <div
                  style={{
                    width: '100%',
                    maxWidth: 28,
                    height: `${Math.max(4, Math.round((pt.value / maxDayVal) * 124))}px`,
                    background: pt.value > 0 ? '#1F5BD8' : '#E2E8F0',
                    borderRadius: '6px 6px 2px 2px',
                  }}
                />
                <small style={{ fontSize: 10, color: '#64748B' }}>{pt.day.slice(8, 10)}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <h2>{METRIC_LABELS[metricKey]} theo kênh</h2>
          {byChannel.length === 0 ? (
            <p className="mute">Chưa có dữ liệu trong khoảng này.</p>
          ) : (
            byChannel.map(([ch, val]) => {
              const shortLabel: Record<string, string> = {
                fb: 'Facebook',
                ig: 'Instagram',
                tt: 'TikTok',
                yt: 'YouTube',
                zalo: 'Zalo OA',
                li: 'LinkedIn',
              };
              const chText = shortLabel[ch] || PLATFORM_LABELS[ch];
              return (
                <div key={ch} className="hb" title={`${chText}: ${val.toLocaleString('en-US')}`}>
                  <span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                    <span className={`ch c-${ch}`} />
                    {chText}
                  </span>
                  <i style={{ width: `${Math.round((val / maxChVal) * 100)}%` }} />
                  <span className="n">{val.toLocaleString('en-US')}</span>
                </div>
              );
            })
          )}
        </section>
      </div>

      {/* Posts table + Pending comments */}
      <div className="g2 mt">
        <section className="panel">
          <h2>Từng bài đăng, cộng dồn từ ngày đăng</h2>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th className="n">STT</th>
                  <th>Kênh</th>
                  <th>Bài</th>
                  <th className="n">Xem</th>
                  <th className="n">Like</th>
                  <th className="n">Share</th>
                  <th className="n">Bình luận</th>
                  <th className="n">Bấm form</th>
                  <th className="n">Lead</th>
                </tr>
              </thead>
              <tbody>
                {publishedPosts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="mute">
                      Chưa có bài đã đăng.
                    </td>
                  </tr>
                ) : (
                  publishedPosts.map((p, idx) => {
                    const postLeadCount = leads.filter((l) => l.fromTitle === p.title && l.fromCh === p.ch).length;
                    return (
                      <tr key={p.id}>
                        <td className="n">{idx + 1}</td>
                        <td>
                          <span className={`ch c-${p.ch}`} />
                        </td>
                        <td style={{ minWidth: 150, maxWidth: 175 }}>
                          <button
                            type="button"
                            className="link"
                            onClick={() => (onOpenPost ? onOpenPost(p) : onNotice(p.publicUrl ? `Link bài viết: ${p.publicUrl}` : p.title))}
                          >
                            {p.title}
                          </button>
                          <div className="sm mute">
                            {postFormatLabel(p)}, {formatDisplayDate(p.at.slice(0, 10))} {p.at.slice(11, 16)}
                          </div>
                        </td>
                        <td className="n">{(p.metrics?.v || 0).toLocaleString('en-US')}</td>
                        <td className="n">{(p.metrics?.l || 0).toLocaleString('en-US')}</td>
                        <td className="n">{(p.metrics?.s || 0).toLocaleString('en-US')}</td>
                        <td className="n">{(p.metrics?.c || 0).toLocaleString('en-US')}</td>
                        <td className="n">{(p.metrics?.k || 0).toLocaleString('en-US')}</td>
                        <td className="n">{postLeadCount || '–'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <h2>Bình luận cần xử lý ({pendingLocal.length + remoteComments.length})</h2>
          <p className="note">
            Mạng xã hội không trả về danh tính người xem hay người like. Lead chỉ đến từ bình luận, tin nhắn, form và link có gắn mã nguồn.
          </p>

          {pendingLocal.length === 0 && remoteComments.length === 0 ? (
            <p className="mute mts">Đã xử lý hết bình luận.</p>
          ) : (
            <>
              {pendingLocal.map((c) => {
                const intent = analyzeCommentIntent(c.text);
                return (
                  <div key={c.id} className="cm">
                    <div className="row sp">
                      <span className="row">
                        <span className={`ch c-${c.ch}`} />
                        <b>{c.who}</b>
                      </span>
                      <span className={`tag ${intent.kind}`}>{intent.label}</span>
                    </div>
                    <blockquote>{c.text}</blockquote>
                    <div className="rp">
                      <span className="mute">Gợi ý trả lời:</span> {intent.suggestedReply}
                    </div>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn s p"
                        onClick={() => {
                          onReplyLocal?.(c.id);
                          onNotice(`Đã gửi trả lời bình luận của ${c.who}`);
                        }}
                      >
                        Gửi trả lời
                      </button>
                      {intent.kind === 'good' && onConvertToLead && (
                        <button
                          type="button"
                          className="btn s"
                          onClick={() => {
                            onConvertToLead(c.id);
                            onNotice(`Đã trả lời kèm link form và tạo lead từ ${c.who}`);
                          }}
                        >
                          Trả lời và tạo lead
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn s"
                        onClick={() => {
                          onSkipLocal?.(c.id);
                          onNotice('Đã bỏ qua bình luận');
                        }}
                      >
                        Bỏ qua
                      </button>
                    </div>
                  </div>
                );
              })}

              {remoteComments.map((c) => (
                <div key={c.id} className="cm">
                  <div className="row sp">
                    <b>{c.author_name}</b>
                    <span className="tag v">{c.intent_tag}</span>
                  </div>
                  <blockquote>{c.text}</blockquote>
                  <div className="row" style={{ gap: 6 }}>
                    <input
                      className="in"
                      style={{ flex: 1 }}
                      value={replies[c.id] || ''}
                      onChange={(e) => setReplies((prev) => ({ ...prev, [c.id]: e.target.value }))}
                      placeholder="Nhập câu trả lời..."
                    />
                    <button type="button" className="btn s p" onClick={() => void handleReplyRemote(c.id)}>
                      Gửi trả lời
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </section>
      </div>
    </>
  );
}
