import React from 'react';
import { PLATFORM_LABELS, type PublishJob, type PublishLog } from '../../domain/models';

export function SchedulePage({
  posts,
  logs,
  onPublishNow,
}: {
  posts: PublishJob[];
  logs: PublishLog[];
  onPublishNow: (id: string) => void;
}) {
  return (
    <section>
      <h1 style={{ marginTop: 0, fontSize: 20 }}>Lịch đăng ({posts.length})</h1>
      <table className="table">
        <thead>
          <tr>
            <th>Kênh</th>
            <th>Trạng thái</th>
            <th>Link bài viết / Lỗi</th>
            <th>Hành động</th>
          </tr>
        </thead>
        <tbody>
          {posts.map((p) => (
            <tr key={p.id}>
              <td>{PLATFORM_LABELS[p.platform]}</td>
              <td>{p.state}</td>
              <td>{p.public_url || p.error_message || '—'}</td>
              <td>
                {p.state !== 'PUBLISHED' && (
                  <button className="btn btn-success" onClick={() => onPublishNow(p.id)}>
                    Đăng ngay
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 style={{ fontSize: 18, marginTop: 24 }}>Nhật ký đăng tự động</h2>
      <ul className="log-list">
        {logs.map((l) => (
          <li key={l.id}>
            <b>[{l.event_type}]</b> {l.message}
          </li>
        ))}
      </ul>
    </section>
  );
}
