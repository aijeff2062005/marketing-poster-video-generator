import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PLATFORM_LABELS, type Platform } from '../domain/models';
import { useCampaignStore, type CastItem, type ContentItem, type ContentType, type LocalPostItem } from '../application/useCampaignStore';
import { useSocialCampaign } from '../application/useSocialCampaign';
import { BroadcastModal } from './components/BroadcastModal';
import { Icon } from './components/Icons';
import { PostDetailModal, localPostToModalData } from './components/PostDetailModal';
import { Sidebar, type ViewKey } from './components/Sidebar';
import { AudiencePage } from './pages/AudiencePage';
import { BroadcastsPage } from './pages/BroadcastsPage';
import { CalendarPage } from './pages/CalendarPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { CommentsPage } from './pages/CommentsPage';
import { HomePage } from './pages/HomePage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { LeadsPage } from './pages/LeadsPage';
import { LibraryPage } from './pages/LibraryPage';
import { MasterPlanPage } from './pages/MasterPlanPage';
import { StudioPage } from './pages/StudioPage';
import './gdu-theme.css';

export function App() {
  const [view, setView] = useState<ViewKey>('home');
  const [studioType, setStudioType] = useState<ContentType | undefined>(undefined);
  const [editingContentId, setEditingContentId] = useState<string | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [selectedCampId, setSelectedCampId] = useState<string | null>(null);
  const [selectedCastId, setSelectedCastId] = useState<string | null>(null);
  const [navResetKey, setNavResetKey] = useState(0);
  const [viewingPost, setViewingPost] = useState<LocalPostItem | null>(null);
  const [broadcastModal, setBroadcastModal] = useState<{
    defaultContentId?: string;
    defaultAudId?: string;
    defaultCampId?: string;
    editingCast?: CastItem;
  } | null>(null);
  const [role, setRole] = useState<'lead' | 'staff'>('lead');
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  const store = useCampaignStore();
  const {
    accounts,
    posts,
    logs,
    analytics,
    serviceStatus,
    scheduleAndPublish,
    publishNow,
    reschedulePost,
    deletePost,
    connectAccount,
    toggleAccount,
    setDefaultAccount,
    deleteAccount,
    syncAnalytics,
  } = useSocialCampaign();

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const nowLabel = new Date().toLocaleString('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const editingItem = editingContentId
    ? store.contents.find((c) => c.id === editingContentId) || null
    : null;

  const openCreateStudio = (type?: ContentType) => {
    setEditingContentId(null);
    setStudioType(type);
    setView('studio');
  };

  const openEditStudio = (item: ContentItem) => {
    setEditingContentId(item.id);
    setStudioType(item.type);
    setView('studio');
  };

  const handleSaveContent = (item: Omit<ContentItem, 'id' | 'at'>, existingId?: string) => {
    if (existingId) {
      store.updateContent(existingId, item);
      showToast(
        item.status === 'review'
          ? `Đã gửi duyệt “${item.title}”`
          : `Đã lưu “${item.title}” vào kho`,
      );
      if (item.status === 'review') {
        setEditingContentId(null);
        setView('library');
      }
      return;
    }
    const created = store.addContent({
      ...item,
      by: item.by || (role === 'lead' ? 'Trưởng phòng' : 'Chuyên viên'),
    });
    showToast(
      item.status === 'review'
        ? `Đã gửi duyệt “${created.title}”`
        : `Đã lưu “${created.title}” vào Kho nội dung`,
    );
    setEditingContentId(null);
    setView('library');
  };

  const handleDuplicateContent = (
    id: string,
    opts: { title: string; campId: string; exp?: string },
  ) => {
    const clone = store.duplicateContent(id, opts);
    if (!clone) return;
    const campName = store.camps.find((cp) => cp.id === clone.campId)?.name || 'chiến dịch';
    showToast(`Đã tạo bản sao cho “${campName}”`);
    setEditingContentId(clone.id);
    setStudioType(clone.type);
    setView('studio');
  };

  const handleScheduleContent = async (
    payload: {
      contentId?: string;
      platform: Platform;
      postType: string;
      title: string;
      message: string;
      mediaUrl?: string;
      firstComment?: string;
      autoUtm?: boolean;
      repeatDays?: number;
      zaloAuthor?: string;
      zaloCoverUrl?: string;
      contentExpiresAt?: string;
    },
    opts: { campId: string; accountId?: string; scheduledAt: string; publishNow?: boolean; silent?: boolean },
  ) => {
    try {
      await scheduleAndPublish({
        platform: payload.platform,
        postType: payload.postType,
        title: payload.title,
        message: payload.message,
        publishNow: Boolean(opts.publishNow),
        campaignId: opts.campId,
        contentId: payload.contentId,
        accountId: opts.accountId,
        mediaUrl: payload.mediaUrl || undefined,
        scheduledAt: opts.scheduledAt,
        contentExpiresAt: payload.contentExpiresAt || undefined,
        contentApproved: true,
        firstComment: payload.firstComment || undefined,
        autoUtm: payload.autoUtm,
        repeatDays: payload.repeatDays,
        zaloAuthor: payload.zaloAuthor || undefined,
        zaloCoverUrl: payload.zaloCoverUrl || undefined,
      });
      if (!opts.silent) {
        showToast(
          opts.publishNow
            ? `Đã đăng ngay “${payload.title}” lên ${PLATFORM_LABELS[payload.platform]}`
            : `Đã xếp lịch “${payload.title}” lên ${PLATFORM_LABELS[payload.platform]}`,
        );
      }
    } catch (err) {
      if (!opts.silent) {
        showToast(`Lỗi xếp lịch: ${(err as Error).message}`);
      }
      throw err;
    }
  };

  return (
    <div className="app">
      <Sidebar
        view={view}
        onGo={(v) => {
          if (v !== 'studio') setEditingContentId(null);
          if (v === view) setNavResetKey((k) => k + 1);
          setView(v);
        }}
        counts={{
          library: store.contents.filter((c) => c.status === 'review').length,
          camps:
            store.ads.filter(
              (a) => a.st === 'auto' || (a.maxCpl > 0 && a.leads > 0 && Math.round(a.spend / a.leads) > a.maxCpl),
            ).length +
            store.casts.filter((k) => k.st === 'review' || (k.failedCount || 0) > 0).length,
          cal:
            posts.filter((p) => p.state === 'FAILED' || p.state === 'HELD' || p.state === 'UNCONFIRMED').length +
            store.localPosts.filter((p) => p.status === 'failed' || p.status === 'held').length,
          eng: store.localComments.filter((c) => c.st === 'new').length,
          leads: store.leads.filter((l) => !l.crm).length,
        }}
        onResetDemo={() => {
          store.resetStore();
          setEditingContentId(null);
          setView('home');
          showToast('Đã đưa dữ liệu về ban đầu');
        }}
      />
      <div className="main">
        <header className="top">
          <div className="clock">
            Giờ mô phỏng: <b>{nowLabel}</b>
          </div>
          <div className="r">
            <label className="sm">
              Vai trò{' '}
              <select className="in" value={role} onChange={(e) => setRole(e.target.value as 'lead' | 'staff')}>
                <option value="lead">Trưởng phòng, được duyệt</option>
                <option value="staff">Chuyên viên nội dung</option>
              </select>
            </label>
            <button
              type="button"
              className="btn gold"
              onClick={() => {
                const msg = store.tickNextScheduled();
                void syncAnalytics();
                showToast(msg);
              }}
            >
              <Icon name="fast-forward" size={14} />
              Tua đến bài kế tiếp
            </button>
          </div>
        </header>
        <main id="v">
          {view === 'home' && (
            <HomePage
              analytics={analytics}
              posts={posts}
              localPosts={store.localPosts}
              localComments={store.localComments}
              ads={store.ads}
              casts={store.casts}
              contents={store.contents}
              plans={store.plans}
              camps={store.camps}
              leads={store.leads}
              onGo={setView}
              onOpenPlan={(planId) => {
                setSelectedPlanId(planId);
                setView('plan');
              }}
              onOpenPost={(p) => setViewingPost(p)}
              onSync={() => void syncAnalytics()}
              onQuickCreate={(t) => openCreateStudio(t)}
            />
          )}
          {view === 'library' && (
            <LibraryPage
              contents={store.contents}
              camps={store.camps}
              accounts={accounts}
              localAccounts={store.localAccounts}
              role={role}
              onOpenContent={openEditStudio}
              onApprove={(id) => {
                const target = store.contents.find((c) => c.id === id);
                store.updateContentStatus(id, 'approved');
                showToast(`Đã duyệt “${target?.title || 'nội dung'}”`);
              }}
              onReject={(id) => {
                const target = store.contents.find((c) => c.id === id);
                store.updateContentStatus(id, 'draft');
                showToast(`Đã trả “${target?.title || 'nội dung'}” về bản nháp`);
              }}
              onDelete={(id) => store.deleteContent(id)}
              onDuplicate={handleDuplicateContent}
              onUpdateTags={(id, tags) => store.updateContentTags(id, tags)}
              onScheduleContent={handleScheduleContent}
              onAddLocalPost={store.addLocalPost}
              onGoBroadcast={(item) =>
                setBroadcastModal({ defaultContentId: item.id, defaultCampId: item.campId })
              }
              onCreateNew={(t) => openCreateStudio(t)}
              onToast={showToast}
            />
          )}
          {view === 'studio' && (
            <StudioPage
              key={editingItem ? `edit_${editingItem.id}` : `new_${studioType || 'all'}`}
              initialType={studioType}
              editingItem={editingItem}
              role={role}
              camps={store.camps}
              allContents={store.contents}
              defaultCampaignId={store.camps[0]?.id || 'c1'}
              onBack={() => {
                setEditingContentId(null);
                setView('library');
              }}
              onSaveContent={handleSaveContent}
              onDuplicate={handleDuplicateContent}
              onToast={showToast}
            />
          )}
          {view === 'plan' && (
            <MasterPlanPage
              plans={store.plans}
              camps={store.camps}
              leads={store.leads}
              ads={store.ads}
              casts={store.casts}
              initialSelectedPlanId={selectedPlanId}
              onClearInitialPlan={() => setSelectedPlanId(null)}
              navResetKey={navResetKey}
              onAddPlan={store.addPlan}
              onUpdatePlan={store.updatePlan}
              onDeletePlan={store.deletePlan}
              onAddCampaign={store.addCampaign}
              onToggleCampaign={store.toggleCampaign}
              onOpenCampaign={(campId) => {
                setSelectedCampId(campId);
                setView('camps');
              }}
              onToast={showToast}
            />
          )}
          {view === 'camps' && (
            <CampaignsPage
              camps={store.camps}
              plans={store.plans}
              contents={store.contents}
              accounts={accounts}
              localAccounts={store.localAccounts}
              localPosts={store.localPosts}
              remotePosts={posts}
              ads={store.ads}
              casts={store.casts}
              audiences={store.audiences}
              leadPoints={store.leadPoints}
              leads={store.leads}
              role={role}
              initialSelectedId={selectedCampId}
              onClearInitialSelected={() => setSelectedCampId(null)}
              initialCastId={selectedCastId}
              onClearInitialCast={() => setSelectedCastId(null)}
              navResetKey={navResetKey}
              onOpenPost={(p) => setViewingPost(p)}
              onToggle={store.toggleCampaign}
              onAdd={store.addCampaign}
              onUpdateCampaign={store.updateCampaign}
              onDeleteCampaign={store.deleteCampaign}
              onAddLocalPost={store.addLocalPost}
              onScheduleContent={handleScheduleContent}
              onOpenContent={openEditStudio}
              onGoLibrary={() => setView('library')}
              onOpenAudience={() => setView('aud')}
              onAddAd={store.addAd}
              onToggleAd={store.toggleAd}
              onAddCast={store.addCast}
              onSendCastNow={store.sendCastNow}
              onUpdateCast={store.updateCast}
              onDeleteCast={store.deleteCast}
              onEditCast={(cast) => setBroadcastModal({ editingCast: cast })}
              onOpenBroadcastModal={(campId) => setBroadcastModal({ defaultCampId: campId })}
              onAddLeadPoints={store.addLeadPoints}
              onIncrementLeadPoint={store.incrementLeadPoint}
              onAddLead={(lead) => {
                store.addLead({ ...lead, sentiment: 'neu', score: 50 });
              }}
              onImportLeadsCsv={store.importLeadsCsv}
              onToast={showToast}
            />
          )}
          {view === 'cal' && (
            <CalendarPage
              posts={posts}
              logs={logs}
              localPosts={store.localPosts}
              localLogs={store.localLogs}
              contents={store.contents}
              camps={store.camps}
              casts={store.casts}
              leads={store.leads}
              onOpenCast={(castId) => {
                const c = store.casts.find((x) => x.id === castId);
                if (c) setSelectedCampId(c.campId);
                setSelectedCastId(castId);
                setView('camps');
              }}
              onPublishNow={(id) => void publishNow(id)}
              onRescheduleRemote={async (id, nextIso) => {
                try {
                  await reschedulePost(id, nextIso);
                  showToast('Đã cập nhật giờ đăng');
                } catch (err) {
                  showToast(`Lỗi đổi giờ: ${(err as Error).message}`);
                }
              }}
              onRemoveRemote={async (id) => {
                try {
                  await deletePost(id);
                  showToast('Đã gỡ bài khỏi lịch');
                } catch (err) {
                  showToast(`Lỗi gỡ bài: ${(err as Error).message}`);
                }
              }}
              onRescheduleLocal={store.rescheduleLocalPost}
              onPublishLocal={store.publishLocalPostNow}
              onRemoveLocal={store.removeLocalPost}
              onToast={showToast}
            />
          )}
          {view === 'aud' && (
            <AudiencePage
              audiences={store.audiences}
              camps={store.camps}
              ads={store.ads}
              casts={store.casts}
              crmLeads={store.leads}
              onOpenCampaign={(campId) => {
                setSelectedCampId(campId);
                setView('camps');
              }}
              navResetKey={navResetKey}
              onAdd={store.addAudience}
              onUpdate={store.updateAudience}
              onDuplicate={store.duplicateAudience}
              onDelete={store.deleteAudience}
              onAddMember={store.addAudienceMember}
              onRemoveMember={store.removeAudienceMember}
              onGoBroadcast={(audId) => setBroadcastModal({ defaultAudId: audId })}
              onToast={showToast}
            />
          )}
          {view === 'leads' && (
            <LeadsPage
              leads={store.leads}
              camps={store.camps}
              onPushCrm={store.pushLeadToCrm}
              onMergeLead={store.mergeDuplicateLead}
              onAddFeedback={store.addLeadFeedback}
              onUpdateFeedbackSentiment={store.updateLeadFeedbackSentiment}
              onToast={showToast}
            />
          )}
          {view === 'eng' && (
            <CommentsPage
              camps={store.camps}
              localPosts={store.localPosts}
              leads={store.leads}
              localComments={store.localComments}
              onReplyLocal={store.replyLocalComment}
              onSkipLocal={store.skipLocalComment}
              onConvertToLead={store.convertCommentToLead}
              onOpenPost={(p) => setViewingPost(p)}
              onNotice={showToast}
            />
          )}
          {view === 'broadcasts' && (
            <BroadcastsPage
              casts={store.casts}
              camps={store.camps}
              audiences={store.audiences}
              contents={store.contents}
              role={role}
              onOpenBroadcastModal={() => setBroadcastModal({})}
              onSendCastNow={store.sendCastNow}
              onUpdateCast={store.updateCast}
              onDeleteCast={store.deleteCast}
              onEditCast={(cast) => setBroadcastModal({ editingCast: cast })}
              onOpenAudience={() => setView('aud')}
              onNotice={showToast}
            />
          )}
          {view === 'integ' && (
            <IntegrationsPage
              accounts={accounts}
              localAccounts={store.localAccounts}
              serviceStatus={serviceStatus}
              onConnectOAuth={async (platform) => {
                try {
                  const url = await connectAccount(platform);
                  showToast(
                    serviceStatus.mockMode
                      ? `Đã kết nối tài khoản ${platform.toUpperCase()} trên Social Publishing Service (MOCK_MODE)`
                      : url
                        ? `Đã mở trang cấp quyền OAuth cho ${platform.toUpperCase()}`
                        : `Đã gửi yêu cầu kết nối ${platform.toUpperCase()}`,
                  );
                } catch (err) {
                  showToast(`Lỗi kết nối OAuth: ${(err as Error).message}`);
                }
              }}
              onToggle={(id) => void toggleAccount(id)}
              onSetDefaultRemote={async (id) => {
                try {
                  await setDefaultAccount(id);
                } catch (err) {
                  showToast(`Lỗi đặt mặc định: ${(err as Error).message}`);
                }
              }}
              onDeleteRemote={async (id) => {
                try {
                  await deleteAccount(id);
                } catch (err) {
                  showToast(`Lỗi gỡ tài khoản: ${(err as Error).message}`);
                }
              }}
              onToggleLocal={store.toggleLocalAccount}
              onSetDefaultLocal={store.setDefaultLocalAccount}
              onAddLocal={store.addLocalAccount}
              onRemoveLocal={store.removeLocalAccount}
              onToast={showToast}
            />
          )}
        </main>
      </div>
      {viewingPost && (
        <PostDetailModal
          post={localPostToModalData(viewingPost)}
          camps={store.camps}
          contents={store.contents}
          leads={store.leads}
          onClose={() => setViewingPost(null)}
          onRescheduleLocal={store.rescheduleLocalPost}
          onRemoveLocal={store.removeLocalPost}
          onPublishLocal={store.publishLocalPostNow}
          onToast={showToast}
        />
      )}
      {broadcastModal && (
        <BroadcastModal
          camps={store.camps}
          audiences={store.audiences}
          contents={store.contents}
          localAccounts={store.localAccounts}
          role={role}
          defaultCampId={broadcastModal.defaultCampId}
          defaultAudId={broadcastModal.defaultAudId}
          defaultContentId={broadcastModal.defaultContentId}
          editingCast={broadcastModal.editingCast}
          onClose={() => setBroadcastModal(null)}
          onSaveCast={store.addCast}
          onUpdateCast={store.updateCast}
          onToast={showToast}
        />
      )}
      {toastMsg && (
        <div className="toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
