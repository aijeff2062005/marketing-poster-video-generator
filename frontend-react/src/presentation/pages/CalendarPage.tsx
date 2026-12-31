import React, { useMemo, useState } from 'react';
import {
  addDaysIso,
  formatDisplayDate,
  formatDisplayTimestamp,
  todayIsoDay,
  type CampaignItem,
  type CastItem,
  type ContentItem,
  type LeadItem,
  type LocalLogItem,
  type LocalPostItem,
} from '../../application/useCampaignStore';
import { PLATFORM_LABELS, type Platform, type PublishJob, type PublishLog } from '../../domain/models';
import { Icon } from '../components/Icons';
import { PostDetailModal, type PostModalData } from '../components/PostDetailModal';

type CalViewMode = 'day' | 'week' | 'month' | 'year';

type UnifiedPost = PostModalData;

const WD = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const SESSIONS: Array<[string, string, number, number, string]> = [
  ['Sáng', 'trước 11:00', 0, 11, '09:00'],
  ['Trưa', '11:00 đến 14:00', 11, 14, '12:00'],
  ['Chiều', '14:00 đến 18:00', 14, 18, '16:00'],
  ['Tối', 'sau 18:00', 18, 24, '20:00'],
];

const STATUS_LABEL: Record<UnifiedPost['status'], [string, string]> = {
  scheduled: ['Đã lên lịch', 'v'],
  published: ['Đã đăng', 'good'],
  held: ['Đang bị giữ', 'bad'],
  failed: ['Đăng lỗi', 'bad'],
};

function mondayOf(isoDay: string): string {
  const d = new Date(`${isoDay}T00:00:00`);
  const diff = (d.getDay() + 6) % 7;
  return addDaysIso(isoDay, -diff);
}

function p2(n: number): string {
  return String(n).padStart(2, '0');
}

