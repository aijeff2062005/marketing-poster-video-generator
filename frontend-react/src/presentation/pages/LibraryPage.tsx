import React, { useMemo, useState } from 'react';
import type { ContentItem, ContentStatus, ContentType } from '../../application/useCampaignStore';
import type { Platform } from '../../domain/models';
import { Icon, type IconName } from '../components/Icons';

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

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'GD';
}

function renderCover(c: ContentItem) {
  if (c.type === 'video') {
    return (
      <span className="cv v" style={{ background: 'linear-gradient(135deg, #173F8F, #1D4ED8)', color: '#fff' }}>
        <b>{c.title}</b>
        <i>
          <Icon name="play" size={12} /> 30 giây
        </i>
      </span>
    );
  }
  if (c.type === 'poster') {
    return (
      <span
        className="cv"
        style={{
          background: 'linear-gradient(135deg, #1E3A8A, #2563EB)',
          color: '#fff',
          padding: 14,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <small style={{ opacity: 0.85, fontWeight: 600 }}>ĐẠI HỌC GIA ĐỊNH</small>
        <b style={{ fontSize: 13, lineHeight: 1.3 }}>{c.title}</b>
        <span style={{ fontSize: 11, opacity: 0.9 }}>Đăng ký tư vấn ngay →</span>
      </span>
    );
  }
  if (c.type === 'email') {
    return (
      <span className="cv e">
        <span className="hdr">
          <i className="hbd">EMAIL</i>
        </span>
        <b>{c.title}</b>
        <span className="bx">{c.body}</span>
      </span>
    );
  }
  if (c.type === 'brochure' || c.type === 'leaflet') {
    return (
      <span className={`cv b ${c.type}`}>
        {c.type === 'brochure' && (
          <>
            <s />
            <s />
          </>
        )}
        <span>
          <b>{c.title}</b>
          <small>{c.body.slice(0, 90)}</small>
        </span>
      </span>
    );
  }
  return (
    <span className="cv a">
      <span className="hdr">
        <b>Đại học Gia Định</b>
      </span>
      <span className="bx">{c.body}</span>
    </span>
  );
}

export function LibraryPage({
  contents,
  onApprove,
  onReject,
  onDelete,
  onSchedule,
  onCreateNew,
}: {
  contents: ContentItem[];
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (id: string) => void;
  onSchedule: (item: ContentItem, platform: Platform) => void;
  onCreateNew: (type?: ContentType) => void;
}) {
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [tagFilter, setTagFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<'new' | 'old' | 'name'>('new');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [q, setQ] = useState('');

  const allTags = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of contents) {
      for (const t of c.tags) map.set(t, (map.get(t) || 0) + 1);
    }
    return Array.from(map.entries());
  }, [contents]);

  const filtered = useMemo(() => {
    const qLow = q.trim().toLowerCase();
    const list = contents.filter(
      (c) =>
        (!typeFilter || c.type === typeFilter) &&
        (!statusFilter || c.status === statusFilter) &&
        (!tagFilter || c.tags.includes(tagFilter)) &&
        (!qLow || c.title.toLowerCase().includes(qLow) || c.tags.some((t) => t.toLowerCase().includes(qLow))),
    );
    if (sortBy === 'name') return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === 'old') return [...list].sort((a, b) => a.at.localeCompare(b.at));
    return [...list].sort((a, b) => b.at.localeCompare(a.at));
  }, [contents, typeFilter, statusFilter, tagFilter, sortBy, q]);

  const hasFilter = Boolean(typeFilter || statusFilter || tagFilter || q.trim());

  const clearFilters = () => {
    setTypeFilter('');
    setStatusFilter('');
    setTagFilter('');
    setQ('');
  };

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
          className={`t-all${contents.length ? '' : ' nil'}`}
          aria-pressed={typeFilter === ''}
          onClick={() => setTypeFilter('')}
        >
          <span className="ib">
            <Icon name="library" />
          </span>
          <span>Tất cả</span>
          <b>{contents.length}</b>
        </button>
        {(Object.keys(TYPE_META) as ContentType[]).map((k) => {
          const count = contents.filter((c) => c.type === k).length;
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
            const count = st ? contents.filter((c) => c.status === st).length : contents.length;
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
        <select className="in" aria-label="Tag" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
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
              Tạo nội dung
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
                <th className="ct">Người tạo</th>
                <th>Cập nhật</th>
                <th>Hết hạn</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c, idx) => (
                <tr key={c.id}>
                  <td className="n">{idx + 1}</td>
                  <td>
                    <div style={{ fontWeight: 600, color: '#1D4ED8' }}>{c.title}</div>
                    {c.tags.length > 0 && (
                      <div className="row" style={{ gap: 4, marginTop: 4 }}>
                        {c.tags.map((t) => (
                          <span key={t} className="tag" style={{ fontSize: 11 }}>
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={`row t-${c.type} lty`}>
                      <Icon name={TYPE_META[c.type].icon} size={14} />
                      {TYPE_META[c.type].label}
                    </span>
                  </td>
                  <td>
                    <span className={`tag ${STATUS_TAG[c.status][1]}`}>{STATUS_TAG[c.status][0]}</span>
                  </td>
                  <td className="ct">
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        background: '#1D4ED8',
                        color: '#fff',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                      title={c.by}
                    >
                      {initials(c.by)}
                    </span>
                  </td>
                  <td className="tm">{c.at}</td>
                  <td className="tm">{c.exp || 'Không hạn'}</td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      {c.status === 'review' && (
                        <>
                          <button className="btn s p" onClick={() => onApprove(c.id)}>
                            Duyệt
                          </button>
                          <button className="btn s" onClick={() => onReject(c.id)}>
                            Trả nháp
                          </button>
                        </>
                      )}
                      {c.status === 'approved' && (
                        <button className="btn s p" onClick={() => onSchedule(c, 'fb')}>
                          Lên lịch FB
                        </button>
                      )}
                      <button className="btn s" onClick={() => onDelete(c.id)} title="Xóa">
                        <Icon name="trash-2" size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="lgrid">
          {filtered.map((c) => (
            <article key={c.id} className={`lc t-${c.type}`}>
              <button className="cover" onClick={() => onSchedule(c, 'fb')} aria-label={`Mở ${c.title}`}>
                {renderCover(c)}
              </button>
              <div className="lb">
                <div className="row sp">
                  <span className="lt">
                    <Icon name={TYPE_META[c.type].icon} size={14} />
                    {TYPE_META[c.type].label}
                  </span>
                  <span className={`tag ${STATUS_TAG[c.status][1]}`}>{STATUS_TAG[c.status][0]}</span>
                </div>
                <h3>
                  <button onClick={() => onSchedule(c, 'fb')}>{c.title}</button>
                </h3>
                {c.tags.length > 0 && (
                  <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
                    {c.tags.map((t) => (
                      <span key={t} className="tag" style={{ fontSize: 11 }}>
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
                <dl className="lmeta">
                  <dt>Cập nhật</dt>
                  <dd>{c.at}</dd>
                  <dt>Hết hạn</dt>
                  <dd>{c.exp || 'Không hạn'}</dd>
                </dl>
                <div className="lft">
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    {c.status === 'review' && (
                      <>
                        <button className="btn s p" onClick={() => onApprove(c.id)}>
                          Duyệt
                        </button>
                        <button className="btn s" onClick={() => onReject(c.id)}>
                          Trả nháp
                        </button>
                      </>
                    )}
                    {c.status === 'approved' && (
                      <>
                        <button className="btn s p" onClick={() => onSchedule(c, 'fb')}>
                          Lên lịch FB
                        </button>
                        <button className="btn s" onClick={() => onSchedule(c, 'zalo')}>
                          Zalo
                        </button>
                      </>
                    )}
                    <button className="btn s" onClick={() => onDelete(c.id)} title="Xóa">
                      <Icon name="trash-2" size={13} />
                    </button>
                  </div>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      background: '#6D28D9',
                      color: '#fff',
                      fontSize: 10,
                      fontWeight: 700,
                    }}
                    title={c.by}
                  >
                    {initials(c.by)}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
