import type {
  ContentBrief,
  ContentItem,
  ContentStructuredData,
  ContentType,
  EmailData,
} from '../application/useCampaignStore';
import type { Platform } from './models';
import { GDU_LOGO } from '../presentation/gduLogo';

export const DEFAULT_BANNED_WORDS = [
  'tốt nhất',
  'số 1',
  'hàng đầu',
  'duy nhất',
  'cam kết 100%',
  'đảm bảo việc làm',
  'miễn phí hoàn toàn',
];

export const TOPIC_LABELS: Record<string, string> = {
  openday: 'Open Day',
  tuyensinh: 'Tuyển sinh',
  hocbong: 'Học bổng',
  sukien: 'Sự kiện / Hội thảo',
};

export const PROG_LABELS: Record<string, string> = {
  cntt: 'Công nghệ thông tin',
  mkt: 'Marketing',
  qtkd: 'Quản trị kinh doanh',
  mba: 'Thạc sĩ QTKD',
  ngonngu: 'Ngôn ngữ Anh',
};

export const AUD_LABELS: Record<string, string> = {
  hs12: 'Học sinh lớp 12',
  ph: 'Phụ huynh',
  cuunhan: 'Cử nhân, người đi làm',
  sv: 'Sinh viên hiện tại',
};

export const TONE_LABELS: Record<string, string> = {
  gan: 'Gần gũi, thân mật',
  trang: 'Trang trọng',
  nang: 'Năng động, trẻ trung',
};

export const TONE_HINTS: Record<string, string> = {
  gan: 'Thân mật, xưng hô gần gũi',
  trang: 'Lịch sự, phù hợp thông báo chính thức',
  nang: 'Trẻ trung, thúc đẩy hành động',
};

export const CHANNEL_LIMITS: Record<Platform, number> = {
  fb: 63206,
  ig: 2200,
  tt: 2200,
  zalo: 0,
  li: 3000,
  yt: 5000,
};

export const SOCIAL_FIT: Record<ContentType, Platform[]> = {
  article: ['fb', 'ig', 'tt', 'zalo', 'li', 'yt'],
  poster: ['fb', 'ig', 'zalo', 'li'],
  video: ['tt', 'ig', 'fb', 'yt'],
  email: [],
  brochure: [],
  leaflet: [],
};

export function escHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface ParsedEmailHtml {
  html: string;
  tx: string;
  hd: string;
  rm: string[];
  rel: number;
  tt: string;
  tag: boolean;
  kb: number;
  un: boolean;
  vr: string[];
}

export function parseEmailHtml(rawHtml = ''): ParsedEmailHtml {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');
  const rm = new Set<string>();
  const body = doc.body;

  const stripRules: Array<[string, string]> = [
    ['script,noscript', 'JavaScript'],
    ['iframe,object,embed,video,audio', 'khung nhúng'],
    ['form,input,button,select,textarea', 'biểu mẫu'],
    ['link,base,meta[http-equiv=refresh]', 'file CSS hoặc chuyển trang'],
  ];

  for (const [selector, label] of stripRules) {
    doc.querySelectorAll(selector).forEach((el) => {
      if (el.tagName === 'FORM') {
        el.replaceWith(...Array.from(el.childNodes));
      } else {
        el.remove();
      }
      rm.add(label);
    });
  }

  doc.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const compactVal = attr.value.replace(/[\s\u0000-\u001f]/g, '');
      if (/^on/i.test(attr.name) || /^(javascript|vbscript|data:text)/i.test(compactVal)) {
        el.removeAttribute(attr.name);
        rm.add('JavaScript');
      }
    }
  });

  const images = Array.from(doc.images);
  const rel = images.filter((img) => !/^(https?:|data:image|cid:)/i.test(img.getAttribute('src') || '')).length;
  const html = `<!DOCTYPE html>${doc.documentElement.outerHTML.replace(/\{\{\s*(\w+)\s*\}\}/g, '{{$1}}')}`;

  const clone = body.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('style').forEach((el) => el.remove());
  clone.querySelectorAll('img').forEach((img) => img.replaceWith(`\n${img.alt || ''}\n`));
  clone.querySelectorAll('p,div,td,th,li,h1,h2,h3,h4,h5,h6,br,a').forEach((el) => el.after('\n'));

  const tx = (clone.textContent || '')
    .replace(/\{\{\s*(\w+)\s*\}\}/g, '{{$1}}')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();

  const headingEl = Array.from(body.querySelectorAll('h1,h2,h3')).find((x) => (x.textContent || '').trim());
  const hd = ((headingEl?.textContent || '').trim() || tx.split('\n').find((x) => x.length > 3) || 'Template HTML').slice(0, 90);
  const tag = /<[a-z!][^>]*>/i.test(rawHtml);
  const kb = Math.round(new Blob([rawHtml]).size / 1024);
  const un = /\{\{link_huy\}\}|hủy đăng ký|hủy nhận|unsubscribe/i.test(html);
  const vr = Array.from(
    new Set((html.match(/\{\{[^{}]{1,40}\}\}/g) || []).filter((v) => v !== '{{ten}}' && v !== '{{link_huy}}')),
  );

  return { html, tx, hd, rm: Array.from(rm), rel, tt: doc.title.trim(), tag, kb, un, vr };
}

