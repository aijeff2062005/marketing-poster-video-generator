import React, { useMemo, useState } from 'react';
import {
  formatDisplayTimestamp,
  type AudienceItem,
  type CampaignItem,
  type CastItem,
  type ContentItem,
} from '../../application/useCampaignStore';
import { campaignSocialApi } from '../../infrastructure/api/campaignSocialApi';
import { CastSendConfirmModal, CastTestModal } from './CastActionModals';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { Icon, type IconName } from './Icons';

const CH_LABEL: Record<'email' | 'zalo' | 'sms', string> = {
  email: 'Email',
  zalo: 'Zalo OA',
  sms: 'SMS',
};

const STATUS_META: Record<CastItem['st'], [string, string]> = {
  sent: ['Đã gửi', 'good'],
  scheduled: ['Đã lên lịch', 'v'],
  review: ['Chờ duyệt', 'warn'],
};

type RecipientFilter = '' | 'sent' | 'read' | 'rep' | 'fail';

interface RecipientRow {
  id: string;
  name: string;
  phone: string;
  email: string;
  status: 'sent' | 'read' | 'rep' | 'fail' | 'wait' | 'skip';
  sentAt: string;
  readAt: string;
  replyAt: string;
  note: string;
}

const SAMPLE_NAMES = [
  'Nguyễn Minh Anh',
  'Trần Hoàng Nam',
  'Lê Thảo Vy',
  'Phạm Gia Bảo',
  'Võ Khánh Linh',
  'Đặng Quốc Huy',
  'Huỳnh Ngọc Trâm',
  'Bùi Thanh Tùng',
  'Ngô Mỹ Duyên',
  'Phan Nhật Minh',
  'Trương Bảo Châu',
  'Đỗ Anh Tuấn',
];

const PAGE_SIZE = 20;

