import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  effectiveStatus,
  formatDisplayDate,
  formatDisplayTimestamp,
  isExpired,
  isExpiringSoon,
  type CampaignItem,
  type ContentItem,
  type ContentStatus,
  type ContentType,
  type LocalAccountItem,
  type LocalPostItem,
} from '../../application/useCampaignStore';
import {
  auditContentLocal,
  collectAllTags,
  SOCIAL_FIT,
} from '../../domain/contentHelpers';
import type { Platform, SocialAccount } from '../../domain/models';
import { apiUrl } from '../../infrastructure/api/apiBase';
import { campaignAiApi } from '../../infrastructure/api/campaignAiApi';

function appendThumbParam(url: string): string {
  return url.includes('?') ? `${url}&thumb=1` : `${url}?thumb=1`;
}
import { ContentPreviewModal } from '../components/ContentPreviewModal';
import { Icon, type IconName } from '../components/Icons';
import {
  ScheduleModal,
  type ScheduleSubmitOpts,
  type ScheduleSubmitPayload,
} from '../components/ScheduleModal';
import { TagEditorBox } from '../components/TagEditorBox';
import { GDU_LOGO } from '../gduLogo';

const TYPE_META: Record<ContentType, { label: string; icon: IconName }> = {
  article: { label: 'Bài viết', icon: 'file-text' },
  poster: { label: 'Poster', icon: 'image' },
  video: { label: 'Video', icon: 'clapperboard' },
  email: { label: 'Email template', icon: 'mail' },
  brochure: { label: 'Brochure', icon: 'book-open' },
  leaflet: { label: 'Leaflet', icon: 'newspaper' },
};

const STATUS_TAG: Record<ContentStatus, [string, string]> = {
  draft: ['Bản nháp', ''],
  review: ['Chờ duyệt', 'warn'],
  approved: ['Đã duyệt', 'good'],
  exp: ['Hết hạn', 'bad'],
};

const PEOPLE_META: Record<string, [string, string]> = {
  'Phạm Ngọc Lan': ['ngoclan@gdu.example', '#D6336C'],
  'Đỗ Anh Khoa': ['anhkhoa@gdu.example', '#0F766E'],
  'Trưởng phòng': ['truongphong@gdu.example', '#1F5BD8'],
  'Chuyên viên': ['chuyenvien@gdu.example', '#0F766E'],
  'Bạn': ['taikhoan@gdu.example', '#1F5BD8'],
};