export function getEmailHtmlNotes(rawHtml = ''): string[] {
  if (!rawHtml.trim()) return [];
  const h = parseEmailHtml(rawHtml);
  const notes: string[] = [];
  if (!h.tag) notes.push('Chưa thấy thẻ HTML nào, email sẽ hiện như chữ thường.');
  if (h.rm.length) notes.push(`Đã tự bỏ phần email không hỗ trợ: ${h.rm.join(', ')}.`);
  if (h.rel) notes.push(`${h.rel} ảnh dùng đường dẫn trong máy nên người nhận không xem được. Đổi sang link ảnh bắt đầu bằng https.`);
  if (h.vr.length) notes.push(`Biến chưa hỗ trợ: ${h.vr.join(', ')}. Dùng {{ten}} cho tên người nhận.`);
  if (h.kb > 100) notes.push(`Mã HTML nặng ${h.kb} KB. Gmail có thể cắt bớt email trên 100 KB.`);
  return notes;
}

export function renderEmailHtmlDoc(
  emailData: Partial<EmailData>,
  recipientName = 'Minh Anh',
  hasUnconfirmed = false,
): string {
  const safeName = escHtml(recipientName || '{{ten}}');

  if (emailData.src === 'html') {
    const h = parseEmailHtml(emailData.html || '');
    const footer = h.un
      ? ''
      : `<div style="background:#F1F3F7;padding:16px 28px;font:13px/1.6 Roboto,Arial,sans-serif;color:#5A5E70;text-align:center">Bạn nhận email này vì đã đồng ý nhận thông tin từ Trường Đại học Gia Định.<br><a href="{{link_huy}}" style="color:#1F5BD8">Hủy đăng ký</a></div>`;
    const top =
      (emailData.pre ? `<div style="display:none">${escHtml(emailData.pre)}</div>` : '') +
      (hasUnconfirmed
        ? '<div style="background:#FBF1D8;padding:8px 28px;font:13px Roboto,Arial,sans-serif;color:#5F4708">Bản mẫu, số liệu chưa xác nhận</div>'
        : '');
    const out = h.html
      .replace(/<body[^>]*>/i, (m) => m + top)
      .replace(/<\/body>(?![\s\S]*<\/body>)/i, () => `${footer}</body>`);
    return recipientName ? out.replace(/\{\{ten\}\}/g, () => safeName) : out;
  }

  const g = (s = '') => escHtml(s).replace(/\{\{ten\}\}/g, safeName);
  const pts = (emailData.pts || '')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => `<li>${g(l)}</li>`)
    .join('');

  return `<!DOCTYPE html><html lang="vi"><meta charset="utf-8"><body style="margin:0;background:#F3F4F6;font-family:'Segoe UI',Roboto,Arial,sans-serif;color:#111827">
<div style="max-width:600px;margin:0 auto;background:#FFFFFF">
${hasUnconfirmed ? '<div style="background:#FBF1D8;padding:8px 28px;font-size:12px;color:#5F4708">Bản mẫu, số liệu chưa xác nhận</div>' : ''}
<div style="background:#173F8F;padding:18px 24px;display:flex;align-items:center;gap:12px">
  ${GDU_LOGO ? `<img src="${GDU_LOGO}" alt="GDU" style="height:40px;width:40px;object-fit:contain">` : ''}
  <div style="color:#fff"><div style="font-weight:700;font-size:15px">ĐẠI HỌC GIA ĐỊNH</div><div style="font-size:11px;opacity:.85">Smart CRM Campaign</div></div>
</div>
<div style="padding:26px 24px">
  <h2 style="margin:0 0 12px;color:#173F8F;font-size:20px;line-height:1.3">${g(emailData.head || 'Thông báo từ Đại học Gia Định')}</h2>
  <p style="font-size:14px;line-height:1.6;white-space:pre-line">${g(emailData.body || '')}</p>
  ${pts ? `<ul style="font-size:14px;line-height:1.7;background:#EFF6FF;padding:14px 20px 14px 32px;border-radius:10px;margin:16px 0">${pts}</ul>` : ''}
  ${emailData.cta ? `<div style="text-align:center;margin:22px 0"><a href="https://tuyensinh.giadinh.edu.vn" style="display:inline-block;background:#1D4ED8;color:#fff;text-decoration:none;padding:12px 26px;border-radius:999px;font-weight:700;font-size:14px">${g(emailData.cta)}</a></div>` : ''}
  <p style="font-size:13px;line-height:1.6;color:#4B5563;white-space:pre-line">${g(emailData.end || '')}</p>
</div>
<div style="background:#F1F3F7;padding:14px 24px;font-size:12px;color:#5A5E70;text-align:center">Trường Đại học Gia Định • 371 Nguyễn Kiệm, phường Hạnh Thông, TP.HCM • Hotline: 0961 12 10 18<br><a href="{{link_huy}}" style="color:#1F5BD8">Hủy đăng ký</a></div>
</div></body></html>`;
}

