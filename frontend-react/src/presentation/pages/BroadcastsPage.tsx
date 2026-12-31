import React, { useState } from 'react';
import {
  formatDisplayDate,
  type AudienceItem,
  type CampaignItem,
  type CastItem,
  type ContentItem,
} from '../../application/useCampaignStore';
import { campaignSocialApi } from '../../infrastructure/api/campaignSocialApi';
import { CastSendConfirmModal, CastTestModal } from '../components/CastActionModals';
import { CastDetailView } from '../components/CastDetailView';
import { Icon } from '../components/Icons';

function formatDateTime(iso: string): string {
  if (!iso) return '–';
  const day = formatDisplayDate(iso.slice(0, 10));
  const time = iso.length >= 16 ? ` ${iso.slice(11, 16)}` : '';
  return `${day}${time}`;
}

const CH_LABEL: Record<'email' | 'zalo' | 'sms', string> = {
  email: 'Email',
  zalo: 'Zalo OA',
  sms: 'SMS',
};

function buildRecipients(
  cast: CastItem,
  audiences: AudienceItem[],
): Array<{ lead_id: string; destination: string }> {
  const aud = audiences.find((a) => a.id === cast.audId);
  const members = (aud?.members || []).slice(0, 50);
  if (members.length > 0) {
    return members.map((m) => ({
      lead_id: m.id,
      destination: cast.ch === 'email' ? m.email || '' : m.phone || '',
    }));
  }
  return [
    { lead_id: 'L101', destination: cast.ch === 'email' ? 'hs1@example.com' : '0900000101' },
    { lead_id: 'L102', destination: cast.ch === 'email' ? 'hs2@example.com' : '0900000102' },
    { lead_id: 'L103', destination: '' },
  ];
}

