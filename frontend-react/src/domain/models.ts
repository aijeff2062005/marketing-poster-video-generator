export type Platform = 'fb' | 'ig' | 'tt' | 'yt' | 'li' | 'zalo';

export interface SocialAccount {
  id: string;
  platform: Platform;
  name: string;
  handle: string;
  is_default: boolean;
  is_active: boolean;
  refresh_needed: boolean;
  scopes: string[];
}

export interface PublishJob {
  id: string;
  campaign_id: string;
  content_id: string;
  platform: Platform;
  state: 'SCHEDULED' | 'HELD' | 'PUBLISHING' | 'PENDING_PLATFORM' | 'PUBLISHED' | 'FAILED' | 'UNCONFIRMED';
  scheduled_at: string;
  published_at?: string | null;
  public_url?: string | null;
  error_message?: string | null;
}

export interface PublishLog {
  id: string;
  job_id: string;
  event_type: string;
  message: string;
  created_at: string;
}

export interface AnalyticsOverview {
  total_views: number;
  total_likes: number;
  total_shares: number;
  total_comments: number;
  total_clicks: number;
}

export const PLATFORM_LABELS: Record<Platform, string> = {
  fb: 'Facebook Page',
  ig: 'Instagram Business',
  tt: 'TikTok',
  yt: 'YouTube',
  li: 'LinkedIn Page',
  zalo: 'Zalo OA',
};
