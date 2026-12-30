import React, { useState } from 'react';
import { campaignSocialApi } from '../../infrastructure/api/campaignSocialApi';

export function BroadcastsPage({ onNotice }: { onNotice: (msg: string) => void }) {
  const [channel, setChannel] = useState<'email' | 'zalo' | 'sms'>('email');
  const [name, setName] = useState('Mời tham dự Open Day 2027');
  const [subjectA, setSubjectA] = useState('{{ten}} ơi, trường giữ chỗ Open Day cho em');
  const [subjectB, setSubjectB] = useState('Một ngày làm sinh viên GDU — 17/01/2027');
  const [body, setBody] = useState('Chào {{ten}}, mời em tham dự Open Day tại Đại học Gia Định.');
  const [testTo, setTestTo] = useState('tuyensinh@gdu.edu.vn');
  const [lastId, setLastId] = useState<string>('');

  const handleCreateAndTest = async () => {
    try {
      const bc = await campaignSocialApi.createBroadcast({
        campaign_id: 'c1',
        channel,
        name,
        subject_a: channel === 'email' ? subjectA : undefined,
        subject_b: channel === 'email' ? subjectB : undefined,
        body,
      });
      setLastId(bc.id);
      const list = testTo.split(',').map((x) => x.trim()).filter(Boolean);
      const res = await campaignSocialApi.testBroadcast(bc.id, list);
      onNotice(`Đã gửi thử (${channel.toUpperCase()}) tới: ${res.test_sent_to.join(', ')}`);
    } catch (err) {
      onNotice(`Lỗi gửi thử: ${(err as Error).message}`);
    }
  };

  const handleSendSample = async () => {
    if (!lastId) return onNotice('Hãy tạo/gửi thử chiến dịch trước.');
    try {
      const res = await campaignSocialApi.sendBroadcast(lastId, [
        { lead_id: 'L101', destination: 'hs1@example.com' },
        { lead_id: 'L102', destination: 'hs2@example.com' },
        { lead_id: 'L103', destination: '' },
      ]);
      onNotice(`Đã gửi xong: ${res.sent} thành công, ${res.failed} lỗi.`);
    } catch (err) {
      onNotice(`Lỗi gửi: ${(err as Error).message}`);
    }
  };

  const handleResendFailed = async () => {
    if (!lastId) return;
    const res = await campaignSocialApi.resendFailedBroadcast(lastId);
    onNotice(`Gửi lại tin lỗi: ${res.retried_success} thành công, ${res.still_failed} vẫn lỗi.`);
  };

  return (
    <section className="form-card">
      <h1 style={{ marginTop: 0, fontSize: 20 }}>Direct Marketing (Email MKT / Zalo Broadcast / SMS)</h1>
      <label className="field">
        <div>Kênh gửi</div>
        <select value={channel} onChange={(e) => setChannel(e.target.value as 'email' | 'zalo' | 'sms')}>
          <option value="email">Email MKT (có A/B tiêu đề)</option>
          <option value="zalo">Zalo OA Broadcast</option>
          <option value="sms">SMS Brandname</option>
        </select>
      </label>
      <label className="field">
        <div>Tên thông báo</div>
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {channel === 'email' && (
        <>
          <label className="field">
            <div>Tiêu đề A</div>
            <input value={subjectA} onChange={(e) => setSubjectA(e.target.value)} />
          </label>
          <label className="field">
            <div>Tiêu đề B (A/B Testing)</div>
            <input value={subjectB} onChange={(e) => setSubjectB(e.target.value)} />
          </label>
        </>
      )}
      <label className="field">
        <div>Nội dung</div>
        <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      <label className="field">
        <div>Gửi thử (tối đa 5 email/SĐT, cách nhau bằng dấu phẩy)</div>
        <input value={testTo} onChange={(e) => setTestTo(e.target.value)} />
      </label>
      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn" onClick={() => void handleCreateAndTest()}>
          Tạo & Gửi thử
        </button>
        <button className="btn btn-primary" onClick={() => void handleSendSample()}>
          Gửi tệp mẫu
        </button>
        {lastId && (
          <button className="btn" onClick={() => void handleResendFailed()}>
            Gửi lại tin lỗi
          </button>
        )}
      </div>
    </section>
  );
}
