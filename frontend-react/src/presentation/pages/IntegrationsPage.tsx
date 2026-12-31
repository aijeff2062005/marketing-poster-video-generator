import React, { useEffect, useRef, useState } from 'react';
import type { IntegrationChannel, LocalAccountItem } from '../../application/useCampaignStore';
import type { Platform, SocialAccount } from '../../domain/models';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Icon } from '../components/Icons';

const CH_LABEL: Record<IntegrationChannel, string> = {
  fb: 'Facebook',
  ig: 'Instagram',
  tt: 'TikTok',
  yt: 'YouTube',
  zalo: 'Zalo OA',
  li: 'LinkedIn',
  email: 'Email',
  gg: 'Google Ads',
  sms: 'SMS',
};

const CAP: Record<IntegrationChannel, [string, string, string]> = {
  fb: ['Đăng và hẹn giờ', 'Xem, like, share, bình luận', 'Form quảng cáo, inbox, bình luận'],
  ig: ['Ảnh, reel, story', 'Xem, like, share, bình luận', 'Inbox, bình luận'],
  tt: ['Video và ảnh, cần qua kiểm duyệt ứng dụng', 'Xem, like, share, bình luận', 'Form quảng cáo, link trang cá nhân'],
  yt: ['Tải video và hẹn giờ', 'Xem, like, bình luận', 'Link trong mô tả'],
  zalo: ['Bài viết, tin broadcast', 'Cần xác nhận phạm vi với Zalo', 'Người quan tâm OA, tin nhắn'],
  li: ['Bài viết, ảnh, video', 'Xem, like, share, bình luận', 'Form quảng cáo'],
  email: ['Gửi tới tệp đối tượng', 'Mở, bấm link, từ chối nhận', 'Bấm link'],
  gg: ['Quảng cáo tìm kiếm và YouTube', 'Hiển thị, bấm, chi phí', 'Form trên landing page'],
  sms: ['Gửi tới tệp đối tượng, cần tên định danh', 'Tới nơi, bấm link', 'Bấm link'],
};

const ACL: Record<IntegrationChannel, [string, string]> = {
  fb: ['Link trang', 'facebook.com/ten-trang'],
  ig: ['Tên tài khoản', '@ten-tai-khoan'],
  tt: ['Tên tài khoản', '@ten-tai-khoan'],
  yt: ['Link kênh', 'youtube.com/@ten-kenh'],
  zalo: ['OA ID', 'Dãy số OA ID'],
  li: ['Link trang', 'linkedin.com/school/ten-truong'],
  email: ['Địa chỉ gửi', 'ten@truong.edu.vn'],
  gg: ['Mã khách hàng', '123-456-7890'],
  sms: ['Nhà cung cấp SMS', 'Tên nhà cung cấp'],
};

function renderChBadge(ch: IntegrationChannel) {
  if (ch === 'email') {
    return (
      <span className="ch c-email">
        <Icon name="mail" size={14} />
      </span>
    );
  }
  if (ch === 'gg') {
    return (
      <span className="ch c-gg">
        <Icon name="search" size={14} />
      </span>
    );
  }
  if (ch === 'sms') {
    return (
      <span className="ch c-sms">
        <Icon name="send" size={14} />
      </span>
    );
  }
  return <span className={`ch c-${ch}`} />;
}

const ALL_CHANNELS: IntegrationChannel[] = ['fb', 'ig', 'tt', 'yt', 'zalo', 'li', 'email', 'gg', 'sms'];

const SOCIAL_OAUTH_PLATFORMS: Platform[] = ['fb', 'ig', 'tt', 'yt', 'li', 'zalo'];

interface UnifiedAccount {
  id: string;
  source: 'remote' | 'local';
  ch: IntegrationChannel;
  name: string;
  handle: string;
  on: boolean;
  def?: boolean;
  refreshNeeded?: boolean;
}

