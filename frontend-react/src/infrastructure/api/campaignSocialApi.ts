import type { AnalyticsOverview, Platform, PublishJob, PublishLog, SocialAccount } from '../../domain/models';

const API_BASE = '/v1/social';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.detail?.issues
      ? data.detail.issues.map((i: { field: string; message: string }) => `${i.field}: ${i.message}`).join(' | ')
      : data?.detail || `HTTP ${res.status}`;
    throw new Error(String(msg));
  }
  return data as T;
}

export const campaignSocialApi = {
  health: () => request<{ status: string; mock_mode: boolean }>('/health'),
  listAccounts: (orgId = 'gdu') => request<SocialAccount[]>(`/accounts?org_id=${orgId}`),
  toggleAccount: (id: string) => request<{ id: string; is_active: boolean }>(`/accounts/${id}/toggle`, { method: 'POST' }),
  setDefaultAccount: (id: string) => request<{ id: string; is_default: boolean }>(`/accounts/${id}/default`, { method: 'PATCH' }),
  listPosts: (orgId = 'gdu') => request<PublishJob[]>(`/posts?org_id=${orgId}`),
  createPost: (payload: {
    campaign_id: string;
    content_id: string;
    account_id?: string;
    platform: Platform;
    post_type: string;
    scheduled_at: string;
    campaign_active?: boolean;
    content_approved?: boolean;
    content_expires_at?: string;
    payload: Record<string, unknown>;
    first_comment?: string;
    interval_in_days?: number;
    auto_utm?: boolean;
    idempotency_key?: string;
  }) =>
    request<{ id: string; state: string }>('/posts', {
      method: 'POST',
      body: JSON.stringify({
        org_id: 'gdu',
        callback_url: `${window.location.origin}/v1/social/webhooks/job-status`,
        ...payload,
      }),
    }),
  publishNow: (jobId: string) => request<{ status: string; public_url?: string; error?: string }>(`/posts/${jobId}/publish-now`, { method: 'POST' }),
  deletePost: (jobId: string) => request<{ deleted: boolean }>(`/posts/${jobId}`, { method: 'DELETE' }),
  listLogs: (orgId = 'gdu') => request<PublishLog[]>(`/posts/logs?org_id=${orgId}&limit=30`),
  analyticsOverview: () => request<AnalyticsOverview>('/analytics/overview'),
  syncAnalytics: () => request<{ synced_posts: number }>('/analytics/sync', { method: 'POST' }),
  listComments: (status = 'new') =>
    request<Array<{ id: string; job_id: string; author_name: string; text: string; intent_tag: string; status: string }>>(`/comments?status=${status}`),
  replyComment: (commentId: string, text: string) =>
    request<{ id: string; status: string; reply_text: string }>(`/comments/${commentId}/reply`, { method: 'POST', body: JSON.stringify({ text }) }),
  createBroadcast: (body: { campaign_id: string; channel: string; name: string; subject_a?: string; subject_b?: string; body: string }) =>
    request<{ id: string; channel: string; status: string }>('/broadcasts', { method: 'POST', body: JSON.stringify({ org_id: 'gdu', ...body }) }),
  sendBroadcast: (id: string, recipients: Array<{ lead_id: string; destination: string }>) =>
    request<{ id: string; sent: number; failed: number }>(`/broadcasts/${id}/send`, { method: 'POST', body: JSON.stringify(recipients) }),
  testBroadcast: (id: string, destinations: string[]) =>
    request<{ broadcast_id: string; test_sent_to: string[] }>(`/broadcasts/${id}/test`, { method: 'POST', body: JSON.stringify(destinations) }),
  resendFailedBroadcast: (id: string) =>
    request<{ retried_success: number; still_failed: number }>(`/broadcasts/${id}/resend-failed`, { method: 'POST' }),
};
