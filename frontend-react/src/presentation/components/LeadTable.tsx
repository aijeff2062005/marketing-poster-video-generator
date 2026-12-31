import React from 'react';
import {
  formatDisplayTimestamp,
  type CampaignItem,
  type LeadItem,
} from '../../application/useCampaignStore';
import { PLATFORM_LABELS } from '../../domain/models';
import type { SentimentKey } from '../../domain/sentimentHelpers';
import { Icon } from './Icons';

const SN_META: Record<SentimentKey, { label: string; icon: 'smile' | 'meh' | 'frown' }> = {
  pos: { label: 'Tích cực', icon: 'smile' },
  neu: { label: 'Trung tính', icon: 'meh' },
  neg: { label: 'Tiêu cực', icon: 'frown' },
};

const SCT_TOOLTIP =
  'Tài khoản mà lead dùng để bình luận hoặc nhắn tin trên bài đăng, quảng cáo ở cột Đến từ.\n\nLead chỉ bấm link rồi điền form thì mạng xã hội không cho biết tài khoản.';

function formatLeadTimeParts(ts?: string): { date: string; time: string } {
  if (!ts) return { date: '–', time: '' };
  const formatted = formatDisplayTimestamp(ts);
  const [date = '–', time = ''] = formatted.split(' ');
  return { date, time: time.slice(0, 5) };
}

function renderEmailBreak(email?: string) {
  if (!email) return <span className="mute">Chưa có</span>;
  const idx = email.indexOf('@');
  if (idx < 0) return email;
  return (
    <>
      {email.slice(0, idx)}
      <wbr />
      {email.slice(idx)}
    </>
  );
}

export function LeadTable({
  leads,
  camps = [],
  emptyText = 'Không có lead khớp bộ lọc.',
}: {
  leads: LeadItem[];
  camps?: CampaignItem[];
  emptyText?: string;
}) {
  const campNameOf = (id: string) => camps.find((c) => c.id === id)?.name || 'Chưa gán';

  const findDuplicateOf = (l: LeadItem): LeadItem | undefined => {
    const phone = l.phone.replace(/\D/g, '');
    if (!phone) return undefined;
    return leads.find((x) => x.id !== l.id && x.phone.replace(/\D/g, '') === phone);
  };

  const whyNotCrm = (l: LeadItem): string => {
    if (!l.phone.trim()) return 'Thiếu số điện thoại';
    if (l.consent === false) return 'Chưa có đồng ý';
    if (findDuplicateOf(l)) return 'Trùng số điện thoại';
    return '';
  };

  return (
    <div className="tw">
      <table className="ltb ltl ldt">
        <thead>
          <tr>
            <th className="n">STT</th>
            <th>Lead</th>
            <th>Số điện thoại</th>
            <th>Email</th>
            <th>
              Tài khoản social{' '}
              <span className="inf gdu-tip" role="img" data-tip={SCT_TOOLTIP} aria-label={SCT_TOOLTIP}>
                <Icon name="info" size={14} />
              </span>
            </th>
            <th>Phản hồi của lead</th>
            <th>Nguồn</th>
            <th>Đến từ</th>
            <th>Ngành quan tâm</th>
            <th>Thời gian</th>
            <th>Smart CRM</th>
          </tr>
        </thead>
        <tbody>
          {leads.length === 0 ? (
            <tr>
              <td colSpan={11} className="mute">
                {emptyText}
              </td>
            </tr>
          ) : (
            leads.map((l, i) => {
              const firstFb = l.fb?.[0];
              const reason = whyNotCrm(l);
              const { date, time } = formatLeadTimeParts(l.at);
              const fromCh = l.fromCh || 'email';
              const fromTitle = l.fromTitle || campNameOf(l.campId);
              return (
                <tr key={l.id}>
                  <td className="n">{i + 1}</td>
                  <td>
                    <b>{l.name}</b>
                  </td>
                  <td className="tm">{l.phone || <span className="mute">Chưa có</span>}</td>
                  <td className="eml">{renderEmailBreak(l.email)}</td>
                  <td>
                    {l.soc && l.soc.length > 0 ? (
                      <div className="scs">
                        {l.soc.slice(0, 2).map((s, idx) => (
                          <span key={idx} title={PLATFORM_LABELS[s.ch]}>
                            <span className={`ch c-${s.ch}`} />
                            <span>
                              {s.n}
                              <small>{s.by}</small>
                            </span>
                          </span>
                        ))}
                        {l.soc.length > 2 && <span className="sm mute">+{l.soc.length - 2}</span>}
                      </div>
                    ) : (
                      <span className="mute">Chưa có</span>
                    )}
                  </td>
                  <td>
                    {firstFb ? (
                      <div className="fbc">
                        <span className={`sn ${firstFb.s}`}>
                          <Icon name={SN_META[firstFb.s].icon} size={14} />
                          {SN_META[firstFb.s].label}
                        </span>
                        {(l.fb?.length || 0) > 1 && <small>{l.fb?.length} phản hồi</small>}
                        <span>{firstFb.t}</span>
                      </div>
                    ) : (
                      <span className="mute">Chưa có</span>
                    )}
                  </td>
                  <td>{l.src}</td>
                  <td>
                    <span className="srcb">
                      {fromCh === 'qr' ? (
                        <span className="ch c-email">
                          <Icon name="qr-code" size={14} />
                        </span>
                      ) : fromCh === 'gg' ? (
                        <span className="ch c-gg">
                          <Icon name="search" size={14} />
                        </span>
                      ) : fromCh === 'email' ? (
                        <span className="ch c-email">
                          <Icon name="users" size={14} />
                        </span>
                      ) : (
                        <span className={`ch c-${fromCh}`} />
                      )}
                      <span>{fromTitle}</span>
                    </span>
                  </td>
                  <td>{l.prog}</td>
                  <td className="tm">
                    {date}
                    <br />
                    {time}
                  </td>
                  <td>
                    {l.crm ? (
                      <>
                        <span className="tag good">Đã chuyển</span>
                        <div className="sm mute" style={{ marginTop: 4 }}>
                          {l.stage}
                        </div>
                      </>
                    ) : (
                      <span className="tag bad">{reason || 'Đang chờ'}</span>
                    )}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
