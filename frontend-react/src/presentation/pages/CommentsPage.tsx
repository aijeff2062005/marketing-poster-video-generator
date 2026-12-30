import React, { useEffect, useState } from 'react';
import { campaignSocialApi } from '../../infrastructure/api/campaignSocialApi';

interface CommentItem {
  id: string;
  job_id: string;
  author_name: string;
  text: string;
  intent_tag: string;
  status: string;
}

export function CommentsPage({ onNotice }: { onNotice: (msg: string) => void }) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [replies, setReplies] = useState<Record<string, string>>({});

  const load = async () => {
    try {
      setComments(await campaignSocialApi.listComments('new'));
    } catch (err) {
      onNotice(`Lỗi tải bình luận: ${(err as Error).message}`);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleReply = async (id: string) => {
    const text = (replies[id] || '').trim();
    if (!text) return onNotice('Nhập nội dung trả lời trước khi gửi.');
    try {
      await campaignSocialApi.replyComment(id, text);
      onNotice('Đã gửi trả lời bình luận thành công.');
      await load();
    } catch (err) {
      onNotice(`Lỗi gửi trả lời: ${(err as Error).message}`);
    }
  };

  return (
    <section>
      <div className="header-row">
        <h1 style={{ margin: 0, fontSize: 20 }}>Bình luận cần xử lý ({comments.length})</h1>
        <button className="btn" onClick={() => void load()}>
          Làm mới
        </button>
      </div>
      {comments.length === 0 ? (
        <div className="card kpi-label">Chưa có bình luận mới cần xử lý.</div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {comments.map((c) => (
            <div key={c.id} className="card">
              <div style={{ fontWeight: 700, marginBottom: 4 }}>
                {c.author_name} <span className="kpi-label">• {c.intent_tag}</span>
              </div>
              <p style={{ margin: '0 0 10px', fontSize: 14 }}>{c.text}</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  value={replies[c.id] || ''}
                  onChange={(e) => setReplies({ ...replies, [c.id]: e.target.value })}
                  placeholder="Nhập câu trả lời..."
                  style={{ flex: 1, padding: 8, border: '1px solid #CBD5E1', borderRadius: 6 }}
                />
                <button className="btn btn-primary" onClick={() => void handleReply(c.id)}>
                  Gửi trả lời
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