export function IntegrationsPage({
  accounts,
  localAccounts = [],
  serviceStatus,
  onConnectOAuth,
  onToggle,
  onSetDefaultRemote,
  onDeleteRemote,
  onToggleLocal,
  onSetDefaultLocal,
  onAddLocal,
  onRemoveLocal,
  onToast,
}: {
  accounts: SocialAccount[];
  localAccounts?: LocalAccountItem[];
  serviceStatus?: { online: boolean; mockMode: boolean };
  onConnectOAuth?: (platform: Platform) => Promise<void> | void;
  onToggle: (id: string) => void;
  onSetDefaultRemote?: (id: string) => Promise<void> | void;
  onDeleteRemote?: (id: string) => Promise<void> | void;
  onToggleLocal?: (id: string) => void;
  onSetDefaultLocal?: (id: string) => void;
  onAddLocal?: (input: { ch: IntegrationChannel; name: string; handle: string; setDefault: boolean }) => void;
  onRemoveLocal?: (id: string) => void;
  onToast?: (msg: string) => void;
}) {
  const [menuState, setMenuState] = useState<{ acc: UnifiedAccount; top: number; left: number } | null>(null);
  const [delAcc, setDelAcc] = useState<UnifiedAccount | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newCh, setNewCh] = useState<IntegrationChannel>('fb');
  const [newName, setNewName] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [newDefault, setNewDefault] = useState(false);

  useEffect(() => {
    if (!menuState) return;
    const close = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest('.dots') || menuRef.current?.contains(t)) return;
      setMenuState(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuState(null);
    };
    document.addEventListener('click', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', esc);
    };
  }, [menuState]);

  const unified: UnifiedAccount[] = [
    ...accounts.map((a) => ({
      id: a.id,
      source: 'remote' as const,
      ch: a.platform as IntegrationChannel,
      name: a.name,
      handle: a.handle,
      on: a.is_active,
      def: a.is_default,
      refreshNeeded: a.refresh_needed,
    })),
    ...localAccounts
      .filter((l) => !accounts.some((r) => r.platform === l.ch && r.handle === l.handle))
      .map((l) => ({
        id: l.id,
        source: 'local' as const,
        ch: l.ch,
        name: l.name,
        handle: l.handle,
        on: l.on,
        def: l.def,
      })),
  ].sort((a, b) => ALL_CHANNELS.indexOf(a.ch) - ALL_CHANNELS.indexOf(b.ch));

  const openMenu = (e: React.MouseEvent<HTMLButtonElement>, acc: UnifiedAccount) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    setMenuState({
      acc,
      left: Math.max(8, Math.min(window.innerWidth - 210, r.right - 200)),
      top: r.bottom + 6,
    });
  };

  return (
    <>
      <div className="head">
        <div>
          <h1>Kết nối và tích hợp</h1>
          <p>Quản lý tài khoản dùng để đăng bài, chạy quảng cáo, gửi thông báo và nhận lead.</p>
        </div>
        {onAddLocal && (
          <button
            type="button"
            className="btn p big"
            onClick={() => {
              setNewCh('fb');
              setNewName('');
              setNewHandle('');
              setNewDefault(false);
              setAddOpen(true);
            }}
          >
            <Icon name="plus" size={16} /> Thêm tài khoản
          </button>
        )}
      </div>

      {serviceStatus && (
        <div
          className="panel"
          style={{
            marginBottom: 16,
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            background: serviceStatus.online ? '#ECFDF3' : '#FFF7ED',
            border: `1px solid ${serviceStatus.online ? '#ABEFC6' : '#FED7AA'}`,
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: serviceStatus.online ? '#12B76A' : '#F79009',
              flex: 'none',
            }}
          />
          <div style={{ flex: 1, minWidth: 220, fontSize: 13.5 }}>
            <b>
              Social Publishing Service:{' '}
              {serviceStatus.online ? 'Đang kết nối' : 'Chưa kết nối (Offline)'}
            </b>{' '}
            {serviceStatus.online ? (
              <span className={`tag ${serviceStatus.mockMode ? 'warn' : 'good'}`}>
                {serviceStatus.mockMode ? 'MOCK_MODE' : 'LIVE'}
              </span>
            ) : (
              <span className="mute">
                Kiểm tra service trên port 8010 và biến SOCIAL_SERVICE_URL.
              </span>
            )}
          </div>
          {onConnectOAuth && serviceStatus.online && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="sm mute">Kết nối OAuth:</span>
              {SOCIAL_OAUTH_PLATFORMS.map((p) => (
                <button
                  key={p}
                  type="button"
                  className="btn s"
                  onClick={() => void onConnectOAuth(p)}
                >
                  <span className={`ch c-${p}`} style={{ width: 16, height: 16, minWidth: 16 }} />
                  <span>{CH_LABEL[p]}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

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
                <th>Đăng bài</th>
                <th>Chỉ số</th>
                <th>Nguồn lead</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {unified.map((a, i) => {
                const sameChCount = unified.filter((x) => x.ch === a.ch).length;
                const cap = CAP[a.ch] || ['-', '-', '-'];
                return (
                  <tr key={a.id}>
                    <td className="n">{i + 1}</td>
                    <td>
                      <span className="row" style={{ flexWrap: 'nowrap' }}>
                        {renderChBadge(a.ch)}
                        {CH_LABEL[a.ch]}
                      </span>
                    </td>
                    <td>
                      <b className="acn">{a.name}</b>{' '}
                      {sameChCount > 1 && a.def && <span className="tag v">Mặc định</span>}
                      <div className="sm mute">{a.handle}</div>
                      {(!a.on || a.refreshNeeded) && <div className="sm erx">Cần đăng nhập lại</div>}
                    </td>
                    <td>
                      <span className={`tag ${a.on && !a.refreshNeeded ? 'good' : 'bad'}`}>
                        {!a.on ? 'Đã ngắt' : a.refreshNeeded ? 'Hết hạn' : 'Đang kết nối'}
                      </span>
                    </td>
                    <td>{cap[0]}</td>
                    <td>{cap[1]}</td>
                    <td>{cap[2]}</td>
                    <td>
                      <button
                        type="button"
                        className="dots"
                        aria-label={`Thao tác với ${a.name}`}
                        onClick={(e) => openMenu(e, a)}
                      >
                        <Icon name="ellipsis-vertical" size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="sm mute mts">
          Kênh có nhiều tài khoản sẽ dùng tài khoản mặc định để đăng bài và gửi tin.
        </p>
      </section>

      <div className="mt">
      <section className="panel">
          <h2>Điều cần xử lý sớm</h2>
          <ul className="log">
            <li>
              <b>TikTok.</b> Ứng dụng chưa được kiểm duyệt chỉ đăng được ở chế độ riêng tư, nên cần nộp hồ sơ sớm.{' '}
              <a href="https://developers.tiktok.com/doc/content-sharing-guidelines" target="_blank" rel="noopener noreferrer">
                Hướng dẫn của TikTok
              </a>
            </li>
            <li>
              <b>Facebook.</b> Chỉ số impressions đã được thay bằng views, nên thiết kế theo views ngay từ đầu.{' '}
              <a href="https://developers.facebook.com/blog/post/2025/08/15/page-insights-api-updates/" target="_blank" rel="noopener noreferrer">
                Thông báo của Meta
              </a>
            </li>
            <li>
              <b>Dữ liệu cá nhân.</b> Luật 91/2025/QH15 có hiệu lực từ 01/01/2026. Cần pháp chế duyệt mẫu đồng ý, nhất là khi lead là học sinh chưa đủ tuổi.{' '}
              <a
                href="https://thuvienphapluat.vn/van-ban/Bo-may-hanh-chinh/Luat-Bao-ve-du-lieu-ca-nhan-2025-so-91-2025-QH15-625628.aspx"
                target="_blank"
                rel="noopener noreferrer"
              >
                Toàn văn luật
              </a>
            </li>
            <li>
              <b>Nội dung AI.</b> Ảnh, video AI mô phỏng người hoặc sự kiện thật phải gắn nhãn từ 01/03/2026.{' '}
              <a
                href="https://baolamdong.vn/luat-tri-tue-nhan-tao-2025-bat-buoc-gan-nhan-noi-dung-do-ai-tao-ra-tu-thang-32026-427428.html"
                target="_blank"
                rel="noopener noreferrer"
              >
                Báo Lâm Đồng
              </a>
            </li>
          </ul>
        </section>
      </div>

      {/* Menu ngữ cảnh (`MN.acc`) */}
      {menuState && (() => {
        const a = menuState.acc;
        const multi = unified.filter((x) => x.ch === a.ch).length > 1;
        return (
          <div
            ref={menuRef}
            id="menu"
            role="menu"
            style={{ display: 'block', top: menuState.top, left: menuState.left }}
          >
            <button
              type="button"
              role="menuitem"
              className={a.on ? 'r' : 'g'}
              onClick={() => {
                setMenuState(null);
                if (a.source === 'remote') onToggle(a.id);
                else onToggleLocal?.(a.id);
                onToast?.(
                  a.on
                    ? `Đã ngắt ${a.name}`
                    : `Đã kết nối lại ${a.name}. Bài bị lỗi có thể đăng lại từ Lịch đăng.`,
                );
              }}
            >
              <Icon name={a.on ? 'pause' : 'play'} size={16} />
              <span>{a.on ? 'Ngắt kết nối' : 'Kết nối lại'}</span>
            </button>
            {multi && a.on && !a.def && ((a.source === 'remote' && onSetDefaultRemote) || (a.source === 'local' && onSetDefaultLocal)) && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuState(null);
                  if (a.source === 'remote') {
                    void onSetDefaultRemote?.(a.id);
                  } else {
                    onSetDefaultLocal?.(a.id);
                  }
                  onToast?.(`Đã đặt ${a.name} làm mặc định cho ${CH_LABEL[a.ch]}`);
                }}
              >
                <Icon name="check" size={16} />
                <span>Đặt làm mặc định</span>
              </button>
            )}
            {!a.on && ((a.source === 'remote' && onDeleteRemote) || (a.source === 'local' && onRemoveLocal)) && (
              <>
                <hr />
                <button
                  type="button"
                  role="menuitem"
                  className="r"
                  onClick={() => {
                    setDelAcc(a);
                    setMenuState(null);
                  }}
                >
                  <Icon name="trash-2" size={16} />
                  <span>Gỡ tài khoản</span>
                </button>
              </>
            )}
          </div>
        );
      })()}

      {/* Modal Thêm tài khoản (`G.accnew`) */}
      {addOpen && onAddLocal && (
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
          onClick={() => setAddOpen(false)}
        >
          <div
            className="panel"
            style={{ width: 'min(540px, 95vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Thêm tài khoản</h2>
              <button type="button" className="btn s" onClick={() => setAddOpen(false)}>
                Đóng
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newName.trim() || !newHandle.trim()) return;
                onAddLocal({ ch: newCh, name: newName, handle: newHandle, setDefault: newDefault });
                setAddOpen(false);
                onToast?.(`Đã kết nối tài khoản ${newName.trim()}`);
              }}
            >
              <div style={{ padding: 20, display: 'grid', gap: 14 }}>
                <div className="sub">Kênh</div>
                <div className="chips">
                  {ALL_CHANNELS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={newCh === c}
                      onClick={() => setNewCh(c)}
                    >
                      <span className={`ch c-${c}`} />
                      {CH_LABEL[c]}
                    </button>
                  ))}
                </div>
                <label className="f">
                  Tên tài khoản
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ví dụ: Đại học Gia Định, Khoa CNTT"
                  />
                </label>
                <label className="f">
                  {ACL[newCh][0]}
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={newHandle}
                    onChange={(e) => setNewHandle(e.target.value)}
                    placeholder={ACL[newCh][1]}
                  />
                </label>
                <label className="ck">
                  <input
                    type="checkbox"
                    checked={newDefault}
                    onChange={(e) => setNewDefault(e.target.checked)}
                  />
                  <span>Đặt làm tài khoản mặc định của kênh này</span>
                </label>
                <p className="note" style={{ margin: 0 }}>
                  Ở bản chính thức, bước này mở trang đăng nhập của {CH_LABEL[newCh]} để cấp quyền. Không nhập mật khẩu hoặc mã truy cập vào đây.
                </p>
              </div>
              <div className="df row" style={{ padding: '12px 22px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setAddOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn p">
                  Kết nối
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {delAcc && (
        <ConfirmDeleteModal
          title="Gỡ tài khoản"
          itemName={delAcc.name}
          confirmLabel="Gỡ tài khoản"
          onCancel={() => setDelAcc(null)}
          onConfirm={() => {
            const target = delAcc;
            setDelAcc(null);
            if (target.source === 'remote') {
              void onDeleteRemote?.(target.id);
            } else {
              onRemoveLocal?.(target.id);
            }
            onToast?.(`Đã gỡ ${target.name}`);
          }}
        />
      )}
    </>
  );
}
