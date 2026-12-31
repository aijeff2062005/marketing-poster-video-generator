import React, { useEffect, useMemo, useState } from 'react';
import type { ContentItem, ContentType, PanelData } from '../../application/useCampaignStore';
import { CHANNEL_LIMITS, renderEmailHtmlDoc } from '../../domain/contentHelpers';
import type { Platform } from '../../domain/models';
import { apiUrl } from '../../infrastructure/api/apiBase';
import { GDU_LOGO } from '../gduLogo';
import { Icon } from './Icons';

const DESIGN_IFRAME_SANDBOX =
  'allow-same-origin allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox';

function appendEmbedParam(url: string): string {
  return url.includes('?') ? `${url}&embed=1` : `${url}?embed=1`;
}

function stripToolbarInHtml(html: string): string {
  const hideCss = '<style>.preview-toolbar{display:none!important;}</style>';
  return html.includes('</head>') ? html.replace('</head>', `${hideCss}</head>`) : `${hideCss}${html}`;
}

const TYPE_LABEL: Record<ContentType, string> = {
  article: 'Bài viết',
  poster: 'Poster',
  video: 'Video',
  email: 'Email template',
  brochure: 'Brochure',
  leaflet: 'Leaflet',
};

const CH_LABEL: Record<string, string> = {
  fb: 'Facebook',
  ig: 'Instagram',
  tt: 'TikTok',
  yt: 'YouTube',
  zalo: 'Zalo OA',
  li: 'LinkedIn',
  email: 'Email',
  print: 'Bản in',
};

const PLACE_LABEL: Record<string, string> = {
  feed: 'Bảng tin',
  story: 'Story',
  reels: 'Reels',
  fyp: 'Dành cho bạn',
  shorts: 'Shorts',
  watch: 'Trang xem video',
  chat: 'Tin nhắn OA',
  read: 'Bài viết OA',
  gd: 'Máy tính',
  gm: 'Điện thoại',
  print: 'Bản in',
};

const BROCHURE_LABELS = [
  'Mặt gấp trong',
  'Mặt sau',
  'Bìa',
  'Trong, cột trái',
  'Trong, cột giữa',
  'Trong, cột phải',
];

function getPlacesForItem(item: ContentItem): Record<string, string[]> {
  if (item.type === 'article') {
    return {
      fb: ['feed'],
      ig: ['feed'],
      tt: ['fyp'],
      zalo: ['chat', 'read'],
      li: ['feed'],
      yt: ['shorts', 'watch'],
    };
  }
  if (item.type === 'poster') {
    return {
      fb: ['feed', 'story'],
      ig: ['feed', 'story'],
      zalo: ['chat', 'read'],
      li: ['feed'],
    };
  }
  if (item.type === 'video') {
    const ratio = item.data?.video?.ratio || '9:16';
    return ratio === '9:16'
      ? { tt: ['fyp'], ig: ['reels', 'story'], fb: ['reels', 'feed', 'story'], yt: ['shorts'] }
      : { yt: ['watch'], fb: ['feed'], tt: ['fyp'] };
  }
  if (item.type === 'email') {
    return { email: ['gd', 'gm'] };
  }
  return { print: ['print'] };
}

function BasicPrintSheets({ type, panels }: { type: 'brochure' | 'leaflet'; panels: PanelData[] }) {
  const list = panels.length
    ? panels
    : Array.from({ length: type === 'brochure' ? 6 : 2 }, () => ({ h: '', t: '' }));

  if (type === 'brochure') {
    const renderPanel = (i: number) => {
      const p = list[i] || { h: '', t: '' };
      return (
        <div key={i} className={`pn${i === 2 ? ' cvp' : ''}`}>
          {i === 2 && GDU_LOGO && <img src={GDU_LOGO} alt="" style={{ width: 42, marginBottom: 8 }} />}
          <b>{p.h || BROCHURE_LABELS[i] || `Mặt ${i + 1}`}</b>
          <p>{p.t}</p>
        </div>
      );
    };
    return (
      <div className="side2">
        <div className="sheet tri">{[0, 1, 2].map(renderPanel)}</div>
        <div className="sheet tri">{[3, 4, 5].map(renderPanel)}</div>
      </div>
    );
  }

  return (
    <div className="side2">
      <div className="sheet a5 cvp">
        {GDU_LOGO && <img src={GDU_LOGO} alt="" style={{ width: 48, marginBottom: 10 }} />}
        <b>{list[0]?.h || 'Mặt trước'}</b>
        <p style={{ whiteSpace: 'pre-line' }}>{list[0]?.t || ''}</p>
      </div>
      <div className="sheet a5">
        <b>{list[1]?.h || 'Mặt sau'}</b>
        <p style={{ whiteSpace: 'pre-line' }}>{list[1]?.t || ''}</p>
      </div>
    </div>
  );
}

