import React, { useState } from 'react';
import {
  formatDisplayTimestamp,
  type AudienceItem,
  type CastItem,
  type ContentItem,
} from '../../application/useCampaignStore';
import { campaignSocialApi } from '../../infrastructure/api/campaignSocialApi';

const CH_LABEL: Record<'email' | 'zalo' | 'sms', string> = {
  email: 'Email',
  zalo: 'Zalo OA',
  sms: 'SMS',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function CastTestModal({
  cast,
  contents = [],
  onClose,
  onToast,
}: {
  cast: CastItem;
  contents?: ContentItem[];
  onClose: () => void;
  onToast?: (msg: string) => void;
}) {
  const isEmail = cast.ch === 'email';
  const [to, setTo] = useState(isEmail ? 'tuyensinh@gdu.edu.vn' : '0900000111');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const linked = cast.contentId ? contents.find((c) => c.id === cast.contentId) : undefined;
  const previewSubject = (
    cast.subject ||
    linked?.data?.email?.sa ||
    cast.name
  ).replace(/\{\{ten\}\}/g, 'Minh Anh');
  const previewBody = (
    cast.text ||
    linked?.data?.email?.head ||
    linked?.body ||
    `Nội dung thông báo “${cast.name}” gửi qua ${CH_LABEL[cast.ch]}.`
  ).replace(/\{\{ten\}\}/g, 'Minh Anh');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = to
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (list.length === 0) {
      setErr(isEmail ? 'Nhập ít nhất 1 địa chỉ email.' : 'Nhập ít nhất 1 số điện thoại.');
      return;
    }
    if (list.length > 5) {
      setErr(`Chỉ được nhập tối đa 5 ${isEmail ? 'email' : 'số điện thoại'}.`);
      return;
    }
    for (const item of list) {
      if (isEmail) {
        if (!EMAIL_RE.test(item)) {
          setErr(`Email không hợp lệ: ${item}`);
          return;
        }
      } else {
        const digits = item.replace(/\D/g, '');
        if (digits.length < 9) {
          setErr(`Số điện thoại không hợp lệ: ${item}`);
          return;
        }
      }
    }

    setErr('');
    setBusy(true);
    try {
      if (cast.remoteBroadcastId) {
        const res = await campaignSocialApi.testBroadcast(cast.remoteBroadcastId, list);
        onToast?.(`Đã gửi thử tới: ${res.test_sent_to.join(', ')}`);
      } else {
        onToast?.(`Đã gửi thử (${CH_LABEL[cast.ch]}) tới: ${list.join(', ')}`);
      }
      onClose();
    } catch (error) {
      setErr(`Lỗi gửi thử: ${(error as Error).message}`);
    } finally {
      setBusy(false);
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
        style={{ width: 'min(520px, 95vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="dh row sp"
          style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Gửi thử</h2>
            <p className="sm mute" style={{ margin: '2px 0 0' }}>
              {cast.name}
            </p>
          </div>
          <button type="button" className="btn s" onClick={onClose}>
            Đóng
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate>
          <div style={{ padding: 20, display: 'grid', gap: 12 }}>
            <label className="f">
              {isEmail ? 'Email nhận thử' : 'Số điện thoại nhận thử'}
              <input
                type="text"
                inputMode={isEmail ? 'email' : 'tel'}
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  if (err) setErr('');
                }}
                placeholder={
                  isEmail ? 'a@gdu.edu.vn, b@gdu.edu.vn' : '0900000111, 0900000222'
                }
              />
            </label>
            <p className="sm mute" style={{ margin: 0 }}>
              Nhập tối đa 5 {isEmail ? 'email' : 'số'}, cách nhau bằng dấu phẩy. Tin thử không tính
              vào thống kê.
            </p>
            {err && (
              <p className="note bad" style={{ margin: 0 }}>
                {err}
              </p>
            )}
            <div>
              <h3 style={{ margin: '4px 0 8px', fontSize: 14 }}>Nội dung gửi thử</h3>
              <div className="bub mts">
                {isEmail ? (
                  <>
                    <b>[Gửi thử] {previewSubject}</b>
                    <br />
                    <span style={{ whiteSpace: 'pre-wrap' }}>{previewBody}</span>
                  </>
                ) : (
                  <span style={{ whiteSpace: 'pre-wrap' }}>{previewBody}</span>
                )}
              </div>
            </div>
            {!cast.remoteBroadcastId && (
              <p className="note" style={{ margin: 0 }}>
                Thông báo này chưa đồng bộ lên Social Publishing Service nên hệ thống sẽ ghi nhận
                gửi thử nội bộ.
              </p>
            )}
          </div>

          <div
            className="df row"
            style={{
              padding: '12px 22px',
              borderTop: '1px solid var(--line)',
              justifyContent: 'flex-end',
              gap: 8,
            }}
          >
            <button type="button" className="btn" onClick={onClose} disabled={busy}>
              Hủy
            </button>
            <button type="submit" className="btn p" disabled={busy}>
              {busy ? 'Đang gửi...' : 'Gửi thử'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CastSendConfirmModal({
  cast,
  audience,
  onClose,
  onConfirmSend,
}: {
  cast: CastItem;
  audience?: AudienceItem;
  onClose: () => void;
  onConfirmSend: () => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);

  const total = audience?.total ?? audience?.members?.length ?? 0;
  const eligibleRaw =
    cast.ch === 'email'
      ? audience?.emailOk
      : cast.ch === 'zalo'
        ? audience?.zaloOk
        : audience?.smsOk;
  const eligible = eligibleRaw ?? total;
  const skipped = Math.max(0, total - eligible);
  const currentHour = new Date().getHours();
  const outsideQuietHours = currentHour < 7 || currentHour >= 22;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirmSend();
      onClose();
    } finally {
      setBusy(false);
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
        style={{ width: 'min(480px, 95vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="dh row sp"
          style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Gửi ngay</h2>
            <p className="sm mute" style={{ margin: '2px 0 0' }}>
              {cast.name}
            </p>
          </div>
          <button type="button" className="btn s" onClick={onClose}>
            Đóng
          </button>
        </div>

        <div style={{ padding: 20 }}>
          <p style={{ margin: 0 }}>
            Gửi tới <b>{eligible.toLocaleString('vi-VN')} người</b> qua{' '}
            <b>{CH_LABEL[cast.ch]}</b> ngay bây giờ? Sau khi gửi không thể thu hồi.
          </p>

          <dl className="mt" style={{ marginTop: 14 }}>
            <dt>Tệp đối tượng</dt>
            <dd>{audience?.name || 'Tệp CRM'}</dd>
            <dt>Không gửi</dt>
            <dd>{skipped.toLocaleString('vi-VN')} người không đủ điều kiện</dd>
            <dt>Lịch cũ</dt>
            <dd>{formatDisplayTimestamp(cast.at) || 'Chưa đặt'}, sẽ được bỏ</dd>
          </dl>

          {outsideQuietHours && (
            <p className="note mt" style={{ marginTop: 12 }}>
              Hiện tại ngoài khung giờ gửi khuyến nghị 07:00–22:00 (Nghị định 91/2020/NĐ-CP). Cân
              nhắc giữ lịch sang giờ hành chính.
            </p>
          )}
        </div>

        <div
          className="df row"
          style={{
            padding: '12px 22px',
            borderTop: '1px solid var(--line)',
            justifyContent: 'flex-end',
            gap: 8,
          }}
        >
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Hủy
          </button>
          <button type="button" className="btn p" onClick={() => void handleConfirm()} disabled={busy}>
            {busy ? 'Đang gửi...' : `Gửi tới ${eligible.toLocaleString('vi-VN')} người`}
          </button>
        </div>
      </div>
    </div>
  );
}