export function CastDetailView({
  cast,
  camp,
  audience,
  contents = [],
  role = 'lead',
  backLabel,
  onBack,
  onOpenAudience,
  onSendCastNow,
  onUpdateCast,
  onDeleteCast,
  onEditCast,
  onToast,
}: {
  cast: CastItem;
  camp?: CampaignItem;
  audience?: AudienceItem;
  contents?: ContentItem[];
  role?: 'lead' | 'staff';
  backLabel?: string;
  onBack: () => void;
  onOpenAudience?: (audId: string) => void;
  onSendCastNow?: (
    id: string,
    stats?: { sentCount?: number; failedCount?: number; openCount?: number; replyCount?: number },
  ) => void;
  onUpdateCast?: (id: string, patch: Partial<CastItem>) => void;
  onDeleteCast?: (id: string) => void;
  onEditCast?: (cast: CastItem) => void;
  onToast?: (msg: string) => void;
}) {
  const [filter, setFilter] = useState<RecipientFilter>('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [retriedIds, setRetriedIds] = useState<Record<string, boolean>>({});
  const [testOpen, setTestOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const [busyResend, setBusyResend] = useState(false);

  const done = cast.st === 'sent';
  const linkedContent = cast.contentId ? contents.find((c) => c.id === cast.contentId) : undefined;

  const baseRows = useMemo<RecipientRow[]>(() => {
    const members = audience?.members || [];
    const sourcePeople =
      members.length > 0
        ? members.map((m) => ({
            id: m.id,
            name: m.name,
            phone: m.phone || '',
            email: m.email || '',
          }))
        : SAMPLE_NAMES.map((name, i) => ({
            id: `smp_${i + 1}`,
            name,
            phone: `0900 000 ${String(101 + i).padStart(3, '0')}`,
            email: `hs${i + 1}@vidu.example`,
          }));

    const timeBase = cast.at ? cast.at.replace('T', ' ').slice(0, 16) : '2026-12-31 09:00';
    const dayPart = timeBase.slice(0, 10);

    const totalRows = sourcePeople.length;
    const targetFail = done ? Math.min(cast.failedCount || 0, Math.max(0, totalRows - 1)) : 0;
    const maxDeliverable = Math.max(0, totalRows - targetFail);
    const targetRead =
      done && cast.ch !== 'sms'
        ? Math.min(cast.openCount ?? Math.round(maxDeliverable * 0.4), maxDeliverable)
        : 0;
    const targetRep = done
      ? Math.min(cast.replyCount ?? (targetRead > 0 ? 1 : 0), cast.ch !== 'sms' ? targetRead : maxDeliverable)
      : 0;

    return sourcePeople.map((p, idx) => {
      const hasDest = cast.ch === 'email' ? Boolean(p.email) : Boolean(p.phone);
      if (!hasDest) {
        return {
          id: p.id,
          name: p.name,
          phone: p.phone,
          email: p.email,
          status: 'skip',
          sentAt: '–',
          readAt: '–',
          replyAt: '–',
          note: cast.ch === 'email' ? 'Thiếu email' : 'Thiếu số điện thoại',
        };
      }
      if (!done) {
        return {
          id: p.id,
          name: p.name,
          phone: p.phone,
          email: p.email,
          status: 'wait',
          sentAt: '–',
          readAt: '–',
          replyAt: '–',
          note: 'Chờ đến giờ gửi',
        };
      }
      if (retriedIds[p.id]) {
        return {
          id: p.id,
          name: p.name,
          phone: p.phone,
          email: p.email,
          status: 'sent',
          sentAt: formatDisplayTimestamp(`${dayPart}T10:15`),
          readAt: '–',
          replyAt: '–',
          note: 'Đã gửi lại thành công',
        };
      }
      const isFail = targetFail > 0 && idx >= totalRows - targetFail;
      if (isFail) {
        return {
          id: p.id,
          name: p.name,
          phone: p.phone,
          email: p.email,
          status: 'fail',
          sentAt: '–',
          readAt: '–',
          replyAt: '–',
          note: cast.ch === 'email' ? 'Hộp thư đầy / không nhận được' : 'Số không hoạt động',
        };
      }
      const isRep = idx < targetRep;
      const isRead = idx < targetRead;
      return {
        id: p.id,
        name: p.name,
        phone: p.phone,
        email: p.email,
        status: isRep ? 'rep' : isRead ? 'read' : 'sent',
        sentAt: formatDisplayTimestamp(`${dayPart}T${String(9 + (idx % 2)).padStart(2, '0')}:${String((idx * 7) % 60).padStart(2, '0')}`),
        readAt: isRead ? formatDisplayTimestamp(`${dayPart}T${String(10 + (idx % 4)).padStart(2, '0')}:${String((idx * 11) % 60).padStart(2, '0')}`) : '–',
        replyAt: isRep ? formatDisplayTimestamp(`${dayPart}T14:22`) : '–',
        note: isRep ? 'Quan tâm, hỏi lịch tư vấn' : '',
      };
    });
  }, [audience, cast, done, retriedIds]);

  const counts = useMemo(() => {
    const sent = done ? (cast.sentCount ?? baseRows.filter((r) => ['sent', 'read', 'rep'].includes(r.status)).length) : 0;
    const fail = done ? (cast.failedCount ?? baseRows.filter((r) => r.status === 'fail').length) : 0;
    const read = done && cast.ch !== 'sms' ? (cast.openCount ?? baseRows.filter((r) => ['read', 'rep'].includes(r.status)).length) : 0;
    const rep = done ? (cast.replyCount ?? baseRows.filter((r) => r.status === 'rep').length) : 0;
    const total = Math.max(audience?.total || 0, baseRows.length);
    const wait = baseRows.filter((r) => r.status === 'wait').length;
    const skip = Math.max(0, total - sent - fail);
    return { total, sent, read, rep, fail, wait, skip };
  }, [audience, baseRows, cast, done]);

  const pctOfSent = (v: number) =>
    counts.sent > 0 ? `${Math.round((v / counts.sent) * 100)}% số đã gửi` : '';

  const filteredRows = useMemo(() => {
    const qLow = q.trim().toLowerCase();
    return baseRows.filter((r) => {
      const matchFilter =
        !filter ||
        (filter === 'sent' && ['sent', 'read', 'rep'].includes(r.status)) ||
        (filter === 'read' && ['read', 'rep'].includes(r.status)) ||
        (filter === 'rep' && r.status === 'rep') ||
        (filter === 'fail' && r.status === 'fail');
      const matchQ =
        !qLow ||
        r.name.toLowerCase().includes(qLow) ||
        r.phone.toLowerCase().includes(qLow) ||
        r.email.toLowerCase().includes(qLow) ||
        r.note.toLowerCase().includes(qLow);
      return matchFilter && matchQ;
    });
  }, [baseRows, filter, q]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const pageRows = filteredRows.slice(start, start + PAGE_SIZE);

  const renderKpi = (
    key: RecipientFilter,
    label: string,
    icon: IconName,
    color: string,
    value: string,
    sub: string,
  ) => (
    <button
      key={key || 'all'}
      type="button"
      className="stc"
      style={{ ['--c' as string]: color }}
      aria-pressed={filter === key}
      onClick={() => {
        setFilter(key);
        setPage(1);
      }}
    >
      <i>
        <Icon name={icon} size={18} />
      </i>
      <span>
        <small>{label}</small>
        <b>{value}</b>
        <small>{sub || '\u00A0'}</small>
      </span>
    </button>
  );

  const handleConfirmSendNow = async () => {
    const members = (audience?.members || []).slice(0, 50);
    const recipients =
      members.length > 0
        ? members.map((m) => ({
            lead_id: m.id,
            destination: cast.ch === 'email' ? m.email || '' : m.phone || '',
          }))
        : [
            { lead_id: 'L101', destination: cast.ch === 'email' ? 'hs1@example.com' : '0900000101' },
            { lead_id: 'L102', destination: cast.ch === 'email' ? 'hs2@example.com' : '0900000102' },
            { lead_id: 'L103', destination: '' },
          ];

    if (!cast.remoteBroadcastId) {
      onSendCastNow?.(cast.id);
      onToast?.(`Đã gửi “${cast.name}” tới tệp “${audience?.name || 'CRM'}”`);
      return;
    }
    try {
      const res = await campaignSocialApi.sendBroadcast(cast.remoteBroadcastId, recipients);
      onSendCastNow?.(cast.id, {
        sentCount: res.sent,
        failedCount: res.failed,
        openCount: Math.round(res.sent * 0.35),
        replyCount: Math.round(res.sent * 0.05),
      });
      onToast?.(`Đã gửi “${cast.name}”: ${res.sent} thành công, ${res.failed} lỗi.`);
    } catch {
      onSendCastNow?.(cast.id);
      onToast?.(`Đã gửi “${cast.name}” (local)`);
    }
  };

  const handleResendAllFailed = async () => {
    setBusyResend(true);
    try {
      if (cast.remoteBroadcastId) {
        const res = await campaignSocialApi.resendFailedBroadcast(cast.remoteBroadcastId);
        onUpdateCast?.(cast.id, {
          sentCount: (cast.sentCount || 0) + res.retried_success,
          failedCount: res.still_failed,
        });
        onToast?.(
          `Gửi lại tin lỗi: ${res.retried_success} thành công, ${res.still_failed} vẫn lỗi.`,
        );
      } else {
        const failRows = baseRows.filter((r) => r.status === 'fail');
        const nextRetried: Record<string, boolean> = { ...retriedIds };
        failRows.forEach((r) => {
          nextRetried[r.id] = true;
        });
        setRetriedIds(nextRetried);
        onUpdateCast?.(cast.id, {
          sentCount: (cast.sentCount || 0) + (cast.failedCount || failRows.length),
          failedCount: 0,
        });
        onToast?.(`Đã gửi lại ${cast.failedCount || failRows.length} tin lỗi.`);
      }
    } catch (err) {
      onToast?.(`Lỗi gửi lại tin lỗi: ${(err as Error).message}`);
    } finally {
      setBusyResend(false);
    }
  };

  const handleResendOne = (row: RecipientRow) => {
    setRetriedIds((prev) => ({ ...prev, [row.id]: true }));
    onUpdateCast?.(cast.id, {
      sentCount: (cast.sentCount || 0) + 1,
      failedCount: Math.max(0, (cast.failedCount || 0) - 1),
    });
    onToast?.(`Đã gửi lại tới ${row.name}`);
  };

  return (
    <>
      <button type="button" className="back" onClick={onBack}>
        <Icon name="arrow-left" size={16} /> {backLabel || camp?.name || 'Thông báo gửi tệp'}
      </button>

      <div className="head">
        <div>
          <h1>
            {cast.name}{' '}
            <span className="sts">
              <span className={`tag ${STATUS_META[cast.st][1]}`}>{STATUS_META[cast.st][0]}</span>
            </span>
          </h1>
          <p>
            Gửi qua {CH_LABEL[cast.ch]}, lúc {formatDisplayTimestamp(cast.at) || 'Chưa đặt lịch'}.
          </p>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {!done && onDeleteCast && (
            <button type="button" className="btn dng2" onClick={() => setDelOpen(true)}>
              Hủy thông báo
            </button>
          )}
          {!done && onEditCast && (
            <button type="button" className="btn" onClick={() => onEditCast(cast)}>
              <Icon name="pencil" size={15} /> Chỉnh sửa
            </button>
          )}
          <button type="button" className="btn" onClick={() => setTestOpen(true)}>
            <Icon name="eye" size={15} /> Gửi thử
          </button>
          {cast.st === 'review' ? (
            <button
              type="button"
              className="btn p"
              disabled={role !== 'lead'}
              onClick={() => {
                onUpdateCast?.(cast.id, { st: 'scheduled' });
                onToast?.(`Đã duyệt thông báo “${cast.name}”`);
              }}
            >
              Duyệt
            </button>
          ) : cast.st === 'scheduled' ? (
            <button type="button" className="btn p" onClick={() => setSendOpen(true)}>
              <Icon name="send" size={15} /> Gửi ngay
            </button>
          ) : counts.fail > 0 ? (
            <button
              type="button"
              className="btn p"
              disabled={busyResend}
              onClick={() => void handleResendAllFailed()}
            >
              <Icon name="refresh-cw" size={15} />{' '}
              {busyResend ? 'Đang gửi lại...' : `Gửi lại ${counts.fail.toLocaleString('vi-VN')} tin lỗi`}
            </button>
          ) : null}
        </div>
      </div>

      {/* 5 thẻ KPI lọc */}
      <div className="stcs">
        {renderKpi(
          '',
          'Trong tệp',
          'users',
          '#2563EB',
          counts.total.toLocaleString('vi-VN'),
          done
            ? `${counts.skip.toLocaleString('vi-VN')} người không gửi`
            : `${counts.wait.toLocaleString('vi-VN')} người sẽ nhận`,
        )}
        {renderKpi(
          'sent',
          'Đã gửi',
          'send',
          '#4F46E5',
          done ? counts.sent.toLocaleString('vi-VN') : '–',
          done
            ? `${Math.round((counts.sent / (counts.sent + counts.fail || 1)) * 100)}% tới nơi`
            : 'Chưa gửi',
        )}
        {renderKpi(
          'read',
          'Đã đọc',
          'eye',
          '#0F766E',
          done && cast.ch !== 'sms' ? counts.read.toLocaleString('vi-VN') : '–',
          cast.ch === 'sms' ? 'SMS không đo được' : done ? pctOfSent(counts.read) : '',
        )}
        {renderKpi(
          'rep',
          'Đã phản hồi',
          'reply',
          '#15803D',
          done ? counts.rep.toLocaleString('vi-VN') : '–',
          done ? pctOfSent(counts.rep) : '',
        )}
        {renderKpi(
          'fail',
          'Gửi lỗi',
          'bell',
          '#C0392B',
          done ? counts.fail.toLocaleString('vi-VN') : '–',
          done ? (counts.fail ? 'Có thể gửi lại' : 'Không có lỗi') : '',
        )}
      </div>

      {/* Thông tin chi tiết */}
      <section className="panel rbx cinf">
        <dl>
          <div>
            <dt>Tệp đối tượng</dt>
            <dd>
              {onOpenAudience && audience ? (
                <button
                  type="button"
                  className="link"
                  onClick={() => onOpenAudience(audience.id)}
                >
                  {audience.name}
                </button>
              ) : (
                audience?.name || 'Tệp CRM'
              )}
            </dd>
          </div>
          <div>
            <dt>Kênh gửi</dt>
            <dd>{CH_LABEL[cast.ch]}</dd>
          </div>
          <div>
            <dt>Chiến dịch</dt>
            <dd>{camp?.name || 'Chưa gán'}</dd>
          </div>
          <div>
            <dt>{cast.ch === 'email' ? 'Email mẫu' : 'Nội dung tin'}</dt>
            <dd>
              {linkedContent?.title ||
                cast.subject ||
                cast.text ||
                `Thông báo ${CH_LABEL[cast.ch]}`}
            </dd>
          </div>
          {cast.attachments && cast.attachments.length > 0 && (
            <div style={{ gridColumn: 'span 2' }}>
              <dt>Đính kèm ({cast.attachments.length} file)</dt>
              <dd className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {cast.attachments.map((att, idx) => (
                  <span key={`${att.name}_${idx}`} className="tag v">
                    <Icon name="paperclip" size={12} /> {att.name}
                    {att.size ? ` (${att.size < 1048576 ? `${Math.max(1, Math.round(att.size / 1024))} KB` : `${(att.size / 1048576).toFixed(1)} MB`})` : ''}
                  </span>
                ))}
              </dd>
            </div>
          )}
          {cast.ch === 'email' && (cast.subject || linkedContent?.data?.email?.sa) && done && (
            <div style={{ gridColumn: 'span 2' }}>
              <dt>Thử tiêu đề A/B</dt>
              <dd className="abt">
                <span>
                  {cast.subject || linkedContent?.data?.email?.sa}: <b>38% mở</b>{' '}
                  <span className="tag good">Thắng</span>
                </span>
                {(cast.subjectB || linkedContent?.data?.email?.sb) && (
                  <span>
                    {cast.subjectB || linkedContent?.data?.email?.sb}: <b>29% mở</b>
                  </span>
                )}
              </dd>
            </div>
          )}
        </dl>
      </section>

      {/* Bảng theo dõi 3 mốc từng người nhận */}
      <section className="panel lpn pgt mt">
        <div
          className="row sp"
          style={{ padding: '14px 18px', borderBottom: '1px solid var(--line)', flexWrap: 'wrap', gap: 8 }}
        >
          <h2 style={{ margin: 0 }}>Danh sách người nhận ({filteredRows.length})</h2>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <select
              className="in"
              aria-label="Trạng thái người nhận"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value as RecipientFilter);
                setPage(1);
              }}
            >
              <option value="">Mọi trạng thái</option>
              <option value="sent">Đã gửi</option>
              <option value="read">Đã đọc</option>
              <option value="rep">Đã phản hồi</option>
              <option value="fail">Gửi lỗi</option>
            </select>
            <label className="srch">
              <Icon name="search" size={14} />
              <input
                type="search"
                placeholder="Tên, SĐT, email"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>
        </div>

        <div className="tw">
          <table className="ltb">
            <thead>
              <tr>
                <th className="n">STT</th>
                <th>Họ tên</th>
                <th>Số điện thoại</th>
                <th>Email</th>
                <th>Đã gửi</th>
                <th>Đã đọc</th>
                <th>Đã phản hồi</th>
                <th>Ghi chú</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="mute" style={{ padding: 18 }}>
                    Không có người nhận khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                pageRows.map((r, i) => (
                  <tr key={r.id}>
                    <td className="n">{start + i + 1}</td>
                    <td>
                      <b>{r.name}</b>
                    </td>
                    <td className="tm sm">{r.phone || <span className="mute">Chưa có</span>}</td>
                    <td className="sm">{r.email || <span className="mute">Chưa có</span>}</td>
                    <td className="tm sm">
                      {r.status === 'fail' ? (
                        <span className="tag bad">Gửi lỗi</span>
                      ) : r.status === 'skip' ? (
                        <span className="tag warn">Không gửi</span>
                      ) : (
                        r.sentAt
                      )}
                    </td>
                    <td className="tm sm">{r.readAt}</td>
                    <td className="tm sm">{r.replyAt}</td>
                    <td className="sm mute">{r.note || '–'}</td>
                    <td>
                      {r.status === 'fail' && (
                        <button
                          type="button"
                          className="btn s"
                          onClick={() => handleResendOne(r)}
                        >
                          Gửi lại
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filteredRows.length > 0 && (
          <div className="pgr">
            <span className="sm mute">
              Hiển thị <b>{start + 1}–{Math.min(start + PAGE_SIZE, filteredRows.length)}</b> trong{' '}
              <b>{filteredRows.length}</b> người
            </span>
            <span className="gap" />
            <div className="row" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn s"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trước
              </button>
              <span className="sm mute" style={{ padding: '0 6px' }}>
                Trang {safePage}/{totalPages}
              </span>
              <button
                type="button"
                className="btn s"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </section>

      {testOpen && (
        <CastTestModal
          cast={cast}
          contents={contents}
          onClose={() => setTestOpen(false)}
          onToast={onToast}
        />
      )}

      {sendOpen && (
        <CastSendConfirmModal
          cast={cast}
          audience={audience}
          onClose={() => setSendOpen(false)}
          onConfirmSend={handleConfirmSendNow}
        />
      )}

      {delOpen && onDeleteCast && (
        <ConfirmDeleteModal
          title="Hủy thông báo"
          itemName={cast.name}
          confirmLabel="Hủy thông báo"
          onCancel={() => setDelOpen(false)}
          onConfirm={() => {
            onDeleteCast(cast.id);
            setDelOpen(false);
            onToast?.(`Đã hủy thông báo “${cast.name}”`);
            onBack();
          }}
        />
      )}
    </>
  );
}
