import type { ContentType } from '../../application/useCampaignStore';

const API_BASE = '/v1';

async function postJson<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = typeof data?.detail === 'string' ? data.detail : JSON.stringify(data?.detail || `HTTP ${res.status}`);
    throw new Error(detail);
  }
  return data as T;
}

export interface AiBriefInput {
  topic: string;
  program: string;
  audience: string;
  tone: string;
  message: string;
}

export const campaignAiApi = {
  generateContent: (type: ContentType, brief: AiBriefInput) => {
    const endpointMap: Record<ContentType, string> = {
      article: '/article-content/generate',
      poster: '/poster-content/generate',
      video: '/video-content/generate',
      email: '/email-content/generate',
      brochure: '/brochure-content/generate',
      leaflet: '/leaflet-content/generate',
    };
    return postJson<Record<string, unknown>>(endpointMap[type], {
      topic: brief.topic,
      program: brief.program,
      audience: brief.audience,
      tone: brief.tone,
      key_message: brief.message,
      brief: brief.message,
    });
  },

  auditContent: (text: string, facts: Array<{ label: string; value: string }> = []) =>
    postJson<{ matched_terms: string[]; unverified_numbers: string[] }>('/content/audit', {
      text,
      facts,
    }),

  generatePosterImage: (prompt: string, aspectRatio = '4:5') =>
    postJson<{ poster_id?: string; id?: string; status?: string }>('/posters', {
      prompt,
      aspect_ratio: aspectRatio,
    }),

  generateVideoProject: (prompt: string, durationSeconds = 45) =>
    postJson<{ job_id?: string; id?: string; status?: string }>('/projects/generate', {
      prompt,
      duration_seconds: durationSeconds,
    }),
};