export interface AuditResult {
  pass: boolean;
  ms: string[];
  words: string[];
  brand: boolean;
  nums: string[];
  htmlNotes: string[];
  htmlHasUnsub: boolean;
  isUploadedImg: boolean;
}

export function extractContentText(item: Pick<ContentItem, 'type' | 'title' | 'body' | 'articleByCh' | 'data'>): string {
  const parts: string[] = [item.title || ''];
  const d = item.data;
  if (item.type === 'article') {
    const byCh = d?.articleByCh || item.articleByCh || {};
    parts.push(...Object.values(byCh).filter((x): x is string => Boolean(x)));
    if (parts.length <= 1 && item.body) parts.push(item.body);
  } else if (item.type === 'poster' && d?.poster) {
    parts.push(d.poster.title, d.poster.sub, d.poster.info, d.poster.cta);
  } else if (item.type === 'video' && d?.video) {
    for (const sc of d.video.scenes) parts.push(sc.tx, sc.vo);
  } else if (item.type === 'email' && d?.email) {
    if (d.email.src === 'html') {
      parts.push(d.email.sa, d.email.sb, d.email.pre, parseEmailHtml(d.email.html).tx);
    } else {
      parts.push(d.email.sa, d.email.sb, d.email.pre, d.email.head, d.email.body, d.email.pts, d.email.cta, d.email.end);
    }
  } else if ((item.type === 'brochure' || item.type === 'leaflet') && d?.panels) {
    for (const p of d.panels) parts.push(p.h, p.t);
  } else if (item.body) {
    parts.push(item.body);
  }
  return parts.join('\n');
}

