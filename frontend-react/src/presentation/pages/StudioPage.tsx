import React, { useEffect, useState } from 'react';
import {
  formatDisplayDate,
  isExpired,
  type CampaignItem,
  type ContentItem,
  type ContentStatus,
  type ContentType,
} from '../../application/useCampaignStore';
import {
  auditContentLocal,
  parseEmailHtml,
  renderEmailHtmlDoc,
} from '../../domain/contentHelpers';
import { factsListToRecord, resolveDefaultFacts, type FactRow } from '../../domain/facts';
import type { Platform } from '../../domain/models';
import { apiUrl } from '../../infrastructure/api/apiBase';
import {
  campaignAiApi,
  formatArticleVersion,
  type BgmTrackItem,
  type CampaignContentPayload,
  type ContentAuditResponse,
  type PosterAspectRatio,
  type PosterImageSize,
  type PosterMode,
  type PosterTemplateItem,
  type VoiceItem,
} from '../../infrastructure/api/campaignAiApi';
import { AutoTextarea } from '../components/AutoTextarea';
import { ContentPreviewModal } from '../components/ContentPreviewModal';
import { Icon, type IconName } from '../components/Icons';
import { TagEditorBox } from '../components/TagEditorBox';
import { GDU_LOGO } from '../gduLogo';

const DESIGN_IFRAME_SANDBOX =
  'allow-same-origin allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox';

function filterExtraAuditWarnings(warnings: string[]): string[] {
  return warnings.filter((w) => !/chưa đối chiếu được với facts|từ bị cấm|prohibited/i.test(w));
}

function appendThumbParam(url: string): string {
  return url.includes('?') ? `${url}&thumb=1` : `${url}?thumb=1`;
}

function hidePreviewToolbarInHtml(html: string): string {
  const hideCss =
    '<style>.preview-toolbar{display:none!important;}.preview-shell{padding:0!important;}body{overflow:hidden!important;background:#fff!important;}</style>';
  return html.includes('</head>') ? html.replace('</head>', `${hideCss}</head>`) : `${hideCss}${html}`;
}

const TYPE_META: Record<ContentType, { label: string; desc: string; icon: IconName }> = {
  article: {
    label: 'Bài viết',
    desc: 'Bài đăng với phiên bản riêng cho từng mạng xã hội',
    icon: 'file-text',
  },
  poster: {
    label: 'Poster',
    desc: 'Ảnh theo mẫu của trường, nhiều khổ cho bài đăng, Story và in',
    icon: 'image',
  },
  video: {
    label: 'Video',
    desc: 'Kịch bản phân cảnh, lời đọc và phụ đề cho video ngắn',
    icon: 'clapperboard',
  },
  email: {
    label: 'Email template',
    desc: 'Dùng mẫu của trường, hoặc tạo thiết kế HTML bằng AI',
    icon: 'mail',
  },
  brochure: {
    label: 'Brochure',
    desc: 'Tờ gấp ba khổ A4 để phát tại sự kiện',
    icon: 'book-open',
  },
  leaflet: {
    label: 'Leaflet',
    desc: 'Tờ rơi A5 hai mặt, thông tin ngắn gọn',
    icon: 'newspaper',
  },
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

const BROCHURE_LABELS = [
  'Mặt gấp trong',
  'Mặt sau',
  'Bìa',
  'Trong, cột trái',
  'Trong, cột giữa',
  'Trong, cột phải',
];

const BROCHURE_SLOTS = [
  'inside_flap',
  'back',
  'cover',
  'inside_left',
  'inside_center',
  'inside_right',
];

const LEAFLET_SLOTS = ['front', 'back'];

const POSTER_SIZE_LABELS: Record<PosterAspectRatio, string> = {
  '1:1': 'Vuông 1:1',
  '4:5': 'Bài đăng 4:5',
  '9:16': 'Story 9:16',
  '16:9': 'Ngang 16:9',
};

const POSTER_DIM_LABELS: Record<PosterAspectRatio, string> = {
  '1:1': '1080 x 1080',
  '4:5': '1080 x 1350',
  '9:16': '1080 x 1920',
  '16:9': '1920 x 1080',
};

const DEFAULT_POSTER_TEMPLATES: PosterTemplateItem[] = [
  { id: 'campus-modern', name: 'Campus Modern' },
  { id: 'campus-clean', name: 'Campus Clean' },
  { id: 'campus-bold', name: 'Campus Bold' },
];

const DEFAULT_VOICES: VoiceItem[] = [
  { id: 'bschool-9s.wav', label: 'Bschool (Nữ trẻ năng động)' },
];

const DEFAULT_BGM_TRACKS: BgmTrackItem[] = [
  { id: 'truyen_cam_hung_uplifting.mp3', label: 'Truyền cảm hứng (Uplifting)' },
  { id: 'vui_tuoi_happy.mp3', label: 'Vui tươi / Tích cực (Happy)' },
  { id: 'pop_hien_dai.mp3', label: 'Pop hiện đại (TikTok/Reels)' },
  { id: 'acoustic_am_ap.mp3', label: 'Acoustic ấm áp (Tư vấn gần gũi)' },
  { id: 'ambient_cong_nghe.mp3', label: 'Ambient công nghệ / Chuyên nghiệp' },
];

const BGV = ['#173F8F', '#1F5BD8', '#0F2C66', '#0E7C86', '#FFFFFF'];

function StageLoadingOverlay({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="pv-load-ov" role="status" aria-live="polite">
      <div className="pv-load-card">
        <div className="pv-spin" aria-hidden="true" />
        <b>{title}</b>
        {subtitle && <small>{subtitle}</small>}
        <div className="pv-load-bar" aria-hidden="true" />
      </div>
    </div>
  );
}

interface VideoScene {
  tx: string;
  vo: string;
  sh: string;
  d: number;
}

interface PanelItem {
  slot?: string;
  h: string;
  t: string;
}

function defaultPanelsFor(t: ContentType): PanelItem[] {
  if (t === 'brochure') {
    return BROCHURE_SLOTS.map((slot) => ({ slot, h: '', t: '' }));
  }
  return [
    { slot: 'front', h: '', t: '' },
    { slot: 'back', h: '', t: '' },
  ];
}

function parsePanelsFromBody(t: ContentType, body?: string): PanelItem[] {
  const base = defaultPanelsFor(t);
  const raw = (body || '').trim();
  if (!raw) return base;
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = 0; i < Math.min(base.length, lines.length); i += 1) {
    const colon = lines[i].indexOf(':');
    if (colon > 0 && colon < 80) {
      base[i] = { ...base[i], h: lines[i].slice(0, colon).trim(), t: lines[i].slice(colon + 1).trim() };
    } else {
      base[i] = { ...base[i], h: '', t: lines[i] };
    }
  }
  return base;
}

