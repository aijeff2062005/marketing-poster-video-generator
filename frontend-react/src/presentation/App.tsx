import React, { useState } from 'react';
import type { Platform } from '../domain/models';
import { useCampaignStore, type ContentItem, type ContentType } from '../application/useCampaignStore';
import { useSocialCampaign, type ComposeSubmitInput } from '../application/useSocialCampaign';
import { Sidebar, type ViewKey } from './components/Sidebar';
import { AudiencePage } from './pages/AudiencePage';
import { BroadcastsPage } from './pages/BroadcastsPage';
import { CalendarPage } from './pages/CalendarPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { CommentsPage } from './pages/CommentsPage';
import { ComposePage } from './pages/ComposePage';
import { HomePage } from './pages/HomePage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { LeadsPage } from './pages/LeadsPage';
import { LibraryPage } from './pages/LibraryPage';
import { MasterPlanPage } from './pages/MasterPlanPage';
import { StudioPage } from './pages/StudioPage';
import './gdu-theme.css';

export function App() {
  const [view, setView] = useState<ViewKey>('home');
  const [studioMode, setStudioMode] = useState<'ai' | 'social'>('ai');
  const [studioType, setStudioType] = useState<ContentType | undefined>(undefined);
  const [role, setRole] = useState<'lead' | 'staff'>('lead');
  const store = useCampaignStore();
  const { accounts, posts, logs, analytics, notice, setNotice, scheduleAndPublish, publishNow, toggleAccount, syncAnalytics } =
    useSocialCampaign();

  const nowLabel = new Date().toLocaleString('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleCompose = async (input: ComposeSubmitInput) => {
    try {
      const targetCampId = input.campaignId || store.camps[0]?.id || 'c1';
      store.addContent({
        type: 'article',
        title: input.title,
        campId: targetCampId,
        status: 'approved',
        by: 'Trưởng phòng',
        tags: [],
        aiLabeled: false,
        body: input.message,
      });
      await scheduleAndPublish({ ...input, campaignId: targetCampId });
      setView('cal');
    } catch (err) {
      setNotice(`Lỗi Validator / API: ${(err as Error).message}`);
    }
  };

  const handleScheduleFromLibrary = async (item: ContentItem, platform: Platform) => {
    try {
      await scheduleAndPublish({
        platform,
        title: item.title,
        message: item.body,
        publishNow: false,
        campaignId: item.campId,
        contentId: item.id,
        contentApproved: item.status === 'approved',
      });
      setView('cal');
    } catch (err) {
      setNotice(`Lỗi lên lịch: ${(err as Error).message}`);
    }
  };

  return (
    <div className="app">
      <Sidebar
        view={view}
        onGo={setView}
        counts={{
          library: store.contents.filter((c) => c.status === 'review').length,
          cal: posts.filter((p) => p.state === 'FAILED' || p.state === 'HELD' || p.state === 'UNCONFIRMED').length,
          leads: store.leads.filter((l) => !l.crm).length,
          integ: accounts.filter((a) => a.is_active).length,
        }}
      />
      <div className="main">
        <header className="top">
          <div className="clock">
            Thời gian hệ thống: <b>{nowLabel}</b>
          </div>
          <div className="r">
            <label className="sm">
              Vai trò{' '}
              <select className="in" value={role} onChange={(e) => setRole(e.target.value as 'lead' | 'staff')}>
                <option value="lead">Trưởng phòng, được duyệt</option>
                <option value="staff">Chuyên viên nội dung</option>
              </select>
            </label>
            <button className="btn gold" onClick={() => setView('studio')}>
              + Tạo bài mới
            </button>
          </div>
        </header>
        <main id="v">
          {notice && <p className="note" style={{ marginBottom: 16 }}>{notice}</p>}
          {view === 'home' && (
            <HomePage
              analytics={analytics}
              posts={posts}
              contents={store.contents}
              plans={store.plans}
              camps={store.camps}
              leads={store.leads}
              onGo={setView}
              onSync={() => void syncAnalytics()}
            />
          )}
          {view === 'library' && (
            <LibraryPage
              contents={store.contents}
              onApprove={(id) => store.updateContentStatus(id, 'approved')}
              onReject={(id) => store.updateContentStatus(id, 'draft')}
              onDelete={store.deleteContent}
              onSchedule={(item, pl) => void handleScheduleFromLibrary(item, pl)}
              onCreateNew={(t) => {
                setStudioType(t);
                setStudioMode('ai');
                setView('studio');
              }}
            />
          )}
          {view === 'studio' &&
            (studioMode === 'ai' ? (
              <StudioPage
                key={studioType || 'all'}
                initialType={studioType}
                defaultCampaignId={store.camps[0]?.id || 'c1'}
                onBack={() => setView('library')}
                onSaveContent={(item) => {
                  store.addContent({ ...item, by: role === 'lead' ? 'Trưởng phòng' : 'Chuyên viên' });
                  setNotice(`Đã lưu "${item.title}" vào Kho nội dung (${item.status === 'review' ? 'Chờ duyệt' : 'Bản nháp'})`);
                  setView('library');
                }}
                onOpenSchedule={() => setStudioMode('social')}
              />
            ) : (
              <ComposePage
                accounts={accounts}
                defaultCampaignId={store.camps[0]?.id || ''}
                onSubmit={handleCompose}
              />
            ))}
          {view === 'plan' && <MasterPlanPage plans={store.plans} onAddPlan={store.addPlan} />}
          {view === 'camps' && <CampaignsPage camps={store.camps} onToggle={store.toggleCampaign} onAdd={store.addCampaign} />}
          {view === 'cal' && <CalendarPage posts={posts} logs={logs} onPublishNow={(id) => void publishNow(id)} />}
          {view === 'aud' && <AudiencePage audiences={store.audiences} onAdd={store.addAudience} onGoBroadcast={() => setView('broadcasts')} />}
          {view === 'leads' && <LeadsPage leads={store.leads} onPushCrm={store.pushLeadToCrm} />}
          {view === 'eng' && <CommentsPage onNotice={setNotice} />}
          {view === 'broadcasts' && <BroadcastsPage onNotice={setNotice} />}
          {view === 'integ' && <IntegrationsPage accounts={accounts} onToggle={(id) => void toggleAccount(id)} />}
        </main>
      </div>
    </div>
  );
}