function toLocalDateTime(iso: string | undefined | null, fallbackDay: string): string {
  if (!iso) return `${fallbackDay}T09:00`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

export function CalendarPage({
  posts,
  logs,
  localPosts = [],
  localLogs = [],
  contents = [],
  camps = [],
  casts = [],
  leads = [],
  onOpenCast,
  onPublishNow,
  onRescheduleRemote,
  onRemoveRemote,
  onRescheduleLocal,
  onPublishLocal,
  onRemoveLocal,
  onToast,
}: {
  posts: PublishJob[];
  logs: PublishLog[];
  localPosts?: LocalPostItem[];
  localLogs?: LocalLogItem[];
  contents?: ContentItem[];
  camps?: CampaignItem[];
  casts?: CastItem[];
  leads?: LeadItem[];
  onOpenCast?: (castId: string) => void;
  onPublishNow: (id: string) => void;
  onRescheduleRemote?: (id: string, nextIso: string) => Promise<void> | void;
  onRemoveRemote?: (id: string) => Promise<void> | void;
  onRescheduleLocal?: (id: string, nextIso: string) => void;
  onPublishLocal?: (id: string) => void;
  onRemoveLocal?: (id: string) => void;
  onToast?: (msg: string) => void;
}) {
  const today = todayIsoDay();
  const [viewMode, setViewMode] = useState<CalViewMode>('week');
  const [cursorDay, setCursorDay] = useState<string>(today);
  const [selected, setSelected] = useState<UnifiedPost | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropKey, setDropKey] = useState<string | null>(null);

  const unifiedPosts = useMemo<UnifiedPost[]>(() => {
    const remote: UnifiedPost[] = posts.map((p) => {
      const st: UnifiedPost['status'] =
        p.state === 'PUBLISHED'
          ? 'published'
          : p.state === 'FAILED'
          ? 'failed'
          : p.state === 'HELD' || p.state === 'UNCONFIRMED'
          ? 'held'
          : 'scheduled';
      return {
        id: p.id,
        source: 'remote',
        contentId: p.content_id,
        title:
          contents.find((c) => c.id === p.content_id)?.title ||
          `Bài đăng ${PLATFORM_LABELS[p.platform]}`,
        campId: p.campaign_id || camps[0]?.id || 'c1',
        ch: p.platform,
        at: toLocalDateTime(p.scheduled_at, today),
        status: st,
        publicUrl: p.public_url || undefined,
        error: p.error_message || undefined,
      };
    });
    const local: UnifiedPost[] = localPosts.map((p) => ({
      id: p.id,
      source: 'local',
      contentId: p.contentId,
      title: p.title,
      campId: p.campId,
      ch: p.ch,
      at: p.at.slice(0, 16),
      status: p.status,
      publicUrl: p.publicUrl,
      error: p.error,
      metrics: p.metrics,
    }));
    return [...remote, ...local].sort((a, b) => a.at.localeCompare(b.at));
  }, [posts, localPosts, contents, camps, today]);

  const byDay = useMemo(() => {
    const map = new Map<string, UnifiedPost[]>();
    for (const p of unifiedPosts) {
      const dayKey = p.at.slice(0, 10);
      const list = map.get(dayKey) || [];
      list.push(p);
      map.set(dayKey, list);
    }
    return map;
  }, [unifiedPosts]);

  const castsByDay = useMemo(() => {
    const map = new Map<string, CastItem[]>();
    for (const c of casts) {
      const dayKey = (c.at || '').slice(0, 10);
      if (!dayKey) continue;
      const list = map.get(dayKey) || [];
      list.push(c);
      map.set(dayKey, list);
    }
    return map;
  }, [casts]);

  const combinedLogs = useMemo(() => {
    const r = logs.map((l) => ({ id: `r_${l.id}`, at: '', t: `[${l.event_type}] ${l.message}` }));
    const loc = localLogs.map((l) => ({ id: l.id, at: l.at, t: l.t }));
    return [...loc, ...r].slice(0, 12);
  }, [logs, localLogs]);

  const weekStart = mondayOf(cursorDay);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysIso(weekStart, i));

  const label = useMemo(() => {
    if (viewMode === 'day') {
      const d = new Date(`${cursorDay}T00:00:00`);
      return `${WD[d.getDay()]}, ${formatDisplayDate(cursorDay)}`;
    }
    if (viewMode === 'week') {
      return `${formatDisplayDate(weekStart)} đến ${formatDisplayDate(addDaysIso(weekStart, 6))}`;
    }
    if (viewMode === 'month') {
      return `Tháng ${cursorDay.slice(5, 7)}/${cursorDay.slice(0, 4)}`;
    }
    return `Năm ${cursorDay.slice(0, 4)}`;
  }, [viewMode, cursorDay, weekStart]);

  const subtitle: Record<CalViewMode, string> = {
    day: 'Kéo bài sang giờ khác để đổi lịch, hoặc bấm vào bài để chỉnh giờ chính xác.',
    week: 'Kéo bài sang buổi khác để đổi lịch, hoặc bấm vào bài để chỉnh giờ chính xác.',
    month: 'Kéo bài sang ngày khác để đổi lịch, giờ đăng giữ nguyên. Bấm vào số ngày để xem chi tiết ngày đó.',
    year: 'Bấm vào một ngày để xem chi tiết, hoặc bấm tên tháng để mở lịch tháng.',
  };

  const stepPeriod = (dir: -1 | 1) => {
    if (viewMode === 'day') return setCursorDay(addDaysIso(cursorDay, dir));
    if (viewMode === 'week') return setCursorDay(addDaysIso(cursorDay, dir * 7));
    const y = Number(cursorDay.slice(0, 4));
    const m = Number(cursorDay.slice(5, 7)) - 1 + dir * (viewMode === 'month' ? 1 : 12);
    const dt = new Date(y, m, 1);
    const maxD = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
    const curD = Math.min(maxD, Number(cursorDay.slice(8, 10)));
    setCursorDay(`${dt.getFullYear()}-${p2(dt.getMonth() + 1)}-${p2(curD)}`);
  };

  const openPostModal = (p: UnifiedPost) => {
    setSelected(p);
  };

  const handleDropOnTarget = (target: string) => {
    setDropKey(null);
    if (!dragId) return;
    const post = unifiedPosts.find((p) => p.id === dragId);
    setDragId(null);
    if (!post) return;
    const nextAt = target.length === 10 ? `${target}${post.at.slice(10, 16)}` : target;
    if (nextAt === post.at) return;
    if (nextAt.slice(0, 10) < today) {
      onToast?.('Thời điểm này đã qua. Chọn một ngày từ hôm nay trở đi.');
      return;
    }
    const linked = post.contentId ? contents.find((c) => c.id === post.contentId) : undefined;
    if (linked?.exp && nextAt.slice(0, 10) > linked.exp) {
      onToast?.(`Nội dung hết hạn ngày ${formatDisplayDate(linked.exp)}. Chọn ngày sớm hơn.`);
      return;
    }
    if (post.source === 'remote') {
      void onRescheduleRemote?.(post.id, nextAt);
    } else {
      onRescheduleLocal?.(post.id, nextAt);
      onToast?.(`Đã chuyển sang ${formatDisplayTimestamp(nextAt)}`);
    }
  };

  const renderPostChip = (p: UnifiedPost, compact = false) => {
    const time = p.at.slice(11, 16);
    const stText = p.status === 'published' ? ' Đã đăng' : p.status === 'failed' ? ' Lỗi' : p.status === 'held' ? ' Giữ' : '';
    const canDrag = p.status === 'scheduled';
    if (compact) {
      return (
        <button
          key={p.id}
          type="button"
          className={`pc mi ${p.status}`}
          draggable={canDrag}
          title={p.title}
          onDragStart={() => setDragId(p.id)}
          onDragEnd={() => {
            setDragId(null);
            setDropKey(null);
          }}
          onClick={() => openPostModal(p)}
        >
          <span className={`ch c-${p.ch}`} />
          <b>{time}</b>
          <span>{p.title}</span>
        </button>
      );
    }
    return (
      <button
        key={p.id}
        type="button"
        className={`pc ${p.status}`}
        draggable={canDrag}
        onDragStart={() => setDragId(p.id)}
        onDragEnd={() => {
          setDragId(null);
          setDropKey(null);
        }}
        onClick={() => openPostModal(p)}
      >
        <span className="row">
          <span className={`ch c-${p.ch}`} />
          {time}
          {stText}
        </span>
        {p.title}
      </button>
    );
  };

  const renderCastChip = (c: CastItem, compact = false) => {
    const time = (c.at || '').slice(11, 16);
    const stText = c.st === 'sent' ? ' Đã gửi' : c.st === 'review' ? ' Chờ duyệt' : '';
    const iconEl =
      c.ch === 'email' ? (
        <span className="ch c-email">
          <Icon name="mail" size={12} />
        </span>
      ) : c.ch === 'sms' ? (
        <span className="ch c-sms">
          <Icon name="send" size={12} />
        </span>
      ) : (
        <span className="ch c-zalo" />
      );
    if (compact) {
      return (
        <button
          key={`cast_${c.id}`}
          type="button"
          className="pc mi cast"
          title={`Thông báo gửi tệp: ${c.name}`}
          onClick={() => onOpenCast?.(c.id)}
        >
          {iconEl}
          <b>{time}</b>
          <span>{c.name}</span>
        </button>
      );
    }
    return (
      <button
        key={`cast_${c.id}`}
        type="button"
        className="pc cast"
        title={`Thông báo gửi tệp: ${c.name}`}
        onClick={() => onOpenCast?.(c.id)}
      >
        <span className="row">
          {iconEl}
          {time}
          {stText}
        </span>
        {c.name}
      </button>
    );
  };

  const campNameOf = (id: string) => camps.find((c) => c.id === id)?.name || 'Chưa gán';

  return (
    <>
      <div className="head">
        <div>
          <h1>Lịch đăng</h1>
          <p>{subtitle[viewMode]}</p>
        </div>
      </div>

      <div className="lbar cbar">
        <div className="seg" role="group" aria-label="Kiểu xem">
          {([
            ['day', 'Ngày'],
            ['week', 'Tuần'],
            ['month', 'Tháng'],
            ['year', 'Năm'],
          ] as Array<[CalViewMode, string]>).map(([k, labelText]) => (
            <button key={k} type="button" aria-pressed={viewMode === k} onClick={() => setViewMode(k)}>
              {labelText}
            </button>
          ))}
        </div>
        <span className="gap" />
        <button type="button" className="btn" onClick={() => setCursorDay(today)}>
          Hôm nay
        </button>
        <button type="button" className="btn icx" aria-label="Lùi" onClick={() => stepPeriod(-1)}>
          <Icon name="chevron-left" size={16} />
        </button>
        <b className="clb" aria-live="polite">
          {label}
        </b>
        <button type="button" className="btn icx" aria-label="Tới" onClick={() => stepPeriod(1)}>
          <Icon name="chevron-right" size={16} />
        </button>
      </div>

      {/* NGÀY */}
      {viewMode === 'day' && (() => {
        const list = byDay.get(cursorDay) || [];
        const dayCasts = castsByDay.get(cursorDay) || [];
        const hours = [
          ...list.map((x) => Number(x.at.slice(11, 13))),
          ...dayCasts.map((x) => Number((x.at || '').slice(11, 13))),
        ].filter((n) => !Number.isNaN(n));
        const hStart = Math.min(7, ...hours);
        const hEnd = Math.max(21, ...hours);
        return (
          <div className="cday">
            {Array.from({ length: hEnd - hStart + 1 }, (_, i) => {
              const h = hStart + i;
              const slotKey = `${cursorDay}T${p2(h)}:00`;
              const slotPosts = list.filter((x) => Number(x.at.slice(11, 13)) === h);
              const slotCasts = dayCasts.filter((x) => Number((x.at || '').slice(11, 13)) === h);
              return (
                <React.Fragment key={slotKey}>
                  <div className="ses">{p2(h)}:00</div>
                  <div
                    className={`cell${dropKey === slotKey ? ' over' : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDropKey(slotKey);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnTarget(slotKey);
                    }}
                  >
                    {slotPosts.map((p) => renderPostChip(p))}
                    {slotCasts.map((c) => renderCastChip(c))}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        );
      })()}

      {/* TUẦN */}
      {viewMode === 'week' && (
        <div className="tw">
          <div className="tt">
            <div className="hd" />
            {weekDays.map((d) => {
              const wd = new Date(`${d}T00:00:00`).getDay();
              return (
                <div key={d} className={`hd${d === today ? ' now' : ''}`}>
                  {WD[wd]}
                  <small>{formatDisplayDate(d)}</small>
                </div>
              );
            })}
            {SESSIONS.map(([sesLabel, sesSub, hFrom, hTo, defaultTime]) => (
              <React.Fragment key={sesLabel}>
                <div className="ses">
                  {sesLabel}
                  <small>{sesSub}</small>
                </div>
                {weekDays.map((d) => {
                  const slotKey = `${d}T${defaultTime}`;
                  const cellPosts = (byDay.get(d) || []).filter((p) => {
                    const h = Number(p.at.slice(11, 13));
                    return h >= hFrom && h < hTo;
                  });
                  const cellCasts = (castsByDay.get(d) || []).filter((c) => {
                    const h = Number((c.at || '').slice(11, 13));
                    return h >= hFrom && h < hTo;
                  });
                  return (
                    <div
                      key={d + sesLabel}
                      className={`cell${d < today ? ' past' : ''}${dropKey === slotKey ? ' over' : ''}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropKey(slotKey);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropOnTarget(slotKey);
                      }}
                    >
                      {cellPosts.map((p) => renderPostChip(p))}
                      {cellCasts.map((c) => renderCastChip(c))}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      {/* THÁNG */}
      {viewMode === 'month' && (() => {
        const monthPrefix = cursorDay.slice(0, 7);
        const firstDay = `${monthPrefix}-01`;
        const gridStart = mondayOf(firstDay);
        const year = Number(monthPrefix.slice(0, 4));
        const month = Number(monthPrefix.slice(5, 7));
        const lastDate = new Date(year, month, 0).getDate();
        const leading = (new Date(`${firstDay}T00:00:00`).getDay() + 6) % 7;
        const totalCells = Math.ceil((leading + lastDate) / 7) * 7;
        return (
          <div className="tw">
            <div className="cmon">
              {[1, 2, 3, 4, 5, 6, 0].map((wd) => (
                <div key={wd} className="hd">
                  {WD[wd]}
                </div>
              ))}
              {Array.from({ length: totalCells }, (_, i) => {
                const d = addDaysIso(gridStart, i);
                const list = byDay.get(d) || [];
                const cList = castsByDay.get(d) || [];
                const combined = [
                  ...list.map((p) => ({ kind: 'post' as const, sort: p.at, node: renderPostChip(p, true) })),
                  ...cList.map((c) => ({ kind: 'cast' as const, sort: c.at, node: renderCastChip(c, true) })),
                ].sort((a, b) => a.sort.localeCompare(b.sort));
                const maxShow = combined.length > 3 ? 2 : 3;
                return (
                  <div
                    key={d}
                    className={`cell${d.slice(0, 7) !== monthPrefix ? ' oth' : ''}${d < today ? ' past' : ''}${dropKey === d ? ' over' : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDropKey(d);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnTarget(d);
                    }}
                  >
                    <button
                      type="button"
                      className={`dn1${d === today ? ' now' : ''}`}
                      onClick={() => {
                        setCursorDay(d);
                        setViewMode('day');
                      }}
                    >
                      {Number(d.slice(8, 10))}
                    </button>
                    {combined.slice(0, maxShow).map((item) => item.node)}
                    {combined.length > maxShow && (
                      <button
                        type="button"
                        className="mor"
                        onClick={() => {
                          setCursorDay(d);
                          setViewMode('day');
                        }}
                      >
                        +{combined.length - maxShow} mục nữa
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* NĂM */}
      {viewMode === 'year' && (() => {
        const year = Number(cursorDay.slice(0, 4));
        return (
          <div className="cyr">
            {Array.from({ length: 12 }, (_, mIdx) => {
              const mStr = `${year}-${p2(mIdx + 1)}`;
              const firstWd = (new Date(`${mStr}-01T00:00:00`).getDay() + 6) % 7;
              const daysInMonth = new Date(year, mIdx + 1, 0).getDate();
              let count = 0;
              let errCount = 0;
              const dayBtns = Array.from({ length: daysInMonth }, (_, dIdx) => {
                const d = `${mStr}-${p2(dIdx + 1)}`;
                const list = byDay.get(d) || [];
                const cList = castsByDay.get(d) || [];
                const totalItems = list.length + cList.length;
                const er = list.filter((x) => x.status === 'failed' || x.status === 'held').length;
                count += totalItems;
                errCount += er;
                const cls = `${totalItems ? `h${Math.min(3, totalItems)}` : ''}${er ? ' er' : ''}${d === today ? ' now' : ''}`;
                return (
                  <button
                    key={d}
                    type="button"
                    className={cls}
                    title={totalItems ? `${formatDisplayDate(d)}: ${totalItems} mục` : formatDisplayDate(d)}
                    onClick={() => {
                      setCursorDay(d);
                      setViewMode('day');
                    }}
                  >
                    {dIdx + 1}
                  </button>
                );
              });
              return (
                <section key={mStr} className="panel">
                  <button
                    type="button"
                    className="mh"
                    onClick={() => {
                      setCursorDay(`${mStr}-01`);
                      setViewMode('month');
                    }}
                  >
                    <b>Tháng {mIdx + 1}</b>
                    <span>
                      {count ? `${count} mục` : 'Trống'}
                      {errCount ? <em>{errCount} cần xử lý</em> : null}
                    </span>
                  </button>
                  <div className="mg">
                    {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((w) => (
                      <i key={w}>{w}</i>
                    ))}
                    {Array.from({ length: firstWd }, (_, idx) => (
                      <span key={`pad_${idx}`} />
                    ))}
                    {dayBtns}
                  </div>
                </section>
              );
            })}
          </div>
        );
      })()}

      {/* Nhật ký đăng tự động */}
      <section className="panel mt">
        <h2>Nhật ký đăng tự động</h2>
        {combinedLogs.length === 0 ? (
          <p className="mute">Bấm “Tua đến bài kế tiếp” ở góc trên để xem hệ thống tự đăng bài và ghi nhật ký.</p>
        ) : (
          <ul className="log">
            {combinedLogs.map((l) => (
              <li key={l.id}>
                {l.at && <b>{formatDisplayTimestamp(l.at)} </b>}
                {l.t}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Modal Chi tiết bài đăng (`G.post`) */}
      <PostDetailModal
        post={selected}
        camps={camps}
        contents={contents}
        leads={leads}
        onClose={() => setSelected(null)}
        onRescheduleRemote={onRescheduleRemote}
        onRemoveRemote={onRemoveRemote}
        onPublishRemote={onPublishNow}
        onRescheduleLocal={onRescheduleLocal}
        onRemoveLocal={onRemoveLocal}
        onPublishLocal={onPublishLocal}
        onToast={onToast}
      />
    </>
  );
}