export function BroadcastsPage({
  casts = [],
  camps = [],
  audiences = [],
  contents = [],
  role = 'lead',
  onOpenBroadcastModal,
  onSendCastNow,
  onUpdateCast,
  onDeleteCast,
  onEditCast,
  onOpenAudience,
  onNotice,
}: {
  casts?: CastItem[];
  camps?: CampaignItem[];
  audiences?: AudienceItem[];
  contents?: ContentItem[];
  role?: 'lead' | 'staff';
  onOpenBroadcastModal?: () => void;
  onSendCastNow?: (
    id: string,
    stats?: { sentCount?: number; failedCount?: number; openCount?: number; replyCount?: number },
  ) => void;
  onUpdateCast?: (id: string, patch: Partial<CastItem>) => void;
  onDeleteCast?: (id: string) => void;
  onEditCast?: (cast: CastItem) => void;
  onOpenAudience?: (audId: string) => void;
  onNotice: (msg: string) => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedCastId, setSelectedCastId] = useState<string | null>(null);
  const [testCast, setTestCast] = useState<CastItem | null>(null);
  const [sendConfirmCast, setSendConfirmCast] = useState<CastItem | null>(null);

  const campName = (id: string) => camps.find((c) => c.id === id)?.name || id;
  const audName = (id: string) => audiences.find((a) => a.id === id)?.name || id;

  const selectedCast = selectedCastId ? casts.find((c) => c.id === selectedCastId) || null : null;
  if (selectedCast) {
    return (
      <CastDetailView
        cast={selectedCast}
        camp={camps.find((c) => c.id === selectedCast.campId)}
        audience={audiences.find((a) => a.id === selectedCast.audId)}
        contents={contents}
        role={role}
        backLabel="Thông báo gửi tệp"
        onBack={() => setSelectedCastId(null)}
        onOpenAudience={onOpenAudience}
        onSendCastNow={onSendCastNow}
        onUpdateCast={onUpdateCast}
        onDeleteCast={onDeleteCast}
        onEditCast={onEditCast}
        onToast={onNotice}
      />
    );
  }

  const totalSent = casts.reduce((s, c) => s + (c.sentCount || 0), 0);
  const totalOpen = casts.reduce((s, c) => s + (c.openCount || 0), 0);
  const totalReply = casts.reduce((s, c) => s + (c.replyCount || 0), 0);

  const handleSend = async (c: CastItem) => {
    if (!c.remoteBroadcastId) {
      onSendCastNow?.(c.id);
      onNotice(`Đã gửi “${c.name}” tới tệp “${audName(c.audId)}”`);
      return;
    }
    setBusyId(c.id);
    try {
      const recipients = buildRecipients(c, audiences);
      const res = await campaignSocialApi.sendBroadcast(c.remoteBroadcastId, recipients);
      onSendCastNow?.(c.id, {
        sentCount: res.sent,
        failedCount: res.failed,
        openCount: Math.round(res.sent * 0.35),
        replyCount: Math.round(res.sent * 0.05),
      });
      onNotice(
        `Đã gửi “${c.name}” qua Social Publishing Service: ${res.sent} thành công, ${res.failed} lỗi.`,
      );
    } catch {
      onSendCastNow?.(c.id);
      onNotice(`Đã gửi “${c.name}” (chế độ local) tới tệp “${audName(c.audId)}”`);
    } finally {
      setBusyId(null);
    }
  };

  const handleResendFailed = async (c: CastItem) => {
    if (!c.remoteBroadcastId) return;
    setBusyId(c.id);
    try {
      const res = await campaignSocialApi.resendFailedBroadcast(c.remoteBroadcastId);
      onUpdateCast?.(c.id, {
        sentCount: (c.sentCount || 0) + res.retried_success,
        failedCount: res.still_failed,
      });
      onNotice(
        `Gửi lại tin lỗi: ${res.retried_success} thành công, ${res.still_failed} vẫn lỗi.`,
      );
    } catch (err) {
      onNotice(`Lỗi gửi lại tin lỗi: ${(err as Error).message}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="head">
        <div>
          <h1>Thông báo gửi tệp</h1>
          <p>Soạn, duyệt và theo dõi chiến dịch Email MKT, Zalo OA Broadcast và SMS.</p>
        </div>
        <button
          type="button"
          className="btn p"
          onClick={() => onOpenBroadcastModal?.()}
        >
          <Icon name="plus" size={14} /> Soạn thông báo
        </button>
      </div>

      <div className="met four" style={{ marginBottom: 16 }}>
        <div>
          Tổng thông báo
          <b>{casts.length}</b>
        </div>
        <div>
          Đã gửi
          <b>{totalSent.toLocaleString('vi-VN')}</b>
        </div>
        <div>
          Đã đọc / mở
          <b>{totalOpen.toLocaleString('vi-VN')}</b>
        </div>
        <div>
          Đã phản hồi
          <b>{totalReply.toLocaleString('vi-VN')}</b>
        </div>
      </div>

      <section className="panel tw">
        <table>
          <thead>
            <tr>
              <th className="n">STT</th>
              <th>Thông báo</th>
              <th>Kênh</th>
              <th>Chiến dịch</th>
              <th>Tệp nhận</th>
              <th>Thời gian</th>
              <th>Trạng thái</th>
              <th className="n">Đã gửi</th>
              <th className="n">Gửi lỗi</th>
              <th className="n">Đã đọc</th>
              <th className="n">Phản hồi</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {casts.length === 0 ? (
              <tr>
                <td colSpan={12} className="mute" style={{ padding: 20 }}>
                  Chưa có thông báo. Bấm “Soạn thông báo” để bắt đầu.
                </td>
              </tr>
            ) : (
              casts.map((c, idx) => (
                <tr key={c.id}>
                  <td className="n">{idx + 1}</td>
                  <td>
                    <button
                      type="button"
                      className="link"
                      onClick={() => setSelectedCastId(c.id)}
                    >
                      {c.name}
                    </button>
                  </td>
                  <td>
                    <span className="tag">{CH_LABEL[c.ch]}</span>
                  </td>
                  <td className="sm">{campName(c.campId)}</td>
                  <td className="sm">{audName(c.audId)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(c.at)}</td>
                  <td>
                    <span
                      className={`tag ${
                        c.st === 'sent' ? 'good' : c.st === 'scheduled' ? 'v' : 'warn'
                      }`}
                    >
                      {c.st === 'sent'
                        ? 'Đã gửi'
                        : c.st === 'scheduled'
                          ? 'Đã lên lịch'
                          : 'Chờ duyệt'}
                    </span>
                  </td>
                  <td className="n">
                    {c.sentCount != null ? c.sentCount.toLocaleString('vi-VN') : '–'}
                  </td>
                  <td className="n">
                    {c.failedCount ? (
                      <b className="erx">{c.failedCount.toLocaleString('vi-VN')}</b>
                    ) : c.st === 'sent' ? (
                      0
                    ) : (
                      '–'
                    )}
                  </td>
                  <td className="n">
                    {c.openCount != null ? c.openCount.toLocaleString('vi-VN') : '–'}
                  </td>
                  <td className="n">
                    {c.replyCount != null ? c.replyCount.toLocaleString('vi-VN') : '–'}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                      {c.st !== 'sent' && (
                        <button
                          type="button"
                          className="btn s"
                          disabled={busyId === c.id}
                          onClick={() => setTestCast(c)}
                        >
                          Gửi thử
                        </button>
                      )}
                      {c.st !== 'sent' && onSendCastNow && (
                        <button
                          type="button"
                          className="btn s p"
                          disabled={busyId === c.id}
                          onClick={() => setSendConfirmCast(c)}
                        >
                          Gửi ngay
                        </button>
                      )}
                      {c.remoteBroadcastId && (c.failedCount || 0) > 0 && (
                        <button
                          type="button"
                          className="btn s"
                          disabled={busyId === c.id}
                          onClick={() => void handleResendFailed(c)}
                        >
                          Gửi lại lỗi
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {testCast && (
        <CastTestModal
          cast={testCast}
          contents={contents}
          onClose={() => setTestCast(null)}
          onToast={onNotice}
        />
      )}

      {sendConfirmCast && (
        <CastSendConfirmModal
          cast={sendConfirmCast}
          audience={audiences.find((a) => a.id === sendConfirmCast.audId)}
          onClose={() => setSendConfirmCast(null)}
          onConfirmSend={() => handleSend(sendConfirmCast)}
        />
      )}
    </>
  );
}
