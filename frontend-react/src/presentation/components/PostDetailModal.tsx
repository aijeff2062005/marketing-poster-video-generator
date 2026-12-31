import React, { useEffect, useState } from 'react';
import {
  formatDisplayTimestamp,
  todayIsoDay,
  type CampaignItem,
  type ContentItem,
  type LeadItem,
  type LocalPostItem,
} from '../../application/useCampaignStore';
import { PLATFORM_LABELS, type Platform } from '../../domain/models';
import { ContentPreviewModal } from './ContentPreviewModal';
import { Icon } from './Icons';

export interface PostModalData {
  id: string;
  source: 'remote' | 'local';
  contentId?: string;
  title: string;
  campId: string;
  ch: Platform;
  at: string;
  status: 'scheduled' | 'published' | 'failed' | 'held';
  publicUrl?: string;
  error?: string;
  metrics?: { v: number; l: number; s: number; c: number; k: number };
}

export function localPostToModalData(p: LocalPostItem): PostModalData {
  return {
    id: p.id,
    source: 'local',
    contentId: p.contentId,
    title: p.title,
    campId: p.campId,
    ch: p.ch,
    at: p.at,
    status: p.status,
    publicUrl: p.publicUrl,
    error: p.error,
    metrics: p.metrics,
  };
}

const STATUS_LABEL: Record<PostModalData['status'], [string, string]> = {
  scheduled: ['Đã lên lịch', 'v'],
  published: ['Đã đăng', 'good'],
  held: ['Đang bị giữ', 'bad'],
  failed: ['Đăng lỗi', 'bad'],
};

