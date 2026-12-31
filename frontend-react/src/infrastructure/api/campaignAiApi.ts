import type { ContentType } from '../../application/useCampaignStore';
import type { Platform } from '../../domain/models';
import { factsListToRecord } from '../../domain/facts';
import { apiUrl, pollJob, requestBlob, requestJson, requestText } from './apiBase';

/* ===== Strict Backend Pydantic Schema Types ===== */

export interface CampaignContentPayload {
  purpose: string;
  audience: string;
  tone: string;
  industry?: string | null;
  emphasis?: string | null;
  facts: Record<string, string>;
  prohibited_terms?: string[];
  template_slots?: string[];
  language?: 'vi' | 'en';
}

export type ArticleTopicType =
  | 'admissions'
  | 'open_day'
  | 'scholarship'
  | 'major_review'
  | 'postgraduate'
  | 'event'
  | 'general';

export interface ArticleContentPayload extends CampaignContentPayload {
  channels?: Platform[];
  topic_type?: ArticleTopicType | null;
}

export interface ArticleChannelVersion {
  channel: Platform;
  title?: string | null;
  caption: string;
  hashtags: string[];
  cta?: string | null;
}

export interface ArticleContentResponse {
  topic_type: ArticleTopicType;
  versions: ArticleChannelVersion[];
  unverified_numbers: string[];
  warnings: string[];
  provider: string;
  content_id: string;
}

export interface EmailContentResponse {
  subject_options: [string, string];
  preheader: string;
  heading: string;
  body: string;
  key_points: string[];
  cta_label: string;
  closing: string;
  unverified_numbers: string[];
  warnings: string[];
  provider: string;
  content_id: string;
}

export interface BrochureSection {
  slot: string;
  heading: string;
  body: string;
  key_points: string[];
}

export interface BrochureContentResponse {
  sections: BrochureSection[];
  unverified_numbers: string[];
  warnings: string[];
  provider: string;
  content_id: string;
}

export interface LeafletPanel {
  slot: string;
  heading: string;
  body: string;
  key_points: string[];
}

export interface LeafletContentResponse {
  front: LeafletPanel;
  back: LeafletPanel;
  cta_label?: string | null;
  unverified_numbers: string[];
  warnings: string[];
  provider: string;
  content_id: string;
}

export type PosterContentSize = '1080x1080' | '1080x1350' | '1080x1920' | '1200x628';

export interface PosterContentPayload extends CampaignContentPayload {
  size?: PosterContentSize;
}

export interface PosterContentResponse {
  headline: string;
  subheadline: string;
  bullet_points: string[];
  cta_label: string;
  footer_note?: string | null;
  visual_direction: string;
  size: PosterContentSize;
  unverified_numbers: string[];
  warnings: string[];
  provider: string;
  content_id: string;
}

export type VideoAspectRatio = '9:16' | '16:9' | '1:1';

export interface VideoContentPayload extends CampaignContentPayload {
  duration_seconds?: number;
  aspect_ratio?: VideoAspectRatio;
}

export interface VideoSceneItem {
  order: number;
  duration_seconds: number;
  visual: string;
  voiceover: string;
  on_screen_text?: string | null;
}

export interface VideoContentResponse {
  title: string;
  hook: string;
  aspect_ratio: VideoAspectRatio;
  total_duration_seconds: number;
  scenes: VideoSceneItem[];
  cta: string;
  caption: string;
  hashtags: string[];
  unverified_numbers: string[];
  warnings: string[];
  provider: string;
  content_id: string;
}

export interface ContentAuditResponse {
  passed: boolean;
  matched_prohibited_terms: string[];
  unverified_numbers: string[];
  warnings: string[];
}

export interface DesignGenerationResponse {
  design_id: string;
  format: string;
  preview_url?: string;
  style_id?: string | null;
  [key: string]: unknown;
}

/* ===== Poster Rendering API Types ===== */

export type PosterMode = 'ai' | 'template';
export type PosterTemplateId = 'campus-modern' | 'campus-clean' | 'campus-bold';
export type PosterAspectRatio = '1:1' | '4:5' | '9:16' | '16:9';
export type PosterImageSize = '1K' | '2K';

export interface PosterTemplateItem {
  id: PosterTemplateId | string;
  name?: string;
  description?: string;
  [key: string]: unknown;
}

export interface PosterCopyRequest {
  purpose: string;
  major?: string;
  audience?: string;
  tone?: string;
  highlights?: string;
  facts?: Array<{ label: string; value: string }>;
}

export interface PosterCopyResponse {
  title: string;
  subtitle: string;
  info: string;
  cta: string;
}

export interface CreatePosterInput {
  prompt: string;
  mode?: PosterMode;
  templateId?: PosterTemplateId | string | null;
  aspectRatio?: PosterAspectRatio;
  imageSize?: PosterImageSize;
  images?: File[];
}

export interface PosterJobResponse {
  poster_id?: string;
  id?: string;
  status?: string;
  error?: string;
  image_url?: string;
  [key: string]: unknown;
}