export function auditContentLocal(
  item: {
    type: ContentType;
    title: string;
    body?: string;
    articleByCh?: Partial<Record<Platform, string>>;
    data?: ContentStructuredData;
    posterUrl?: string;
    designId?: string;
    contentId?: string;
  },
  bannedWords = DEFAULT_BANNED_WORDS,
): AuditResult {
  const d = item.data;
  const isUploadedImg = item.type === 'poster' && Boolean(d?.poster?.img);
  if (isUploadedImg) {
    return {
      pass: true,
      ms: [],
      words: [],
      brand: true,
      nums: [],
      htmlNotes: [],
      htmlHasUnsub: true,
      isUploadedImg: true,
    };
  }

  const ms: string[] = [];
  if (item.type === 'article') {
    const byCh = d?.articleByCh || item.articleByCh || {};
    if (!byCh.fb?.trim() && !(item.body || '').trim()) ms.push('Nội dung Facebook');
  } else if (item.type === 'poster') {
    if (!item.posterUrl && !d?.poster?.title?.trim() && !item.title.trim()) ms.push('Tiêu đề poster');
  } else if (item.type === 'video') {
    const scenes = d?.video?.scenes || [];
    if (scenes.length > 0 && scenes.every((s) => !s.tx.trim() && !s.vo.trim())) {
      ms.push('Nội dung phân cảnh');
    }
  } else if (item.type === 'email') {
    if (d?.email) {
      if (!d.email.sa?.trim()) ms.push('Tiêu đề A');
      if (d.email.src === 'html') {
        if (!d.email.html?.trim()) ms.push('Mã HTML email');
      } else if (!d.email.body?.trim()) {
        ms.push('Nội dung email');
      }
    } else if (!(item.body || '').trim()) {
      ms.push('Nội dung email');
    }
  } else if (d?.panels && d.panels.every((p) => !p.h.trim() && !p.t.trim()) && !item.designId) {
    ms.push('Nội dung các mặt in');
  }

  const text = extractContentText({
    type: item.type,
    title: item.title,
    body: item.body || '',
    articleByCh: item.articleByCh,
    data: item.data,
  });
  const lower = text.toLowerCase();
  const words = bannedWords.filter((w) => lower.includes(w.toLowerCase()));
  const brand = /gia\s*định|gdu/i.test(text);
  const nums = Array.from(new Set(text.match(/\d[\d.,]*\s*(?:%|triệu|tỷ|nghìn|đồng|học kỳ|năm|giây|suất)?/gi) || []))
    .map((x) => x.trim())
    .filter((x) => x.length >= 2)
    .slice(0, 12);

  const isEmailHtml = item.type === 'email' && d?.email?.src === 'html';
  const htmlNotes = isEmailHtml ? getEmailHtmlNotes(d?.email?.html || '') : [];
  const htmlHasUnsub = isEmailHtml ? parseEmailHtml(d?.email?.html || '').un : true;

  return {
    pass: ms.length === 0 && words.length === 0,
    ms,
    words,
    brand,
    nums,
    htmlNotes,
    htmlHasUnsub,
    isUploadedImg: false,
  };
}

export function normalizeTag(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function hasTag(tags: string[], target: string): boolean {
  const key = normalizeTag(target);
  return tags.some((x) => normalizeTag(x) === key);
}

export function collectAllTags(contents: ContentItem[]): Array<[string, number]> {
  const map = new Map<string, [string, number]>();
  for (const c of contents) {
    for (const t of c.tags || []) {
      const k = normalizeTag(t);
      if (!k) continue;
      const prev = map.get(k);
      if (prev) prev[1] += 1;
      else map.set(k, [t, 1]);
    }
  }
  return Array.from(map.values()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'vi'));
}

export function suggestTags(
  brief: ContentBrief | undefined,
  allContents: ContentItem[],
  existingTags: string[],
): string[] {
  const fromBrief: string[] = [];
  if (brief) {
    if (brief.topic && TOPIC_LABELS[brief.topic]) fromBrief.push(TOPIC_LABELS[brief.topic]);
    if (brief.prog && PROG_LABELS[brief.prog]) fromBrief.push(PROG_LABELS[brief.prog]);
    if (brief.aud && AUD_LABELS[brief.aud]) fromBrief.push(AUD_LABELS[brief.aud]);
  }
  const fromLib = collectAllTags(allContents).map(([t]) => t);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const candidate of [...fromBrief, ...fromLib]) {
    const key = normalizeTag(candidate);
    if (!key || seen.has(key) || hasTag(existingTags, candidate)) continue;
    seen.add(key);
    result.push(candidate);
    if (result.length >= 6) break;
  }
  return result;
}
