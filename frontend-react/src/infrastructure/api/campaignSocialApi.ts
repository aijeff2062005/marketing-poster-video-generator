import type { AnalyticsOverview, Platform, PublishJob, PublishLog, SocialAccount } from '../../domain/models';
import { apiUrl, requestJson } from './apiBase';

function socialRequest<T>(path: string, init?: RequestInit): Promise<T> {
  return requestJson<T>(`/v1/social${path}`, init);
}

export const campaignSocialApi = {
  health: () => socialRequest<{ status: string; mock_mode: boolean }>('/health'),
  listAccounts: (orgId = 'gdu') => socialRequest<SocialAccount[]>(`/accounts?org_id=${orgId}`),
  getAuthUrl: (platform: Platform) =>
    socialRequest<{ auth_url?: string; url?: string }>(`/accounts/${platform}/auth-url`, {
      method: 'POST',
    }),
  completeMockOAuth: (platform: Platform, orgId = 'gdu') =>
    socialRequest<{ id: string; platform: string; name: string; is_default: boolean }>(
      `/accounts/${platform}/callback`,
      {
        method: 'POST',
        body: JSON.stringify({ org_id: orgId, code: 'mock_code', set_default: true }),
      },
    ),
  toggleAccount: (id: string) =>
    socialRequest<{ id: string; is_active: boolean }>(`/accounts/${id}/toggle`, { method: 'POST' }),
  setDefaultAccount: (id: string) =>
    socialRequest<{ id: string; is_default: boolean }>(`/accounts/${id}/default`, { method: 'PATCH' }),
  deleteAccount: (id: string) =>
    socialRequest<{ deleted?: boolean }>(`/accounts/${id}`, { method: 'DELETE' }),
  listPosts: (orgId = 'gdu') => socialRequest<PublishJob[]>(`/posts?org_id=${orgId}`),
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
    socialRequest<{ id: string; state: string }>('/posts', {
      method: 'POST',
      body: JSON.stringify({
        org_id: 'gdu',
        callback_url: `${window.location.origin}${apiUrl('/v1/social/webhooks/job-status')}`,
        ...payload,
      }),
    }),
  publishNow: (jobId: string) =>
    socialRequest<{ status: string; public_url?: string; error?: string }>(`/posts/${jobId}/publish-now`, {
      method: 'POST',
    }),
  reschedulePost: (jobId: string, scheduledAt: string) =>
    socialRequest<{ id: string; scheduled_at: string }>(`/posts/${jobId}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify({ scheduled_at: scheduledAt }),
    }),
  suggestSlot: (platform: Platform, orgId = 'gdu') =>
    socialRequest<{ suggested_at?: string; slot?: string; reason?: string }>(
      `/posts/suggest-slot?platform=${platform}&org_id=${orgId}`,
    ),
  deletePost: (jobId: string) =>
    socialRequest<{ deleted: boolean }>(`/posts/${jobId}`, { method: 'DELETE' }),
  listLogs: (orgId = 'gdu') =>
    socialRequest<PublishLog[]>(`/posts/logs?org_id=${orgId}&limit=30`),
  analyticsOverview: () => socialRequest<AnalyticsOverview>('/analytics/overview'),
  syncAnalytics: () => socialRequest<{ synced_posts: number }>('/analytics/sync', { method: 'POST' }),
  listComments: (status = 'new') =>
    socialRequest<
      Array<{ id: string; job_id: string; author_name: string; text: string; intent_tag: string; status: string }>
    >(`/comments?status=${status}`),
  replyComment: (commentId: string, text: string) =>
    socialRequest<{ id: string; status: string; reply_text: string }>(`/comments/${commentId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  createBroadcast: (body: {
    campaign_id: string;
    channel: string;
    name: string;
    subject_a?: string;
    subject_b?: string;
    body: string;
  }) =>
    socialRequest<{ id: string; channel: string; status: string }>('/broadcasts', {
      method: 'POST',
      body: JSON.stringify({ org_id: 'gdu', ...body }),
    }),
  sendBroadcast: (id: string, recipients: Array<{ lead_id: string; destination: string }>) =>
    socialRequest<{ id: string; sent: number; failed: number }>(`/broadcasts/${id}/send`, {
      method: 'POST',
      body: JSON.stringify(recipients),
    }),
  testBroadcast: (id: string, destinations: string[]) =>
    socialRequest<{ broadcast_id: string; test_sent_to: string[] }>(`/broadcasts/${id}/test`, {
      method: 'POST',
      body: JSON.stringify(destinations),
    }),
  resendFailedBroadcast: (id: string) =>
    socialRequest<{ retried_success: number; still_failed: number }>(`/broadcasts/${id}/resend-failed`, {
      method: 'POST',
    }),
};
