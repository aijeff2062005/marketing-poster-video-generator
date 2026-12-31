import { useCallback, useEffect, useState } from 'react';
import type { AnalyticsOverview, Platform, PublishJob, PublishLog, SocialAccount } from '../domain/models';
import { campaignSocialApi } from '../infrastructure/api/campaignSocialApi';

export interface ComposeSubmitInput {
  platform: Platform;
  title: string;
  message: string;
  publishNow: boolean;
  campaignId?: string;
  contentId?: string;
  accountId?: string;
  postType?: string;
  mediaUrl?: string;
  scheduledAt?: string;
  contentExpiresAt?: string;
  firstComment?: string;
  autoUtm?: boolean;
  repeatDays?: number;
  zaloAuthor?: string;
  zaloCoverUrl?: string;
  campaignActive?: boolean;
  contentApproved?: boolean;
  idempotencyKey?: string;
}

export function useSocialCampaign() {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [posts, setPosts] = useState<PublishJob[]>([]);
  const [logs, setLogs] = useState<PublishLog[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsOverview>({
    total_views: 0,
    total_likes: 0,
    total_shares: 0,
    total_comments: 0,
    total_clicks: 0,
  });
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string>('');
  const [serviceStatus, setServiceStatus] = useState<{ online: boolean; mockMode: boolean }>({
    online: false,
    mockMode: false,
  });

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const healthRes = await campaignSocialApi.health();
      setServiceStatus({ online: healthRes.status === 'ok' || Boolean(healthRes.status), mockMode: Boolean(healthRes.mock_mode) });
    } catch {
      setServiceStatus({ online: false, mockMode: false });
    }
    try {
      const [a, p, l, an] = await Promise.all([
        campaignSocialApi.listAccounts(),
        campaignSocialApi.listPosts(),
        campaignSocialApi.listLogs(),
        campaignSocialApi.analyticsOverview(),
      ]);
      setAccounts(a);
      setPosts(p);
      setLogs(l);
      setAnalytics(an);
    } catch {
      // Fallback gracefully to local/mock UI state when backend is offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const scheduleAndPublish = async (input: ComposeSubmitInput) => {
    setNotice('');
    const {
      platform,
      title,
      message,
      publishNow,
      campaignId,
      contentId,
      accountId,
      postType,
      mediaUrl,
      scheduledAt,
      contentExpiresAt,
      firstComment,
      autoUtm = true,
      repeatDays = 0,
      zaloAuthor = '',
      zaloCoverUrl = '',
      campaignActive = true,
      contentApproved = true,
      idempotencyKey,
    } = input;

    const cleanMedia = mediaUrl?.trim() || '';
    const mediaList = cleanMedia ? [{ url: cleanMedia }] : [];

    const payload: Record<string, unknown> =
      platform === 'zalo'
        ? {
            type: 'normal',
            title,
            author: zaloAuthor.trim() || 'Đại học Gia Định',
            description: message.slice(0, 300),
            cover: {
              cover_type: 'photo',
              photo_url:
                zaloCoverUrl.trim() ||
                cleanMedia ||
                'https://giadinh.edu.vn/images/logo-gdu.png',
            },
            body: [{ type: 'text', content: message }],
            ...(mediaList.length ? { media: mediaList } : {}),
          }
        : platform === 'yt'
        ? { title, description: message, ...(cleanMedia ? { video_url: cleanMedia, media: mediaList } : {}) }
        : platform === 'tt'
        ? postType === 'photo'
          ? { title: title || message.slice(0, 90), description: message, ...(mediaList.length ? { media: mediaList } : {}) }
          : { title: message, ...(cleanMedia ? { video_url: cleanMedia, media: mediaList } : {}) }
        : platform === 'ig'
        ? { caption: message, ...(cleanMedia ? { image_url: cleanMedia, media: mediaList } : {}) }
        : platform === 'li'
        ? { commentary: message, text: message, ...(mediaList.length ? { media: mediaList } : {}) }
        : { message, text: message, ...(mediaList.length ? { media: mediaList } : {}) };

    const scheduledIso = scheduledAt ? new Date(scheduledAt).toISOString() : new Date().toISOString();

    const created = await campaignSocialApi.createPost({
      campaign_id: campaignId || 'default_campaign',
      content_id: contentId || `ui_${Date.now()}`,
      account_id: accountId || undefined,
      platform,
      post_type: postType || (platform === 'zalo' ? 'article' : platform === 'tt' || platform === 'yt' ? 'video' : 'feed'),
      scheduled_at: scheduledIso,
      campaign_active: campaignActive,
      content_approved: contentApproved,
      content_expires_at: contentExpiresAt ? new Date(contentExpiresAt).toISOString() : undefined,
      payload,
      first_comment: firstComment?.trim() || undefined,
      interval_in_days: repeatDays > 0 ? repeatDays : undefined,
      auto_utm: autoUtm,
      idempotency_key: idempotencyKey || `${campaignId || 'default'}_${platform}_${Date.now()}`,
    });
    if (publishNow) {
      const res = await campaignSocialApi.publishNow(created.id);
      setNotice(res.status === 'PUBLISHED' ? `Đã đăng thành công: ${res.public_url}` : `Trạng thái: ${res.status}`);
    } else {
      setNotice(`Đã lên lịch bài đăng (${created.id})`);
    }
    await refreshAll();
  };

  return {
    accounts,
    posts,
    logs,
    analytics,
    loading,
    notice,
    serviceStatus,
    setNotice,
    refreshAll,
    scheduleAndPublish,
    publishNow: async (id: string) => {
      const res = await campaignSocialApi.publishNow(id);
      setNotice(res.status === 'PUBLISHED' ? `Đã đăng: ${res.public_url}` : `Lỗi: ${res.error || res.status}`);
      await refreshAll();
    },
    reschedulePost: async (id: string, nextLocalIso: string) => {
      const iso = new Date(nextLocalIso).toISOString();
      await campaignSocialApi.reschedulePost(id, iso);
      setNotice('Đã cập nhật giờ đăng');
      await refreshAll();
    },
    deletePost: async (id: string) => {
      await campaignSocialApi.deletePost(id);
      setNotice('Đã gỡ bài khỏi lịch');
      await refreshAll();
    },
    connectAccount: async (platform: Platform) => {
      if (serviceStatus.mockMode) {
        await campaignSocialApi.completeMockOAuth(platform);
        await refreshAll();
        return undefined;
      }
      const res = await campaignSocialApi.getAuthUrl(platform);
      const url = res.auth_url || res.url;
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
      return url;
    },
    toggleAccount: async (id: string) => {
      await campaignSocialApi.toggleAccount(id);
      await refreshAll();
    },
    setDefaultAccount: async (id: string) => {
      await campaignSocialApi.setDefaultAccount(id);
      await refreshAll();
    },
    deleteAccount: async (id: string) => {
      await campaignSocialApi.deleteAccount(id);
      await refreshAll();
    },
    syncAnalytics: async () => {
      const r = await campaignSocialApi.syncAnalytics();
      setNotice(`Đã đồng bộ chỉ số cho ${r.synced_posts} bài đăng`);
      await refreshAll();
    },
  };
}
