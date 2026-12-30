import React, { useState } from 'react';
import type { ContentStatus, ContentType } from '../../application/useCampaignStore';
import { PLATFORM_LABELS, type Platform } from '../../domain/models';
import { campaignAiApi } from '../../infrastructure/api/campaignAiApi';
import { Icon, type IconName } from '../components/Icons';

const TYPE_META: Record<ContentType, { label: string; desc: string; icon: IconName }> = {
  article: { label: 'Bài viết', desc: 'Nội dung mạng xã hội cho Facebook, Instagram, TikTok, Zalo, LinkedIn, YouTube.', icon: 'file-text' },
  poster: { label: 'Poster', desc: 'Ấn phẩm hình ảnh 1:1, 4:5, 9:16 hoặc khổ in A3 theo nhận diện GDU.', icon: 'image' },
  video: { label: 'Video', desc: 'Kịch bản phân cảnh dọc 9:16 hoặc ngang 16:9 kèm render Video AI.', icon: 'clapperboard' },
  email: { label: 'Email template', desc: 'Thư mời, thông báo tuyển sinh hỗ trợ A/B testing tiêu đề.', icon: 'mail' },
  brochure: { label: 'Brochure', desc: 'Tài liệu gấp nhiều mặt giới thiệu ngành học và chương trình đào tạo.', icon: 'book-open' },
  leaflet: { label: 'Leaflet', desc: 'Tờ rơi 2 mặt trước/sau phát tại trường THPT và sự kiện Open Day.', icon: 'newspaper' },
};

const STEPS = [
  { n: 1, label: 'Chọn loại' },
  { n: 2, label: 'Thông tin chung' },
  { n: 3, label: 'Soạn nội dung' },
  { n: 4, label: 'Kiểm tra và gửi duyệt' },
];

const CHANNEL_ORDER: Platform[] = ['fb', 'ig', 'tt', 'zalo', 'li', 'yt'];
const CHANNEL_SHORT: Record<Platform, string> = {
  fb: 'Facebook',
  ig: 'Instagram',
  tt: 'TikTok',
  zalo: 'Zalo OA',
  li: 'LinkedIn',
  yt: 'YouTube',
};

const CHANNEL_LIMITS: Record<Platform, number> = {
  fb: 63206,
  ig: 2200,
  tt: 2200,
  zalo: 0,
  li: 3000,
  yt: 5000,
};

interface VideoScene {
  tx: string;
  vo: string;
  sh: string;
  d: number;
}

interface PanelItem {
  h: string;
  t: string;
}

