import type { Platform } from '../../domain/models';
import { requestJson } from './apiBase';

export interface ContentPoolItem {
  id: string;
  org_id: string;
  source_content_id?: string | null;
  platform: Platform;
  post_type: string;
  title: string;
  message: string;
  media_url?: string | null;
  first_comment?: string | null;
  auto_utm: boolean;
  repeat_days: number;
  zalo_author?: string | null;
  zalo_cover_url?: string | null;
  content_expires_at?: string | null;
  status: 'ready' | 'archived';
  extra_payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ContentPoolUpsertPayload {
  org_id?: string;
  source_content_id?: string | null;
  platform: Platform;
  post_type: string;
  title: string;
  message: string;
  media_url?: string | null;
  first_comment?: string | null;
  auto_utm: boolean;
  repeat_days: number;
  zalo_author?: string | null;
  zalo_cover_url?: string | null;
  content_expires_at?: string | null;
  status?: 'ready' | 'archived';
  extra_payload?: Record<string, unknown>;
}

export const contentPoolApi = {
  list: (orgId = 'gdu', status = 'ready') =>
    requestJson<ContentPoolItem[]>(`/v1/content-pool?org_id=${orgId}&status=${status}`),
  create: (payload: ContentPoolUpsertPayload) =>
    requestJson<ContentPoolItem>('/v1/content-pool', {
      method: 'POST',
      body: JSON.stringify({ org_id: 'gdu', status: 'ready', ...payload }),
    }),
  update: (id: string, payload: Partial<ContentPoolUpsertPayload>) =>
    requestJson<ContentPoolItem>(`/v1/content-pool/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/v1/content-pool/${id}`, {
      method: 'DELETE',
    }),
};