/* ===== Video Generation API Types ===== */

export interface VoiceItem {
  id: string;
  label: string;
  [key: string]: unknown;
}

export interface BgmTrackItem {
  id: string;
  label: string;
  [key: string]: unknown;
}

export interface GenerateVideoPayload {
  prompt: string;
  theme?: string;
  target_duration_sec?: number;
  allow_image_scenes?: boolean;
  creative_mode?: 'template' | 'dynamic_html';
  quality?: 'preview' | 'final';
  aspect_ratio?: '9:16' | '16:9';
  render_video?: boolean;
  generate_audio?: boolean;
  voice?: string | null;
  enable_bgm?: boolean;
  bgm_name?: string | null;
}

export interface VideoJobResponse {
  job_id?: string;
  status?: string;
  error?: string;
  status_url?: string;
  video_url?: string;
  audio_url?: string;
  stage?: string;
  progress?: number;
  storyboard?: Record<string, unknown>;
  total_duration_sec?: number;
  [key: string]: unknown;
}

/* ===== Legacy Adapter Types (kept for Phase 1 compatibility with StudioPage) ===== */

export interface AiBriefInput {
  topic: string;
  program: string;
  audience: string;
  tone: string;
  message: string;
  facts?: Record<string, string>;
}

function postJson<T>(path: string, body: unknown): Promise<T> {
  return requestJson<T>(path, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function formatArticleVersion(ver: ArticleChannelVersion | undefined): string {
  if (!ver) return '';
  const cap = (ver.caption || '').trim();
  const cta = (ver.cta || '').trim();
  const tail = cap.slice(-180).toLowerCase();
  const dupCta =
    Boolean(cta) &&
    (cap.toLowerCase().includes(cta.toLowerCase()) ||
      /(đăng ký|giữ chỗ|hotline|https?:|\.edu\.vn)/i.test(tail));
  const tags = (ver.hashtags || [])
    .map((h) => (h.startsWith('#') ? h : `#${h}`))
    .join(' ');
  return [ver.title, cap, dupCta ? '' : cta, tags].filter(Boolean).join('\n\n');
}

export const campaignAiApi = {
  /* ----- Strict 6 Content Generation APIs ----- */
  generateArticle: (payload: ArticleContentPayload) =>
    postJson<ArticleContentResponse>('/v1/article-content/generate', payload),

  generateEmailContent: (payload: CampaignContentPayload) =>
    postJson<EmailContentResponse>('/v1/email-content/generate', payload),

  generateBrochureContent: (payload: CampaignContentPayload) =>
    postJson<BrochureContentResponse>('/v1/brochure-content/generate', payload),

  generateLeafletContent: (payload: CampaignContentPayload) =>
    postJson<LeafletContentResponse>('/v1/leaflet-content/generate', payload),

  generatePosterContent: (payload: PosterContentPayload) =>
    postJson<PosterContentResponse>('/v1/poster-content/generate', payload),

  generateVideoContent: (payload: VideoContentPayload) =>
    postJson<VideoContentResponse>('/v1/video-content/generate', payload),

  /* ----- Strict Content Audit ----- */
  auditContentStrict: (
    text: string,
    facts: Record<string, string> = {},
    prohibitedTerms: string[] = [],
  ) =>
    postJson<ContentAuditResponse>('/v1/content/audit', {
      text,
      facts,
      prohibited_terms: prohibitedTerms,
    }),

  /* ----- Design Generation (Email / Brochure / Leaflet) ----- */
  generateDesign: (
    type: 'email' | 'brochure' | 'leaflet',
    contentId: string,
    designNotes?: string | null,
    styleId?: string | null,
  ) =>
    postJson<DesignGenerationResponse>(`/v1/${type}-design/generate`, {
      content_id: contentId,
      design_notes: designNotes?.trim() || null,
      ...(styleId ? { style_id: styleId } : {}),
    }),

  fetchDesignHtml: (designId: string) =>
    requestText(`/v1/designs/${encodeURIComponent(designId)}/html`),

  downloadDesignPdf: (designId: string) =>
    requestBlob(`/v1/designs/${encodeURIComponent(designId)}/pdf`),

  /* ----- Poster AI & Template ----- */
  listPosterTemplates: () =>
    requestJson<{ templates?: PosterTemplateItem[] } | PosterTemplateItem[]>(
      '/v1/posters/templates',
    ),

  generatePosterCopy: (payload: PosterCopyRequest) =>
    postJson<PosterCopyResponse>('/v1/posters/generate-copy', payload),

  createPoster: (input: CreatePosterInput) => {
    const fd = new FormData();
    fd.append('prompt', input.prompt);
    const mode = input.mode || 'ai';
    fd.append('mode', mode);
    if (mode === 'template' && input.templateId) {
      fd.append('template_id', input.templateId);
    }
    fd.append('aspect_ratio', input.aspectRatio || '4:5');
    fd.append('image_size', input.imageSize || '2K');
    if (input.images?.length) {
      for (const file of input.images) {
        fd.append('images', file);
      }
    }
    return requestJson<PosterJobResponse>('/v1/posters', {
      method: 'POST',
      body: fd,
    });
  },

  pollPoster: (posterId: string, onProgress?: (data: PosterJobResponse) => void) =>
    pollJob<PosterJobResponse>(`/v1/posters/${encodeURIComponent(posterId)}`, onProgress),

  posterImageUrl: (posterId: string, cacheBust = false) =>
    apiUrl(
      `/v1/posters/${encodeURIComponent(posterId)}/image${cacheBust ? `?t=${Date.now()}` : ''}`,
    ),

  /* ----- Video Projects, Voices & BGM ----- */
  listVoices: () =>
    requestJson<{ voices?: VoiceItem[] }>('/v1/projects/voices'),

  voiceSampleUrl: (name: string) =>
    apiUrl(`/v1/projects/voices/${encodeURIComponent(name)}`),

  listBgm: () =>
    requestJson<{ tracks?: BgmTrackItem[] }>('/v1/projects/bgm'),

  bgmSampleUrl: (name: string) =>
    apiUrl(`/v1/projects/bgm/${encodeURIComponent(name)}`),

  generateVideoProject: (payload: GenerateVideoPayload) =>
    postJson<VideoJobResponse>('/v1/projects/generate', payload),

  previewAudio: (payload: Record<string, unknown>) =>
    postJson<VideoJobResponse>('/v1/projects/preview-audio', payload),

  renderStoryboard: (payload: Record<string, unknown>) =>
    postJson<VideoJobResponse>('/v1/projects/render-storyboard', payload),

  pollVideoJob: (jobId: string, onProgress?: (data: VideoJobResponse) => void, statusUrl?: string) =>
    pollJob<VideoJobResponse>(
      statusUrl || `/v1/projects/generated/${encodeURIComponent(jobId)}`,
      onProgress,
      180,
      2500,
    ),

  videoFileUrl: (jobId: string, videoUrl?: string) =>
    apiUrl(videoUrl || `/v1/projects/generated/${encodeURIComponent(jobId)}/video`),

  /* ----- Compatibility Adapters (used by StudioPage until Phase 2 refactor) ----- */
  generateContent: async (
    type: ContentType,
    brief: AiBriefInput,
  ): Promise<Record<string, unknown>> => {
    const base: CampaignContentPayload = {
      purpose: brief.topic || 'Tuyển sinh đại học 2027',
      audience: brief.audience || 'Học sinh lớp 12',
      tone: brief.tone || 'Trang trọng',
      industry: brief.program || null,
      emphasis: brief.message || null,
      facts: brief.facts || {},
      language: 'vi',
    };

    if (type === 'article') {
      const res = await campaignAiApi.generateArticle({
        ...base,
        channels: ['fb', 'ig', 'tt', 'zalo', 'li', 'yt'],
      });
      const byCh = Object.fromEntries(
        res.versions.map((v) => [v.channel, formatArticleVersion(v)]),
      ) as Partial<Record<Platform, string>>;
      const fallback = res.versions[0] ? formatArticleVersion(res.versions[0]) : '';
      return {
        ...res,
        facebook: byCh.fb || fallback,
        instagram: byCh.ig || fallback,
        tiktok: byCh.tt || fallback,
        zalo: byCh.zalo || fallback,
        linkedin: byCh.li || fallback,
        youtube: byCh.yt || fallback,
      };
    }

    if (type === 'poster') {
      const res = await campaignAiApi.generatePosterContent(base);
      return {
        ...res,
        title: res.headline,
        subtitle: res.subheadline,
        info: res.bullet_points.join('\n'),
        cta: res.cta_label,
      };
    }

    if (type === 'video') {
      const res = await campaignAiApi.generateVideoContent(base);
      return {
        ...res,
        scenes: res.scenes.map((s) => ({
          tx: s.on_screen_text || '',
          vo: s.voiceover,
          sh: s.visual,
          d: s.duration_seconds,
        })),
      };
    }

    if (type === 'email') {
      const res = await campaignAiApi.generateEmailContent(base);
      return {
        ...res,
        subject_a: res.subject_options[0],
        subject_b: res.subject_options[1],
        cta: res.cta_label,
      };
    }

    if (type === 'brochure') {
      return (await campaignAiApi.generateBrochureContent(base)) as unknown as Record<
        string,
        unknown
      >;
    }

    return (await campaignAiApi.generateLeafletContent(base)) as unknown as Record<
      string,
      unknown
    >;
  },

  auditContent: async (text: string, facts: Array<{ label: string; value: string }> = []) => {
    const res = await campaignAiApi.auditContentStrict(text, factsListToRecord(facts));
    return {
      matched_terms: res.matched_prohibited_terms,
      unverified_numbers: res.unverified_numbers,
      warnings: res.warnings,
      passed: res.passed,
    };
  },
};