const CH_LABEL: Record<Platform, string> = {
  fb: 'Facebook',
  ig: 'Instagram',
  tt: 'TikTok',
  zalo: 'Zalo OA',
  li: 'LinkedIn',
  yt: 'YouTube',
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
  return (parts[0]?.[0] || name.slice(0, 1)).toUpperCase() || 'B';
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

function renderCover(c: ContentItem) {
  if (c.type === 'video') {
    const firstTx = c.data?.video?.scenes?.[0]?.tx || c.title;
    const totalSec = (c.data?.video?.scenes || []).reduce((acc, s) => acc + (Number(s.d) || 0), 0) || 30;
    const isWide = c.data?.video?.ratio === '16:9';
    if (c.videoUrl) {
      const videoSrc = /^https?:|^data:|^blob:/i.test(c.videoUrl) ? c.videoUrl : apiUrl(c.videoUrl);
      return (
        <span className={`cv v has-media${isWide ? ' wide' : ''}`}>
          <video src={videoSrc} muted playsInline preload="metadata" />
          <span className="cv-play" aria-hidden="true">
            <Icon name="play" size={18} />
          </span>
          <i className="cv-dur">
            <Icon name="play" size={11} /> {totalSec} giây
          </i>
        </span>
      );
    }
    return (
      <span className="cv v tpl">
        <span className="cv-v-glow" aria-hidden="true" />
        <span className="cv-v-top">
          {GDU_LOGO && <img src={GDU_LOGO} alt="" />}
          <span className="cv-v-dot" />
        </span>
        <b>{firstTx}</b>
        <i className="cv-dur">
          <Icon name="play" size={11} /> {totalSec} giây
        </i>
      </span>
    );
  }
  if (c.type === 'poster') {
    const rawImg = c.posterUrl || c.data?.poster?.img;
    if (rawImg) {
      const imgSrc = /^https?:|^data:|^blob:/i.test(rawImg) ? rawImg : apiUrl(rawImg);
      return (
        <span className="cv-poster-img">
          <img src={imgSrc} alt={c.title} />
        </span>
      );
    }
    const tpl = c.data?.poster?.tpl || 'navy';
    return (
      <span className={`cv cv-poster-tpl tpl-${tpl}`}>
        <span className="cv-p-head">
          {GDU_LOGO && <img src={GDU_LOGO} alt="" />}
          <small>ĐẠI HỌC GIA ĐỊNH</small>
        </span>
        <span className="cv-p-body">
          <b>{c.data?.poster?.title || c.title}</b>
          {c.data?.poster?.sub && <span className="cv-p-sub">{c.data.poster.sub}</span>}
          {c.data?.poster?.info && <span className="cv-p-info">{c.data.poster.info}</span>}
        </span>
        <span className="cv-p-cta">{c.data?.poster?.cta || 'Đăng ký tư vấn ngay →'}</span>
      </span>
    );
  }
  if (c.type === 'email') {
    if (c.designPreviewUrl) {
      return (
        <span className="cv-thumb">
          <iframe
            title={c.title}
            tabIndex={-1}
            src={apiUrl(appendThumbParam(c.designPreviewUrl))}
            sandbox="allow-same-origin"
            style={{ width: 760, height: 900, transform: 'scale(0.32)' }}
          />
        </span>
      );
    }
    const isHtml = c.data?.email?.src === 'html';
    return (
      <span className="cv e">
        <span className="hdr">
          {isHtml ? <i className="hbd">HTML</i> : GDU_LOGO ? <img src={GDU_LOGO} alt="" /> : <i className="hbd">EMAIL</i>}
        </span>
        <b>{c.data?.email?.head || c.title}</b>
        <span className="bx">{(c.data?.email?.body || c.body).replace(/\{\{ten\}\}/g, 'bạn')}</span>
      </span>
    );
  }
  if (c.type === 'brochure' || c.type === 'leaflet') {
    if (c.designPreviewUrl) {
      return (
        <span className="cv-thumb">
          <iframe
            title={c.title}
            tabIndex={-1}
            src={apiUrl(appendThumbParam(c.designPreviewUrl))}
            sandbox="allow-same-origin"
            style={{ width: 1160, height: 900, transform: 'scale(0.22)' }}
          />
        </span>
      );
    }
    const panel = c.type === 'brochure' ? c.data?.panels?.[2] : c.data?.panels?.[0];
    return (
      <span className={`cv b ${c.type}`}>
        {c.type === 'brochure' && (
          <>
            <s />
            <s />
          </>
        )}
        <span>
          {GDU_LOGO && <img src={GDU_LOGO} alt="" />}
          <b>{panel?.h || c.title}</b>
          <small>{(panel?.t || c.body).slice(0, 90)}</small>
        </span>
      </span>
    );
  }
  return (
    <span className="cv a">
      <span className="hdr">
        {GDU_LOGO && <img src={GDU_LOGO} alt="" />}
        <b>Đại học Gia Định</b>
      </span>
      <span className="bx">{c.data?.articleByCh?.fb || c.articleByCh?.fb || c.body}</span>
    </span>
  );
}

function renderExpText(c: ContentItem) {
  if (!c.exp) return <span className="mute">Không có</span>;
  if (isExpired(c)) return <b className="dn" title="Đã hết hạn">{formatDisplayDate(c.exp)}</b>;
  if (isExpiringSoon(c)) return <b className="soon" title="Sắp hết hạn trong 7 ngày">{formatDisplayDate(c.exp)}</b>;
  return <span>{formatDisplayDate(c.exp)}</span>;
}

export function LibraryPage({
  contents,
  camps,
  accounts = [],
  localAccounts = [],
  role,
  onOpenContent,
  onApprove,
  onReject,
  onDelete,
  onDuplicate,
  onUpdateTags,
  onScheduleContent,
  onAddLocalPost,
  onGoBroadcast,
  onCreateNew,
  onToast,
}: {
  contents: ContentItem[];
  camps: CampaignItem[];
  accounts?: SocialAccount[];
  localAccounts?: LocalAccountItem[];
  role: 'lead' | 'staff';
  onOpenContent: (item: ContentItem) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string, opts: { title: string; campId: string; exp?: string }) => void;
  onUpdateTags: (id: string, tags: string[]) => void;
  onScheduleContent?: (payload: ScheduleSubmitPayload, opts: ScheduleSubmitOpts) => Promise<void>;
  onAddLocalPost?: (p: Omit<LocalPostItem, 'id'>) => void;
  onGoBroadcast: (item: ContentItem) => void;
  onCreateNew: (type?: ContentType) => void;
  onToast: (msg: string) => void;
}) {
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [campFilter, setCampFilter] = useState<string>('');
  const [tagFilter, setTagFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<'new' | 'old' | 'name'>('new');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [q, setQ] = useState('');

  // Context menu (`#menu`) state
  const [menuState, setMenuState] = useState<{ item: ContentItem; top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Dialog states
  const [previewItem, setPreviewItem] = useState<ContentItem | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [tagItem, setTagItem] = useState<ContentItem | null>(null);
  const [dupItem, setDupItem] = useState<ContentItem | null>(null);
  const [dupName, setDupName] = useState('');
  const [dupCamp, setDupCamp] = useState('');
  const [dupExp, setDupExp] = useState('');
  const [delItem, setDelItem] = useState<ContentItem | null>(null);
  const [schedItem, setSchedItem] = useState<ContentItem | null>(null);

  useEffect(() => {
    if (!menuState) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.dots') || menuRef.current?.contains(target)) return;
      setMenuState(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuState(null);
    };
    const onScroll = () => setMenuState(null);
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    document.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('scroll', onScroll, true);
    };
  }, [menuState]);

  const campNameOf = (id: string) => camps.find((c) => c.id === id)?.name || 'Chưa gán';

  const allTags = useMemo(() => collectAllTags(contents), [contents]);

  const baseFilter = (skip?: 'type' | 'status') => {
    const qLow = q.trim().toLowerCase();
    return contents.filter((c) => {
      const eff = effectiveStatus(c);
      return (
        (skip === 'type' || !typeFilter || c.type === typeFilter) &&
        (skip === 'status' || !statusFilter || eff === statusFilter) &&
        (!campFilter || c.campId === campFilter) &&
        (!tagFilter || c.tags.some((t) => t === tagFilter)) &&
        (!qLow ||
          c.title.toLowerCase().includes(qLow) ||
          c.tags.some((t) => t.toLowerCase().includes(qLow)))
      );
    });
  };

  const typeCountsBase = useMemo(() => baseFilter('type'), [contents, statusFilter, campFilter, tagFilter, q]);
  const statusCountsBase = useMemo(() => baseFilter('status'), [contents, typeFilter, campFilter, tagFilter, q]);

  const filtered = useMemo(() => {
    const list = baseFilter();
    if (sortBy === 'name') return [...list].sort((a, b) => a.title.localeCompare(b.title, 'vi'));
    if (sortBy === 'old') return [...list].sort((a, b) => a.at.localeCompare(b.at));
    return [...list].sort((a, b) => b.at.localeCompare(a.at));
  }, [contents, typeFilter, statusFilter, campFilter, tagFilter, sortBy, q]);

  const hasFilter = Boolean(typeFilter || statusFilter || campFilter || tagFilter || q.trim());

  const clearFilters = () => {
    setTypeFilter('');
    setStatusFilter('');
    setCampFilter('');
    setTagFilter('');
    setQ('');
  };

  const openMenu = (e: React.MouseEvent<HTMLButtonElement>, item: ContentItem) => {
    e.stopPropagation();
    if (menuState?.item.id === item.id) {
      setMenuState(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuW = 220;
    const menuH = 290;
    const left = Math.max(8, Math.min(window.innerWidth - menuW - 8, rect.right - menuW));
    const top = rect.bottom + 6 + menuH > window.innerHeight - 8 ? Math.max(8, rect.top - menuH - 6) : rect.bottom + 6;
    setMenuState({ item, top, left });
  };

  const openDupModal = (item: ContentItem) => {
    setDupItem(item);
    setDupName(`${item.title} (bản sao)`);
    setDupCamp(item.campId || camps[0]?.id || 'c1');
    setDupExp(isExpired(item) ? '' : item.exp || '');
  };

  const openSchedModal = (item: ContentItem) => {
    setSchedItem(item);
  };

  const handleDownloadDesignHtml = async (item: ContentItem) => {
    if (!item.designId && !item.aiHtml) return;
    setPreviewBusy(true);
    try {
      const html = item.aiHtml || (item.designId ? await campaignAiApi.fetchDesignHtml(item.designId) : '');
      triggerBlobDownload(
        `gdu-${item.type}-${(item.designId || item.id).slice(0, 8)}.html`,
        new Blob([html], { type: 'text/html;charset=utf-8' }),
      );
    } catch (err) {
      onToast(`Không tải được HTML: ${(err as Error).message}`);
    } finally {
      setPreviewBusy(false);
    }
  };

  const handleDownloadDesignPdf = async (item: ContentItem) => {
    if (!item.designId) return;
    setPreviewBusy(true);
    try {
      const blob = await campaignAiApi.downloadDesignPdf(item.designId);
      triggerBlobDownload(`gdu-${item.type}-${item.designId.slice(0, 8)}.pdf`, blob);
    } catch (err) {
      onToast(`Không xuất được PDF: ${(err as Error).message}`);
    } finally {
      setPreviewBusy(false);
    }
  };

  const renderWho = (by: string) => {
    const meta = PEOPLE_META[by] || ['', '#5A5E70'];
    const tip = `${by === 'Bạn' ? 'Bạn (tài khoản đang dùng)' : by}${meta[0] ? `\n${meta[0]}` : ''}`;
    return (
      <button
        type="button"
        className="who gdu-tip gdu-tip-right"
        style={{ background: meta[1] }}
        data-tip={tip}
        aria-label={tip}
      >
        {initials(by)}
      </button>
    );
  };

  const renderCampCnt = (c: ContentItem) => {
    const name = campNameOf(c.campId);
    const hasCamp = Boolean(c.campId && camps.some((x) => x.id === c.campId));
    const count = hasCamp ? 1 : 0;
    const tip = count ? `• ${name}` : 'Chưa dùng ở campaign nào';
    return (
      <button
        type="button"
        className={`cc gdu-tip${count ? '' : ' z'}`}
        data-tip={tip}
        aria-label={`${count} campaign. ${tip}`}
      >
        {count}
      </button>
    );
  };

  const renderDots = (c: ContentItem) => (
    <button
      type="button"
      className="dots"
      aria-haspopup="menu"
      aria-expanded={menuState?.item.id === c.id}
      aria-label={`Thao tác với ${c.title}`}
      title="Thao tác"
      onClick={(e) => openMenu(e, c)}
    >
      <Icon name="ellipsis-vertical" size={16} />
    </button>
  );

  const liveTagItem = tagItem ? contents.find((c) => c.id === tagItem.id) || tagItem : null;

  return (
    <>
      <div className="head">
        <div>
          <h1>Kho nội dung</h1>
          <p>Tạo, duyệt và sử dụng lại nội dung cho mọi chiến dịch.</p>
        </div>
        <div className="row">
          <button
            className="btn p big"
            onClick={() => onCreateNew((typeFilter || undefined) as ContentType | undefined)}
          >
            <Icon name="sparkles" />
            Tạo {typeFilter ? TYPE_META[typeFilter as ContentType].label.toLowerCase() : 'nội dung'}
          </button>
        </div>
      </div>

      <div className="tys" role="group" aria-label="Loại nội dung">
        <button
          className={`t-all${typeCountsBase.length ? '' : ' nil'}`}
          aria-pressed={typeFilter === ''}
          onClick={() => setTypeFilter('')}
        >
          <span className="ib">
            <Icon name="library" />
          </span>
          <span>Tất cả</span>
          <b>{typeCountsBase.length}</b>
        </button>
        {(Object.keys(TYPE_META) as ContentType[]).map((k) => {
          const count = typeCountsBase.filter((c) => c.type === k).length;
          return (
            <button
              key={k}
              className={`t-${k}${count ? '' : ' nil'}`}
              aria-pressed={typeFilter === k}
              onClick={() => setTypeFilter(k)}
            >
              <span className="ib">
                <Icon name={TYPE_META[k].icon} />
              </span>
              <span>{TYPE_META[k].label}</span>
              <b>{count}</b>
            </button>
          );
        })}
      </div>

      <div className="lbar">
        <div className="seg" role="group" aria-label="Trạng thái">
          {(['', 'review', 'approved', 'draft', 'exp'] as const).map((st) => {
            const count = st
              ? statusCountsBase.filter((c) => effectiveStatus(c) === st).length
              : statusCountsBase.length;
            return (
              <button key={st} aria-pressed={statusFilter === st} onClick={() => setStatusFilter(st)}>
                {st === '' ? 'Tất cả' : STATUS_TAG[st][0]}
                <b>{count}</b>
              </button>
            );
          })}
        </div>
        <span className="gap" />
        <div className="seg ic2" role="group" aria-label="Kiểu hiển thị">
          <button
            aria-pressed={viewMode === 'grid'}
            aria-label="Dạng lưới"
            title="Dạng lưới"
            onClick={() => setViewMode('grid')}
          >
            <Icon name="layout-grid" />
          </button>
          <button
            aria-pressed={viewMode === 'list'}
            aria-label="Dạng danh sách"
            title="Dạng danh sách"
            onClick={() => setViewMode('list')}
          >
            <Icon name="list" />
          </button>
        </div>
        <i className="brk" />
        <label className="srch lsr">
          <Icon name="search" />
          <input
            type="search"
            placeholder="Tìm theo tên hoặc tag"
            aria-label="Tìm theo tên hoặc tag"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <select
          className="in"
          aria-label="Chiến dịch"
          value={campFilter}
          onChange={(e) => setCampFilter(e.target.value)}
        >
          <option value="">Mọi chiến dịch</option>
          {camps.map((cp) => (
            <option key={cp.id} value={cp.id}>
              {cp.name}
            </option>
          ))}
        </select>
        <select
          className="in"
          aria-label="Tag"
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
        >
          <option value="">Mọi tag</option>
          {allTags.map(([t, n]) => (
            <option key={t} value={t}>
              {t} ({n})
            </option>
          ))}
        </select>
        <select
          className="in"
          aria-label="Sắp xếp"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'new' | 'old' | 'name')}
        >
          <option value="new">Mới nhất</option>
          <option value="old">Cũ nhất</option>
          <option value="name">Tên A đến Z</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="panel none">
          <span className="ib">
            <Icon name={typeFilter ? TYPE_META[typeFilter as ContentType].icon : 'library'} />
          </span>
          <h2>{hasFilter ? 'Không có nội dung khớp' : 'Kho đang trống'}</h2>
          <p className="mute">
            {hasFilter ? 'Bỏ bớt điều kiện lọc, hoặc tạo nội dung mới.' : 'Tạo nội dung đầu tiên để bắt đầu.'}
          </p>
          <div className="row">
            {hasFilter && (
              <button className="btn" onClick={clearFilters}>
                Bỏ bộ lọc
              </button>
            )}
            <button
              className="btn p"
              onClick={() => onCreateNew((typeFilter || undefined) as ContentType | undefined)}
            >
              Tạo {typeFilter ? TYPE_META[typeFilter as ContentType].label.toLowerCase() : 'nội dung'}
            </button>
          </div>
        </div>
      ) : viewMode === 'list' ? (
        <div className="panel tw lpn">
          <table className="ltb">
            <thead>
              <tr>
                <th className="n">STT</th>
                <th>Nội dung</th>
                <th>Loại</th>
                <th>Trạng thái</th>
                <th className="ct">Campaign</th>
                <th className="ct">Người tạo</th>
                <th>Ngày tạo</th>
                <th>Cập nhật</th>
                <th>Hết hạn</th>
                <th>
                  <span className="vh">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c, idx) => {
                const eff = effectiveStatus(c);
                return (
                  <tr key={c.id}>
                    <td className="n">{idx + 1}</td>
                    <td>
                      <button type="button" className="link" onClick={() => onOpenContent(c)}>
                        {c.title}
                      </button>
                      {c.tags.length > 0 && (
                        <em className="tgs">
                          {c.tags.map((t) => (
                            <em key={t}>{t}</em>
                          ))}
                        </em>
                      )}
                    </td>
                    <td>
                      <span className={`row t-${c.type} lty`}>
                        <Icon name={TYPE_META[c.type].icon} size={14} />
                        {TYPE_META[c.type].label}
                      </span>
                    </td>
                    <td>
                      <span className="sts">
                        <span className={`tag ${STATUS_TAG[eff][1]}`}>{STATUS_TAG[eff][0]}</span>
                      </span>
                    </td>
                    <td className="ct">{renderCampCnt(c)}</td>
                    <td className="ct">{renderWho(c.by)}</td>
                    <td className="tm">{formatDisplayTimestamp(c.created || c.at)}</td>
                    <td className="tm">{formatDisplayTimestamp(c.at)}</td>
                    <td className="tm">{renderExpText(c)}</td>
                    <td>{renderDots(c)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="lgrid">
          {filtered.map((c) => {
            const eff = effectiveStatus(c);
            return (
              <article key={c.id} className={`lc t-${c.type}`}>
                <button
                  type="button"
                  className="cover"
                  onClick={() => onOpenContent(c)}
                  aria-label={`Mở ${c.title}`}
                >
                  {renderCover(c)}
                </button>
                {renderDots(c)}
                <div className="lb">
                  <div className="row sp">
                    <span className="lt">
                      <Icon name={TYPE_META[c.type].icon} size={14} />
                      {TYPE_META[c.type].label}
                    </span>
                    <span className="sts">
                      <span className={`tag ${STATUS_TAG[eff][1]}`}>{STATUS_TAG[eff][0]}</span>
                    </span>
                  </div>
                  <h3>
                    <button type="button" onClick={() => onOpenContent(c)}>
                      {c.title}
                    </button>
                  </h3>
                  {c.tags.length > 0 && (
                    <em className="tgs">
                      {c.tags.map((t) => (
                        <em key={t}>{t}</em>
                      ))}
                    </em>
                  )}
                  <dl className="lmeta">
                    <dt>Ngày tạo</dt>
                    <dd>{formatDisplayTimestamp(c.created || c.at)}</dd>
                    <dt>Cập nhật</dt>
                    <dd>{formatDisplayTimestamp(c.at)}</dd>
                    <dt>Hết hạn</dt>
                    <dd>{renderExpText(c)}</dd>
                  </dl>
                  <div className="lft">
                    <span className="row" style={{ gap: 8 }}>
                      {renderCampCnt(c)}
                      <span className="sm mute">Campaign</span>
                    </span>
                    {renderWho(c.by)}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Context menu (`#menu`) matching acts(c) in frontend/index.html */}
      {menuState && (() => {
        const c = menuState.item;
        const exp = isExpired(c);
        const audit = auditContentLocal(c);
        const okUse = c.status === 'approved' && !exp;
        const canSched = okUse && SOCIAL_FIT[c.type].length > 0;
        const canBroadcast = okUse && c.type === 'email';
        const showTopGroup = (!exp && c.status === 'review' && role === 'lead') || canSched || canBroadcast;

        return (
          <div
            ref={menuRef}
            id="menu"
            role="menu"
            style={{ display: 'block', top: menuState.top, left: menuState.left }}
          >
            {!exp && c.status === 'review' && role === 'lead' && (
              <>
                {audit.pass ? (
                  <button
                    type="button"
                    role="menuitem"
                    className="g"
                    onClick={() => {
                      setMenuState(null);
                      onApprove(c.id);
                    }}
                  >
                    <Icon name="check" size={16} />
                    <span>Duyệt</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    className="off"
                    onClick={() => {
                      setMenuState(null);
                      onToast('Chưa duyệt được vì nội dung có lỗi kiểm tra. Mở nội dung để xem phần cần sửa.');
                    }}
                  >
                    <Icon name="check" size={16} />
                    <span>
                      Duyệt
                      <small>Nội dung có lỗi kiểm tra</small>
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className="r"
                  onClick={() => {
                    setMenuState(null);
                    onReject(c.id);
                  }}
                >
                  <Icon name="undo-2" size={16} />
                  <span>Trả lại</span>
                </button>
              </>
            )}

            {canSched && (
              <button
                type="button"
                role="menuitem"
                className="b"
                onClick={() => {
                  setMenuState(null);
                  openSchedModal(c);
                }}
              >
                <Icon name="calendar-plus" size={16} />
                <span>Xếp lịch đăng</span>
              </button>
            )}

            {canBroadcast && (
              <button
                type="button"
                role="menuitem"
                className="b"
                onClick={() => {
                  setMenuState(null);
                  onGoBroadcast(c);
                }}
              >
                <Icon name="send" size={16} />
                <span>Gửi tới tệp</span>
              </button>
            )}

            {showTopGroup && <hr />}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuState(null);
                onOpenContent(c);
              }}
            >
              <Icon name="pencil" size={16} />
              <span>{c.status === 'draft' ? 'Chỉnh sửa' : 'Mở'}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuState(null);
                setPreviewItem(c);
              }}
            >
              <Icon name="eye" size={16} />
              <span>Preview</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuState(null);
                setTagItem(c);
              }}
            >
              <Icon name="tag" size={16} />
              <span>Gắn tag</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuState(null);
                openDupModal(c);
              }}
            >
              <Icon name="copy" size={16} />
              <span>Nhân bản</span>
            </button>

            {c.status === 'draft' && (
              <button
                type="button"
                role="menuitem"
                className="r"
                onClick={() => {
                  setMenuState(null);
                  setDelItem(c);
                }}
              >
                <Icon name="trash-2" size={16} />
                <span>Xóa</span>
              </button>
            )}
          </div>
        );
      })()}

      {/* Shared Preview Modal */}
      {previewItem && (
        <ContentPreviewModal
          item={previewItem}
          busy={previewBusy}
          onClose={() => setPreviewItem(null)}
          onDownloadHtml={
            previewItem.designId || previewItem.aiHtml
              ? () => void handleDownloadDesignHtml(previewItem)
              : undefined
          }
          onDownloadPdf={
            previewItem.designId ? () => void handleDownloadDesignPdf(previewItem) : undefined
          }
        />
      )}

      {/* Tag Modal (`G.tags`) */}
      {liveTagItem && (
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
          onClick={() => setTagItem(null)}
        >
          <div
            className="panel"
            style={{ width: 'min(560px, 94vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>Gắn tag</h2>
                <p className="sm mute" style={{ margin: '2px 0 0' }}>{liveTagItem.title}</p>
              </div>
              <button type="button" className="btn s" onClick={() => setTagItem(null)}>Đóng</button>
            </div>
            <div style={{ padding: 20 }}>
              <TagEditorBox
                tags={liveTagItem.tags}
                brief={liveTagItem.brief}
                allContents={contents}
                onChange={(next) => onUpdateTags(liveTagItem.id, next)}
                onToast={onToast}
              />
            </div>
            <div className="df row" style={{ padding: '12px 22px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn p"
                onClick={() => {
                  setTagItem(null);
                  onToast('Đã lưu tag');
                }}
              >
                Xong
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate Modal (`G.dup`) */}
      {dupItem && (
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
          onClick={() => setDupItem(null)}
        >
          <div
            className="panel"
            style={{ width: 'min(520px, 94vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>Nhân bản nội dung</h2>
                <p className="sm mute" style={{ margin: '2px 0 0' }}>Từ: {dupItem.title}</p>
              </div>
              <button type="button" className="btn s" onClick={() => setDupItem(null)}>Đóng</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!dupName.trim()) return;
                onDuplicate(dupItem.id, { title: dupName.trim(), campId: dupCamp, exp: dupExp });
                setDupItem(null);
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
                <button type="button" className="btn" onClick={() => setDupItem(null)}>Hủy</button>
                <button type="submit" className="btn p">Nhân bản và mở để sửa</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal (`G.del`) */}
      {delItem && (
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
          onClick={() => setDelItem(null)}
        >
          <div
            className="panel"
            style={{ width: 'min(440px, 94vw)', padding: 0, borderRadius: 16, overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dh row sp" style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)' }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Xóa bản nháp</h2>
              <button type="button" className="btn s" onClick={() => setDelItem(null)}>Đóng</button>
            </div>
            <div style={{ padding: 20 }}>
              <p style={{ margin: 0 }}>
                Xóa nội dung <b>{delItem.title}</b>? Hành động này không thể hoàn tác.
              </p>
            </div>
            <div className="df row" style={{ padding: '12px 22px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setDelItem(null)}>Hủy</button>
              <button
                type="button"
                className="btn p"
                style={{ background: '#B42318', borderColor: '#B42318' }}
                onClick={() => {
                  const title = delItem.title;
                  onDelete(delItem.id);
                  setDelItem(null);
                  onToast(`Đã xóa “${title}”`);
                }}
              >
                Xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Schedule Modal (`G.sched`) */}
      {schedItem && (
        <ScheduleModal
          content={schedItem}
          camps={camps}
          defaultCampId={schedItem.campId}
          accounts={accounts}
          localAccounts={localAccounts}
          onClose={() => setSchedItem(null)}
          onScheduleContent={onScheduleContent}
          onAddLocalPost={onAddLocalPost}
          onToast={onToast}
        />
      )}
    </>
  );
}
