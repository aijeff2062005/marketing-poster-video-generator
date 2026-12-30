import React from 'react';
import { PLATFORM_LABELS, type SocialAccount } from '../../domain/models';

export function IntegrationsPage({
  accounts,
  onToggle,
}: {
  accounts: SocialAccount[];
  onToggle: (id: string) => void;
}) {
  return (
    <>
      <div className="head">
        <div>
          <h1>Kết nối và tích hợp</h1>
          <p className="sub">Quản lý tài khoản dùng để đăng bài, gửi thông báo và kéo chỉ số tương tác.</p>
        </div>
      </div>

      <section className="panel">
        <h2>Tài khoản kết nối</h2>
        <div className="tw">
          <table className="ltb">
            <thead>
              <tr>
                <th className="n">STT</th>
                <th>Kênh</th>
                <th>Tài khoản kết nối</th>
                <th>Trạng thái</th>
                <th>Hành động</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a, i) => (
                <tr key={a.id}>
                  <td className="n">{i + 1}</td>
                  <td>
                    <span className="row" style={{ flexWrap: 'nowrap' }}>
                      <span className={`ch c-${a.platform}`}>{a.platform.toUpperCase()}</span>
                      {PLATFORM_LABELS[a.platform]}
                    </span>
                  </td>
                  <td>
                    <b>{a.name}</b> {a.is_default && <span className="tag v">Mặc định</span>}
                    <div className="sm mute">{a.handle}</div>
                  </td>
                  <td>
                    <span className={`tag ${a.is_active ? 'good' : 'bad'}`}>
                      {a.is_active ? 'Đang kết nối' : 'Đã ngắt'}
                    </span>
                  </td>
                  <td>
                    <button className="btn s" onClick={() => onToggle(a.id)}>
                      {a.is_active ? 'Ngắt kết nối' : 'Kết nối lại'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