export function PostDetailModal({
  post,
  camps = [],
  contents = [],
  leads = [],
  onClose,
  onRescheduleRemote,
  onRemoveRemote,
  onPublishRemote,
  onRescheduleLocal,
  onRemoveLocal,
  onPublishLocal,
  onToast,
}: {
  post: PostModalData | null;
  camps?: CampaignItem[];
  contents?: ContentItem[];
  leads?: LeadItem[];
  onClose: () => void;
  onRescheduleRemote?: (id: string, nextIso: string) => Promise<void> | void;
  onRemoveRemote?: (id: string) => Promise<void> | void;
  onPublishRemote?: (id: string) => void;
  onRescheduleLocal?: (id: string, nextIso: string) => void;
  onRemoveLocal?: (id: string) => void;
  onPublishLocal?: (id: string) => void;
  onToast?: (msg: string) => void;
}) {
  const [current, setCurrent] = useState<PostModalData | null>(post);
  const [editAt, setEditAt] = useState(post?.at || '');
  const [previewItem, setPreviewItem] = useState<ContentItem | null>(null);

  useEffect(() => {
    setCurrent(post);
    setEditAt(post?.at || '');
  }, [post]);

  if (!current) return null;

  const today = todayIsoDay();
  const campNameOf = (id: string) => camps.find((c) => c.id === id)?.name || 'Chưa gán';

  return (
    <>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 130,
          padding: 16,
        }}
        onClick={onClose}
      >
        <div
          className="panel"
          style={{ width: 'min(540px, 94vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
            <div className="row" style={{ gap: 10 }}>
              <span className={`ch c-${current.ch}`} />
              <div>
                <h2 style={{ margin: 0, fontSize: 17 }}>{current.title}</h2>
                <p className="sm mute" style={{ margin: '2px 0 0' }}>
                  {PLATFORM_LABELS[current.ch]} • {campNameOf(current.campId)}
                </p>
              </div>
            </div>
            <button type="button" className="btn s" onClick={onClose}>
              Đóng
            </button>
          </div>

          <div style={{ padding: 20, display: 'grid', gap: 14 }}>
            <dl>
              <dt>Trạng thái</dt>
              <dd>
                <span className={`tag ${STATUS_LABEL[current.status][1]}`}>
                  {STATUS_LABEL[current.status][0]}
                </span>
              </dd>
              <dt>Chiến dịch</dt>
              <dd>{campNameOf(current.campId)}</dd>
              {current.status === 'published' && (
                <>
                  <dt>Giờ đăng</dt>
                  <dd>{formatDisplayTimestamp(current.at)}</dd>
                </>
              )}
            </dl>

            {current.error && <p className="note bad">{current.error}</p>}

            {current.status === 'published' && current.publicUrl && (
              <div className="row sp" style={{ gap: 8 }}>
                <a
                  href={current.publicUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="link sm"
                  style={{ wordBreak: 'break-all' }}
                >
                  {current.publicUrl}
                </a>
                <button
                  type="button"
                  className="btn s"
                  onClick={() => {
                    void navigator.clipboard?.writeText(current.publicUrl || '');
                    onToast?.('Đã sao chép link bài đăng');
                  }}
                >
                  Sao chép
                </button>
              </div>
            )}

            {current.status === 'published' && (() => {
              const m = current.metrics || { v: 0, l: 0, s: 0, c: 0, k: 0 };
              const postLeads = leads.filter(
                (l) => l.fromTitle === current.title && l.fromCh === current.ch,
              ).length;
              const cards: Array<[string, number, 'eye' | 'heart' | 'send' | 'message-square' | 'mouse-pointer-click' | 'user-plus', string]> = [
                ['Lượt xem', m.v, 'eye', '#2563EB'],
                ['Like', m.l, 'heart', '#D6336C'],
                ['Share', m.s, 'send', '#0F766E'],
                ['Bình luận', m.c, 'message-square', '#7C3AED'],
                ['Bấm form', m.k, 'mouse-pointer-click', '#BE5504'],
                ['Lead', postLeads, 'user-plus', '#15803D'],
              ];
              return (
                <div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Kết quả bài đăng</h3>
                  <ul className="rsi">
                    {cards.map(([lbl, val, ic, color]) => (
                      <li key={lbl} style={{ ['--c' as string]: color }}>
                        <i>
                          <Icon name={ic} size={18} />
                        </i>
                        <span>
                          <small>{lbl}</small>
                          <b>{val.toLocaleString('en-US')}</b>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}

            {current.status !== 'published' && (
              <label className="f">
                Giờ đăng
                <div className="row" style={{ gap: 8 }}>
                  <input
                    type="datetime-local"
                    value={editAt}
                    onChange={(e) => setEditAt(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn s"
                    onClick={() => {
                      if (!editAt || editAt.slice(0, 10) < today) {
                        onToast?.('Chọn ngày đăng từ hôm nay trở đi.');
                        return;
                      }
                      if (current.source === 'remote') {
                        void onRescheduleRemote?.(current.id, editAt);
                      } else {
                        onRescheduleLocal?.(current.id, editAt);
                        onToast?.('Đã đổi giờ đăng');
                      }
                      setCurrent({ ...current, at: editAt });
                    }}
                  >
                    Lưu giờ
                  </button>
                </div>
              </label>
            )}
          </div>

          <div className="df row" style={{ padding: '12px 22px', borderTop: '1px solid var(--line)', gap: 8 }}>
            {current.contentId && contents.some((c) => c.id === current.contentId) && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const c = contents.find((x) => x.id === current.contentId);
                  if (c) setPreviewItem(c);
                }}
              >
                <Icon name="eye" size={14} /> Preview
              </button>
            )}
            {current.status !== 'published' &&
              ((current.source === 'local' && onRemoveLocal) || (current.source === 'remote' && onRemoveRemote)) && (
                <button
                  type="button"
                  className="btn"
                  style={{ color: '#B42318' }}
                  onClick={() => {
                    if (current.source === 'remote') {
                      void onRemoveRemote?.(current.id);
                    } else {
                      onRemoveLocal?.(current.id);
                      onToast?.('Đã gỡ bài khỏi lịch');
                    }
                    onClose();
                  }}
                >
                  Gỡ khỏi lịch
                </button>
              )}
            <span style={{ flex: 1 }} />
            {current.status !== 'published' && (
              <button
                type="button"
                className="btn p"
                onClick={() => {
                  if (current.source === 'remote') {
                    onPublishRemote?.(current.id);
                  } else {
                    onPublishLocal?.(current.id);
                    onToast?.(`Đã đăng “${current.title}” lên ${PLATFORM_LABELS[current.ch]}`);
                  }
                  onClose();
                }}
              >
                Đăng ngay
              </button>
            )}
          </div>
        </div>
      </div>

      {previewItem && (
        <ContentPreviewModal item={previewItem} onClose={() => setPreviewItem(null)} />
      )}
    </>
  );
}