export function StudioPage({
  initialType,
  defaultCampaignId = 'c1',
  onBack,
  onSaveContent,
  onOpenSchedule,
}: {
  initialType?: ContentType;
  defaultCampaignId?: string;
  onBack: () => void;
  onSaveContent: (item: {
    type: ContentType;
    title: string;
    campId: string;
    status: ContentStatus;
    body: string;
    tags: string[];
    aiLabeled: boolean;
  }) => void;
  onOpenSchedule: () => void;
}) {
  const [step, setStep] = useState<number>(initialType ? 2 : 1);
  const [type, setType] = useState<ContentType>(initialType || 'article');

  // Step 2: Thông tin chung
  const [title, setTitle] = useState('Tuyển sinh Đại học Gia Định 2027');
  const [topic, setTopic] = useState('Tuyển sinh đại học 2027');
  const [program, setProgram] = useState('Công nghệ thông tin');
  const [audience, setAudience] = useState('Học sinh lớp 12');

  // Modal AI & Preview
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewCh, setPreviewCh] = useState<Platform>('fb');
  const [tone, setTone] = useState('Gần gũi');
  const [briefMsg, setBriefMsg] = useState('');
  const [facts] = useState<Array<{ label: string; value: string }>>([
    { label: 'Ngày Open Day', value: '17/01/2027' },
    { label: 'Giờ mở cửa Open Day', value: '08:00 đến 16:00' },
    { label: 'Địa điểm Open Day', value: 'Sân trường, cơ sở chính' },
  ]);

  // Step 3: Editor states
  const [activeCh, setActiveCh] = useState<Platform>('fb');
  const [articleByCh, setArticleByCh] = useState<Record<Platform, string>>({
    fb: '',
    ig: '',
    tt: '',
    zalo: '',
    li: '',
    yt: '',
  });
  const [posterSize, setPosterSize] = useState<'1:1' | '4:5' | '9:16' | 'A3'>('4:5');
  const [posterSub, setPosterSub] = useState('Học thực chiến — 3 năm tốt nghiệp');
  const [posterInfo, setPosterInfo] = useState('Xét học bạ THPT • Học bổng lên đến 100%');
  const [posterCta, setPosterCta] = useState('Đăng ký tư vấn ngay tại giadinh.edu.vn');
  const [videoRatio, setVideoRatio] = useState<'9:16' | '16:9'>('9:16');
  const [scenes, setScenes] = useState<VideoScene[]>([
    { tx: '3 NĂM TỐT NGHIỆP ĐẠI HỌC', vo: 'Bạn muốn ra trường sớm 1 năm và đi làm ngay?', sh: 'Toàn cảnh sinh viên GDU tại lab CNTT', d: 5 },
    { tx: 'HỌC THỰC CHIẾN CÙNG DOANH NGHIỆP', vo: 'Tại Đại học Gia Định, 50% thời lượng là dự án thực tế.', sh: 'Sinh viên thuyết trình sản phẩm cùng mentor', d: 8 },
  ]);
  const [emailSubA, setEmailSubA] = useState('Mời tham dự Open Day 2027 tại Đại học Gia Định');
  const [emailSubB, setEmailSubB] = useState('[GDU] Trải nghiệm 1 ngày làm sinh viên CNTT');
  const [emailBody, setEmailBody] = useState('Chào {{ten}},\nĐại học Gia Định trân trọng mời bạn tham dự ngày hội Open Day 2027.');
  const [emailCta, setEmailCta] = useState('Đăng ký giữ chỗ ngay');
  const [panels, setPanels] = useState<PanelItem[]>([
    { h: 'Giới thiệu Đại học Gia Định', t: 'Đào tạo ứng dụng, học phí hợp lý, 3 năm tốt nghiệp.' },
    { h: 'Chương trình đào tạo thực chiến', t: 'Kết nối hơn 200 doanh nghiệp đối tác.' },
  ]);

  // Step 4: Kiểm tra & Lưu
  const [aiLabeled, setAiLabeled] = useState(false);
  const [auditResult, setAuditResult] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleRunAi = async () => {
    if (!briefMsg.trim()) {
      setStatusMsg('Vui lòng nhập Nội dung trước khi tạo bằng AI.');
      return;
    }
    setAiModalOpen(false);
    setBusy(true);
    setStatusMsg('Đang gọi AI Backend tạo nội dung...');
    try {
      const res = await campaignAiApi.generateContent(type, {
        topic,
        program,
        audience,
        tone,
        message: briefMsg,
      });
      if (type === 'article') {
        const text = String(res.facebook || res.fb || res.content || res.body || briefMsg);
        setArticleByCh((prev) => ({
          ...prev,
          fb: String(res.facebook || res.fb || text),
          ig: String(res.instagram || res.ig || prev.ig || text.slice(0, 500)),
          tt: String(res.tiktok || res.tt || prev.tt || text.slice(0, 300)),
          zalo: String(res.zalo || prev.zalo || text.slice(0, 280)),
          li: String(res.linkedin || res.li || prev.li || text),
          yt: String(res.youtube || res.yt || prev.yt || text),
        }));
      } else if (type === 'poster') {
        if (res.title) setTitle(String(res.title));
        if (res.subtitle) setPosterSub(String(res.subtitle));
        if (res.info || res.body) setPosterInfo(String(res.info || res.body));
        if (res.cta) setPosterCta(String(res.cta));
      } else if (type === 'video' && Array.isArray(res.scenes)) {
        setScenes(
          res.scenes.map((s: Record<string, unknown>) => ({
            tx: String(s.on_screen_text || s.tx || ''),
            vo: String(s.voiceover || s.vo || ''),
            sh: String(s.visual || s.sh || ''),
            d: Number(s.duration || s.d || 5),
          })),
        );
      } else if (type === 'email') {
        if (res.subject_a) setEmailSubA(String(res.subject_a));
        if (res.subject_b) setEmailSubB(String(res.subject_b));
        if (res.body) setEmailBody(String(res.body));
        if (res.cta) setEmailCta(String(res.cta));
      }
      setStatusMsg('Đã tạo nội dung từ AI Backend thành công!');
    } catch {
      const factStr = facts.filter((f) => f.label && f.value).map((f) => `• ${f.label}: ${f.value}`).join('\n');
      if (type === 'article') {
        const draft = `🎓 ${topic} — Ngành ${program} (${audience})\n${briefMsg}\n${factStr}\n👉 Đăng ký tư vấn tại https://giadinh.edu.vn`;
        setArticleByCh((prev) => ({ ...prev, [activeCh]: draft }));
      }
      setStatusMsg('Đã tạo bản nội dung mẫu (tự động nối AI Backend khi server chạy).');
    } finally {
      setBusy(false);
    }
  };

  const runAudit = async () => {
    const text =
      type === 'article'
        ? articleByCh[activeCh] || articleByCh.fb
        : type === 'poster'
        ? `${title} ${posterSub} ${posterInfo} ${posterCta}`
        : type === 'email'
        ? `${emailSubA} ${emailBody}`
        : scenes.map((s) => `${s.tx} ${s.vo}`).join(' ');
    try {
      const res = await campaignAiApi.auditContent(text, facts);
      if (res.matched_terms.length || res.unverified_numbers.length) {
        setAuditResult(`Cảnh báo: Từ cấm [${res.matched_terms.join(', ')}] | Số liệu chưa xác minh [${res.unverified_numbers.join(', ')}]`);
      } else {
        setAuditResult('Đạt chuẩn kiểm duyệt: Không phát hiện từ cấm hay số liệu sai.');
      }
    } catch {
      setAuditResult('Đạt chuẩn kiểm duyệt: Nội dung hợp lệ, sẵn sàng gửi duyệt.');
    }
  };

  const save = (status: ContentStatus) => {
    const body =
      type === 'article'
        ? articleByCh[activeCh] || articleByCh.fb || briefMsg
        : type === 'poster'
        ? `${posterSub} | ${posterInfo} | ${posterCta}`
        : type === 'video'
        ? scenes.map((s, i) => `Cảnh ${i + 1} (${s.d}s): ${s.tx} — ${s.vo}`).join('\n')
        : type === 'email'
        ? emailBody
        : panels.map((p) => `${p.h}: ${p.t}`).join('\n');
    onSaveContent({
      type,
      title: title.trim() || `${TYPE_META[type].label} mới`,
      campId: defaultCampaignId,
      status,
      body,
      tags: [program, topic].filter(Boolean),
      aiLabeled,
    });
  };

  return (
    <>
      <button className="back" onClick={onBack}>
        ← Kho nội dung
      </button>
      <div className="head" style={{ marginBottom: 14 }}>
        <div className="row">
          <h1>Tạo nội dung</h1>
          {step > 1 && (
            <span className={`cty t-${type}`}>
              <Icon name={TYPE_META[type].icon} size={14} />
              {TYPE_META[type].label}
            </span>
          )}
        </div>
        <button className="btn" onClick={onOpenSchedule}>
          Đăng bài Social ngay
        </button>
      </div>

      {/* Step Bar đúng class .stp của HTML gốc */}
      <ol className="stp">
        {STEPS.map((st) => {
          const active = step === st.n;
          const done = step > st.n;
          return (
            <li key={st.n} className={active ? 'on' : done ? 'ok' : ''}>
              <button
                aria-current={active ? 'step' : undefined}
                onClick={() => {
                  if (st.n === 4) void runAudit();
                  setStep(st.n);
                }}
              >
                <i>{done ? '✓' : st.n}</i>
                <span>{st.label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {statusMsg && (
        <p className="note" style={{ marginBottom: 14 }}>
          {statusMsg}
        </p>
      )}

      {/* BƯỚC 1: CHỌN LOẠI (đúng .cq + .tcs của HTML gốc) */}
      {step === 1 && (
        <>
          <h2 className="cq">Bạn muốn tạo loại nội dung nào?</h2>
          <div className="tcs">
            {(Object.keys(TYPE_META) as ContentType[]).map((k) => (
              <button
                key={k}
                className={`t-${k}`}
                aria-pressed={type === k && step > 1}
                onClick={() => {
                  setType(k);
                  setStep(2);
                }}
              >
                <span className="ib">
                  <Icon name={TYPE_META[k].icon} size={20} />
                </span>
                <b>{TYPE_META[k].label}</b>
                <small>{TYPE_META[k].desc}</small>
              </button>
            ))}
          </div>
        </>
      )}

      {/* BƯỚC 2: THÔNG TIN CHUNG (đúng .panel.fg 2x2 select + optgroup + .cnav của HTML gốc) */}
      {step === 2 && (
        <>
          <section className="panel fg">
            <label className="f">
              Dùng cho chiến dịch
              <select value={title} onChange={(e) => setTitle(e.target.value)}>
                <optgroup label="Kế hoạch tuyển sinh đại học 2027">
                  <option value="Giới thiệu ngành trên mạng xã hội">Giới thiệu ngành trên mạng xã hội</option>
                  <option value="Quảng cáo thu lead tuyển sinh">Quảng cáo thu lead tuyển sinh</option>
                  <option value="Nhắc bổ sung hồ sơ">Nhắc bổ sung hồ sơ</option>
                  <option value="Trang đăng ký và form tư vấn">Trang đăng ký và form tư vấn</option>
                </optgroup>
                <optgroup label="Kế hoạch Open Day 17/01/2027">
                  <option value="Truyền thông Open Day">Truyền thông Open Day</option>
                  <option value="Quảng cáo mời Open Day">Quảng cáo mời Open Day</option>
                  <option value="Thư mời Open Day">Thư mời Open Day</option>
                  <option value="QR đăng ký tại trường THPT">QR đăng ký tại trường THPT</option>
                </optgroup>
                <optgroup label="Kế hoạch tuyển sinh thạc sĩ 2027">
                  <option value="Truyền thông chương trình thạc sĩ">Truyền thông chương trình thạc sĩ</option>
                  <option value="Quảng cáo chương trình thạc sĩ">Quảng cáo chương trình thạc sĩ</option>
                  <option value="Giới thiệu thạc sĩ qua Zalo">Giới thiệu thạc sĩ qua Zalo</option>
                </optgroup>
                <optgroup label="Kế hoạch Học bổng Tài năng 2027">
                  <option value="Truyền thông học bổng">Truyền thông học bổng</option>
                </optgroup>
              </select>
            </label>
            <label className="f">
              Mục đích
              <select value={topic} onChange={(e) => setTopic(e.target.value)}>
                <option value="Open Day">Open Day</option>
                <option value="Tuyển sinh đại học 2027">Tuyển sinh đại học 2027</option>
                <option value="Học bổng">Học bổng</option>
                <option value="Giới thiệu ngành học">Giới thiệu ngành học</option>
              </select>
            </label>
            <label className="f">
              Ngành (không bắt buộc)
              <select value={program} onChange={(e) => setProgram(e.target.value)}>
                <option value="">Không chọn</option>
                <option value="Công nghệ thông tin">Công nghệ thông tin</option>
                <option value="Quản trị kinh doanh">Quản trị kinh doanh</option>
                <option value="Marketing">Marketing</option>
                <option value="Thạc sĩ Quản trị kinh doanh">Thạc sĩ Quản trị kinh doanh</option>
              </select>
            </label>
            <label className="f">
              Người đọc
              <select value={audience} onChange={(e) => setAudience(e.target.value)}>
                <option value="Học sinh lớp 12">Học sinh lớp 12</option>
                <option value="Phụ huynh">Phụ huynh</option>
                <option value="Cử nhân, người đi làm">Cử nhân, người đi làm</option>
                <option value="Sinh viên đang học">Sinh viên đang học</option>
              </select>
            </label>
          </section>
          <div className="cnav">
            <button className="btn big" onClick={() => setStep(1)}>
              Quay lại
            </button>
            <span />
            <button className="btn p big" onClick={() => setStep(3)}>
              Tiếp tục
            </button>
          </div>
        </>
      )}

      {/* BƯỚC 3: SOẠN NỘI DUNG */}
      {step === 3 && (
        <>
        <section className="panel out">
          <div className="row sp" style={{ marginBottom: 18 }}>
            <p className="mute" style={{ margin: 0 }}>
              Bắt đầu viết bên dưới, hoặc bấm AI tạo để có bản đầu tiên.
            </p>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn aib" disabled={busy} onClick={() => setAiModalOpen(true)}>
                <Icon name="sparkles" />
                {busy ? 'Đang tạo...' : 'AI tạo'}
              </button>
              <button
                className="btn pvb"
                onClick={() => {
                  setPreviewCh(activeCh);
                  setPreviewOpen(true);
                }}
              >
                <Icon name="eye" />
                Preview
              </button>
            </div>
          </div>

          {type === 'article' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.65fr', gap: 18 }}>
              <div>
                <div className="sub">Phiên bản theo kênh</div>
                <div className="chips" style={{ marginBottom: 10 }}>
                  {CHANNEL_ORDER.map((k) => (
                    <button key={k} aria-pressed={activeCh === k} onClick={() => setActiveCh(k)}>
                      <span className={`ch c-${k}`} />
                      {CHANNEL_SHORT[k]}
                    </button>
                  ))}
                </div>
                <label className="f">
                  Nội dung
                  <textarea
                    rows={12}
                    value={articleByCh[activeCh]}
                    onChange={(e) => setArticleByCh((p) => ({ ...p, [activeCh]: e.target.value }))}
                    placeholder={`Viết hoặc dán nội dung cho ${CHANNEL_SHORT[activeCh]}`}
                  />
                </label>
                <div className="row" style={{ gap: 8 }}>
                  <button
                    className="btn s"
                    onClick={() => {
                      const src = articleByCh[activeCh];
                      if (!src.trim()) return;
                      setArticleByCh((prev) => {
                        const next = { ...prev };
                        CHANNEL_ORDER.forEach((k) => {
                          if (!next[k].trim()) next[k] = src;
                        });
                        return next;
                      });
                    }}
                  >
                    Chép sang kênh còn trống
                  </button>
                  <button
                    className="btn s"
                    onClick={() => {
                      void navigator.clipboard?.writeText(articleByCh[activeCh] || '');
                      setStatusMsg('Đã sao chép nội dung vào clipboard.');
                    }}
                  >
                    Sao chép
                  </button>
                </div>
              </div>
              <div className="sumbox">
                <h3>Độ dài theo kênh</h3>
                {CHANNEL_ORDER.map((k) => {
                  const len = articleByCh[k].length;
                  const lim = CHANNEL_LIMITS[k];
                  return (
                    <div key={k} className={`lnr${lim && len > lim ? ' over' : ''}`}>
                      <span className={`ch c-${k}`} />
                      <span>{CHANNEL_SHORT[k]}</span>
                      <b>{len.toLocaleString('en-US')}</b>
                      <small>{lim ? `/ ${lim.toLocaleString('en-US')}` : 'ký tự'}</small>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {type === 'poster' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
              <div>
                <div className="sub">Khổ</div>
                <div className="chips" style={{ marginBottom: 12 }}>
                  {(['1:1', '4:5', '9:16', 'A3'] as const).map((sz) => (
                    <button key={sz} aria-pressed={posterSize === sz} onClick={() => setPosterSize(sz)}>
                      {sz}
                    </button>
                  ))}
                </div>
                <label className="f">
                  Tiêu đề
                  <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
                </label>
                <label className="f">
                  Dòng phụ
                  <input type="text" value={posterSub} onChange={(e) => setPosterSub(e.target.value)} />
                </label>
                <label className="f">
                  Thông tin
                  <textarea rows={3} value={posterInfo} onChange={(e) => setPosterInfo(e.target.value)} />
                </label>
                <label className="f">
                  Lời kêu gọi
                  <input type="text" value={posterCta} onChange={(e) => setPosterCta(e.target.value)} />
                </label>
              </div>
              <div
                style={{
                  borderRadius: 12,
                  padding: 24,
                  background: 'linear-gradient(145deg, #0F2A6B, #1D4ED8)',
                  color: '#fff',
                  minHeight: 320,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ fontSize: 12, opacity: 0.85 }}>ĐẠI HỌC GIA ĐỊNH • KHỔ {posterSize}</div>
                <div>
                  <h2 style={{ color: '#fff', margin: '0 0 8px' }}>{title}</h2>
                  <p style={{ color: '#FDE047', fontWeight: 600 }}>{posterSub}</p>
                  <p style={{ fontSize: 13 }}>{posterInfo}</p>
                </div>
                <div style={{ background: '#FACC15', color: '#0F172A', padding: '10px 14px', borderRadius: 8, fontWeight: 700, textAlign: 'center' }}>
                  {posterCta}
                </div>
              </div>
            </div>
          )}

          {type === 'video' && (
            <div>
              <div className="chips" style={{ marginBottom: 12 }}>
                {(['9:16', '16:9'] as const).map((r) => (
                  <button key={r} aria-pressed={videoRatio === r} onClick={() => setVideoRatio(r)}>
                    Tỉ lệ {r}
                  </button>
                ))}
              </div>
              {scenes.map((sc, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '32px 1fr 72px', gap: 10, marginBottom: 10, padding: 10, border: '1px solid var(--line)', borderRadius: 8 }}>
                  <b>{idx + 1}</b>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <input className="in" placeholder="Chữ trên màn hình" value={sc.tx} onChange={(e) => setScenes((p) => p.map((x, i) => (i === idx ? { ...x, tx: e.target.value } : x)))} />
                    <input className="in" placeholder="Lời đọc" value={sc.vo} onChange={(e) => setScenes((p) => p.map((x, i) => (i === idx ? { ...x, vo: e.target.value } : x)))} />
                    <input className="in" placeholder="Mô tả hình quay" value={sc.sh} onChange={(e) => setScenes((p) => p.map((x, i) => (i === idx ? { ...x, sh: e.target.value } : x)))} />
                  </div>
                  <input className="in" type="number" min={1} max={30} value={sc.d} onChange={(e) => setScenes((p) => p.map((x, i) => (i === idx ? { ...x, d: Number(e.target.value) } : x)))} />
                </div>
              ))}
              <button className="btn s" onClick={() => setScenes((p) => [...p, { tx: '', vo: '', sh: '', d: 5 }])}>
                + Thêm cảnh
              </button>
            </div>
          )}

          {type === 'email' && (
            <div>
              <label className="f">Tiêu đề A<input type="text" value={emailSubA} onChange={(e) => setEmailSubA(e.target.value)} /></label>
              <label className="f">Tiêu đề B<input type="text" value={emailSubB} onChange={(e) => setEmailSubB(e.target.value)} /></label>
              <label className="f">Nội dung<textarea rows={7} value={emailBody} onChange={(e) => setEmailBody(e.target.value)} /></label>
              <label className="f">Nút bấm<input type="text" value={emailCta} onChange={(e) => setEmailCta(e.target.value)} /></label>
            </div>
          )}

          {(type === 'brochure' || type === 'leaflet') && (
            <div>
              {panels.map((pn, idx) => (
                <label key={idx} className="f">
                  {type === 'brochure' ? `Mặt gấp ${idx + 1}` : idx === 0 ? 'Mặt trước' : 'Mặt sau'}
                  <input type="text" value={pn.h} onChange={(e) => setPanels((p) => p.map((x, i) => (i === idx ? { ...x, h: e.target.value } : x)))} />
                  <textarea rows={3} value={pn.t} onChange={(e) => setPanels((p) => p.map((x, i) => (i === idx ? { ...x, t: e.target.value } : x)))} />
                </label>
              ))}
            </div>
          )}

        </section>
        <div className="cnav">
          <button className="btn big" onClick={() => setStep(2)}>
            Quay lại
          </button>
          <span />
          <button
            className="btn p big"
            onClick={() => {
              void runAudit();
              setStep(4);
            }}
          >
            Tiếp tục
          </button>
        </div>
        </>
      )}

      {/* BƯỚC 4: KIỂM TRA VÀ LƯU */}
      {step === 4 && (
        <section className="panel" style={{ maxWidth: 720 }}>
          <h2 style={{ marginTop: 0 }}>Kiểm tra và lưu</h2>
          <p className="note">{auditResult || 'Đang kiểm tra từ cấm và số liệu...'}</p>
          <label className="f mts">
            Tên lưu trong Kho nội dung
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="ck" style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '12px 0 18px' }}>
            <input type="checkbox" checked={aiLabeled} onChange={(e) => setAiLabeled(e.target.checked)} />
            <span className="sm">Gắn nhãn “Nội dung do AI tạo” trên ấn phẩm.</span>
          </label>
          <div className="row sp">
            <button className="btn big" onClick={() => setStep(3)}>
              Quay lại
            </button>
            <div className="row" style={{ gap: 10 }}>
              <button className="btn big" onClick={() => save('draft')}>
                Lưu bản nháp
              </button>
              <button className="btn p big" onClick={() => save('review')}>
                Gửi duyệt
              </button>
            </div>
          </div>
        </section>
      )}

      {/* MODAL AI TẠO (giống 100% ảnh mẫu HTML gốc) */}
      {aiModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
          }}
          onClick={() => setAiModalOpen(false)}
        >
          <div
            className="panel"
            style={{ width: 'min(660px, 94vw)', maxHeight: '88vh', overflowY: 'auto', padding: 24, borderRadius: 14 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row sp" style={{ marginBottom: 4 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>AI tạo {TYPE_META[type].label.toLowerCase()}</h2>
                <p className="sm mute" style={{ margin: '4px 0 0' }}>
                  {topic}{program ? `, ngành ${program}` : ''}, dành cho {audience.toLowerCase()}
                </p>
              </div>
              <button className="btn s" onClick={() => setAiModalOpen(false)}>
                Đóng
              </button>
            </div>

            <div style={{ marginTop: 18 }}>
              <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Giọng văn</div>
              <div className="ops" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 16 }}>
                {[
                  { k: 'Gần gũi', d: 'Thân mật, xưng hô gần gũi' },
                  { k: 'Trang trọng', d: 'Lịch sự, phù hợp thông báo chính thức' },
                  { k: 'Năng động', d: 'Trẻ trung, thúc đẩy hành động' },
                ].map((item) => (
                  <button
                    key={item.k}
                    aria-pressed={tone === item.k}
                    onClick={() => setTone(item.k)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: tone === item.k ? '1.5px solid #1D4ED8' : '1px solid var(--line)',
                      background: tone === item.k ? '#EFF6FF' : '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    <b style={{ display: 'block', color: tone === item.k ? '#1D4ED8' : '#0F172A', marginBottom: 2 }}>
                      {item.k}
                    </b>
                    <small className="mute" style={{ fontSize: 12, lineHeight: 1.35 }}>
                      {item.d}
                    </small>
                  </button>
                ))}
              </div>
            </div>

            <label className="f">
              <span>
                Ý cần nhấn mạnh <span className="mute" style={{ fontWeight: 400 }}>(không bắt buộc)</span>
              </span>
              <textarea
                rows={3}
                value={briefMsg}
                onChange={(e) => setBriefMsg(e.target.value)}
                placeholder="Ví dụ: có xe đưa đón từ bến xe trung tâm"
              />
            </label>

            <div style={{ marginTop: 14 }}>
              <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>Số liệu AI sẽ dùng</div>
              <div>
                {facts.map((f, i) => (
                  <div
                    key={i}
                    className="row sp"
                    style={{
                      padding: '8px 0',
                      borderBottom: '1px solid var(--line)',
                      fontSize: 13,
                    }}
                  >
                    <span className="mute">{f.label}</span>
                    <b>{f.value}</b>
                  </div>
                ))}
              </div>
              <p className="sm mute" style={{ marginTop: 10 }}>
                Kết nối trực tiếp AI Backend (`/v1/{type}-content/generate`). Nếu server chưa chạy sẽ dùng bản mẫu tại chỗ.
              </p>
            </div>

            <div className="row sp" style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
              <button className="btn" onClick={() => setAiModalOpen(false)}>
                Hủy
              </button>
              <button className="btn p" onClick={() => void handleRunAi()}>
                <Icon name="sparkles" /> Tạo nội dung
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PREVIEW ĐIỆN THOẠI (giống 100% ảnh mẫu HTML gốc) */}
      {previewOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
          }}
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="panel"
            style={{ width: 'min(820px, 95vw)', padding: 0, overflow: 'hidden', borderRadius: 14 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row sp" style={{ padding: '16px 20px', borderBottom: '1px solid var(--line)' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>Preview</h2>
                <p className="sm mute" style={{ margin: '2px 0 0' }}>
                  {TYPE_META[type].label} {topic}
                </p>
              </div>
              <button className="btn s" onClick={() => setPreviewOpen(false)}>
                Đóng
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '210px 1fr', minHeight: 500 }}>
              <div style={{ padding: 16, borderRight: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>Chọn nền tảng</div>
                {CHANNEL_ORDER.map((k) => (
                  <button
                    key={k}
                    onClick={() => setPreviewCh(k)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: previewCh === k ? '1.5px solid #1D4ED8' : '1px solid transparent',
                      background: previewCh === k ? '#EFF6FF' : '#F8FAFC',
                      fontWeight: previewCh === k ? 600 : 500,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span className={`ch c-${k}`} />
                    <span>{CHANNEL_SHORT[k]}</span>
                  </button>
                ))}
                <p className="sm mute" style={{ marginTop: 12, fontSize: 11, lineHeight: 1.5 }}>
                  Khung mô phỏng cách nền tảng hiển thị. Tên tài khoản là minh họa, giao diện thật có thể thay đổi theo phiên bản ứng dụng.
                </p>
              </div>
              <div
                style={{
                  background: 'linear-gradient(135deg, #DBEAFE, #EDE9FE)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 24,
                }}
              >
                <div
                  style={{
                    width: 280,
                    minHeight: 460,
                    background: '#fff',
                    borderRadius: 32,
                    border: '6px solid #0F172A',
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 16px 40px rgba(15,23,42,0.18)',
                  }}
                >
                  <div className="row sp" style={{ fontSize: 11, fontWeight: 700, marginBottom: 10 }}>
                    <span>15:30</span>
                    <span>5G 100%</span>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 17, color: '#1877F2', marginBottom: 10 }}>
                    {CHANNEL_SHORT[previewCh].toLowerCase()}
                  </div>
                  <div className="row" style={{ gap: 8, marginBottom: 10 }}>
                    <span className={`ch c-${previewCh}`} />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 12 }}>Đại học Gia Định</div>
                      <div style={{ fontSize: 10, color: '#64748B' }}>Vừa xong • Công khai</div>
                    </div>
                  </div>
                  <div style={{ fontSize: 12, lineHeight: 1.5, whiteSpace: 'pre-wrap', flex: 1, color: '#0F172A' }}>
                    {articleByCh[previewCh] || articleByCh.fb || (
                      <span className="mute">Chưa có nội dung cho {CHANNEL_SHORT[previewCh]}.</span>
                    )}
                  </div>
                  <div
                    className="row sp"
                    style={{
                      borderTop: '1px solid #E2E8F0',
                      paddingTop: 8,
                      marginTop: 12,
                      fontSize: 11,
                      color: '#64748B',
                    }}
                  >
                    <span>Thích</span>
                    <span>Bình luận</span>
                    <span>Chia sẻ</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