export function ContentPreviewModal({
  item,
  initialChannel,
  onClose,
  onDownloadHtml,
  onDownloadPdf,
  busy,
}: {
  item: ContentItem;
  initialChannel?: string;
  onClose: () => void;
  onDownloadHtml?: () => void;
  onDownloadPdf?: () => void;
  busy?: boolean;
}) {
  const placesMap = useMemo(() => getPlacesForItem(item), [item]);
  const channels = useMemo(() => Object.keys(placesMap), [placesMap]);

  const [ch, setCh] = useState<string>(() => {
    if (initialChannel && placesMap[initialChannel]) return initialChannel;
    return channels[0] || 'fb';
  });
  const [pl, setPl] = useState<string>(() => {
    const startCh = initialChannel && placesMap[initialChannel] ? initialChannel : channels[0] || 'fb';
    return placesMap[startCh]?.[0] || 'feed';
  });
  const [emailSub, setEmailSub] = useState<'a' | 'b'>('a');
  const [sceneIdx, setSceneIdx] = useState(0);

  const activeCh = placesMap[ch] ? ch : channels[0];
  const activePl = placesMap[activeCh]?.includes(pl) ? pl : placesMap[activeCh]?.[0] || '';

  const aiViewEnabled = item.data?.aiView !== false;
  const hasAiDesign = Boolean(item.designPreviewUrl || item.aiHtml);
  const articleMap = item.data?.articleByCh || item.articleByCh || {};
  const articleText = articleMap[activeCh as Platform] || articleMap.fb || item.body || '';
  const posterData = item.data?.poster;
  const videoData = item.data?.video;
  const emailData = item.data?.email;
  const panels = item.data?.panels || [];
  const rawPosterSrc = item.type === 'poster' ? item.posterUrl || posterData?.img || '' : '';
  const posterStandaloneUrl = rawPosterSrc
    ? rawPosterSrc.startsWith('data:') || rawPosterSrc.startsWith('blob:')
      ? rawPosterSrc
      : apiUrl(rawPosterSrc)
    : '';

  const emailSubject =
    emailSub === 'a'
      ? (emailData?.sa || item.title).replace(/\{\{ten\}\}/g, 'Minh Anh')
      : (emailData?.sb || emailData?.sa || item.title).replace(/\{\{ten\}\}/g, 'Minh Anh');

  const emailSrcDoc = useMemo(() => {
    if (aiViewEnabled && item.aiHtml) return item.aiHtml;
    if (emailData) return renderEmailHtmlDoc(emailData, 'Minh Anh', false);
    return renderEmailHtmlDoc({ head: item.title, body: item.body, src: '', html: '' }, 'Minh Anh', false);
  }, [aiViewEnabled, item.aiHtml, item.title, item.body, emailData]);

  const warnings = useMemo(() => {
    const list: string[] = [];
    if (item.type === 'article' && activeCh in CHANNEL_LIMITS) {
      const lim = CHANNEL_LIMITS[activeCh as Platform];
      if (lim && articleText.length > lim) {
        list.push(`Chữ dài ${articleText.length.toLocaleString('en-US')} ký tự, vượt giới hạn ${lim.toLocaleString('en-US')}.`);
      }
    }
    if (item.type === 'poster' && posterData?.size) {
      if (activePl === 'feed' && (posterData.size === '9:16' || posterData.size === 'A3')) {
        list.push(`Khổ ${posterData.size} dễ bị cắt trên dưới ở bảng tin. Nên dùng 4:5 hoặc 1:1.`);
      }
      if (activePl === 'story' && posterData.size !== '9:16') {
        list.push(`Khổ ${posterData.size} không lấp đầy màn hình Story. Nên dùng 9:16.`);
      }
    }
    if (item.type === 'video' && videoData?.ratio === '16:9' && activeCh === 'tt') {
      list.push('Video ngang chỉ chiếm phần giữa màn hình TikTok. Nên dùng tỉ lệ 9:16.');
    }
    return list;
  }, [item.type, activeCh, activePl, articleText.length, posterData?.size, videoData?.ratio]);

  const isPrint = item.type === 'brochure' || item.type === 'leaflet';
  const defaultZoom = isPrint ? 0.8 : 1;
  const [zoom, setZoom] = useState<number>(defaultZoom);

  useEffect(() => {
    setZoom(isPrint ? 0.8 : 1);
  }, [item.id, item.type, isPrint]);

  const scenes = videoData?.scenes || [{ tx: item.title, vo: item.body, sh: '', d: 4 }];
  const currentScene = scenes[sceneIdx % scenes.length];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 140,
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="panel md pvw"
        style={{
          width: 'min(1180px, 96vw)',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          padding: 0,
          borderRadius: 18,
          background: '#fff',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)', flexShrink: 0 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Preview</h2>
            <p className="sm mute" style={{ margin: '2px 0 0' }}>
              {item.title}
            </p>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {item.type === 'poster' && posterStandaloneUrl && (
              <>
                <a
                  className="btn s"
                  href={posterStandaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icon name="external-link" size={14} />
                  Mở ảnh riêng
                </a>
                <a
                  className="btn s p"
                  href={posterStandaloneUrl}
                  download={`gdu-poster-${item.id.slice(0, 8)}.png`}
                >
                  <Icon name="download" size={14} />
                  Tải PNG
                </a>
              </>
            )}
            <button type="button" className="btn s" onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>

        {isPrint && (
          <div
            className="row sp"
            style={{
              padding: '10px 22px',
              borderBottom: '1px solid var(--line)',
              background: '#F8FAFC',
              gap: 10,
              flexWrap: 'wrap',
              flexShrink: 0,
            }}
          >
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {item.designPreviewUrl && (
                <a
                  className="btn s"
                  href={apiUrl(item.designPreviewUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Mở preview riêng
                </a>
              )}
              {onDownloadHtml && (item.aiHtml || item.designId || isPrint) && (
                <button type="button" className="btn s" disabled={busy} onClick={onDownloadHtml}>
                  Tải HTML
                </button>
              )}
              {onDownloadPdf && item.designId && (
                <button type="button" className="btn s p" disabled={busy} onClick={onDownloadPdf}>
                  Xuất PDF
                </button>
              )}
            </div>
            <div className="seg" role="group" aria-label="Thu phóng preview">
              <button
                type="button"
                aria-label="Thu nhỏ"
                onClick={() => setZoom((z) => Math.max(0.3, Math.round((z - 0.1) * 10) / 10))}
              >
                −
              </button>
              <button
                type="button"
                title={`Đặt lại ${Math.round(defaultZoom * 100)}%`}
                onClick={() => setZoom(defaultZoom)}
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                aria-label="Phóng to"
                onClick={() => setZoom((z) => Math.min(1.5, Math.round((z + 0.1) * 10) / 10))}
              >
                +
              </button>
            </div>
          </div>
        )}

        <div
          className="pvl"
          style={{
            flex: 1,
            minHeight: 0,
            overflow: 'auto',
            gridTemplateColumns: isPrint ? '1fr' : undefined,
          }}
        >
          {!isPrint && (
            <div className="pvs">
            {channels.length > 1 && (
              <>
                <h3>Chọn nền tảng</h3>
                <div className="pks">
                  {channels.map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={activeCh === k}
                      onClick={() => {
                        setCh(k);
                        setPl(placesMap[k]?.[0] || '');
                      }}
                    >
                      <span className={`ch c-${k}`} />
                      {CH_LABEL[k] || k}
                    </button>
                  ))}
                </div>
              </>
            )}

            {(placesMap[activeCh]?.length || 0) > 1 && (
              <>
                <h3>Vị trí hiển thị</h3>
                <div className="chips">
                  {placesMap[activeCh].map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={activePl === p}
                      onClick={() => setPl(p)}
                    >
                      {PLACE_LABEL[p] || p}
                    </button>
                  ))}
                </div>
              </>
            )}

            {item.type === 'email' && (
              <>
                <h3>Tiêu đề A/B</h3>
                <div className="chips">
                  <button type="button" aria-pressed={emailSub === 'a'} onClick={() => setEmailSub('a')}>
                    Tiêu đề A
                  </button>
                  <button type="button" aria-pressed={emailSub === 'b'} onClick={() => setEmailSub('b')}>
                    Tiêu đề B
                  </button>
                </div>
              </>
            )}

            {(isPrint || item.type === 'email') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
                {item.designPreviewUrl && (
                  <a
                    className="btn s"
                    href={apiUrl(item.designPreviewUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ textAlign: 'center', justifyContent: 'center' }}
                  >
                    Mở preview riêng
                  </a>
                )}
                {onDownloadHtml && (item.aiHtml || item.designId || item.type === 'email' || isPrint) && (
                  <button type="button" className="btn s" disabled={busy} onClick={onDownloadHtml}>
                    Tải HTML
                  </button>
                )}
                {onDownloadPdf && item.designId && (
                  <button type="button" className="btn s p" disabled={busy} onClick={onDownloadPdf}>
                    Xuất PDF
                  </button>
                )}
              </div>
            )}

            {item.type === 'video' && item.videoUrl && (
              <div style={{ marginTop: 12 }}>
                <a className="btn s p" href={item.videoUrl} target="_blank" rel="noopener noreferrer">
                  Mở / Tải MP4
                </a>
              </div>
            )}

            <div style={{ marginTop: 14 }}>
              <h3 style={{ marginBottom: 8 }}>Thu phóng</h3>
              <div
                className="seg"
                role="group"
                aria-label="Thu phóng preview"
                style={{ width: '100%', justifyContent: 'space-between' }}
              >
                <button
                  type="button"
                  aria-label="Thu nhỏ"
                  onClick={() => setZoom((z) => Math.max(0.3, Math.round((z - 0.1) * 10) / 10))}
                >
                  −
                </button>
                <button
                  type="button"
                  title={`Đặt lại ${Math.round(defaultZoom * 100)}%`}
                  onClick={() => setZoom(defaultZoom)}
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  aria-label="Phóng to"
                  onClick={() => setZoom((z) => Math.min(1.5, Math.round((z + 0.1) * 10) / 10))}
                >
                  +
                </button>
              </div>
            </div>

            {warnings.length > 0 && (
              <ul className="note" style={{ marginTop: 12 }}>
                {warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
            </div>
          )}

          <div className="pvm" style={{ minHeight: 540, padding: isPrint && hasAiDesign && aiViewEnabled ? 16 : 24 }}>
            <div
              style={{
                width: '100%',
                display: 'grid',
                placeItems: 'center',
                transform: isPrint && hasAiDesign && aiViewEnabled ? undefined : zoom === 1 ? undefined : `scale(${zoom})`,
                transformOrigin: 'top center',
              }}
            >
            {item.type === 'article' && (
              <div className={`ph ${activePl === 'story' || activePl === 'reels' || activeCh === 'tt' ? 'dk' : ''}`} style={{ height: 600 }}>
                <div className={`sb9 ${activeCh === 'tt' ? 'w' : ''}`}>
                  <b>15:30</b>
                  <span>5G 100%</span>
                </div>
                <div className="fbh">
                  <b>{(CH_LABEL[activeCh] || activeCh).toLowerCase()}</b>
                </div>
                <div className="pd" style={{ overflowY: 'auto', flex: 1 }}>
                  <div className="row" style={{ marginBottom: 10 }}>
                    <span className={`ch c-${activeCh}`} />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>Đại học Gia Định</div>
                      <div className="meta">Vừa xong • {PLACE_LABEL[activePl] || 'Công khai'}</div>
                    </div>
                  </div>
                  <div style={{ whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.55 }}>
                    {articleText || <span className="mute">Chưa có nội dung cho {CH_LABEL[activeCh]}.</span>}
                  </div>
                </div>
                <div className="acts" style={{ marginTop: 'auto', borderTop: '1px solid #E5E7EB' }}>
                  <span>Thích</span>
                  <span>Bình luận</span>
                  <span>Chia sẻ</span>
                </div>
              </div>
            )}

            {item.type === 'poster' && (
              <div className={`ph ${activePl === 'story' ? 'dk' : ''}`} style={{ height: 610 }}>
                <div className={`sb9 ${activePl === 'story' ? 'w' : ''}`}>
                  <b>15:30</b>
                  <span>5G 100%</span>
                </div>
                <div className="pd" style={{ overflowY: 'auto' }}>
                  {posterStandaloneUrl ? (
                    <img
                      src={posterStandaloneUrl}
                      alt={item.title}
                      style={{ width: '100%', borderRadius: 10, display: 'block' }}
                    />
                  ) : (
                    <div
                      style={{
                        borderRadius: 10,
                        padding: 20,
                        minHeight: 360,
                        background: 'linear-gradient(155deg, #0F2A6B, #1D4ED8)',
                        color: '#fff',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      {GDU_LOGO && <img src={GDU_LOGO} alt="" style={{ width: 52 }} />}
                      <div>
                        <h3 style={{ color: '#fff', margin: '0 0 8px' }}>{posterData?.title || item.title}</h3>
                        <p style={{ color: '#FDE047', fontWeight: 600, fontSize: 13 }}>{posterData?.sub}</p>
                        <p style={{ fontSize: 12, whiteSpace: 'pre-line' }}>{posterData?.info}</p>
                      </div>
                      <div style={{ background: '#FACC15', color: '#0F172A', padding: '8px 12px', borderRadius: 8, fontWeight: 700, textAlign: 'center', fontSize: 12 }}>
                        {posterData?.cta || 'Đăng ký ngay'}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {item.type === 'video' && (
              item.videoUrl ? (
                <video
                  controls
                  src={item.videoUrl}
                  style={{ width: '100%', maxHeight: 540, borderRadius: 12, background: '#000' }}
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <div
                    className="ph dk"
                    style={{
                      height: videoData?.ratio === '16:9' ? 360 : 580,
                      width: videoData?.ratio === '16:9' ? 620 : 330,
                    }}
                  >
                    <div
                      className={`pvid ${videoData?.ratio === '16:9' ? 'w' : 'story'}`}
                      style={{ background: '#173F8F', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
                    >
                      <div className="tx" style={{ textAlign: 'center', color: '#fff' }}>
                        <div style={{ fontWeight: 700, fontSize: 18 }}>{currentScene.tx || item.title}</div>
                        <div style={{ fontSize: 13, marginTop: 10, opacity: 0.9 }}>{currentScene.vo}</div>
                      </div>
                    </div>
                  </div>
                  {scenes.length > 1 && (
                    <div className="chips">
                      {scenes.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          aria-pressed={idx === sceneIdx % scenes.length}
                          onClick={() => setSceneIdx(idx)}
                        >
                          Cảnh {idx + 1}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            )}

            {item.type === 'email' && (
              activePl === 'gm' ? (
                <div className="ph gm" style={{ height: 620 }}>
                  <div className="sb9">
                    <b>15:30</b>
                    <span>5G 100%</span>
                  </div>
                  <div className="pd">
                    <div className="gs" style={{ fontSize: 14, marginBottom: 6 }}>
                      {emailSubject} <small>Hộp thư đến</small>
                    </div>
                    <div className="meta">Đại học Gia Định • tới tôi</div>
                  </div>
                  <iframe
                    title="Email Mobile Preview"
                    src={aiViewEnabled && item.designPreviewUrl ? apiUrl(item.designPreviewUrl) : undefined}
                    srcDoc={aiViewEnabled && item.designPreviewUrl ? undefined : emailSrcDoc}
                    sandbox={DESIGN_IFRAME_SANDBOX}
                    style={{ width: '100%', flex: 1, minHeight: 460, border: 0, background: '#fff' }}
                  />
                </div>
              ) : (
                <div className="web gml" style={{ width: '100%', maxWidth: 820 }}>
                  <div className="wb">
                    <b>Gmail</b>
                    <div className="sbx">Tìm trong thư</div>
                  </div>
                  <div className="gw" style={{ padding: 18 }}>
                    <h3 className="gs" style={{ marginTop: 0 }}>
                      {emailSubject} <small>Hộp thư đến</small>
                    </h3>
                    <iframe
                      title="Email Desktop Preview"
                      src={aiViewEnabled && item.designPreviewUrl ? apiUrl(item.designPreviewUrl) : undefined}
                      srcDoc={aiViewEnabled && item.designPreviewUrl ? undefined : emailSrcDoc}
                      sandbox={DESIGN_IFRAME_SANDBOX}
                      style={{ width: '100%', height: 500, border: '1px solid #E5E7EB', borderRadius: 8, background: '#fff' }}
                    />
                  </div>
                </div>
              )
            )}

            {isPrint && (
              hasAiDesign && aiViewEnabled ? (
                <div
                  style={{
                    width: '100%',
                    height: '74vh',
                    overflow: 'auto',
                    background: '#fff',
                    borderRadius: 8,
                    boxShadow: '0 6px 26px rgba(20,41,74,.2)',
                    padding: 8,
                  }}
                >
                  <div
                    style={{
                      width: Math.round(1160 * zoom),
                      height: Math.round(860 * zoom),
                      margin: '0 auto',
                      position: 'relative',
                    }}
                  >
                    <iframe
                      title={`Bản thiết kế ${TYPE_LABEL[item.type]}`}
                      src={item.designPreviewUrl ? apiUrl(appendEmbedParam(item.designPreviewUrl)) : undefined}
                      srcDoc={
                        !item.designPreviewUrl && item.aiHtml
                          ? stripToolbarInHtml(item.aiHtml)
                          : undefined
                      }
                      sandbox={DESIGN_IFRAME_SANDBOX}
                      style={{
                        width: 1160,
                        height: 860,
                        border: 0,
                        background: '#fff',
                        display: 'block',
                        transform: `scale(${zoom})`,
                        transformOrigin: 'top left',
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className={`prt ${item.type}`}>
                  <BasicPrintSheets type={item.type as 'brochure' | 'leaflet'} panels={panels} />
                </div>
              )
            )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
