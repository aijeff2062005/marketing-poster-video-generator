import React, { useState } from 'react';
import { PLATFORM_LABELS, type PublishJob, type PublishLog } from '../../domain/models';

const SESSIONS = [
  ['Sáng', 'trước 11:00', 0, 11],
  ['Trưa', '11:00 đến 14:00', 11, 14],
  ['Chiều', '14:00 đến 18:00', 14, 18],
  ['Tối', 'sau 18:00', 18, 24],
] as const;

export function CalendarPage({
  posts,
  logs,
  onPublishNow,
}: {
  posts: PublishJob[];
  logs: PublishLog[];
  onPublishNow: (id: string) => void;
}) {
  const [selected, setSelected] = useState<PublishJob | null>(null);
  const days = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật'];

  return (
    <>
      <div className="head">
        <div>
          <h1>Lịch đăng</h1>
          <p className="sub">Bấm vào từng bài để xem chi tiết, link công khai hoặc bấm Đăng ngay qua Prefect Flow.</p>
        </div>
      </div>

      <div className="tw">
        <div className="tt">
          <div className="hd" />
          {days.map((d, idx) => (
            <div key={d} className={`hd ${idx === 0 ? 'now' : ''}`}>
              {d}
            </div>
          ))}
          {SESSIONS.map(([label, sub, hFrom, hTo]) => (
            <React.Fragment key={label}>
              <div className="ses">
                {label}
                <small>{sub}</small>
              </div>
              {days.map((d, dayIdx) => {
                const cellPosts = posts.filter((p) => {
                  const dt = new Date(p.scheduled_at);
                  const h = dt.getHours();
                  const wd = (dt.getDay() + 6) % 7;
                  return wd === dayIdx && h >= hFrom && h < hTo;
                });
                return (
                  <div key={d + label} className="cell">
                    {cellPosts.map((p) => (
                      <button
                        key={p.id}
                        className={`pc ${p.state === 'PUBLISHED' ? 'published' : p.state === 'FAILED' ? 'failed' : ''}`}
                        onClick={() => setSelected(p)}
                      >
                        <span className="row">
                          <span className={`ch c-${p.platform}`}>{p.platform.toUpperCase()}</span>
                          <span>{p.state === 'PUBLISHED' ? 'Đã đăng' : p.state}</span>
                        </span>
                        {PLATFORM_LABELS[p.platform]}
                      </button>
                    ))}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      {selected && (
        <section className="panel mt">
          <div className="row sp">
            <h2>
              Chi tiết bài đăng — {PLATFORM_LABELS[selected.platform]} ({selected.state})
            </h2>
            <button className="btn s" onClick={() => setSelected(null)}>
              Đóng
            </button>
          </div>
          <p className="sm mute">
            Link công khai: {selected.public_url || 'Có sau khi bài được đăng'}
          </p>
          {selected.error_message && <p className="note bad">{selected.error_message}</p>}
          {selected.state !== 'PUBLISHED' && (
            <button
              className="btn p mts"
              onClick={() => {
                onPublishNow(selected.id);
                setSelected(null);
              }}
            >
              Đăng ngay qua Prefect
            </button>
          )}
        </section>
      )}

      <section className="panel mt">
        <h2>Nhật ký đăng tự động</h2>
        {logs.length === 0 ? (
          <p className="mute">Chưa có nhật ký đăng tự động.</p>
        ) : (
          <ul className="log">
            {logs.map((l) => (
              <li key={l.id}>
                <b>[{l.event_type}]</b> {l.message}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
