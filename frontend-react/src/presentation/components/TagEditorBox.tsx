import React, { useMemo, useState } from 'react';
import type { ContentBrief, ContentItem } from '../../application/useCampaignStore';
import { collectAllTags, hasTag, normalizeTag, suggestTags } from '../../domain/contentHelpers';

export function TagEditorBox({
  tags,
  brief,
  allContents,
  onChange,
  onToast,
  compactHint,
}: {
  tags: string[];
  brief?: ContentBrief;
  allContents: ContentItem[];
  onChange: (nextTags: string[]) => void;
  onToast?: (msg: string) => void;
  compactHint?: boolean;
}) {
  const [draft, setDraft] = useState('');
  const listId = useMemo(() => `tgl_${Math.random().toString(36).slice(2, 8)}`, []);
  const allTagNames = useMemo(() => collectAllTags(allContents).map(([t]) => t), [allContents]);
  const suggestions = useMemo(() => suggestTags(brief, allContents, tags), [brief, allContents, tags]);

  const addRaw = (raw: string) => {
    const next = [...tags];
    let changed = false;
    for (let piece of raw.split(/[,;\n]/)) {
      piece = piece.trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 30);
      if (!normalizeTag(piece)) continue;
      if (hasTag(next, piece)) {
        onToast?.(`Đã có tag “${piece}”`);
        continue;
      }
      if (next.length >= 10) {
        onToast?.('Mỗi nội dung có tối đa 10 tag.');
        break;
      }
      const existingCanonical = allTagNames.find((x) => normalizeTag(x) === normalizeTag(piece));
      next.push(existingCanonical || piece);
      changed = true;
    }
    if (changed) onChange(next);
  };

  const removeAt = (idx: number) => {
    onChange(tags.filter((_, i) => i !== idx));
  };

  return (
    <div className="tgb">
      <div className="tgr">
        <b className="sm">Tag</b>
        <div className="tgi">
          {tags.map((t, i) => (
            <span key={`${t}_${i}`} className="tgx">
              {t}
              <button type="button" onClick={() => removeAt(i)} aria-label={`Bỏ tag ${t}`}>
                ×
              </button>
            </span>
          ))}
          <input
            type="text"
            list={listId}
            maxLength={60}
            value={draft}
            aria-label="Thêm tag"
            placeholder={tags.length ? 'Thêm tag' : 'Nhập tag rồi nhấn Enter'}
            onChange={(e) => {
              const v = e.target.value;
              if (/[,;]$/.test(v)) {
                addRaw(v);
                setDraft('');
              } else {
                setDraft(v);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (draft.trim()) {
                  addRaw(draft);
                  setDraft('');
                }
              } else if (e.key === 'Backspace' && !draft && tags.length > 0) {
                removeAt(tags.length - 1);
              }
            }}
            onBlur={() => {
              if (draft.trim()) {
                addRaw(draft);
                setDraft('');
              }
            }}
          />
        </div>
      </div>
      <datalist id={listId}>
        {allTagNames
          .filter((t) => !hasTag(tags, t))
          .map((t) => (
            <option key={t} value={t} />
          ))}
      </datalist>
      {suggestions.length > 0 && (
        <div className="tgg">
          <span className="sm mute">Gợi ý</span>
          {suggestions.map((t) => (
            <button key={t} type="button" onClick={() => addRaw(t)}>
              + {t}
            </button>
          ))}
        </div>
      )}
      {!compactHint && (
        <p className="sm mute">
          Khi tạo bài đăng, quảng cáo hoặc thông báo, hệ thống đề xuất nội dung theo tag. Gắn tag không làm nội dung phải duyệt lại.
        </p>
      )}
    </div>
  );
}