function triggerBlobDownload(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isDesignType(t: ContentType): t is 'email' | 'brochure' | 'leaflet' {
  return t === 'email' || t === 'brochure' || t === 'leaflet';
}

function escHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildFallbackEmailHtml(d: {
  sa: string;
  pre: string;
  head: string;
  body: string;
  pts: string;
  cta: string;
  end: string;
}): string {
  const g = (s: string) => escHtml(s).replace(/\{\{ten\}\}/g, 'Minh Anh');
  const ptsRows = (d.pts || '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
    .map(
      (x) =>
        `<tr><td style="border-top:1px solid #D8DCE6;padding:11px 0;font-size:15px">${g(x)}</td></tr>`,
    )
    .join('');

  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${g(
    d.sa,
  )}</title></head><body style="margin:0;background:#F1F3F7;font-family:Roboto,Arial,sans-serif;color:#1D1B2E"><div style="display:none">${g(
    d.pre,
  )}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 10px"><table role="presentation" width="100%" style="max-width:580px;background:#fff" cellpadding="0" cellspacing="0"><tr><td style="border-bottom:3px solid #F5BE3B;padding:18px 28px"><img src="${GDU_LOGO}" alt="Đại học Gia Định" width="96" style="display:block"></td></tr><tr><td style="padding:28px 28px 8px;font-size:24px;line-height:1.3;font-weight:bold;color:#173F8F">${g(
    d.head || 'Tiêu đề email',
  )}</td></tr><tr><td style="padding:8px 28px;font-size:15px;line-height:1.6">${g(d.body).replace(
    /\n/g,
    '<br>',
  )}</td></tr>${
    ptsRows
      ? `<tr><td style="padding:8px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${ptsRows}</table></td></tr>`
      : ''
  }${
    d.cta
      ? `<tr><td style="padding:18px 28px"><a href="https://tuyensinh.giadinh.edu.vn" style="background:#173F8F;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;display:inline-block;border-radius:4px">${g(
          d.cta,
        )}</a></td></tr>`
      : ''
  }<tr><td style="padding:8px 28px 26px;font-size:15px;line-height:1.6">${g(d.end)}</td></tr><tr><td style="background:#F1F3F7;padding:16px 28px;font-size:12px;line-height:1.6;color:#5A5E70">Bạn nhận email này vì đã đồng ý nhận thông tin từ Đại học Gia Định.<br><a href="#unsubscribe" style="color:#1F5BD8">Hủy đăng ký</a></td></tr></table></td></tr></table></body></html>`;
}

function buildPosterRenderPrompt(title: string, sub: string, info: string, cta: string): string {
  return [
    title ? `Tiêu đề chính (giữ nguyên văn): ${title}` : '',
    sub ? `Dòng phụ (giữ nguyên văn): ${sub}` : '',
    info ? `Thông tin chi tiết (giữ nguyên số liệu): ${info}` : '',
    cta ? `Lời kêu gọi hành động: ${cta}` : '',
    'Phong cách poster giáo dục chuyên nghiệp của Đại học Gia Định (GDU), bố cục rõ ràng, dễ đọc.',
  ]
    .filter(Boolean)
    .join('\n');
}

function PrintSheetPreview({
  type,
  panels,
}: {
  type: 'brochure' | 'leaflet';
  panels: PanelItem[];
}) {
  const safe = (i: number): PanelItem => panels[i] || { h: '', t: '' };
  const renderPanel = (p: PanelItem, cls?: string) => (
    <div className={`pn ${cls || ''}`}>
      {cls === 'c' && <img className="lg" src={GDU_LOGO} alt="Đại học Gia Định" />}
      <h4>{p.h}</h4>
      <div style={{ whiteSpace: 'pre-wrap' }}>{p.t}</div>
    </div>
  );

  if (type === 'brochure') {
    return (
      <div className="side2">
        <div>
          <p className="sm mute">Mặt ngoài</p>
          <div className="sheet tri">
            {renderPanel(safe(0))}
            {renderPanel(safe(1), 'a')}
            {renderPanel(safe(2), 'c')}
          </div>
        </div>
        <div>
          <p className="sm mute">Mặt trong</p>
          <div className="sheet tri">
            {renderPanel(safe(3))}
            {renderPanel(safe(4))}
            {renderPanel(safe(5))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="side2">
      <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 14 }}>
        <div style={{ flex: 1 }}>
          <p className="sm mute">Mặt trước</p>
          <div className="sheet a5">{renderPanel(safe(0), 'c')}</div>
        </div>
        <div style={{ flex: 1 }}>
          <p className="sm mute">Mặt sau</p>
          <div className="sheet a5">{renderPanel(safe(1))}</div>
        </div>
      </div>
    </div>
  );
}

export function StudioPage({
  initialType,
  editingItem,
  role = 'lead',
  camps = [],
  allContents = [],
  defaultCampaignId = 'c1',
  onBack,
  onSaveContent,
  onDuplicate,
  onToast,
}: {
  initialType?: ContentType;
  editingItem?: ContentItem | null;
  role?: 'lead' | 'staff';
  camps?: CampaignItem[];
  allContents?: ContentItem[];
  defaultCampaignId?: string;
  onBack: () => void;
  onSaveContent: (item: Omit<ContentItem, 'id' | 'at'>, existingId?: string) => void;
  onDuplicate?: (id: string, opts: { title: string; campId: string; exp?: string }) => void;
  onToast?: (msg: string) => void;
  onOpenSchedule?: () => void;
}) {
  const isEditMode = Boolean(editingItem);
  const [step, setStep] = useState<number>(isEditMode ? 3 : initialType ? 2 : 1);
  const [type, setType] = useState<ContentType>(editingItem?.type || initialType || 'article');
  const [itemStatus, setItemStatus] = useState<ContentStatus>(editingItem?.status || 'draft');
  const [itemVer, setItemVer] = useState<number>(editingItem?.ver || 1);
  const [campId, setCampId] = useState<string>(editingItem?.campId || defaultCampaignId);
  const [expDate, setExpDate] = useState<string>(editingItem?.exp || '');
  const [tags, setTags] = useState<string[]>(editingItem?.tags || []);
  const [dupModalOpen, setDupModalOpen] = useState(false);
  const [dupName, setDupName] = useState('');
  const [dupCamp, setDupCamp] = useState(editingItem?.campId || defaultCampaignId);
  const [dupExp, setDupExp] = useState('');

  // Step 2: Thông tin chung
  const [title, setTitle] = useState(editingItem?.title || 'Tuyển sinh Đại học Gia Định 2027');
  const [topic, setTopic] = useState(editingItem?.brief?.topic || 'Tuyển sinh đại học 2027');
  const [program, setProgram] = useState(editingItem?.brief?.prog ?? 'Công nghệ thông tin');
  const [audience, setAudience] = useState(editingItem?.brief?.aud || 'Học sinh lớp 12');

  // Modal AI & Preview
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewCh, setPreviewCh] = useState<Platform>('fb');
  const [tone, setTone] = useState(editingItem?.brief?.tone || 'Gần gũi');
  const [briefMsg, setBriefMsg] = useState(editingItem?.brief?.msg || '');

  // Editable Facts table
  const [facts, setFacts] = useState<FactRow[]>(() =>
    resolveDefaultFacts({ topic, program, audience }),
  );
  const [factsCustomized, setFactsCustomized] = useState(false);
  const [contactFactsOpen, setContactFactsOpen] = useState(false);

  // Step 3: Editor states
  const [activeCh, setActiveCh] = useState<Platform>('fb');
  const [articleByCh, setArticleByCh] = useState<Record<Platform, string>>(() => ({
    fb:
      editingItem?.data?.articleByCh?.fb ||
      editingItem?.articleByCh?.fb ||
      (editingItem?.type === 'article' ? editingItem.body : ''),
    ig: editingItem?.data?.articleByCh?.ig || editingItem?.articleByCh?.ig || '',
    tt: editingItem?.data?.articleByCh?.tt || editingItem?.articleByCh?.tt || '',
    zalo: editingItem?.data?.articleByCh?.zalo || editingItem?.articleByCh?.zalo || '',
    li: editingItem?.data?.articleByCh?.li || editingItem?.articleByCh?.li || '',
    yt: editingItem?.data?.articleByCh?.yt || editingItem?.articleByCh?.yt || '',
  }));

  const [posterSize, setPosterSize] = useState<PosterAspectRatio>(
    (editingItem?.data?.poster?.size as PosterAspectRatio) || '4:5',
  );
  const [posterSub, setPosterSub] = useState(editingItem?.data?.poster?.sub || '');
  const [posterInfo, setPosterInfo] = useState(editingItem?.data?.poster?.info || '');
  const [posterCta, setPosterCta] = useState(editingItem?.data?.poster?.cta || '');
  const [posterUploadedImg, setPosterUploadedImg] = useState<string>(editingItem?.data?.poster?.img || '');
  const [posterMode, setPosterMode] = useState<PosterMode>('ai');
  const [posterTemplates, setPosterTemplates] = useState<PosterTemplateItem[]>(DEFAULT_POSTER_TEMPLATES);
  const [posterTemplateId, setPosterTemplateId] = useState<string>(
    editingItem?.data?.poster?.tpl || 'campus-modern',
  );
  const [posterImageSize, setPosterImageSize] = useState<PosterImageSize>('2K');
  const [posterRefFiles, setPosterRefFiles] = useState<File[]>([]);
  const [posterJobId, setPosterJobId] = useState<string | null>(editingItem?.posterId || null);
  const [posterImageUrl, setPosterImageUrl] = useState(editingItem?.posterUrl || '');
  const [posterShowMockup, setPosterShowMockup] = useState(false);
  const [posterBusy, setPosterBusy] = useState(false);
  const [posterProgressText, setPosterProgressText] = useState('');

  const [videoRatio, setVideoRatio] = useState<'9:16' | '16:9'>(editingItem?.data?.video?.ratio || '9:16');
  const [vidDuration, setVidDuration] = useState<30 | 45 | 60>(45);
  const [vidQuality, setVidQuality] = useState<'final' | 'preview'>('final');
  const [vidTheme, setVidTheme] = useState<'auto' | 'dark-pink' | 'light-blue'>('auto');
  const [voices, setVoices] = useState<VoiceItem[]>(DEFAULT_VOICES);
  const [vidVoice, setVidVoice] = useState<string>('bschool-9s.wav');
  const [bgmTracks, setBgmTracks] = useState<BgmTrackItem[]>(DEFAULT_BGM_TRACKS);
  const [vidBgmTrack, setVidBgmTrack] = useState<string>('truyen_cam_hung_uplifting.mp3');
  const [vidImages, setVidImages] = useState<boolean>(true);
  const [vidUseFacts, setVidUseFacts] = useState<boolean>(true);
  const [videoJobId, setVideoJobId] = useState<string | null>(editingItem?.videoJobId || null);
  const [videoUrl, setVideoUrl] = useState(editingItem?.videoUrl || '');
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoProgressText, setVideoProgressText] = useState('');
  const [scenes, setScenes] = useState<VideoScene[]>(
    editingItem?.data?.video?.scenes?.length
      ? editingItem.data.video.scenes
      : [{ d: 3, tx: '', vo: '', sh: '' }],
  );
  const [activeSceneIdx, setActiveSceneIdx] = useState<number>(0);

  const [emailSrc, setEmailSrc] = useState<'' | 'html'>(editingItem?.data?.email?.src || '');
  const [emailHtml, setEmailHtml] = useState(editingItem?.data?.email?.html || '');
  const [emailSubA, setEmailSubA] = useState(editingItem?.data?.email?.sa || '');
  const [emailSubB, setEmailSubB] = useState(editingItem?.data?.email?.sb || '');
  const [emailPre, setEmailPre] = useState(editingItem?.data?.email?.pre || '');
  const [emailHead, setEmailHead] = useState(editingItem?.data?.email?.head || '');
  const [emailBody, setEmailBody] = useState(
    editingItem?.data?.email?.body || (editingItem?.type === 'email' ? editingItem.body : ''),
  );
  const [emailPts, setEmailPts] = useState(editingItem?.data?.email?.pts || '');
  const [emailCta, setEmailCta] = useState(editingItem?.data?.email?.cta || '');
  const [emailEnd, setEmailEnd] = useState(editingItem?.data?.email?.end || '');

  const [panels, setPanels] = useState<PanelItem[]>(() =>
    editingItem?.data?.panels?.length
      ? editingItem.data.panels
      : parsePanelsFromBody(editingItem?.type || initialType || 'leaflet', editingItem?.body),
  );

  // Backend artifacts
  const [contentId, setContentId] = useState<string | null>(editingItem?.contentId || null);
  const [designId, setDesignId] = useState<string | null>(editingItem?.designId || null);
  const [designPreviewUrl, setDesignPreviewUrl] = useState(editingItem?.designPreviewUrl || '');
  const [designHtml, setDesignHtml] = useState(editingItem?.aiHtml || '');
  const [designPreviewMissing, setDesignPreviewMissing] = useState(false);
  const [designNotes, setDesignNotes] = useState(editingItem?.brief?.designNotes || '');
  const [designBusy, setDesignBusy] = useState(false);
  const [designViewMode, setDesignViewMode] = useState<'editor' | 'preview'>(
    editingItem?.designPreviewUrl || editingItem?.aiHtml ? 'preview' : 'editor',
  );

  useEffect(() => {
    if (!designPreviewUrl && !designId) {
      setDesignPreviewMissing(false);
      return;
    }
    if (designHtml) {
      setDesignPreviewMissing(false);
      return;
    }
    let cancelled = false;
    const probeUrl = designPreviewUrl ? apiUrl(designPreviewUrl) : '';
    if (!probeUrl) return;
    fetch(probeUrl)
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          setDesignPreviewMissing(true);
        } else {
          setDesignPreviewMissing(false);
        }
      })
      .catch(() => {
        if (!cancelled) setDesignPreviewMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [designPreviewUrl, designId, designHtml]);
  const [designZoom, setDesignZoom] = useState<number>(editingItem?.data?.aiZoom || 0.5);
  const [autoGenDesign, setAutoGenDesign] = useState<boolean>(true);
  const [previewEmailSub, setPreviewEmailSub] = useState<'a' | 'b'>('a');
  const [undoSnapshot, setUndoSnapshot] = useState<{
    title: string;
    articleByCh: Record<Platform, string>;
    posterSub: string;
    posterInfo: string;
    posterCta: string;
    scenes: VideoScene[];
    emailSubA: string;
    emailSubB: string;
    emailPre: string;
    emailHead: string;
    emailBody: string;
    emailPts: string;
    emailCta: string;
    emailEnd: string;
    panels: PanelItem[];
  } | null>(null);

  // Step 4: Kiểm tra & Lưu
  const [aiLabeled, setAiLabeled] = useState(false);
  const [auditBusy, setAuditBusy] = useState(false);
  const [auditDetails, setAuditDetails] = useState<ContentAuditResponse | null>(null);
  const [auditError, setAuditError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pvMenuOpen, setPvMenuOpen] = useState<'design' | 'poster' | 'video' | null>(null);
  const setStatusMsg = (msg: string) => {
    if (msg && !msg.startsWith('Đang ')) {
      onToast?.(msg);
    }
  };
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (!pvMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.pv-dd')) return;
      setPvMenuOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPvMenuOpen(null);
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [pvMenuOpen]);

  useEffect(() => {
    let active = true;
    campaignAiApi
      .listPosterTemplates()
      .then((res) => {
        if (!active) return;
        const raw = Array.isArray(res) ? res : res?.templates;
        if (Array.isArray(raw) && raw.length > 0) {
          const normalized: PosterTemplateItem[] = raw
            .map((t): PosterTemplateItem | null => {
              const id = String(
                (t as { id?: string; template_id?: string }).id ||
                  (t as { template_id?: string }).template_id ||
                  '',
              );
              const name = String(t.name || id);
              return id ? { ...t, id, name } : null;
            })
            .filter((x): x is PosterTemplateItem => x !== null);
          if (normalized.length > 0) {
            setPosterTemplates(normalized);
            setPosterTemplateId((prev) =>
              normalized.some((t) => t.id === prev) ? prev : String(normalized[0].id),
            );
          }
        }
      })
      .catch(() => {});

    campaignAiApi
      .listVoices()
      .then((res) => {
        if (!active || !Array.isArray(res?.voices) || !res.voices.length) return;
        setVoices(res.voices);
        setVidVoice((prev) => (res.voices!.some((v) => v.id === prev) ? prev : res.voices![0].id));
      })
      .catch(() => {});

    campaignAiApi
      .listBgm()
      .then((res) => {
        if (!active || !Array.isArray(res?.tracks) || !res.tracks.length) return;
        setBgmTracks(res.tracks);
        setVidBgmTrack((prev) =>
          !prev || res.tracks!.some((t) => t.id === prev) ? prev : res.tracks![0].id,
        );
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const handleTopicChange = (nextTopic: string) => {
    setTopic(nextTopic);
    if (!factsCustomized) {
      setFacts(resolveDefaultFacts({ topic: nextTopic, program, audience }));
    }
  };

  const handleProgramChange = (nextProgram: string) => {
    setProgram(nextProgram);
    if (!factsCustomized) {
      setFacts(resolveDefaultFacts({ topic, program: nextProgram, audience }));
    }
  };

  const handleAudienceChange = (nextAudience: string) => {
    setAudience(nextAudience);
    if (!factsCustomized) {
      setFacts(resolveDefaultFacts({ topic, program, audience: nextAudience }));
    }
  };

  const handleResetFacts = () => {
    setFacts(resolveDefaultFacts({ topic, program, audience }));
    setFactsCustomized(false);
  };

  const handleUpdateFact = (idx: number, field: 'label' | 'value', val: string) => {
    setFactsCustomized(true);
    setFacts((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
  };

  const handleAddFact = () => {
    setFactsCustomized(true);
    setFacts((prev) => [...prev, { label: '', value: '', ok: true }]);
  };

  const handleRemoveFact = (idx: number) => {
    setFactsCustomized(true);
    setFacts((prev) => prev.filter((_, i) => i !== idx));
  };

  const resetArtifactsFor = (nextType: ContentType) => {
    setContentId(null);
    setDesignId(null);
    setDesignPreviewUrl('');
    setDesignHtml('');
    setDesignViewMode('editor');
    setUndoSnapshot(null);
    setPosterJobId(null);
    setPosterImageUrl('');
    setPosterShowMockup(false);
    setPosterProgressText('');
    setVideoJobId(null);
    setVideoUrl('');
    setVideoProgressText('');
    setActiveSceneIdx(0);
    setApiError('');
    setAuditDetails(null);
    setAuditError('');
    setStatusMsg('');
    if (nextType === 'brochure' || nextType === 'leaflet') {
      setPanels(defaultPanelsFor(nextType));
    }
  };

  const handleSelectType = (nextType: ContentType) => {
    setType(nextType);
    resetArtifactsFor(nextType);
    setStep(2);
  };

  const handleUndoAi = () => {
    if (!undoSnapshot) return;
    setTitle(undoSnapshot.title);
    setArticleByCh(undoSnapshot.articleByCh);
    setPosterSub(undoSnapshot.posterSub);
    setPosterInfo(undoSnapshot.posterInfo);
    setPosterCta(undoSnapshot.posterCta);
    setScenes(undoSnapshot.scenes);
    setEmailSubA(undoSnapshot.emailSubA);
    setEmailSubB(undoSnapshot.emailSubB);
    setEmailPre(undoSnapshot.emailPre);
    setEmailHead(undoSnapshot.emailHead);
    setEmailBody(undoSnapshot.emailBody);
    setEmailPts(undoSnapshot.emailPts);
    setEmailCta(undoSnapshot.emailCta);
    setEmailEnd(undoSnapshot.emailEnd);
    setPanels(undoSnapshot.panels);
    setUndoSnapshot(null);
    setStatusMsg('Đã hoàn tác về nội dung trước khi AI tạo.');
  };

  const handleRunAi = async () => {
    setUndoSnapshot({
      title,
      articleByCh: { ...articleByCh },
      posterSub,
      posterInfo,
      posterCta,
      scenes: scenes.map((s) => ({ ...s })),
      emailSubA,
      emailSubB,
      emailPre,
      emailHead,
      emailBody,
      emailPts,
      emailCta,
      emailEnd,
      panels: panels.map((p) => ({ ...p })),
    });
    setAiModalOpen(false);
    setBusy(true);
    setApiError('');
    setStatusMsg('Đang tạo nội dung...');

    const basePayload: CampaignContentPayload = {
      purpose: topic,
      audience,
      tone,
      industry: program || null,
      emphasis: briefMsg.trim() || null,
      facts: factsListToRecord(facts),
      template_slots:
        type === 'brochure' ? BROCHURE_SLOTS : type === 'leaflet' ? LEAFLET_SLOTS : [],
      language: 'vi',
    };

    try {
      let warnings: string[] = [];
      let newContentId: string | null = null;

      if (type === 'article') {
        const res = await campaignAiApi.generateArticle({
          ...basePayload,
          channels: CHANNEL_ORDER,
        });
        const byCh = Object.fromEntries(
          res.versions.map((v) => [v.channel, formatArticleVersion(v)]),
        ) as Partial<Record<Platform, string>>;
        const fallback = res.versions[0] ? formatArticleVersion(res.versions[0]) : '';
        setArticleByCh({
          fb: byCh.fb ?? fallback,
          ig: byCh.ig ?? fallback,
          tt: byCh.tt ?? fallback,
          zalo: byCh.zalo ?? fallback,
          li: byCh.li ?? fallback,
          yt: byCh.yt ?? fallback,
        });
        newContentId = res.content_id;
        setContentId(res.content_id);
        warnings = res.warnings || [];
      } else if (type === 'email') {
        const res = await campaignAiApi.generateEmailContent(basePayload);
        setEmailSubA(res.subject_options[0] || '');
        setEmailSubB(res.subject_options[1] || '');
        setEmailPre(res.preheader || '');
        setEmailHead(res.heading || '');
        setEmailBody(res.body || '');
        setEmailPts((res.key_points || []).join('\n'));
        setEmailCta(res.cta_label || '');
        setEmailEnd(res.closing || '');
        newContentId = res.content_id;
        setContentId(res.content_id);
        setDesignId(null);
        setDesignPreviewUrl('');
        setDesignHtml('');
        setDesignViewMode('editor');
        warnings = res.warnings || [];
      } else if (type === 'brochure') {
        const res = await campaignAiApi.generateBrochureContent(basePayload);
        const bySlot = Object.fromEntries(res.sections.map((s) => [s.slot, s]));
        const ordered = BROCHURE_SLOTS.map((slot, idx) => {
          const sec = bySlot[slot] || res.sections[idx];
          if (!sec) return { slot, h: '', t: '' };
          const pts = (sec.key_points || []).map((k) => `• ${k}`).join('\n');
          return {
            slot: sec.slot || slot,
            h: sec.heading || '',
            t: [sec.body || '', pts].filter(Boolean).join('\n\n'),
          };
        });
        setPanels(ordered);
        newContentId = res.content_id;
        setContentId(res.content_id);
        setDesignId(null);
        setDesignPreviewUrl('');
        setDesignHtml('');
        setDesignViewMode('editor');
        warnings = res.warnings || [];
      } else if (type === 'leaflet') {
        const res = await campaignAiApi.generateLeafletContent(basePayload);
        const backExtra = res.cta_label ? `\n\n${res.cta_label}` : '';
        setPanels([
          {
            slot: res.front.slot || 'front',
            h: res.front.heading,
            t: [res.front.body, ...(res.front.key_points || []).map((k) => `• ${k}`)]
              .filter(Boolean)
              .join('\n\n'),
          },
          {
            slot: res.back.slot || 'back',
            h: res.back.heading,
            t:
              [res.back.body, ...(res.back.key_points || []).map((k) => `• ${k}`)]
                .filter(Boolean)
                .join('\n\n') + backExtra,
          },
        ]);
        newContentId = res.content_id;
        setContentId(res.content_id);
        setDesignId(null);
        setDesignPreviewUrl('');
        setDesignHtml('');
        setDesignViewMode('editor');
        warnings = res.warnings || [];
      } else if (type === 'poster') {
        const sizeMap: Record<
          PosterAspectRatio,
          '1080x1080' | '1080x1350' | '1080x1920' | '1200x628'
        > = {
          '1:1': '1080x1080',
          '4:5': '1080x1350',
          '9:16': '1080x1920',
          '16:9': '1200x628',
        };
        const res = await campaignAiApi.generatePosterContent({
          ...basePayload,
          size: sizeMap[posterSize],
        });
        if (res.headline) setTitle(res.headline);
        if (res.subheadline) setPosterSub(res.subheadline);
        if (res.bullet_points?.length) setPosterInfo(res.bullet_points.join('\n'));
        if (res.cta_label) setPosterCta(res.cta_label);
        newContentId = res.content_id;
        setContentId(res.content_id);
        warnings = res.warnings || [];
      } else if (type === 'video') {
        const res = await campaignAiApi.generateVideoContent({
          ...basePayload,
          duration_seconds: vidDuration,
          aspect_ratio: videoRatio,
        });
        if (res.title) setTitle(res.title);
        setScenes(
          res.scenes.map((s) => ({
            tx: s.on_screen_text || '',
            vo: s.voiceover,
            sh: s.visual,
            d: s.duration_seconds,
          })),
        );
        setActiveSceneIdx(0);
        newContentId = res.content_id;
        setContentId(res.content_id);
        warnings = res.warnings || [];
      }

      const warnSuffix = warnings.length ? ` (Lưu ý: ${warnings.join(' | ')})` : '';
      if (isDesignType(type) && autoGenDesign && newContentId) {
        setStatusMsg(`Đã tạo nội dung! Đang thiết kế AI cho ${TYPE_META[type].label}...`);
        setDesignBusy(true);
        try {
          const dj = await campaignAiApi.generateDesign(type, newContentId, designNotes);
          setDesignId(dj.design_id);
          setDesignPreviewUrl(dj.preview_url || '');
          const html = await campaignAiApi.fetchDesignHtml(dj.design_id);
          setDesignHtml(html);
          setDesignViewMode('preview');
          setStatusMsg(`Đã tạo nội dung và thiết kế AI.${warnSuffix}`);
        } catch (dErr) {
          setApiError(`Đã tạo nội dung nhưng lỗi sinh thiết kế AI: ${(dErr as Error).message}`);
          setStatusMsg(`Đã tạo nội dung.${warnSuffix}`);
        } finally {
          setDesignBusy(false);
        }
      } else {
        setStatusMsg(`Đã tạo nội dung thành công!${warnSuffix}`);
      }
    } catch (err) {
      setStatusMsg('');
      setApiError(`Lỗi tạo nội dung: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateDesign = async () => {
    if (!isDesignType(type)) return;
    if (!contentId) {
      setApiError('Hãy bấm "AI tạo" để sinh nội dung trước khi tạo thiết kế AI.');
      return;
    }
    setDesignBusy(true);
    setApiError('');
    setStatusMsg(`Đang gọi AI thiết kế ${TYPE_META[type].label}...`);
    try {
      const dj = await campaignAiApi.generateDesign(type, contentId, designNotes);
      setDesignId(dj.design_id);
      setDesignPreviewUrl(dj.preview_url || '');
      const html = await campaignAiApi.fetchDesignHtml(dj.design_id);
      setDesignHtml(html);
      setDesignViewMode('preview');
      setStatusMsg('Đã tạo thiết kế AI thành công.');
    } catch (err) {
      setStatusMsg('');
      setApiError(`Lỗi tạo thiết kế AI: ${(err as Error).message}`);
    } finally {
      setDesignBusy(false);
    }
  };

  const handleDownloadHtml = () => {
    const html =
      designHtml ||
      (type === 'email'
        ? buildFallbackEmailHtml({
            sa: emailSubA,
            pre: emailPre,
            head: emailHead,
            body: emailBody,
            pts: emailPts,
            cta: emailCta,
            end: emailEnd,
          })
        : '');
    if (!html) return;
    triggerBlobDownload(
      `gdu-${type}-${(designId || 'draft').slice(0, 8)}.html`,
      new Blob([html], { type: 'text/html;charset=utf-8' }),
    );
  };

  const handleDownloadPdf = async () => {
    if (!designId) {
      setApiError('Chưa có thiết kế AI để xuất PDF. Hãy bấm "Tạo thiết kế AI" trước.');
      return;
    }
    setDesignBusy(true);
    setApiError('');
    setStatusMsg('Đang xuất PDF qua Gotenberg...');
    try {
      const blob = await campaignAiApi.downloadDesignPdf(designId);
      triggerBlobDownload(`gdu-${type}-${designId.slice(0, 8)}.pdf`, blob);
      setStatusMsg('Đã tải xuống file PDF thành công!');
    } catch (err) {
      setStatusMsg('');
      setApiError(`Không xuất được PDF: ${(err as Error).message}`);
    } finally {
      setDesignBusy(false);
    }
  };

  const handleRenderPoster = async () => {
    const prompt = buildPosterRenderPrompt(title, posterSub, posterInfo, posterCta);
    if (!prompt.trim()) {
      setApiError('Vui lòng nhập tiêu đề hoặc thông tin poster trước khi vẽ ảnh.');
      return;
    }
    setPosterBusy(true);
    setApiError('');
    setPosterShowMockup(false);
    setPosterProgressText('Đang gửi yêu cầu tạo poster lên máy chủ...');
    try {
      const created = await campaignAiApi.createPoster({
        prompt,
        mode: posterMode,
        templateId: posterMode === 'template' ? posterTemplateId : null,
        aspectRatio: posterSize,
        imageSize: posterImageSize,
        images: posterRefFiles,
      });
      const id = String(created.poster_id || created.id || '');
      if (!id) throw new Error('Backend không trả về poster_id.');
      setPosterJobId(id);
      await campaignAiApi.pollPoster(id, (st) => {
        setPosterProgressText(`Trạng thái: ${st.status || 'processing'} (${id.slice(0, 8)}...)`);
      });
      setPosterImageUrl(campaignAiApi.posterImageUrl(id, true));
      setPosterProgressText('');
      setStatusMsg('Đã tạo ảnh poster thành công.');
    } catch (err) {
      setPosterProgressText('');
      setApiError(`Lỗi vẽ ảnh Poster: ${(err as Error).message}`);
    } finally {
      setPosterBusy(false);
    }
  };

  const handleRenderVideo = async () => {
    const sceneText = scenes
      .map((s, idx) => `Cảnh ${idx + 1} (${s.d}s): ${s.tx}. Lời đọc: ${s.vo}. Hình ảnh: ${s.sh}.`)
      .join(' ');
    const basePrompt =
      briefMsg.trim() ||
      `Tạo video marketing ${topic.toLowerCase()}${program ? ` ngành ${program}` : ''} tại Đại học Gia Định (GDU) dành cho ${audience}. Giọng văn: ${tone}. ${sceneText}`;
    const factsStr = vidUseFacts
      ? facts
          .filter((f) => f.label.trim() && f.value.trim())
          .map((f) => `${f.label}: ${f.value}`)
          .join('; ')
      : '';
    const prompt = [basePrompt, factsStr ? `Số liệu chính xác bắt buộc dùng: ${factsStr}.` : '']
      .filter(Boolean)
      .join(' ');

    setVideoBusy(true);
    setApiError('');
    setVideoProgressText('Đang gửi yêu cầu render video lên máy chủ...');
    try {
      const created = await campaignAiApi.generateVideoProject({
        prompt,
        theme: vidTheme,
        target_duration_sec: vidDuration,
        allow_image_scenes: vidImages,
        creative_mode: 'dynamic_html',
        quality: vidQuality,
        aspect_ratio: videoRatio,
        render_video: true,
        voice: vidVoice || null,
        enable_bgm: Boolean(vidBgmTrack),
        bgm_name: vidBgmTrack || null,
      });
      const id = String(created.job_id || '');
      if (!id) throw new Error('Backend không trả về job_id.');
      setVideoJobId(id);
      const done = await campaignAiApi.pollVideoJob(
        id,
        (st) => {
          const pct = typeof st.progress === 'number' ? ` (${Math.round(st.progress)}%)` : '';
          setVideoProgressText(`${st.stage || st.status || 'processing'}${pct}`);
        },
        created.status_url,
      );
      setVideoUrl(campaignAiApi.videoFileUrl(id, done.video_url || created.video_url));
      setVideoProgressText('');
      setStatusMsg('Đã render video AI thành công!');
    } catch (err) {
      setVideoProgressText('');
      setApiError(`Lỗi render Video AI: ${(err as Error).message}`);
    } finally {
      setVideoBusy(false);
    }
  };

  const collectTextForAudit = (): string => {
    if (type === 'article') {
      return (
        articleByCh[activeCh] ||
        articleByCh.fb ||
        CHANNEL_ORDER.map((k) => articleByCh[k])
          .filter(Boolean)
          .join('\n')
      );
    }
    if (type === 'poster') return [title, posterSub, posterInfo, posterCta].filter(Boolean).join('\n');
    if (type === 'email') {
      return [emailSubA, emailSubB, emailPre, emailHead, emailBody, emailPts, emailCta, emailEnd]
        .filter(Boolean)
        .join('\n');
    }
    if (type === 'brochure' || type === 'leaflet') {
      return panels.map((p) => `${p.h}\n${p.t}`).join('\n\n');
    }
    return scenes.map((s) => `${s.tx}\n${s.vo}`).join('\n');
  };

  const runAudit = async () => {
    const text = collectTextForAudit().trim();
    if (!text) {
      setAuditDetails(null);
      setAuditError('Chưa có nội dung để kiểm duyệt.');
      return;
    }
    setAuditBusy(true);
    setAuditError('');
    try {
      const res = await campaignAiApi.auditContentStrict(text, factsListToRecord(facts));
      setAuditDetails(res);
    } catch (err) {
      setAuditDetails(null);
      setAuditError(`Không thể gọi API kiểm duyệt (/v1/content/audit): ${(err as Error).message}`);
    } finally {
      setAuditBusy(false);
    }
  };

  const buildSummaryBody = (): string => {
    if (type === 'article') return articleByCh[activeCh] || articleByCh.fb || briefMsg;
    if (type === 'poster') return [posterSub, posterInfo, posterCta].filter(Boolean).join(' | ');
    if (type === 'video')
      return scenes.map((s, i) => `Cảnh ${i + 1} (${s.d}s): ${s.tx} — ${s.vo}`).join('\n');
    if (type === 'email') return [emailHead, emailBody, emailPts, emailEnd].filter(Boolean).join('\n\n');
    return panels.map((p) => `${p.h}: ${p.t}`).filter(Boolean).join('\n');
  };

  const touch = () => {
    if (!isEditMode) return;
    if (itemStatus !== 'draft') {
      const nextVer = itemVer + 1;
      setItemStatus('draft');
      setItemVer(nextVer);
      onToast?.(`Nội dung đã đổi nên quay về bản nháp, phiên bản ${nextVer}. Cần gửi duyệt lại.`);
    }
  };

  const handlePosterSingleUpload = (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      onToast?.('Chọn ảnh PNG, JPG hoặc WebP.');
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(url);
      onToast?.('Không đọc được ảnh này. Thử file khác.');
    };
    img.onload = () => {
      const scale = Math.min(1, 1350 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * scale);
      cv.height = Math.round(img.height * scale);
      const ctx = cv.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
      }
      URL.revokeObjectURL(url);
      setPosterUploadedImg(cv.toDataURL('image/jpeg', 0.85));
      const ratio = img.width / img.height;
      const targets: Array<[PosterAspectRatio, number]> = [
        ['1:1', 1],
        ['4:5', 0.8],
        ['9:16', 9 / 16],
        ['16:9', 16 / 9],
      ];
      targets.sort((a, b) => Math.abs(a[1] - ratio) - Math.abs(b[1] - ratio));
      setPosterSize(targets[0][0]);
      touch();
      onToast?.('Đã thêm ảnh thiết kế sẵn');
    };
    img.src = url;
  };

  const handleEmailHtmlFile = (file: File | undefined) => {
    if (!file) return;
    if (!/\.html?$/i.test(file.name)) {
      onToast?.('Chọn file .html hoặc .htm. Nếu có file ZIP, hãy giải nén trước.');
      return;
    }
    if (file.size > 512_000) {
      onToast?.('File lớn hơn 500 KB. Thay ảnh nhúng trong file bằng link ảnh rồi tải lại.');
      return;
    }
    void file.text().then((txt) => {
      if (!txt.trim()) {
        onToast?.('File đang trống.');
        return;
      }
      setEmailHtml(txt);
      const parsed = parseEmailHtml(txt);
      if (!emailSubA.trim() && parsed.tt) setEmailSubA(parsed.tt);
      touch();
      onToast?.(`Đã tải “${file.name}”`);
    });
  };

  const insertEmailToken = (token: string) => {
    const el = document.querySelector<HTMLTextAreaElement>('textarea.code');
    if (!el) {
      setEmailHtml((prev) => prev + token);
      touch();
      return;
    }
    const start = el.selectionStart ?? emailHtml.length;
    const end = el.selectionEnd ?? emailHtml.length;
    const next = emailHtml.slice(0, start) + token + emailHtml.slice(end);
    setEmailHtml(next);
    touch();
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    }, 0);
  };

  const buildCurrentPayload = (status: ContentStatus): Omit<ContentItem, 'id' | 'at'> => ({
    type,
    title: title.trim() || `${TYPE_META[type].label} mới`,
    campId,
    status,
    by: editingItem?.by || 'Bạn',
    created: editingItem?.created,
    ver: itemVer,
    mode: contentId || designId || posterImageUrl || videoUrl ? 'ai' : 'manual',
    exp: expDate || undefined,
    body: buildSummaryBody(),
    tags: tags.length ? tags : [program, topic].filter(Boolean),
    aiLabeled,
    brief: { topic, prog: program, aud: audience, tone, msg: briefMsg, designNotes },
    data: {
      articleByCh: type === 'article' ? articleByCh : undefined,
      poster:
        type === 'poster'
          ? {
              tpl: posterTemplateId,
              size: posterSize,
              title,
              sub: posterSub,
              info: posterInfo,
              cta: posterCta,
              img: posterUploadedImg || undefined,
            }
          : undefined,
      video: type === 'video' ? { ratio: videoRatio, scenes } : undefined,
      email:
        type === 'email'
          ? {
              sa: emailSubA,
              sb: emailSubB,
              pre: emailPre,
              head: emailHead,
              body: emailBody,
              pts: emailPts,
              cta: emailCta,
              end: emailEnd,
              src: emailSrc,
              html: emailHtml,
            }
          : undefined,
      panels: type === 'brochure' || type === 'leaflet' ? panels : undefined,
      aiView: designViewMode === 'preview',
      aiZoom: designZoom,
    },
    contentId: contentId || undefined,
    designId: designId || undefined,
    designPreviewUrl: designPreviewUrl || undefined,
    aiHtml: designHtml || undefined,
    posterId: posterJobId || undefined,
    posterUrl: posterImageUrl || undefined,
    videoJobId: videoJobId || undefined,
    videoUrl: videoUrl || undefined,
    articleByCh: type === 'article' ? articleByCh : undefined,
  });

  const buildCurrentContentItem = (): ContentItem => ({
    ...buildCurrentPayload(itemStatus),
    id: editingItem?.id || 'preview_temp',
    at: editingItem?.at || new Date().toISOString().slice(0, 16),
  });

  const localAudit = auditContentLocal(buildCurrentContentItem());

  const save = (status: ContentStatus) => {
    if (status === 'review' && !localAudit.pass) {
      document.getElementById('chk')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      onToast?.('Chưa gửi được. Sửa các mục được đánh dấu trong phần kiểm tra.');
      return;
    }
    const payload = buildCurrentPayload(status);
    setItemStatus(status);
    onSaveContent(payload, editingItem?.id);
  };

  const totalVideoSec = scenes.reduce((sum, s) => sum + (Number(s.d) || 0), 0);
  const currentScene = scenes[Math.min(activeSceneIdx, Math.max(0, scenes.length - 1))] || {
    d: 3,
    tx: '',
    vo: '',
    sh: '',
  };
  const aiHasDesign = Boolean(designPreviewUrl || designHtml);
  const aiDesignActive = aiHasDesign && designViewMode === 'preview';
  const fallbackEmailHtml = renderEmailHtmlDoc(
    {
      sa: emailSubA,
      pre: emailPre,
      head: emailHead,
      body: emailBody,
      pts: emailPts,
      cta: emailCta,
      end: emailEnd,
      src: emailSrc,
      html: emailHtml,
    },
    'Minh Anh',
    false,
  );

  const renderDesignAiToolbar = () => {
    if (!isDesignType(type)) return null;
    if (!aiHasDesign) {
      return contentId ? (
        <div className="row mts" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button
            className="btn s p"
            type="button"
            disabled={designBusy}
            onClick={() => void handleGenerateDesign()}
          >
            <Icon name="sparkles" size={14} />
            {designBusy ? 'Đang thiết kế AI...' : 'Tạo thiết kế AI'}
          </button>
        </div>
      ) : null;
    }

    return (
      <div className="row sp" style={{ marginBottom: 8, gap: 8, alignItems: 'center', flexWrap: 'nowrap' }}>
        <div className="seg" role="group" aria-label="Chế độ xem">
          <button
            type="button"
            aria-pressed={aiDesignActive}
            onClick={() => setDesignViewMode('preview')}
          >
            Thiết kế AI
          </button>
          <button
            type="button"
            aria-pressed={!aiDesignActive}
            onClick={() => setDesignViewMode('editor')}
          >
            Khung mẫu cơ bản
          </button>
        </div>
        <div className="pv-dd">
          <button
            type="button"
            className="btn s"
            aria-haspopup="menu"
            aria-expanded={pvMenuOpen === 'design'}
            onClick={() => setPvMenuOpen((cur) => (cur === 'design' ? null : 'design'))}
          >
            <Icon name="ellipsis-vertical" size={14} />
            Thao tác ▾
          </button>
          {pvMenuOpen === 'design' && (
            <div className="pv-dd-menu" role="menu">
              {designPreviewUrl && (
                <a
                  role="menuitem"
                  href={apiUrl(designPreviewUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setPvMenuOpen(null)}
                >
                  <Icon name="external-link" size={14} />
                  Mở tab mới
                </a>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setPvMenuOpen(null);
                  handleDownloadHtml();
                }}
              >
                <Icon name="download" size={14} />
                Tải HTML
              </button>
              {(type === 'brochure' || type === 'leaflet') && designId && (
                <button
                  type="button"
                  role="menuitem"
                  disabled={designBusy}
                  onClick={() => {
                    setPvMenuOpen(null);
                    void handleDownloadPdf();
                  }}
                >
                  <Icon name="file-text" size={14} />
                  Xuất PDF
                </button>
              )}
              <hr />
              <button
                type="button"
                role="menuitem"
                disabled={designBusy || !contentId}
                onClick={() => {
                  setPvMenuOpen(null);
                  void handleGenerateDesign();
                }}
              >
                <Icon name="refresh-cw" size={14} />
                Tạo lại thiết kế AI
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <button className="back" onClick={onBack}>
        ← Kho nội dung
      </button>
      <div className="head" style={{ marginBottom: 14 }}>
        <div className="row">
          <h1>{isEditMode ? 'Chỉnh sửa nội dung' : 'Tạo nội dung'}</h1>
          {(!isEditMode && step > 1) || isEditMode ? (
            <span className={`cty t-${type}`}>
              <Icon name={TYPE_META[type].icon} size={14} />
              {TYPE_META[type].label}
            </span>
          ) : null}
        </div>
      </div>

      {/* Step Bar (chỉ hiển thị khi tạo mới) */}
      {!isEditMode && (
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
      )}

      {apiError && (
        <div
          style={{
            marginBottom: 14,
            padding: '10px 14px',
            borderRadius: 10,
            border: '1px solid #FECACA',
            background: '#FEF2F2',
            color: '#991B1B',
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <span>{apiError}</span>
          <button className="btn s" onClick={() => setApiError('')}>
            Đóng
          </button>
        </div>
      )}


      {/* BƯỚC 1: CHỌN LOẠI */}
      {step === 1 && (
        <>
          <h2 className="cq">Bạn muốn tạo loại nội dung nào?</h2>
          <div className="tcs">
            {(Object.keys(TYPE_META) as ContentType[]).map((k) => (
              <button
                key={k}
                className={`t-${k}`}
                aria-pressed={type === k && step > 1}
                onClick={() => handleSelectType(k)}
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

      {/* BƯỚC 2: THÔNG TIN CHUNG */}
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
              <select value={topic} onChange={(e) => handleTopicChange(e.target.value)}>
                <option value="Open Day">Open Day</option>
                <option value="Tuyển sinh đại học 2027">Tuyển sinh đại học 2027</option>
                <option value="Học bổng">Học bổng</option>
                <option value="Giới thiệu ngành học">Giới thiệu ngành học</option>
              </select>
            </label>
            <label className="f">
              Ngành (không bắt buộc)
              <select value={program} onChange={(e) => handleProgramChange(e.target.value)}>
                <option value="">Không chọn</option>
                <option value="Công nghệ thông tin">Công nghệ thông tin</option>
                <option value="Quản trị kinh doanh">Quản trị kinh doanh</option>
                <option value="Marketing">Marketing</option>
                <option value="Thạc sĩ Quản trị kinh doanh">Thạc sĩ Quản trị kinh doanh</option>
              </select>
            </label>
            <label className="f">
              Người đọc
              <select value={audience} onChange={(e) => handleAudienceChange(e.target.value)}>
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

      {/* BƯỚC 3: SOẠN NỘI DUNG / CHỈNH SỬA NỘI DUNG */}
      {(isEditMode || step === 3) && (
        <>
          <section className="panel out">
            <div className="row sp" style={{ marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
              {isEditMode ? (
                <label style={{ flex: 1, minWidth: 220 }}>
                  <span className="sm mute">Tên trong kho</span>
                  <input
                    className="in"
                    style={{ width: '100%', fontWeight: 600 }}
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </label>
              ) : (
                <div />
              )}
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                {isEditMode && (
                  <>
                    <span
                      className={`tag ${
                        isExpired(buildCurrentContentItem())
                          ? 'bad'
                          : itemStatus === 'approved'
                          ? 'good'
                          : itemStatus === 'review'
                          ? 'warn'
                          : ''
                      }`}
                    >
                      {isExpired(buildCurrentContentItem())
                        ? 'Hết hạn'
                        : itemStatus === 'approved'
                        ? 'Đã duyệt'
                        : itemStatus === 'review'
                        ? 'Chờ duyệt'
                        : 'Bản nháp'}
                    </span>
                    <span className="sm mute">Bản {itemVer}</span>
                  </>
                )}
                {undoSnapshot && (
                  <button className="btn" type="button" onClick={handleUndoAi}>
                    ↩ Hoàn tác
                  </button>
                )}
                {!(type === 'email' && emailSrc === 'html') && (
                  <button
                    className="btn aib"
                    disabled={busy || designBusy}
                    onClick={() => setAiModalOpen(true)}
                  >
                    <Icon name="sparkles" />
                    {busy || designBusy ? 'Đang tạo...' : 'AI tạo'}
                  </button>
                )}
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

            {isEditMode && (
              <>
                <div className="expbox">
                  <label className="sm">
                    <b>Hết hạn sử dụng</b>
                    <input
                      className="in"
                      type="date"
                      value={expDate}
                      disabled={role === 'staff' && itemStatus === 'approved'}
                      onChange={(e) => setExpDate(e.target.value)}
                    />
                  </label>
                  {expDate && (
                    <button
                      type="button"
                      className="btn s"
                      disabled={role === 'staff' && itemStatus === 'approved'}
                      onClick={() => setExpDate('')}
                    >
                      Bỏ hạn
                    </button>
                  )}
                  <span className={`sm ${expDate && isExpired(buildCurrentContentItem()) ? 'dn' : 'mute'}`}>
                    {expDate && isExpired(buildCurrentContentItem())
                      ? 'Đã hết hạn, không đăng hoặc gửi được nữa.'
                      : expDate
                      ? `Hết hạn ngày ${formatDisplayDate(expDate)}. Sau ngày này hệ thống tự chặn đăng, gửi và chạy quảng cáo.`
                      : 'Không giới hạn. Nên đặt hạn cho nội dung có mốc thời gian.'}
                  </span>
                </div>
                <TagEditorBox
                  tags={tags}
                  brief={{ topic, prog: program, aud: audience, tone, msg: briefMsg }}
                  allContents={allContents}
                  onChange={(nextTags) => setTags(nextTags)}
                  onToast={onToast}
                />
                {editingItem && (
                  <section className="usebox">
                    <div className="row sp">
                      <h3>Chiến dịch: {camps.find((cp) => cp.id === campId)?.name || 'Chưa gán'}</h3>
                      {onDuplicate && (
                        <button
                          type="button"
                          className="btn s"
                          onClick={() => {
                            setDupName(`${title} (bản sao)`);
                            setDupCamp(campId);
                            setDupExp(expDate && isExpired(buildCurrentContentItem()) ? '' : expDate);
                            setDupModalOpen(true);
                          }}
                        >
                          <Icon name="copy" size={14} />
                          Nhân bản
                        </button>
                      )}
                    </div>
                    <p className="sm mute mts">
                      Nội dung này dùng được cho mọi chiến dịch sau khi duyệt. Muốn sửa riêng cho một đợt khác, hãy nhân bản.
                    </p>
                  </section>
                )}
              </>
            )}

            {/* 1. ARTICLE */}
            {type === 'article' && (
              <div className="edit article">
                <div>
                  <div className="sub">Phiên bản theo kênh</div>
                  <div className="chips">
                    {CHANNEL_ORDER.map((k) => (
                      <button key={k} aria-pressed={activeCh === k} onClick={() => setActiveCh(k)}>
                        <span className={`ch c-${k}`} />
                        {CHANNEL_SHORT[k]}
                      </button>
                    ))}
                  </div>
                  <label className="f">
                    Nội dung
                    <AutoTextarea
                      rows={8}
                      maxHeight={520}
                      value={articleByCh[activeCh]}
                      onChange={(e) => {
                        touch();
                        setArticleByCh((p) => ({ ...p, [activeCh]: e.target.value }));
                      }}
                      placeholder={`Viết hoặc dán nội dung cho ${CHANNEL_SHORT[activeCh]}`}
                    />
                  </label>
                  <div className="row" style={{ flexWrap: 'wrap' }}>
                    <button
                      className="btn s"
                      onClick={() => {
                        const src = articleByCh[activeCh];
                        if (!src.trim()) return;
                        touch();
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
                        const parts = (articleByCh[activeCh] || '').split('\n\n');
                        if (parts.length < 4) {
                          onToast?.('Bài đã ngắn, không cắt thêm để giữ đủ thông tin.');
                          return;
                        }
                        parts.splice(1, 1);
                        touch();
                        setArticleByCh((prev) => ({ ...prev, [activeCh]: parts.join('\n\n') }));
                      }}
                    >
                      Rút ngắn
                    </button>
                    <button
                      className="btn s"
                      onClick={() => {
                        void navigator.clipboard?.writeText(articleByCh[activeCh] || '');
                        onToast?.('Đã sao chép nội dung vào clipboard.');
                      }}
                    >
                      Sao chép
                    </button>
                  </div>
                </div>
                <div id="pv">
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
              </div>
            )}

            {/* 2. POSTER */}
            {type === 'poster' && (
              <div className="edit poster">
                <div>
                  {posterUploadedImg ? (
                    <div className="row sp" style={{ marginBottom: 14 }}>
                      <span className="sm mute">Đang dùng ảnh thiết kế sẵn tải lên.</span>
                      <button
                        type="button"
                        className="btn s"
                        onClick={() => {
                          setPosterUploadedImg('');
                          touch();
                        }}
                      >
                        Bỏ ảnh, dùng mẫu của trường
                      </button>
                    </div>
                  ) : (
                    <label className="upl-drop">
                      <span className="upl-ic" aria-hidden="true">
                        <Icon name="image" size={18} />
                      </span>
                      <span className="upl-txt">
                        <b>Dùng ảnh thiết kế sẵn</b>
                        <small>PNG, JPG hoặc WebP</small>
                      </span>
                      <span className="upl-btn">Chọn ảnh</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handlePosterSingleUpload(e.target.files?.[0])}
                      />
                    </label>
                  )}
                  <label className="upl-drop">
                    <span className="upl-ic" aria-hidden="true">
                      <Icon name="layers" size={18} />
                    </span>
                    <span className="upl-txt">
                      <b>Ảnh tham chiếu AI (tùy chọn)</b>
                      <small>
                        {posterRefFiles.length > 0
                          ? `Đã chọn ${posterRefFiles.length} ảnh tham chiếu`
                          : 'Tối đa 10 ảnh (PNG, JPG, WebP)'}
                      </small>
                    </span>
                    <span className="upl-btn">Chọn ảnh</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      multiple
                      onChange={(e) => setPosterRefFiles(Array.from(e.target.files || []).slice(0, 10))}
                    />
                  </label>
                  {posterRefFiles.length > 0 && (
                    <div className="row sp sm" style={{ margin: '-6px 0 12px' }}>
                      <span className="mute">Đã chọn {posterRefFiles.length} ảnh</span>
                      <button className="btn s" type="button" onClick={() => setPosterRefFiles([])}>
                        Xóa ảnh
                      </button>
                    </div>
                  )}
                  <div className="sub">Khổ</div>
                  <div className="chips">
                    {(['1:1', '4:5', '9:16', '16:9'] as PosterAspectRatio[]).map((sz) => (
                      <button key={sz} aria-pressed={posterSize === sz} onClick={() => setPosterSize(sz)}>
                        {POSTER_SIZE_LABELS[sz]}
                      </button>
                    ))}
                  </div>
                  <label className="f">
                    Tiêu đề
                    <AutoTextarea rows={2} maxHeight={160} value={title} onChange={(e) => setTitle(e.target.value)} />
                  </label>
                  <label className="f">
                    Dòng phụ
                    <input type="text" value={posterSub} onChange={(e) => setPosterSub(e.target.value)} />
                  </label>
                  <label className="f">
                    Thông tin
                    <AutoTextarea rows={3} maxHeight={260} value={posterInfo} onChange={(e) => setPosterInfo(e.target.value)} />
                  </label>
                  <label className="f">
                    Lời kêu gọi
                    <input type="text" value={posterCta} onChange={(e) => setPosterCta(e.target.value)} />
                  </label>
                </div>
                <div id="pv">
                  {posterImageUrl && (
                    <div className="row sp" style={{ marginBottom: 8, gap: 8, alignItems: 'center', flexWrap: 'nowrap' }}>
                      <div className="seg" role="group" aria-label="Chế độ xem poster">
                        <button
                          type="button"
                          aria-pressed={!posterShowMockup}
                          onClick={() => setPosterShowMockup(false)}
                        >
                          Ảnh Poster AI
                        </button>
                        <button
                          type="button"
                          aria-pressed={posterShowMockup}
                          onClick={() => setPosterShowMockup(true)}
                        >
                          Khung mẫu cơ bản
                        </button>
                      </div>
                      <div className="pv-dd">
                        <button
                          type="button"
                          className="btn s"
                          aria-haspopup="menu"
                          aria-expanded={pvMenuOpen === 'poster'}
                          onClick={() => setPvMenuOpen((cur) => (cur === 'poster' ? null : 'poster'))}
                        >
                          <Icon name="ellipsis-vertical" size={14} />
                          Thao tác ▾
                        </button>
                        {pvMenuOpen === 'poster' && (
                          <div className="pv-dd-menu" role="menu">
                            <a
                              role="menuitem"
                              href={posterImageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setPvMenuOpen(null)}
                            >
                              <Icon name="external-link" size={14} />
                              Mở tab mới
                            </a>
                            <a
                              role="menuitem"
                              href={posterImageUrl}
                              download={`gdu-poster-${(posterJobId || 'out').slice(0, 8)}.png`}
                              onClick={() => setPvMenuOpen(null)}
                            >
                              <Icon name="download" size={14} />
                              Tải PNG
                            </a>
                            <hr />
                            <button
                              type="button"
                              role="menuitem"
                              disabled={posterBusy}
                              onClick={() => {
                                setPvMenuOpen(null);
                                void handleRenderPoster();
                              }}
                            >
                              <Icon name="refresh-cw" size={14} />
                              Vẽ lại Poster AI
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="pv-ctrl-bar">
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <select
                        className="in"
                        style={{ height: 36, minHeight: 36, fontSize: 13 }}
                        value={posterMode}
                        onChange={(e) => setPosterMode(e.target.value as PosterMode)}
                      >
                        <option value="ai">Gemini AI</option>
                        <option value="template">Template nhanh</option>
                      </select>
                      {posterMode === 'template' && (
                        <select
                          className="in"
                          style={{ height: 36, minHeight: 36, fontSize: 13 }}
                          value={posterTemplateId}
                          onChange={(e) => setPosterTemplateId(e.target.value)}
                        >
                          {posterTemplates.map((tpl) => (
                            <option key={String(tpl.id)} value={String(tpl.id)}>
                              {tpl.name || String(tpl.id)}
                            </option>
                          ))}
                        </select>
                      )}
                      <select
                        className="in"
                        style={{ height: 36, minHeight: 36, fontSize: 13 }}
                        value={posterImageSize}
                        onChange={(e) => setPosterImageSize(e.target.value as PosterImageSize)}
                      >
                        <option value="1K">1K</option>
                        <option value="2K">2K</option>
                      </select>
                    </div>
                    <button
                      className="btn s p"
                      type="button"
                      disabled={posterBusy}
                      onClick={() => void handleRenderPoster()}
                    >
                      <Icon name="sparkles" size={14} />
                      {posterBusy ? 'Đang vẽ...' : 'Vẽ ảnh Poster'}
                    </button>
                  </div>
                  <div className="stage">
                    {posterUploadedImg ? (
                      <img
                        src={posterUploadedImg}
                        alt={title}
                        style={{ maxWidth: '100%', maxHeight: 520, borderRadius: 8, display: 'block' }}
                      />
                    ) : posterImageUrl && !posterShowMockup ? (
                      <img
                        src={posterImageUrl}
                        alt={title}
                        style={{ maxWidth: '100%', maxHeight: 520, borderRadius: 8, display: 'block' }}
                      />
                    ) : (
                      <div
                        className="poster-draft"
                        style={{
                          width: posterSize === '16:9' ? '100%' : 350,
                          maxWidth: '100%',
                          aspectRatio: posterSize.replace(':', '/'),
                        }}
                      >
                        <div className="poster-draft-head">
                          <div className="poster-draft-brand">
                            <img src={GDU_LOGO} alt="Đại học Gia Định" />
                            <span>ĐẠI HỌC GIA ĐỊNH</span>
                          </div>
                          <span className="poster-draft-ratio">{POSTER_SIZE_LABELS[posterSize]}</span>
                        </div>
                        <div className="poster-draft-body">
                          <h2>{title || 'Tiêu đề poster'}</h2>
                          {posterSub && <p className="poster-draft-sub">{posterSub}</p>}
                          {posterInfo && <p className="poster-draft-info">{posterInfo}</p>}
                        </div>
                        <div className="poster-draft-cta">{posterCta || 'Đăng ký ngay'}</div>
                      </div>
                    )}
                    {(busy || posterBusy) && (
                      <StageLoadingOverlay
                        title={posterBusy ? 'Đang vẽ ảnh Poster bằng AI...' : 'Đang soạn nội dung Poster...'}
                        subtitle={
                          posterProgressText ||
                          'Đang tổng hợp bố cục và nhận diện GDU, vui lòng chờ trong giây lát'
                        }
                      />
                    )}
                  </div>
                  {posterProgressText && !posterBusy && <p className="sm mute mts">{posterProgressText}</p>}
                  {!posterImageUrl && !posterUploadedImg && !busy && !posterBusy && (
                    <p className="sm mute mts" style={{ textAlign: 'center' }}>
                      Khung mẫu nháp · Bấm <b>Vẽ ảnh Poster</b> để tạo ảnh AI hoàn chỉnh.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* 3. VIDEO */}
            {type === 'video' && (
              <div className="edit video">
                <div>
                  <div className="sub">Tỉ lệ</div>
                  <div className="chips">
                    {(['9:16', '16:9'] as const).map((r) => (
                      <button key={r} aria-pressed={videoRatio === r} onClick={() => setVideoRatio(r)}>
                        {r === '9:16' ? 'Dọc 9:16' : 'Ngang 16:9'}
                      </button>
                    ))}
                  </div>
                  <div className="sub">
                    Phân cảnh, tổng <span id="dur">{totalVideoSec}</span> giây
                  </div>
                  <div id="scs">
                    {scenes.map((sc, idx) => (
                      <div
                        key={idx}
                        className={`scene${idx === activeSceneIdx ? ' on' : ''}`}
                      >
                        <button
                          className="link"
                          type="button"
                          onClick={() => setActiveSceneIdx(idx)}
                          aria-label={`Xem cảnh ${idx + 1}`}
                        >
                          {idx + 1}
                        </button>
                        <div>
                          <input
                            className="in"
                            type="text"
                            placeholder="Chữ trên màn hình"
                            value={sc.tx}
                            onChange={(e) =>
                              setScenes((p) => p.map((x, i) => (i === idx ? { ...x, tx: e.target.value } : x)))
                            }
                          />
                          <input
                            className="in"
                            type="text"
                            placeholder="Lời đọc"
                            value={sc.vo}
                            onChange={(e) =>
                              setScenes((p) => p.map((x, i) => (i === idx ? { ...x, vo: e.target.value } : x)))
                            }
                          />
                          <input
                            className="in"
                            type="text"
                            placeholder="Mô tả hình quay"
                            value={sc.sh}
                            onChange={(e) =>
                              setScenes((p) => p.map((x, i) => (i === idx ? { ...x, sh: e.target.value } : x)))
                            }
                          />
                          <button
                            className="link sm"
                            type="button"
                            onClick={() => {
                              if (scenes.length <= 1) return;
                              setScenes((p) => p.filter((_, i) => i !== idx));
                              setActiveSceneIdx(0);
                            }}
                          >
                            Xóa cảnh
                          </button>
                        </div>
                        <label className="sm">
                          Giây
                          <input
                            className="in"
                            type="number"
                            min={1}
                            max={60}
                            value={sc.d}
                            onChange={(e) =>
                              setScenes((p) =>
                                p.map((x, i) => (i === idx ? { ...x, d: Number(e.target.value) } : x)),
                              )
                            }
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                  <button
                    className="btn s mts"
                    type="button"
                    onClick={() => {
                      setScenes((p) => [...p, { d: 4, tx: '', vo: '', sh: '' }]);
                      setActiveSceneIdx(scenes.length);
                    }}
                  >
                    Thêm cảnh
                  </button>
                </div>
                <div id="pv">
                  {videoUrl && (
                    <div className="row" style={{ marginBottom: 8, gap: 8, alignItems: 'center', flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
                      <div className="pv-dd">
                        <button
                          type="button"
                          className="btn s"
                          aria-haspopup="menu"
                          aria-expanded={pvMenuOpen === 'video'}
                          onClick={() => setPvMenuOpen((cur) => (cur === 'video' ? null : 'video'))}
                        >
                          <Icon name="ellipsis-vertical" size={14} />
                          Thao tác ▾
                        </button>
                        {pvMenuOpen === 'video' && (
                          <div className="pv-dd-menu" role="menu">
                            <a
                              role="menuitem"
                              href={videoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setPvMenuOpen(null)}
                            >
                              <Icon name="external-link" size={14} />
                              Mở tab mới
                            </a>
                            <a
                              role="menuitem"
                              href={videoUrl}
                              download={`gdu-video-${videoJobId || 'out'}.mp4`}
                              onClick={() => setPvMenuOpen(null)}
                            >
                              <Icon name="download" size={14} />
                              Tải MP4
                            </a>
                            <hr />
                            <button
                              type="button"
                              role="menuitem"
                              disabled={videoBusy}
                              onClick={() => {
                                setPvMenuOpen(null);
                                void handleRenderVideo();
                              }}
                            >
                              <Icon name="refresh-cw" size={14} />
                              Render lại Video AI
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="stage">
                    {videoUrl ? (
                      <video
                        controls
                        src={videoUrl}
                        style={{ width: '100%', maxHeight: 460, borderRadius: 10, background: '#000' }}
                      />
                    ) : (
                      <div
                        className={`vid ${videoRatio === '16:9' ? 'w' : ''}`}
                        style={{
                          background: BGV[activeSceneIdx % 5],
                          color: activeSceneIdx % 5 === 4 ? '#173F8F' : '#fff',
                        }}
                      >
                        <img className="cr" src={GDU_LOGO} alt="" />
                        <div className="tx">{currentScene.tx || 'Chữ trên màn hình'}</div>
                        <div className="vo">{currentScene.vo}</div>
                      </div>
                    )}
                    {(busy || videoBusy) && (
                      <StageLoadingOverlay
                        title={videoBusy ? 'Đang render Video AI...' : 'Đang viết kịch bản phân cảnh...'}
                        subtitle={
                          videoProgressText ||
                          'Đang dựng phân cảnh và lời thoại, vui lòng chờ trong giây lát'
                        }
                      />
                    )}
                  </div>
                  <div className="row sp mts" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <span className="sm mute">
                      Cảnh {activeSceneIdx + 1} trên {scenes.length}.
                    </span>
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        className="btn s p"
                        type="button"
                        disabled={videoBusy}
                        onClick={() => void handleRenderVideo()}
                      >
                        <Icon name="clapperboard" size={14} />
                        {videoBusy ? 'Đang render...' : 'Render Video AI'}
                      </button>
                    </div>
                  </div>
                  {videoProgressText && <p className="sm mute mts">{videoProgressText}</p>}
                </div>
              </div>
            )}

            {/* 4. EMAIL */}
            {type === 'email' && (
              <div className="edit email">
                <div>
                  <div className="sub">Nguồn template</div>
                  <div className="chips">
                    <button
                      type="button"
                      aria-pressed={emailSrc === ''}
                      onClick={() => {
                        if (emailSrc === '') return;
                        setEmailSrc('');
                        touch();
                      }}
                    >
                      Mẫu của trường
                    </button>
                    <button
                      type="button"
                      aria-pressed={emailSrc === 'html'}
                      onClick={() => {
                        if (emailSrc === 'html') return;
                        setEmailSrc('html');
                        touch();
                      }}
                    >
                      HTML có sẵn
                    </button>
                  </div>

                  {emailSrc === 'html' ? (
                    <>
                      <label className="upl-drop">
                        <span className="upl-ic" aria-hidden="true">
                          <Icon name="code-xml" size={18} />
                        </span>
                        <span className="upl-txt">
                          <b>Tải file HTML</b>
                          <small>Định dạng .html, .htm (tối đa 500 KB)</small>
                        </span>
                        <span className="upl-btn">Chọn tệp</span>
                        <input
                          type="file"
                          accept=".html,.htm,text/html"
                          onChange={(e) => handleEmailHtmlFile(e.target.files?.[0])}
                        />
                      </label>
                      <label className="f">
                        Hoặc dán nội dung HTML
                        <AutoTextarea
                          className="code"
                          rows={10}
                          maxHeight={460}
                          spellCheck={false}
                          value={emailHtml}
                          onChange={(e) => {
                            setEmailHtml(e.target.value);
                            touch();
                          }}
                          onPaste={(e) => {
                            const plain = e.clipboardData.getData('text/plain');
                            const rich = e.clipboardData.getData('text/html');
                            if (!rich || /<[a-z!][^>]*>/i.test(plain)) return;
                            e.preventDefault();
                            const match = rich.match(/<!--StartFragment-->([\s\S]*)<!--EndFragment-->/i);
                            const snippet = match ? match[1] : rich.replace(/^\s*<meta[^>]*>/i, '');
                            const el = e.currentTarget;
                            const start = el.selectionStart ?? emailHtml.length;
                            const end = el.selectionEnd ?? emailHtml.length;
                            setEmailHtml(emailHtml.slice(0, start) + snippet + emailHtml.slice(end));
                            touch();
                            onToast?.('Đã dán kèm định dạng');
                          }}
                          placeholder="Dán mã HTML, hoặc copy thẳng nội dung email đang xem rồi dán vào đây"
                        />
                      </label>
                      <div className="row" style={{ margin: '-6px 0 16px', flexWrap: 'wrap', gap: 6 }}>
                        <button type="button" className="btn s" onClick={() => insertEmailToken('{{ten}}')}>
                          Chèn tên người nhận
                        </button>
                        <button type="button" className="btn s" onClick={() => insertEmailToken('{{link_huy}}')}>
                          Chèn link hủy đăng ký
                        </button>
                      </div>
                      <label className="f">
                        Tiêu đề A
                        <input type="text" value={emailSubA} onChange={(e) => { setEmailSubA(e.target.value); touch(); }} />
                      </label>
                      <label className="f">
                        Tiêu đề B (không bắt buộc)
                        <input type="text" value={emailSubB} onChange={(e) => { setEmailSubB(e.target.value); touch(); }} />
                      </label>
                      <label className="f">
                        Dòng xem trước (không bắt buộc)
                        <input type="text" value={emailPre} onChange={(e) => { setEmailPre(e.target.value); touch(); }} />
                      </label>
                    </>
                  ) : (
                    <>
                      <label className="f">
                        Tiêu đề A
                        <input type="text" value={emailSubA} onChange={(e) => { setEmailSubA(e.target.value); touch(); }} />
                      </label>
                      <label className="f">
                        Tiêu đề B
                        <input type="text" value={emailSubB} onChange={(e) => { setEmailSubB(e.target.value); touch(); }} />
                      </label>
                      <label className="f">
                        Dòng xem trước
                        <input type="text" value={emailPre} onChange={(e) => { setEmailPre(e.target.value); touch(); }} />
                      </label>
                      <label className="f">
                        Đề mục
                        <input type="text" value={emailHead} onChange={(e) => { setEmailHead(e.target.value); touch(); }} />
                      </label>
                      <label className="f">
                        Nội dung
                        <AutoTextarea rows={4} maxHeight={360} value={emailBody} onChange={(e) => { setEmailBody(e.target.value); touch(); }} />
                      </label>
                      <label className="f">
                        Thông tin chính
                        <AutoTextarea rows={3} maxHeight={300} value={emailPts} onChange={(e) => { setEmailPts(e.target.value); touch(); }} />
                      </label>
                      <label className="f">
                        Nút bấm
                        <input type="text" value={emailCta} onChange={(e) => { setEmailCta(e.target.value); touch(); }} />
                      </label>
                      <label className="f">
                        Lời kết
                        <AutoTextarea rows={2} maxHeight={180} value={emailEnd} onChange={(e) => { setEmailEnd(e.target.value); touch(); }} />
                      </label>
                    </>
                  )}
                </div>
                <div id="pv">
                  {renderDesignAiToolbar()}
                  <div className="stage" style={{ padding: 12 }}>
                    {aiDesignActive && designPreviewMissing && !designHtml ? (
                      <div className="empty" style={{ width: '100%', padding: 28, textAlign: 'center' }}>
                        <p style={{ margin: '0 0 10px', fontWeight: 600 }}>Không tìm thấy bản thiết kế AI cũ trên máy chủ</p>
                        <p className="sm mute" style={{ margin: '0 0 14px' }}>
                          Bấm <b>AI tạo</b> để tạo lại thiết kế hoặc chuyển sang <b>Khung mẫu cơ bản</b>.
                        </p>
                        <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
                          <button type="button" className="btn s p" onClick={() => setAiModalOpen(true)}>AI tạo</button>
                          <button type="button" className="btn s" onClick={() => setDesignViewMode('editor')}>Xem khung mẫu cơ bản</button>
                        </div>
                      </div>
                    ) : (
                      <iframe
                        className="mail d"
                        title="Bản thiết kế email"
                        src={aiDesignActive && designPreviewUrl ? apiUrl(designPreviewUrl) : undefined}
                        srcDoc={
                          aiDesignActive && designPreviewUrl
                            ? undefined
                            : aiDesignActive && designHtml
                            ? designHtml
                            : fallbackEmailHtml
                        }
                        sandbox={DESIGN_IFRAME_SANDBOX}
                      />
                    )}
                    {(busy || designBusy) && (
                      <StageLoadingOverlay
                        title={designBusy ? 'Đang thiết kế Email AI...' : 'Đang soạn nội dung Email...'}
                        subtitle="Đang tạo bố cục và định dạng chuẩn GDU..."
                      />
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 5. BROCHURE & 6. LEAFLET */}
            {(type === 'brochure' || type === 'leaflet') && (
              <div className={`edit ${type}`}>
                <div>
                  {(type === 'brochure' ? BROCHURE_LABELS : ['Mặt trước', 'Mặt sau']).map((label, idx) => (
                    <label key={idx} className="f">
                      {label}
                      <input
                        type="text"
                        aria-label="Đề mục"
                        value={panels[idx]?.h || ''}
                        onChange={(e) =>
                          setPanels((p) => {
                            const next = [...p];
                            next[idx] = { ...(next[idx] || { h: '', t: '' }), h: e.target.value };
                            return next;
                          })
                        }
                      />
                      <AutoTextarea
                        rows={3}
                        maxHeight={340}
                        aria-label="Nội dung"
                        value={panels[idx]?.t || ''}
                        onChange={(e) =>
                          setPanels((p) => {
                            const next = [...p];
                            next[idx] = { ...(next[idx] || { h: '', t: '' }), t: e.target.value };
                            return next;
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
                <div id="pv">
                  {renderDesignAiToolbar()}
                  {aiDesignActive && (designPreviewUrl || designHtml) ? (
                    designPreviewMissing && !designHtml ? (
                      <div className="stage" style={{ padding: 28 }}>
                        <div className="empty" style={{ width: '100%', padding: 28, textAlign: 'center' }}>
                          <p style={{ margin: '0 0 10px', fontWeight: 600 }}>Không tìm thấy bản thiết kế AI cũ trên máy chủ</p>
                          <p className="sm mute" style={{ margin: '0 0 14px' }}>
                            Bấm <b>AI tạo</b> để tạo lại thiết kế hoặc chuyển sang <b>Khung mẫu cơ bản</b>.
                          </p>
                          <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
                            <button type="button" className="btn s p" onClick={() => setAiModalOpen(true)}>AI tạo</button>
                            <button type="button" className="btn s" onClick={() => setDesignViewMode('editor')}>Xem khung mẫu cơ bản</button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                          <div className="stage" style={{ padding: 12, overflow: 'auto', maxHeight: 620 }}>
                          <div
                            style={{
                              width: Math.round(1160 * designZoom),
                              height: Math.round(860 * designZoom),
                              position: 'relative',
                              flex: 'none',
                            }}
                          >
                            <iframe
                              src={designPreviewUrl ? apiUrl(designPreviewUrl) : undefined}
                              srcDoc={!designPreviewUrl ? designHtml : undefined}
                              title={`Bản thiết kế ${TYPE_META[type].label}`}
                              sandbox={DESIGN_IFRAME_SANDBOX}
                              style={{
                                width: 1160,
                                height: 860,
                                border: 0,
                                background: '#fff',
                                borderRadius: 6,
                                display: 'block',
                                transform: `scale(${designZoom})`,
                                transformOrigin: 'top left',
                              }}
                            />
                          </div>
                          {(busy || designBusy) && (
                            <StageLoadingOverlay
                              title={
                                designBusy
                                  ? `Đang thiết kế ${TYPE_META[type].label} AI...`
                                  : `Đang soạn nội dung ${TYPE_META[type].label}...`
                              }
                              subtitle="Đang dàn trang và căn lề in ấn chuẩn GDU..."
                            />
                          )}
                        </div>
                        <div className="row mts" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <div className="seg" role="group" aria-label="Thu phóng">
                            <button
                              type="button"
                              aria-label="Thu nhỏ"
                              onClick={() => setDesignZoom((z) => Math.max(0.3, Math.round((z - 0.1) * 10) / 10))}
                            >
                              −
                            </button>
                            <button
                              type="button"
                              title="Đặt lại 50%"
                              onClick={() => setDesignZoom(0.5)}
                            >
                              {Math.round(designZoom * 100)}%
                            </button>
                            <button
                              type="button"
                              aria-label="Phóng to"
                              onClick={() => setDesignZoom((z) => Math.min(1.5, Math.round((z + 0.1) * 10) / 10))}
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </>
                    )
                  ) : (
                    <>
                      <div className="stage">
                        <PrintSheetPreview type={type} panels={panels} />
                        {(busy || designBusy) && (
                          <StageLoadingOverlay
                            title={
                              designBusy
                                ? `Đang thiết kế ${TYPE_META[type].label} AI...`
                                : `Đang soạn nội dung ${TYPE_META[type].label}...`
                            }
                            subtitle="Đang dàn trang và căn lề in ấn chuẩn GDU..."
                          />
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
            {isEditMode && (
              <>
                {(type === 'poster' || type === 'video') && (
                  <label className="ck mt">
                    <input
                      type="checkbox"
                      checked={aiLabeled}
                      onChange={(e) => {
                        setAiLabeled(e.target.checked);
                        touch();
                      }}
                    />
                    <span>
                      Có hình ảnh, video hoặc giọng đọc do AI tạo mô phỏng người thật hay sự kiện thật. Ấn phẩm sẽ được gắn nhãn.
                    </span>
                  </label>
                )}

                <div className="check" id="chk">
                  <div className="row sp">
                    <div className="row">
                      <h3 style={{ margin: 0 }}>Kiểm tra trước khi duyệt</h3>
                      {localAudit.isUploadedImg ? (
                        <span className="tag warn">Cần xem bằng mắt</span>
                      ) : (
                        <span className={`tag ${localAudit.pass ? 'good' : 'bad'}`}>
                          {localAudit.pass ? 'Đạt' : 'Cần sửa'}
                        </span>
                      )}
                    </div>
                  </div>
                  {localAudit.isUploadedImg ? (
                    <p className="note mts">
                      Hệ thống không đọc được chữ và số trong ảnh tải lên. Người duyệt cần tự đối chiếu số liệu, từ ngữ và logo trường.
                    </p>
                  ) : (
                    <ul className="mts">
                      {localAudit.ms.length > 0 && (
                        <li className="no">Còn thiếu: {localAudit.ms.join(', ')}</li>
                      )}
                      <li className={localAudit.nums.length ? 'wa' : ''}>
                        {localAudit.nums.length
                          ? `Người duyệt cần đối chiếu ${localAudit.nums.length} số liệu: ${localAudit.nums.join(', ')}`
                          : 'Nội dung không dùng số liệu'}
                      </li>
                      <li className={localAudit.words.length ? 'no' : ''}>
                        {localAudit.words.length
                          ? `Có từ bị cấm: ${localAudit.words.join(', ')}`
                          : 'Không có từ trong danh sách cấm'}
                      </li>
                      <li className={localAudit.brand ? '' : 'no'}>
                        {localAudit.brand ? 'Có nhận diện trường' : 'Chưa nhắc tên trường'}
                      </li>
                      {localAudit.htmlNotes.map((note, idx) => (
                        <li key={idx} className="wa">{note}</li>
                      ))}
                      {type === 'email' && emailSrc === 'html' && (
                        <li>
                          {localAudit.htmlHasUnsub
                            ? 'Có link hủy đăng ký'
                            : 'Template chưa có link hủy đăng ký, hệ thống tự thêm ở cuối email'}
                        </li>
                      )}
                    </ul>
                  )}
                  {auditDetails && (() => {
                    const extra = filterExtraAuditWarnings(auditDetails.warnings);
                    return extra.length > 0 ? (
                      <p className="sm mute mts">{extra.join(' • ')}</p>
                    ) : null;
                  })()}
                </div>

                <div className="row mt" style={{ flexWrap: 'wrap', gap: 8 }}>
                  {isDesignType(type) && (designHtml || designPreviewUrl || type === 'email') && (
                    <button type="button" className="btn" onClick={handleDownloadHtml}>
                      Tải .html
                    </button>
                  )}
                  {(type === 'brochure' || type === 'leaflet') && designId && (
                    <button type="button" className="btn" onClick={() => void handleDownloadPdf()}>
                      Tải PDF
                    </button>
                  )}
                  {type === 'poster' && (posterImageUrl || posterUploadedImg) && (
                    <a
                      className="btn"
                      href={posterImageUrl || posterUploadedImg}
                      download={`gdu-poster-${(posterJobId || 'out').slice(0, 8)}.png`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Tải PNG
                    </a>
                  )}
                  {type === 'video' && videoUrl && (
                    <a
                      className="btn"
                      href={videoUrl}
                      download={`gdu-video-${videoJobId || 'out'}.mp4`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Tải MP4
                    </a>
                  )}
                  <span style={{ flex: 1 }} />
                  <button type="button" className="btn" onClick={() => save('draft')}>
                    Lưu bản nháp
                  </button>
                  <button
                    type="button"
                    className="btn p"
                    disabled={itemStatus === 'approved'}
                    onClick={() => save('review')}
                  >
                    Gửi duyệt
                  </button>
                </div>
              </>
            )}
          </section>
          {!isEditMode && (
            <>
              <div style={{ height: 24 }} />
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
        </>
      )}

      {/* BƯỚC 4: KIỂM TRA VÀ GỬI DUYỆT — ĐÚNG LAYOUT 2 CỘT .c2 CỦA HTML CŨ */}
      {!isEditMode && step === 4 && (
        <>
          <div className="c2">
            <section className="panel">
              <label className="f">
                Tên trong kho
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <dl className="cdl">
                <dt>Loại</dt>
                <dd>{TYPE_META[type].label}</dd>
                <dt>Cách tạo</dt>
                <dd>{contentId ? 'Có dùng AI' : 'Tự soạn'}</dd>
                <dt>Mục đích</dt>
                <dd>{topic}</dd>
                <dt>Người đọc</dt>
                <dd>{audience}</dd>
              </dl>

              {(type === 'poster' || type === 'video') && (
                <label className="ck">
                  <input
                    type="checkbox"
                    checked={aiLabeled}
                    onChange={(e) => setAiLabeled(e.target.checked)}
                  />
                  <span>
                    Có hình ảnh, video hoặc giọng đọc do AI tạo mô phỏng người thật hay sự kiện thật. Ấn phẩm sẽ được gắn nhãn.
                  </span>
                </label>
              )}

              {(() => {
                const extraWarnings = auditDetails
                  ? filterExtraAuditWarnings(auditDetails.warnings)
                  : [];
                const hasProhibited = Boolean(
                  auditDetails && auditDetails.matched_prohibited_terms.length > 0,
                );
                const hasUnverified = Boolean(
                  auditDetails &&
                    (auditDetails.unverified_numbers.length > 0 || extraWarnings.length > 0),
                );
                return (
                  <>
                    <div className="check">
                      <div className="row sp">
                        <div className="row">
                          <h3 style={{ margin: 0 }}>Kiểm tra trước khi duyệt</h3>
                          {auditBusy ? (
                            <span className="tag">Đang kiểm tra...</span>
                          ) : auditDetails ? (
                            <span
                              className={`tag ${
                                hasProhibited ? 'bad' : hasUnverified ? 'warn' : 'good'
                              }`}
                            >
                              {hasProhibited
                                ? 'Cần sửa'
                                : hasUnverified
                                ? 'Cần đối chiếu'
                                : 'Đạt'}
                            </span>
                          ) : null}
                        </div>
                        <button
                          className="btn s"
                          disabled={auditBusy}
                          onClick={() => void runAudit()}
                        >
                          Kiểm tra lại
                        </button>
                      </div>

                      {auditError && (
                        <p className="note mts" style={{ color: '#991B1B', background: '#FEF2F2' }}>
                          {auditError}
                        </p>
                      )}

                      {auditDetails && (
                        <ul className="mts">
                          <li className={auditDetails.unverified_numbers.length ? 'wa' : ''}>
                            {auditDetails.unverified_numbers.length
                              ? `Người duyệt cần đối chiếu ${auditDetails.unverified_numbers.length} số liệu: ${auditDetails.unverified_numbers.join(', ')}`
                              : 'Nội dung khớp số liệu trong bảng Facts'}
                          </li>
                          <li className={auditDetails.matched_prohibited_terms.length ? 'no' : ''}>
                            {auditDetails.matched_prohibited_terms.length
                              ? `Có từ bị cấm: ${auditDetails.matched_prohibited_terms.join(', ')}`
                              : 'Không có từ trong danh sách cấm'}
                          </li>
                          {extraWarnings.map((w, idx) => (
                            <li key={idx} className="wa">
                              {w}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {hasProhibited && (
                      <button className="btn mts" onClick={() => setStep(3)}>
                        Sửa nội dung
                      </button>
                    )}
                  </>
                );
              })()}
            </section>

            <aside className={`panel cpv t-${type}`}>
              <div className="cover">
                {type === 'poster' && posterImageUrl ? (
                  <img
                    src={posterImageUrl}
                    alt={title}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }}
                  />
                ) : type === 'video' ? (
                  <span className="cv v" style={{ background: BGV[0], color: '#fff' }}>
                    <b>{title}</b>
                    <i>{totalVideoSec} giây</i>
                  </span>
                ) : isDesignType(type) && (designPreviewUrl || designHtml) && !designPreviewMissing ? (
                  <span className="cv-thumb">
                    <iframe
                      title={title}
                      tabIndex={-1}
                      src={designPreviewUrl ? apiUrl(appendThumbParam(designPreviewUrl)) : undefined}
                      srcDoc={
                        designPreviewUrl
                          ? undefined
                          : designHtml
                          ? hidePreviewToolbarInHtml(designHtml)
                          : undefined
                      }
                      sandbox="allow-same-origin"
                      style={{
                        width: type === 'email' ? 760 : 1160,
                        height: 900,
                        transform: `scale(${type === 'email' ? 0.36 : 0.25})`,
                      }}
                    />
                  </span>
                ) : type === 'email' ? (
                  <span className="cv e">
                    <span className="hdr">
                      <img src={GDU_LOGO} alt="" />
                    </span>
                    <b>{emailSubA || title}</b>
                    <span className="bx">{emailBody}</span>
                  </span>
                ) : type === 'brochure' || type === 'leaflet' ? (
                  <span className={`cv b ${type}`}>
                    {type === 'brochure' && (
                      <>
                        <s />
                        <s />
                      </>
                    )}
                    <span>
                      <img src={GDU_LOGO} alt="" />
                      <b>{panels[0]?.h || title}</b>
                      <small>{(panels[0]?.t || '').slice(0, 80)}</small>
                    </span>
                  </span>
                ) : (
                  <span className="cv a">
                    <span className="hdr">
                      <img src={GDU_LOGO} alt="" />
                      <b>Đại học Gia Định</b>
                    </span>
                    <span className="bx">{articleByCh[activeCh] || articleByCh.fb}</span>
                  </span>
                )}
              </div>
              <button className="btn p" onClick={() => setPreviewOpen(true)}>
                <Icon name="eye" />
                Preview
              </button>
              <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
                {isDesignType(type) && (designHtml || designPreviewUrl) && (
                  <button className="btn s" onClick={handleDownloadHtml}>
                    Tải .html
                  </button>
                )}
                {(type === 'brochure' || type === 'leaflet') && designId && (
                  <button className="btn s" onClick={() => void handleDownloadPdf()}>
                    Tải PDF
                  </button>
                )}
                {type === 'poster' && posterImageUrl && (
                  <a
                    className="btn s"
                    href={posterImageUrl}
                    download={`gdu-poster-${(posterJobId || 'out').slice(0, 8)}.png`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Tải PNG
                  </a>
                )}
                {type === 'video' && videoUrl && (
                  <a
                    className="btn s"
                    href={videoUrl}
                    download={`gdu-video-${videoJobId || 'out'}.mp4`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Tải MP4
                  </a>
                )}
              </div>
            </aside>
          </div>

          <section className="panel mt">
            <h3>Tạo thêm loại khác với cùng thông tin</h3>
            <p className="sm mute">
              Nội dung hiện tại được lưu thành bản nháp, bạn không phải nhập lại thông tin chung.
            </p>
            <div className="chips" style={{ margin: '10px 0 0' }}>
              {(Object.keys(TYPE_META) as ContentType[])
                .filter((k) => k !== type)
                .map((k) => (
                  <button
                    key={k}
                    className={`t-${k} alsob`}
                    onClick={() => {
                      save('draft');
                      resetArtifactsFor(k);
                      setType(k);
                      setStep(3);
                    }}
                  >
                    <Icon name={TYPE_META[k].icon} size={15} />
                    {TYPE_META[k].label}
                  </button>
                ))}
            </div>
          </section>

          <div className="cnav">
            <button className="btn big" onClick={() => setStep(3)}>
              Quay lại
            </button>
            <span />
            <button className="btn big" onClick={() => save('draft')}>
              Lưu bản nháp
            </button>
            <button className="btn p big" onClick={() => save('review')}>
              Gửi duyệt
            </button>
          </div>
        </>
      )}

      {/* MODAL AI TẠO */}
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
            padding: 16,
          }}
          onClick={() => setAiModalOpen(false)}
        >
          <div
            className="panel"
            style={{
              width: 'min(740px, 95vw)',
              maxHeight: '86vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              padding: 0,
              borderRadius: 18,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '18px 24px 12px', borderBottom: '1px solid var(--line)', flexShrink: 0 }}>
              <div className="row sp">
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>AI tạo {TYPE_META[type].label.toLowerCase()}</h2>
                  <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                    <span className="tag v">{topic}</span>
                    <span className="tag">{program || 'Tất cả ngành'}</span>
                    <span className="tag">{audience}</span>
                    {campId && <span className="tag">{campId}</span>}
                  </div>
                </div>
                <button className="btn s" onClick={() => setAiModalOpen(false)}>
                  Đóng
                </button>
              </div>
            </div>
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 24px' }}>

            {isEditMode && (
              <div className="fg g3" style={{ marginTop: 14 }}>
                <label className="f">
                  Mục đích
                  <select value={topic} onChange={(e) => handleTopicChange(e.target.value)}>
                    <option value="Open Day">Open Day</option>
                    <option value="Tuyển sinh đại học 2027">Tuyển sinh đại học 2027</option>
                    <option value="Học bổng">Học bổng</option>
                    <option value="Giới thiệu ngành học">Giới thiệu ngành học</option>
                  </select>
                </label>
                <label className="f">
                  Ngành
                  <select value={program} onChange={(e) => handleProgramChange(e.target.value)}>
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
              </div>
            )}

            <div style={{ marginTop: 14 }}>
              <h3 className="oh" style={{ marginBottom: 8 }}>Giọng văn</h3>
              <div className="ops" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 14 }}>
                {[
                  { k: 'Gần gũi', d: 'Thân mật, xưng hô gần gũi' },
                  { k: 'Trang trọng', d: 'Lịch sự, phù hợp thông báo chính thức' },
                  { k: 'Năng động', d: 'Trẻ trung, thúc đẩy hành động' },
                ].map((item) => (
                  <button key={item.k} aria-pressed={tone === item.k} onClick={() => setTone(item.k)}>
                    <b>{item.k}</b>
                    <small>{item.d}</small>
                  </button>
                ))}
              </div>
            </div>

            <label className="f">
              <span>
                Ý cần nhấn mạnh <span className="mute" style={{ fontWeight: 400 }}>(không bắt buộc)</span>
              </span>
              <AutoTextarea
                rows={3}
                maxHeight={240}
                value={briefMsg}
                onChange={(e) => setBriefMsg(e.target.value)}
                placeholder="Nhập nội dung trọng tâm, hoạt động, quyền lợi, điểm nổi bật..."
              />
            </label>

            {isDesignType(type) && (
              <>
                <label className="f">
                  <span>
                    Ghi chú thiết kế <span className="mute" style={{ fontWeight: 400 }}>(không bắt buộc)</span>
                  </span>
                  <AutoTextarea
                    rows={2}
                    maxHeight={160}
                    value={designNotes}
                    onChange={(e) => setDesignNotes(e.target.value)}
                    placeholder="Ví dụ: ưu tiên tông xanh vàng GDU, bố cục hiện đại, thoáng mắt"
                  />
                </label>
                <label className="row sm" style={{ gap: 8, cursor: 'pointer', marginBottom: 12 }}>
                  <input
                    type="checkbox"
                    checked={autoGenDesign}
                    onChange={(e) => setAutoGenDesign(e.target.checked)}
                  />
                  <span>Tự động tạo thiết kế AI (HTML/PDF) ngay sau khi sinh nội dung</span>
                </label>
              </>
            )}

            {type === 'video' && (
              <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12, marginBottom: 12 }}>
                <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
                  <label className="sm" style={{ flex: '1 1 140px' }}>
                    Thời lượng mục tiêu
                    <select
                      className="in"
                      style={{ marginTop: 4 }}
                      value={vidDuration}
                      onChange={(e) => setVidDuration(Number(e.target.value) as 30 | 45 | 60)}
                    >
                      <option value={30}>30 giây (Nhanh)</option>
                      <option value={45}>45 giây (Khuyên dùng)</option>
                      <option value={60}>60 giây (Chi tiết)</option>
                    </select>
                  </label>
                  <label className="sm" style={{ flex: '1 1 150px' }}>
                    Chất lượng xuất
                    <select
                      className="in"
                      style={{ marginTop: 4 }}
                      value={vidQuality}
                      onChange={(e) => setVidQuality(e.target.value as 'final' | 'preview')}
                    >
                      <option value="final">Bản chính (1080p)</option>
                      <option value="preview">Xem nhanh (720p)</option>
                    </select>
                  </label>
                  <label className="sm" style={{ flex: '1 1 150px' }}>
                    Tông màu
                    <select
                      className="in"
                      style={{ marginTop: 4 }}
                      value={vidTheme}
                      onChange={(e) => setVidTheme(e.target.value as 'auto' | 'dark-pink' | 'light-blue')}
                    >
                      <option value="auto">Tự động theo ngành</option>
                      <option value="dark-pink">Tối nổi bật</option>
                      <option value="light-blue">Sáng năng động</option>
                    </select>
                  </label>
                </div>
                <div className="row mts" style={{ gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 200px' }}>
                    <label className="sm mute">Giọng đọc MC</label>
                    <select className="in" value={vidVoice} onChange={(e) => setVidVoice(e.target.value)}>
                      {voices.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                    {vidVoice && (
                      <audio
                        key={vidVoice}
                        controls
                        preload="none"
                        style={{ width: '100%', height: 32, marginTop: 6 }}
                        src={campaignAiApi.voiceSampleUrl(vidVoice)}
                      />
                    )}
                  </div>
                  <div style={{ flex: '1 1 200px' }}>
                    <label className="sm mute">Nhạc nền BGM</label>
                    <select className="in" value={vidBgmTrack} onChange={(e) => setVidBgmTrack(e.target.value)}>
                      <option value="">Không dùng nhạc nền</option>
                      {bgmTracks.map((tr) => (
                        <option key={tr.id} value={tr.id}>
                          {tr.label}
                        </option>
                      ))}
                    </select>
                    {vidBgmTrack && (
                      <audio
                        key={vidBgmTrack}
                        controls
                        preload="none"
                        style={{ width: '100%', height: 32, marginTop: 6 }}
                        src={campaignAiApi.bgmSampleUrl(vidBgmTrack)}
                      />
                    )}
                  </div>
                </div>
                <div className="row mts" style={{ gap: 16 }}>
                  <label className="row sm" style={{ gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={vidImages} onChange={(e) => setVidImages(e.target.checked)} />
                    Xen kẽ ảnh minh họa AI
                  </label>
                  <label className="row sm" style={{ gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={vidUseFacts} onChange={(e) => setVidUseFacts(e.target.checked)} />
                    Đưa số liệu Facts vào video
                  </label>
                </div>
              </div>
            )}

            <div style={{ marginTop: 14 }}>
              <div className="row sp" style={{ marginBottom: 6 }}>
                <h3 style={{ margin: 0 }}>
                  Số liệu AI sẽ dùng{' '}
                  <span className="sm mute" style={{ fontWeight: 400 }}>
                    ({facts.filter((f) => f.category !== 'contact').length} mục)
                  </span>
                </h3>
                <button className="btn s" type="button" onClick={handleResetFacts}>
                  Khôi phục mặc định
                </button>
              </div>
              <p className="sm mute" style={{ margin: '0 0 8px' }}>
                Tự lọc theo 4 lựa chọn ở Bước 2. Bạn có thể sửa trực tiếp, xóa hoặc thêm số liệu mới.
              </p>
              <div className="fced">
                <div className="fcr fch">
                  <span>Title</span>
                  <span>Nội dung</span>
                  <span aria-hidden="true" />
                </div>
                {facts
                  .map((f, idx) => ({ f, idx }))
                  .filter(({ f }) => f.category !== 'contact')
                  .map(({ f, idx }) => (
                    <div className="fcr" key={f.id || idx}>
                      <input
                        type="text"
                        placeholder="Title"
                        value={f.label}
                        onChange={(e) => handleUpdateFact(idx, 'label', e.target.value)}
                      />
                      <input
                        type="text"
                        placeholder="Nội dung"
                        value={f.value}
                        onChange={(e) => handleUpdateFact(idx, 'value', e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn s"
                        style={{ padding: '4px 0', textAlign: 'center' }}
                        aria-label="Xóa số liệu"
                        onClick={() => handleRemoveFact(idx)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
              </div>
              <button className="btn s mts" type="button" onClick={handleAddFact}>
                + Thêm số liệu
              </button>

              {(() => {
                const contactRows = facts
                  .map((f, idx) => ({ f, idx }))
                  .filter(({ f }) => f.category === 'contact');
                if (contactRows.length === 0) return null;
                return (
                  <div
                    style={{
                      marginTop: 12,
                      border: '1px solid var(--line)',
                      borderRadius: 10,
                      background: '#F8FAFC',
                      overflow: 'hidden',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setContactFactsOpen((o) => !o)}
                      style={{
                        width: '100%',
                        border: 0,
                        background: 'transparent',
                        padding: '9px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: 13,
                        fontWeight: 600,
                        color: 'var(--text)',
                        cursor: 'pointer',
                      }}
                    >
                      <span>Thông tin liên hệ GDU ({contactRows.length})</span>
                      <span className="sm mute">{contactFactsOpen ? 'Thu gọn ▴' : 'Mở để sửa ▾'}</span>
                    </button>
                    {contactFactsOpen && (
                      <div className="fced" style={{ padding: '0 10px 10px' }}>
                        {contactRows.map(({ f, idx }) => (
                          <div className="fcr" key={f.id || idx}>
                            <input
                              type="text"
                              placeholder="Title"
                              value={f.label}
                              onChange={(e) => handleUpdateFact(idx, 'label', e.target.value)}
                            />
                            <input
                              type="text"
                              placeholder="Nội dung"
                              value={f.value}
                              onChange={(e) => handleUpdateFact(idx, 'value', e.target.value)}
                            />
                            <button
                              type="button"
                              className="btn s"
                              style={{ padding: '4px 0', textAlign: 'center' }}
                              aria-label="Xóa số liệu"
                              onClick={() => handleRemoveFact(idx)}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
            </div>

            <div
              className="df"
              style={{
                position: 'static',
                padding: '12px 24px',
                borderTop: '1px solid var(--line)',
                background: '#fff',
                flexShrink: 0,
              }}
            >
              <button className="btn" onClick={() => setAiModalOpen(false)}>
                Hủy
              </button>
              <button className="btn p" disabled={busy} onClick={() => void handleRunAi()}>
                <Icon name="sparkles" /> Tạo nội dung
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PREVIEW DÙNG CHUNG (chuẩn G.prev / FR của HTML cũ) */}
      {previewOpen && (
        <ContentPreviewModal
          item={buildCurrentContentItem()}
          initialChannel={previewCh}
          busy={designBusy}
          onClose={() => setPreviewOpen(false)}
          onDownloadHtml={handleDownloadHtml}
          onDownloadPdf={designId ? () => void handleDownloadPdf() : undefined}
        />
      )}

      {/* MODAL NHÂN BẢN NỘI DUNG TỪ MÀN HÌNH CHỈNH SỬA */}
      {dupModalOpen && editingItem && onDuplicate && (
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
          onClick={() => setDupModalOpen(false)}
        >
          <div
            className="panel"
            style={{ width: 'min(520px, 94vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>Nhân bản nội dung</h2>
                <p className="sm mute" style={{ margin: '2px 0 0' }}>Từ: {title}</p>
              </div>
              <button type="button" className="btn s" onClick={() => setDupModalOpen(false)}>Đóng</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!dupName.trim()) return;
                onDuplicate(editingItem.id, { title: dupName.trim(), campId: dupCamp, exp: dupExp });
                setDupModalOpen(false);
              }}
            >
              <div style={{ padding: 20, display: 'grid', gap: 14 }}>
                <label className="f">
                  Tên bản sao
                  <input type="text" required value={dupName} onChange={(e) => setDupName(e.target.value)} />
                </label>
                <label className="f">
                  Dùng cho chiến dịch
                  <select value={dupCamp} onChange={(e) => setDupCamp(e.target.value)}>
                    {camps.map((cp) => (
                      <option key={cp.id} value={cp.id}>{cp.name}</option>
                    ))}
                  </select>
                </label>
                <label className="f">
                  Hết hạn sử dụng
                  <input type="date" value={dupExp} onChange={(e) => setDupExp(e.target.value)} />
                </label>
                <p className="sm mute" style={{ margin: 0 }}>
                  Bản sao là nội dung độc lập, ở trạng thái bản nháp. Sửa bản sao không ảnh hưởng bản gốc và cần được duyệt riêng.
                </p>
              </div>
              <div className="df row" style={{ padding: '12px 22px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setDupModalOpen(false)}>Hủy</button>
                <button type="submit" className="btn p">Nhân bản và mở để sửa</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
