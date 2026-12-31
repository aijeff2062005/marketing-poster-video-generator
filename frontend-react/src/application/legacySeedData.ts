import type { Platform } from '../domain/models';
import { analyzeSentiment } from '../domain/sentimentHelpers';
import type {
  AdItem,
  AudienceItem,
  CampaignItem,
  CampaignKind,
  CastItem,
  ContentBrief,
  ContentItem,
  ContentStatus,
  ContentStructuredData,
  ContentType,
  EmailData,
  IntegrationChannel,
  LeadFeedbackItem,
  LeadItem,
  LeadPointItem,
  LeadSocialAccount,
  LocalAccountItem,
  LocalCommentItem,
  LocalPostItem,
  MasterPlan,
  PanelData,
  PosterData,
  VideoSceneData,
} from './useCampaignStore';

export const SIM_NOW = '2026-12-19T15:30';
export const UNI = 'Đại học Gia Định';
export const URL_ = 'giadinh.edu.vn';

const p2 = (n: number) => String(n).padStart(2, '0');
const D = (s: string) => new Date(s);
const day = (s: string) => s.slice(0, 10);
const fd = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
const iso = (d: Date) =>
  `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;

const rng = (seed: number) => {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const pick = <T,>(a: readonly T[], r: () => number): T => a[Math.floor(r() * a.length)];

const flat = (s: string) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

const mailN = (n: string) => flat(n).replace(/[^a-z ]/g, '').split(' ').slice(-2).join('');

const pnum = (s: string, n: number) => {
  let h = 7;
  let o = '';
  for (const c of `${s}gdu`) h = (h * 31 + c.charCodeAt(0)) % 2147483647;
  while (o.length < n) {
    h = (h * 48271) % 2147483647;
    o += h % 1e4;
  }
  return `1${o.slice(0, n - 1)}`;
};

const pcode = (s: string, n: number) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const d = pnum(s, n * 2);
  let o = '';
  for (let i = 0; i < n; i++) o += chars[Number(d.slice(i * 2, i * 2 + 2)) % 56];
  return o;
};

const plink = (p: { id: string; ch: string }) => {
  switch (p.ch) {
    case 'fb':
      return `https://www.facebook.com/gdu.example/posts/${pnum(p.id, 15)}`;
    case 'ig':
      return `https://www.instagram.com/p/${pcode(p.id, 11)}/`;
    case 'tt':
      return `https://www.tiktok.com/@gdu.example/video/${pnum(p.id, 19)}`;
    case 'yt':
      return `https://www.youtube.com/watch?v=${pcode(p.id, 11)}`;
    case 'zalo':
      return `https://officialaccount.me/d?id=${pcode(p.id, 16).toLowerCase()}`;
    case 'li':
      return `https://www.linkedin.com/feed/update/urn:li:activity:${pnum(p.id, 19)}`;
    default:
      return '';
  }
};

const OWN = ['Nguyễn Thu Hà', 'Trần Quốc Nam', 'Lê Minh Châu'] as const;
const PG: Record<string, string> = {
  cntt: 'Công nghệ thông tin',
  qtkd: 'Quản trị kinh doanh',
  mkt: 'Marketing',
  mba: 'Thạc sĩ Quản trị kinh doanh',
};
const TP: Record<string, string> = {
  tuyensinh: 'Tuyển sinh',
  openday: 'Open Day',
  hocbong: 'Học bổng',
};
const AU: Record<string, string> = {
  hs12: 'Học sinh lớp 12',
  phuhuynh: 'Phụ huynh',
  cuunhan: 'Cử nhân, người đi làm',
};
const STG = ['Mới', 'Đã liên hệ', 'Quan tâm', 'Đã nộp hồ sơ'] as const;
const CST = ['Mới', 'Đã liên hệ', 'Quan tâm', 'Đã nộp hồ sơ', 'Đã nhập học'] as const;
const GRP: Record<string, string> = {
  hs12: 'Học sinh lớp 12',
  ph: 'Phụ huynh',
  cn: 'Cử nhân, người đi làm',
  sv: 'Sinh viên đang học',
  csv: 'Cựu sinh viên',
};
const PROV = [
  'TP. Hồ Chí Minh',
  'Đồng Nai',
  'Tây Ninh',
  'Đồng Tháp',
  'Cần Thơ',
  'Lâm Đồng',
  'Đắk Lắk',
] as const;

const SCH: Record<string, [string, string]> = {
  gdu: ['Đại học Gia Định, tổ chức tại trường', 'TP. Hồ Chí Minh'],
  gd: ['THPT Gia Định', 'TP. Hồ Chí Minh'],
  nth: ['THPT Nguyễn Thượng Hiền', 'TP. Hồ Chí Minh'],
  tp: ['THPT Trần Phú', 'TP. Hồ Chí Minh'],
  nct: ['THPT Nguyễn Công Trứ', 'TP. Hồ Chí Minh'],
  pn: ['THPT Phú Nhuận', 'TP. Hồ Chí Minh'],
  nhc: ['THPT Nguyễn Hữu Cầu', 'TP. Hồ Chí Minh'],
  ltv: ['THPT chuyên Lương Thế Vinh', 'Đồng Nai'],
  nq: ['THPT Ngô Quyền', 'Đồng Nai'],
  hlk: ['THPT chuyên Hoàng Lê Kha', 'Tây Ninh'],
  ndc: ['THPT Nguyễn Đình Chiểu', 'Đồng Tháp'],
  ltt: ['THPT chuyên Lý Tự Trọng', 'Cần Thơ'],
  cvl: ['THPT Châu Văn Liêm', 'Cần Thơ'],
  tl: ['THPT chuyên Thăng Long', 'Lâm Đồng'],
  btx: ['THPT Bùi Thị Xuân', 'Lâm Đồng'],
  nd: ['THPT chuyên Nguyễn Du', 'Đắk Lắk'],
};

const ACC: Record<IntegrationChannel, [string, string]> = {
  fb: ['Đại học Gia Định', 'facebook.com/gdu.example'],
  ig: ['@gdu.example', 'Tài khoản doanh nghiệp, gắn với trang Facebook'],
  tt: ['@gdu.example', 'Tài khoản doanh nghiệp'],
  yt: ['Đại học Gia Định', 'youtube.com/@gdu.example'],
  zalo: ['Đại học Gia Định', 'OA ID 0000000000000000000'],
  li: ['Đại học Gia Định', 'linkedin.com/school/gdu-example'],
  email: ['Phòng Tuyển sinh', 'tuyensinh@gdu.example'],
  gg: ['GDU Tuyển sinh', 'Mã khách hàng 000-000-0000'],
  sms: ['GDU-DEMO', 'Brandname, qua nhà cung cấp SMS'],
};

const NMP: Record<string, [string, string, string, string, string]> = {
  c1: [
    'Kế hoạch tuyển sinh đại học 2027',
    'Giới thiệu ngành trên mạng xã hội',
    'Quảng cáo thu lead tuyển sinh',
    'Nhắc bổ sung hồ sơ',
    'Trang đăng ký và form tư vấn',
  ],
  c2: [
    'Kế hoạch Open Day 17/01/2027',
    'Truyền thông Open Day',
    'Quảng cáo mời Open Day',
    'Thư mời Open Day',
    'QR đăng ký tại trường THPT',
  ],
  c4: [
    'Kế hoạch tuyển sinh thạc sĩ 2027',
    'Truyền thông chương trình thạc sĩ',
    'Quảng cáo chương trình thạc sĩ',
    'Giới thiệu thạc sĩ qua Zalo',
    'Form tư vấn thạc sĩ',
  ],
  c3: [
    'Kế hoạch Học bổng Tài năng 2027',
    'Truyền thông học bổng',
    'Quảng cáo học bổng',
    'Thông báo học bổng',
    'Form học bổng',
  ],
};

const DT: Record<string, [string, string]> = {
  c1_a: ['2026-12-05', '2027-02-28'],
  c1_n: ['2026-12-15', '2027-04-30'],
  c2_a: ['2026-12-12', '2027-01-16'],
  c2_n: ['2026-12-12', '2027-01-10'],
  c4_a: ['2026-12-08', '2027-01-31'],
  c4_n: ['2026-12-08', '2027-01-15'],
};

const DSC: Record<string, string> = {
  c1: 'Giới thiệu các ngành đào tạo để học sinh lớp 12 biết và đăng ký tư vấn.',
  c1_a: 'Chạy quảng cáo về form tư vấn, ưu tiên TP. Hồ Chí Minh và các tỉnh lân cận.',
  c1_n: 'Nhắc thí sinh đã nộp hồ sơ bổ sung giấy tờ còn thiếu.',
  c1_p: 'Thu lead từ website và landing page tuyển sinh.',
  c2: 'Tăng lượt biết đến ngày Open Day 17/01/2027.',
  c2_a: 'Mời học sinh lớp 12 đăng ký tham gia Open Day.',
  c2_n: 'Gửi thư mời Open Day cho học sinh đã quan tâm.',
  c2_p: 'Đặt QR tại các buổi hướng nghiệp để học sinh đăng ký Open Day.',
  c4: 'Giới thiệu chương trình thạc sĩ cho cử nhân và người đi làm.',
  c3: 'Truyền thông học bổng Tài năng 2027 đến phụ huynh.',
};

const DSA: Record<string, string> = {
  a1: 'Nhóm ưu tiên của đợt tuyển sinh 2027.',
  a2: 'Dùng cho thông tin học phí và học bổng.',
  a5: 'Dùng để gửi lời mời sự kiện và giới thiệu chương trình thạc sĩ.',
};

const TGS: Record<string, string[]> = {
  n1: ['Tuyển sinh', 'Công nghệ thông tin'],
  n2: ['Tuyển sinh', 'Marketing'],
  n3: ['Tuyển sinh', 'Quản trị kinh doanh'],
  n4: ['Open Day', 'Học sinh lớp 12'],
  n5: ['Open Day'],
  n6: ['Open Day', 'Thư mời'],
  n7: ['Thạc sĩ', 'Người đi làm'],
  n8: ['Open Day', 'Nhắc lịch'],
  n9: ['Học bổng', 'Phụ huynh'],
  n10: ['Tuyển sinh', 'Công nghệ thông tin', 'Phụ huynh'],
  n11: ['Open Day'],
  n12: ['Học bổng', 'Hồ sơ'],
};

const FBT = {
  c: [
    'Ngành này học phí một năm bao nhiêu ạ?',
    'Trường mình đẹp quá, em muốn đăng ký tư vấn',
    'Xét học bạ cần những giấy tờ gì ạ?',
    'Bài viết rất hay, cảm ơn trường',
    'Em hỏi mấy hôm rồi mà chưa ai trả lời',
    'Có học bổng cho học sinh tỉnh không ạ?',
  ],
  m: [
    'Em nhận được thông tin rồi, cảm ơn thầy cô tư vấn nhiệt tình',
    'Học phí hơi cao so với gia đình em',
    'Em sẽ tham gia Open Day cùng mẹ',
    'Cho em xin lịch học của ngành với ạ',
    'Em chờ lâu quá, chưa thấy gọi lại',
    'Em đang cân nhắc thêm một trường nữa',
    'Thông tin rõ ràng, dễ hiểu',
    'Gửi tin nhiều quá, đừng gửi nữa ạ',
  ],
};

const ERR: Record<'email' | 'zalo' | 'sms', Array<[string, number]>> = {
  email: [
    ['Hộp thư đầy', 1],
    ['Địa chỉ email không tồn tại', 0],
    ['Máy chủ nhận tạm từ chối', 1],
  ],
  zalo: [
    ['Hết thời gian chờ phản hồi', 1],
    ['Người nhận đã chặn OA', 0],
  ],
  sms: [
    ['Thuê bao tắt máy', 1],
    ['Số không còn sử dụng', 0],
  ],
};

const SOC_NAMES: Record<string, string> = {
  fb: 'Facebook',
  zalo: 'Zalo',
  ig: 'Instagram',
  tt: 'TikTok',
  yt: 'YouTube',
  li: 'LinkedIn',
};

export interface LegacyFact {
  id: string;
  label: string;
  value: string;
  src: string;
  ok: boolean;
}

const seedFacts = (): LegacyFact[] =>
  (
    [
      ['nam', 'Năm tuyển sinh', '2027', 'Đề án tuyển sinh'],
      ['cntt_ct', 'Chỉ tiêu Công nghệ thông tin', '320 sinh viên', 'Đề án tuyển sinh'],
      ['cntt_hp', 'Học phí Công nghệ thông tin', '32,000,000 đồng/năm', 'Phòng Tài chính'],
      ['qtkd_ct', 'Chỉ tiêu Quản trị kinh doanh', '280 sinh viên', 'Đề án tuyển sinh'],
      ['qtkd_hp', 'Học phí Quản trị kinh doanh', '28,000,000 đồng/năm', 'Phòng Tài chính'],
      ['mkt_ct', 'Chỉ tiêu Marketing', '120 sinh viên', 'Đề án tuyển sinh'],
      ['mkt_hp', 'Học phí Marketing', '34,000,000 đồng/năm', 'Phòng Tài chính'],
      ['mba_ct', 'Chỉ tiêu Thạc sĩ QTKD', '60 học viên', 'Viện Sau đại học'],
      ['mba_hp', 'Học phí Thạc sĩ QTKD', '48,000,000 đồng/năm', 'Viện Sau đại học'],
      ['od_ngay', 'Ngày Open Day', '17/01/2027', 'Phòng Truyền thông'],
      ['od_gio', 'Giờ mở cửa Open Day', '08:00 đến 16:00', 'Phòng Truyền thông'],
      ['od_noi', 'Địa điểm Open Day', 'Sân trường, cơ sở chính', 'Phòng Truyền thông'],
      ['hb_suat', 'Số suất học bổng Tài năng', '50 suất', 'Hội đồng học bổng'],
      ['hb_muc', 'Mức học bổng cao nhất', '100% học phí năm nhất', 'Hội đồng học bổng'],
      ['hb_han', 'Hạn nộp hồ sơ học bổng', '28/02/2027', 'Hội đồng học bổng'],
    ] as const
  ).map(([id, label, value, src]) => ({ id, label, value, src, ok: id === 'nam' }));

export const LEGACY_BAN_WORDS = ['tốt nhất', 'số 1', 'hàng đầu', 'duy nhất', 'cam kết việc làm'];

interface RawBrief {
  prog: string;
  topic: string;
  aud: string;
  tone: string;
  msg: string;
}

interface RawCrmContact {
  id: number;
  g: string;
  prog: string;
  prov: string;
  st: number;
  act: number;
  con: boolean;
  mkt: boolean;
  email: boolean;
  zalo: boolean;
  phone: boolean;
  dnc: boolean;
  rec: number;
  name: string;
  ph: string;
  em: string;
}

interface RawAudRule {
  g: string[];
  prog: string[];
  prov: string[];
  st: number[];
  act: number;
}

interface RawAud {
  id: string;
  name: string;
  desc?: string;
  rule: RawAudRule;
}

interface RawCamp {
  id: string;
  name: string;
  topic: string;
  aud: string;
  from: string;
  to: string;
  target: number;
  budget?: number;
  on: boolean;
  owner: string;
  ch: string[];
  plan?: string;
  kind?: CampaignKind;
  desc?: string;
}

interface RawContent {
  id: string;
  type: ContentType;
  title: string;
  camp: string;
  status: ContentStatus;
  brief: RawBrief;
  by: string;
  at: string;
  created?: string;
  ver: number;
  exp?: string;
  tags?: string[];
  data: {
    articleByCh?: Partial<Record<Platform, string>>;
    poster?: PosterData;
    video?: { ratio: '9:16' | '16:9'; scenes: VideoSceneData[] };
    email?: EmailData;
    panels?: PanelData[];
  };
}

interface RawPost {
  id: string;
  content: string;
  ch: Platform;
  at: string;
  camp: string;
  status: 'scheduled' | 'published' | 'failed';
  err?: string;
  m?: { v: number; l: number | null; s: number | null; c: number | null; k: number };
}

interface RawLead {
  id: string;
  name: string;
  phone: string;
  email?: string;
  camp: string;
  post: string;
  ad?: string;
  pt?: string;
  src: string;
  prog: string;
  prov: string;
  at: string;
  stage: number;
  consent: boolean;
  mkt: boolean;
  owner?: string;
  crm: boolean;
  sig: Array<[string, number]>;
  soc?: LeadSocialAccount[];
  fb?: LeadFeedbackItem[];
}

interface RawAd {
  id: string;
  name: string;
  camp: string;
  ch: Platform | 'gg';
  content: string;
  t: string;
  aud: string;
  area: string;
  budget: number;
  from: string;
  to: string;
  spend: number;
  imp: number;
  clk: number;
  max: number;
  auto: boolean;
  st: 'on' | 'pause' | 'auto' | 'review';
  n: number;
}

interface RawCast {
  id: string;
  name: string;
  kind: 'qc' | 'tb';
  aud: string;
  ch: 'email' | 'zalo' | 'sms';
  content?: string;
  ab?: boolean;
  text?: string;
  camp: string;
  at: string;
  sat?: string;
  st: 'scheduled' | 'sent' | 'review';
  rc?: Record<string, { s: string; t: string; e?: number; n?: string; nt?: string }>;
  m?: { sent: number; fail: number; open: number | null; rep: number; click: number; ab?: number[] };
}

interface RawPt {
  id: string;
  name: string;
  type: 'landing' | 'qr' | 'web';
  camp: string;
  views: number;
  sch?: string;
}

interface RawComment {
  id: string;
  who: string;
  post: string;
  text: string;
  at: string;
  st: 'new';
}

function buildLegacySeed() {
  const facts = seedFacts();
  const F = (id: string) => facts.find((f) => f.id === id)?.value || '';
  const factDay = (id: string) => {
    const m = F(id).match(/(\d{2})\/(\d{2})\/(\d{4})/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
  };
  const expFor = (b: RawBrief) =>
    b.topic === 'openday' ? factDay('od_ngay') : b.topic === 'hocbong' ? factDay('hb_han') : '';
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

  const copy = (b: RawBrief, v = 0) => {
    const p = PG[b.prog];
    const you = ({ hs12: 'em', phuhuynh: 'quý phụ huynh', cuunhan: 'anh/chị' } as Record<string, string>)[b.aud];
    const kid = b.aud === 'phuhuynh' ? 'con' : you;
    const Y = cap(you);
    const ct = F(`${b.prog}_ct`);
    const hp = F(`${b.prog}_hp`);
    const y = F('nam');
    let hooks: string[];
    let title: string;
    let sub: string;
    let lead: string;
    let pts: string[];
    let cta: string;
    if (b.topic === 'openday') {
      title = 'Một ngày làm sinh viên GDU';
      sub = `${F('od_gio')}, ngày ${F('od_ngay')}`;
      hooks = [
        `${Y} từng thử ngồi vào một lớp học đại học chưa?`,
        `Ngày ${F('od_ngay')}, cổng trường mở cho ${you}.`,
        p
          ? `Muốn biết ngành ${p} học gì, cách nhanh nhất là đến học thử.`
          : 'Muốn biết đại học học gì, cách nhanh nhất là đến học thử.',
      ];
      lead = `Open Day ${y} là ngày ${you} có thể học thử${p ? ` ngành ${p}` : ''}, vào phòng thực hành và hỏi thẳng giảng viên những điều còn băn khoăn.`;
      pts = [
        `Thời gian: ${F('od_gio')}, ngày ${F('od_ngay')}`,
        `Địa điểm: ${F('od_noi')}`,
        `Học thử cùng giảng viên${p ? ` ngành ${p}` : ''}`,
        'Tư vấn riêng về phương thức xét tuyển và học phí',
      ];
      cta = 'Giữ chỗ Open Day';
    } else if (b.topic === 'hocbong') {
      title = 'Học bổng Tài năng GDU';
      sub = `${F('hb_suat')}, cao nhất ${F('hb_muc')}`;
      hooks = [
        `${F('hb_suat')} học bổng đang chờ hồ sơ của ${kid}.`,
        `Học phí không nên là lý do khiến ${kid} bỏ lỡ ngành mình thích.`,
        `Hồ sơ học bổng ${y} gồm những gì? Ngắn hơn ${you} nghĩ.`,
      ];
      lead = `Trường dành ${F('hb_suat')} học bổng Tài năng cho tân sinh viên ${y}${p ? `, trong đó có ngành ${p}` : ''}. Mức cao nhất là ${F('hb_muc')}.`;
      pts = [
        `Số lượng: ${F('hb_suat')}`,
        `Mức cao nhất: ${F('hb_muc')}`,
        `Hạn nộp hồ sơ: ${F('hb_han')}`,
        'Hồ sơ gồm học bạ, bài luận ngắn và thành tích nếu có',
      ];
      cta = 'Xem điều kiện học bổng';
    } else if (!p) {
      title = 'Chọn ngành tại GDU';
      sub = `Tuyển sinh năm ${y}`;
      hooks = [
        'Chọn ngành nào khi vẫn còn phân vân?',
        `Trước khi nộp hồ sơ, ${you} nên hỏi trường những gì?`,
        `${UNI} tuyển sinh năm ${y}.`,
      ];
      lead = `Cán bộ tuyển sinh của ${UNI} tư vấn theo sở thích và kết quả học tập, giúp ${you} chọn ngành phù hợp trước khi nộp hồ sơ.`;
      pts = [
        'Tư vấn chọn ngành với cán bộ tuyển sinh',
        'Giải đáp học phí và học bổng của từng ngành',
        'Xét tuyển bằng học bạ hoặc điểm thi tốt nghiệp THPT',
        `Thông tin chi tiết tại ${URL_}`,
      ];
      cta = 'Nhận tư vấn chọn ngành';
    } else {
      title = `Học ${p} tại GDU`;
      sub = `Tuyển ${ct} năm ${y}`;
      hooks = [
        `Một tuần học ${p} trông như thế nào?`,
        `Chọn ngành ${p}, ${you} nên hỏi gì trước khi nộp hồ sơ?`,
        `Ngành ${p} tuyển ${ct} trong năm ${y}.`,
      ];
      lead = `Chương trình ${p} tại ${UNI} đi từ nền tảng đến dự án thật: ${you} thấy rõ ${kid === 'con' ? 'con' : 'mình'} sẽ học gì, làm gì và được ai hướng dẫn trong từng học kỳ.`;
      pts = [
        `Chỉ tiêu: ${ct}`,
        `Học phí: ${hp}`,
        b.prog === 'mba'
          ? 'Lịch học tối và cuối tuần, phù hợp người đi làm'
          : 'Có dự án làm cùng doanh nghiệp trong chương trình',
        b.prog === 'mba'
          ? 'Xét tuyển bằng hồ sơ và phỏng vấn'
          : 'Xét tuyển bằng học bạ hoặc điểm thi tốt nghiệp THPT',
      ];
      cta = 'Nhận tư vấn ngành học';
    }
    const close = (
      {
        gan: `Còn điều gì chưa rõ, ${you} cứ nhắn cho trường nhé.`,
        trang: `Nhà trường trân trọng kính mời ${you} tìm hiểu và đăng ký tư vấn.`,
        nang: 'Đăng ký ngay hôm nay và rủ thêm bạn bè cùng tham gia!',
      } as Record<string, string>
    )[b.tone];
    return { p, you, kid, hooks, hook: hooks[v % 3], title, sub, lead, pts, cta, close, msg: (b.msg || '').trim() };
  };

  const articleText = (b: RawBrief, k: Platform, v: number) => {
    const c = copy(b, v);
    const m = c.msg ? `${c.msg}\n\n` : '';
    const topicTag = ({ tuyensinh: 'ChonNganh', openday: 'OpenDay', hocbong: 'HocBong' } as Record<string, string>)[b.topic];
    const tags = `#GDU #DaiHocGiaDinh #${topicTag} #TuyenSinh${F('nam')}`;
    const list = c.pts.map((x) => `• ${x}`).join('\n');
    if (k === 'tt' || k === 'ig') return `${c.hook}\n\n${c.sub}. ${c.cta} tại link trên trang cá nhân.\n\n${tags}`;
    if (k === 'yt') return `${c.hook}\n\n${c.lead}\n\n${list}\n\n${c.cta}: ${URL_}`;
    if (k === 'li') return `${c.hook}\n\n${c.lead}\n\n${m}${list}\n\nThông tin chi tiết: ${URL_}`;
    if (k === 'zalo') return `${c.title}\n\n${c.lead}\n\n${list}\n\nNhắn "TƯ VẤN" cho Zalo OA của trường để được hỗ trợ.`;
    return `${c.hook}\n\n${c.lead}\n\n${m}${list}\n\n${c.close}\n👉 ${c.cta}: ${URL_}\n\n${tags}`;
  };

  const generateData = (type: ContentType, b: RawBrief, v = 0): RawContent['data'] => {
    const c = copy(b, v);
    if (type === 'article') {
      const chs: Platform[] = ['fb', 'ig', 'tt', 'li', 'zalo', 'yt'];
      const articleByCh: Partial<Record<Platform, string>> = {};
      for (const k of chs) articleByCh[k] = articleText(b, k, v);
      return { articleByCh };
    }
    if (type === 'poster') {
      const topicOffset = ({ tuyensinh: 0, openday: 1, hocbong: 3 } as Record<string, number>)[b.topic] ?? 0;
      return {
        poster: {
          tpl: ['trang', 'vang', 'giang', 'navy'][(v + topicOffset) % 4],
          size: '4:5',
          title: c.title,
          sub: c.sub,
          info: c.msg || c.pts.slice(b.topic === 'tuyensinh' ? 1 : b.topic === 'openday' ? 1 : 2, b.topic === 'hocbong' ? 4 : 3).join('\n'),
          cta: c.cta,
        },
      };
    }
    if (type === 'video') {
      return {
        video: {
          ratio: '9:16',
          scenes: [
            { d: 3, tx: c.hook, vo: c.hook, sh: 'Cận mặt một sinh viên nhìn vào máy quay' },
            { d: 5, tx: c.title, vo: `${c.lead.split(/[.:]/)[0]}.`, sh: 'Toàn cảnh sân trường, sinh viên đi qua giảng đường' },
            {
              d: 5,
              tx: c.pts[0],
              vo: `${c.pts[0]}.`,
              sh: b.prog === 'mkt' ? 'Nhóm sinh viên trình bày ý tưởng chiến dịch' : 'Nhóm sinh viên làm việc trong phòng thực hành',
            },
            { d: 5, tx: c.pts[1], vo: `${c.pts[1]}.`, sh: 'Giảng viên trao đổi với từng nhóm nhỏ' },
            { d: 4, tx: c.cta, vo: `${c.cta} tại ${URL_}.`, sh: 'Logo trường trên nền trơn' },
          ],
        },
      };
    }
    if (type === 'email') {
      return {
        email: {
          sa: b.topic === 'openday' ? '{{ten}} ơi, trường giữ cho em một chỗ ở Open Day' : c.hook,
          sb: `${c.title}: ${c.sub}`,
          pre: c.pts[2],
          head: c.title,
          body: `Chào {{ten}},\n\n${c.lead}${c.msg ? `\n\n${c.msg}` : ''}`,
          pts: c.pts.join('\n'),
          cta: c.cta,
          end: c.close,
          src: '',
          html: '',
        },
      };
    }
    if (type === 'brochure') {
      return {
        panels: [
          { h: 'Cách nộp hồ sơ', t: 'Chọn ngành và phương thức xét tuyển\nĐăng ký trực tuyến\nNộp hồ sơ và theo dõi kết quả' },
          { h: 'Liên hệ tuyển sinh', t: `${UNI}\n${URL_}\nZalo OA: ${UNI}` },
          { h: c.title, t: c.sub },
          { h: c.you === 'anh/chị' ? 'Chương trình' : c.p ? `Học gì ở ${c.p}?` : 'Vì sao chọn GDU?', t: c.lead },
          { h: 'Thông tin chính', t: c.pts.join('\n\n') },
          { h: 'Học bổng Tài năng', t: `${F('hb_suat')}, cao nhất ${F('hb_muc')}.\n\nHạn nộp hồ sơ: ${F('hb_han')}` },
        ],
      };
    }
    return {
      panels: [
        { h: c.title, t: c.sub },
        { h: c.hook, t: `${c.lead}\n\n${c.pts.join('\n')}\n\n${c.cta}: ${URL_}` },
      ],
    };
  };

  // 1) CRM 1.200 liên hệ (rng(99) + rng(321))
  const rCrm = rng(99);
  const CRM: RawCrmContact[] = [];
  for (let i = 0; i < 1200; i++) {
    const g = pick(['hs12', 'hs12', 'hs12', 'hs12', 'ph', 'ph', 'cn', 'sv', 'csv'], rCrm);
    const con = rCrm() > 0.06;
    CRM.push({
      id: i,
      g,
      prog: g === 'cn' ? 'mba' : pick(['cntt', 'qtkd', 'mkt'], rCrm),
      prov: pick([PROV[0], PROV[0], PROV[0], ...PROV], rCrm),
      st: g === 'sv' || g === 'csv' ? 4 : Math.floor(rCrm() * 4),
      act: Math.floor(Math.pow(rCrm(), 1.6) * 180),
      con,
      mkt: con && rCrm() > 0.22,
      email: rCrm() > 0.18,
      zalo: rCrm() > 0.35,
      phone: rCrm() > 0.05,
      dnc: rCrm() < 0.04,
      rec: rCrm() < 0.07 ? 3 : Math.floor(rCrm() * 2),
      name: '',
      ph: '',
      em: '',
    });
  }
  const rName = rng(321);
  const crmHo = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ'];
  const crmDe = ['Gia', 'Minh', 'Thanh', 'Ngọc', 'Bảo', 'Khánh', 'Thu', 'Quốc', 'Hoài', 'Anh'];
  const crmTe = ['An', 'Bình', 'Châu', 'Duy', 'Giang', 'Hân', 'Khoa', 'Linh', 'Mai', 'My', 'Nam', 'Phúc', 'Quỳnh', 'Thảo', 'Trang', 'Tuấn', 'Vy'].filter((x) => x !== 'Mai');
  // Exact array from HTML: ['An','Bình','Châu','Duy','Giang','Hân','Khoa','Linh','My','Nam','Phúc','Quỳnh','Thảo','Trang','Tuấn','Vy']
  void crmTe;
  const crmTeExact = ['An', 'Bình', 'Châu', 'Duy', 'Giang', 'Hân', 'Khoa', 'Linh', 'My', 'Nam', 'Phúc', 'Quỳnh', 'Thảo', 'Trang', 'Tuấn', 'Vy'];
  CRM.forEach((c, i) => {
    c.name = [pick(crmHo, rName), pick(crmDe, rName), pick(crmTeExact, rName)].join(' ');
    c.ph = c.phone ? `0900 1${p2(Math.floor(i / 1000))} ${String(i % 1000).padStart(3, '0')}` : '';
    c.em = c.email ? `${mailN(c.name)}${i + 1}@vidu.example` : '';
  });

  const matchAud = (c: RawCrmContact, r: RawAudRule) =>
    (!r.g.length || r.g.includes(c.g)) &&
    (!r.prog.length || r.prog.includes(c.prog)) &&
    (!r.prov.length || r.prov.includes(c.prov)) &&
    (!r.st.length || r.st.includes(c.st)) &&
    (!r.act || c.act <= r.act);

  const inAud = (a: RawAud) => CRM.filter((c) => matchAud(c, a.rule));
  const rules = { from: 7, to: 22, cap: 3 };
  const sentMap: Record<number, number> = {};

  const reach = (a: RawAud, ch: 'email' | 'zalo' | 'sms', kind: 'qc' | 'tb') => {
    const t = inAud(a);
    const ok: RawCrmContact[] = [];
    for (const c of t) {
      if (kind === 'qc' ? !c.mkt : !c.con) continue;
      if (!(ch === 'email' ? c.email : ch === 'zalo' ? c.zalo : c.phone)) continue;
      if (kind === 'qc' && ch === 'sms' && c.dnc) continue;
      if (kind === 'qc' && c.rec + (sentMap[c.id] || 0) >= rules.cap) continue;
      ok.push(c);
    }
    return { total: t.length, ok };
  };

  // 2) seed()
  let seq = 500;
  let camps: RawCamp[] = [
    { id: 'c1', name: 'Tuyển sinh đại học 2027', topic: 'tuyensinh', aud: 'hs12', from: '2026-12-01', to: '2027-08-31', target: 400, on: true, owner: OWN[0], ch: ['fb', 'ig', 'tt', 'yt', 'zalo'] },
    { id: 'c2', name: 'Open Day 17/01/2027', topic: 'openday', aud: 'hs12', from: '2026-12-08', to: '2027-01-17', target: 120, on: true, owner: OWN[1], ch: ['fb', 'ig', 'tt', 'zalo', 'email'] },
    { id: 'c4', name: 'Thạc sĩ đợt 1 năm 2027', topic: 'tuyensinh', aud: 'cuunhan', from: '2026-12-03', to: '2027-02-15', target: 60, on: true, owner: OWN[2], ch: ['fb', 'li', 'email'] },
    { id: 'c3', name: 'Học bổng Tài năng 2027', topic: 'hocbong', aud: 'phuhuynh', from: '2027-01-05', to: '2027-02-28', target: 80, on: false, owner: OWN[0], ch: ['fb', 'zalo', 'email'] },
  ];

  const makeContent = (
    id: string,
    type: ContentType,
    title: string,
    camp: string,
    status: ContentStatus,
    prog: string,
    topic: string,
    aud: string,
    tone: string,
    by: string,
    at: string,
    v = 0,
  ): RawContent => {
    const b: RawBrief = { prog, topic, aud, tone, msg: '' };
    return {
      id,
      type,
      title,
      camp,
      status,
      brief: b,
      by,
      at,
      ver: 1,
      data: generateData(type, b, v),
    };
  };

  const rawContents: RawContent[] = [
    makeContent('n1', 'article', 'Một tuần học Công nghệ thông tin', 'c1', 'approved', 'cntt', 'tuyensinh', 'hs12', 'gan', 'Phạm Ngọc Lan', '2026-12-02T10:00'),
    makeContent('n2', 'poster', 'Poster tuyển sinh Marketing', 'c1', 'approved', 'mkt', 'tuyensinh', 'hs12', 'nang', 'Đỗ Anh Khoa', '2026-12-03T14:00', 2),
    makeContent('n3', 'video', 'Video hỏi đáp Quản trị kinh doanh', 'c1', 'approved', 'qtkd', 'tuyensinh', 'hs12', 'nang', 'Đỗ Anh Khoa', '2026-12-05T09:00', 1),
    makeContent('n4', 'article', 'Giới thiệu Open Day', 'c2', 'approved', 'cntt', 'openday', 'hs12', 'gan', 'Phạm Ngọc Lan', '2026-12-08T09:00'),
    makeContent('n5', 'poster', 'Poster Open Day', 'c2', 'approved', 'cntt', 'openday', 'hs12', 'nang', 'Đỗ Anh Khoa', '2026-12-08T15:00'),
    makeContent('n6', 'email', 'Email mời Open Day', 'c2', 'approved', 'cntt', 'openday', 'hs12', 'gan', 'Phạm Ngọc Lan', '2026-12-09T10:00'),
    makeContent('n7', 'article', 'Học thạc sĩ khi đang đi làm', 'c4', 'approved', 'mba', 'tuyensinh', 'cuunhan', 'trang', 'Phạm Ngọc Lan', '2026-12-03T10:00', 1),
    makeContent('n8', 'video', 'Video nhắc lịch Open Day', 'c2', 'review', 'mkt', 'openday', 'hs12', 'nang', 'Đỗ Anh Khoa', '2026-12-18T16:00', 1),
    makeContent('n9', 'poster', 'Poster Học bổng Tài năng', 'c3', 'review', 'cntt', 'hocbong', 'phuhuynh', 'trang', 'Đỗ Anh Khoa', '2026-12-18T11:00'),
    makeContent('n10', 'brochure', 'Brochure ngành Công nghệ thông tin', 'c1', 'review', 'cntt', 'tuyensinh', 'phuhuynh', 'trang', 'Phạm Ngọc Lan', '2026-12-17T11:00'),
    makeContent('n11', 'leaflet', 'Leaflet phát tại trường THPT', 'c2', 'draft', 'qtkd', 'openday', 'hs12', 'gan', 'Phạm Ngọc Lan', '2026-12-19T09:00'),
    makeContent('n12', 'article', 'Hướng dẫn hồ sơ học bổng', 'c3', 'draft', 'qtkd', 'hocbong', 'phuhuynh', 'trang', 'Phạm Ngọc Lan', '2026-12-19T10:00', 2),
  ];
  const n12 = rawContents.find((c) => c.id === 'n12')!;
  if (n12.data.articleByCh?.fb) {
    n12.data.articleByCh.fb = n12.data.articleByCh.fb.replace(F('hb_suat'), '70 suất');
  }

  const metrics = (ch: string, k: number, r: () => number) => {
    const baseV: Record<string, number> = { fb: 5200, ig: 3400, tt: 11800, yt: 2100, zalo: 1900, li: 900, email: 1500 };
    const V = baseV[ch] * k * (0.75 + r() * 0.5);
    const eMap: Record<string, [number, number, number]> = {
      fb: [0.034, 0.006, 0.008],
      ig: [0.061, 0.004, 0.007],
      tt: [0.058, 0.007, 0.005],
      yt: [0.031, 0.004, 0.004],
      zalo: [0.02, 0.005, 0.003],
      li: [0.03, 0.005, 0.004],
    };
    const e = eMap[ch];
    const R = (x: number) => Math.round(V * x * (0.8 + r() * 0.4));
    return {
      v: Math.round(V),
      l: e ? R(e[0]) : null,
      s: e ? R(e[1]) : null,
      c: e ? R(e[2]) : null,
      k: R(ch === 'email' ? 0.11 : 0.017),
    };
  };

  const r = rng(27);
  const P = (content: string, ch: Platform, at: string, k?: number): RawPost => {
    const p: RawPost = {
      id: `p${++seq}`,
      content,
      ch,
      at,
      camp: rawContents.find((c) => c.id === content)!.camp,
      status: 'scheduled',
    };
    if (k) {
      p.status = 'published';
      p.m = metrics(ch, k, r);
    }
    return p;
  };

  const rawPosts: RawPost[] = [
    P('n1', 'fb', '2026-12-03T20:00', 1.5),
    P('n1', 'zalo', '2026-12-04T09:00', 1),
    P('n2', 'ig', '2026-12-05T12:00', 1.1),
    P('n2', 'fb', '2026-12-06T20:00', 1.2),
    P('n7', 'fb', '2026-12-07T20:00', 0.6),
    P('n3', 'tt', '2026-12-08T19:30', 2.2),
    P('n3', 'yt', '2026-12-09T18:00', 0.9),
    P('n4', 'fb', '2026-12-11T20:00', 1.7),
    P('n5', 'ig', '2026-12-12T12:00', 1.3),
    P('n4', 'zalo', '2026-12-14T09:00', 1.1),
    P('n5', 'fb', '2026-12-16T20:00', 1.4),
    P('n3', 'ig', '2026-12-17T12:00', 1.2),
    P('n1', 'fb', '2026-12-18T20:00', 1),
    P('n7', 'li', '2026-12-17T08:30'),
    P('n5', 'zalo', '2026-12-19T18:00'),
    P('n3', 'fb', '2026-12-19T20:00'),
    P('n2', 'zalo', '2026-12-20T09:00'),
    P('n8', 'tt', '2026-12-20T19:30'),
    P('n4', 'fb', '2026-12-22T20:00'),
    P('n5', 'ig', '2026-12-23T12:00'),
    P('n7', 'li', '2026-12-24T08:30'),
    P('n8', 'ig', '2026-12-30T12:00'),
  ];
  const failedLi = rawPosts.find((p) => p.ch === 'li')!;
  failedLi.status = 'failed';
  failedLi.err = 'Kết nối LinkedIn đã hết hạn. Kết nối lại rồi đăng lại bài.';

  const ho = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ'];
  const dem = ['Minh', 'Thị', 'Gia', 'Quốc', 'Ngọc', 'Thanh', 'Hoài', 'Đức'];
  const ten = ['An', 'Bình', 'Chi', 'Dũng', 'Giang', 'Hân', 'Khánh', 'Linh', 'Mai', 'Nhi', 'Phúc', 'Quân', 'Thảo', 'Trâm', 'Vy', 'Yến'];
  const tinh = ['TP. Hồ Chí Minh', 'TP. Hồ Chí Minh', 'Đồng Nai', 'Tây Ninh', 'Đồng Tháp', 'Cần Thơ', 'Lâm Đồng'];

  const rawLeads: RawLead[] = [];
  const pubPosts = rawPosts.filter((p) => p.status === 'published');
  for (let i = 0; i < 64; i++) {
    const po = pick(pubPosts, r);
    const span = D(SIM_NOW).getTime() - D(po.at).getTime();
    const at = iso(new Date(D(po.at).getTime() + span * Math.pow(r(), 1.4)));
    const src = pick(['Form', 'Form', 'Form', 'Inbox', 'Bình luận'], r);
    const con = src === 'Bình luận' ? r() > 0.6 : r() > 0.08;
    const age = (D(SIM_NOW).getTime() - D(at).getTime()) / 864e5;
    const name = [pick(ho, r), pick(dem, r), pick(ten, r)].join(' ');
    const phone = con || src !== 'Bình luận' ? `0900 000 ${100 + i}` : '';
    const prog = po.camp === 'c4' ? 'mba' : pick(['cntt', 'cntt', 'qtkd', 'mkt'], r);
    const prov = pick(tinh, r);
    const stage = age < 2 ? 0 : Math.min(3, Math.floor(r() * Math.min(4, age / 2.5 + 1)));
    const mkt = con && r() > 0.3;
    const owner = age < 1 ? '' : pick(OWN, r);
    const sig: Array<[string, number]> = [
      src === 'Form'
        ? ['Gửi form tư vấn', 40]
        : src === 'Inbox'
          ? ['Nhắn tin hỏi ngành', 30]
          : ['Bình luận hỏi thông tin', 20],
      ...(r() > 0.5 ? [['Hỏi học phí hoặc học bổng', 20] as [string, number]] : []),
      ...(r() > 0.6 ? [['Xem trang ngành từ 2 lần', 15] as [string, number]] : []),
      ...(po.camp === 'c2' && r() > 0.4 ? [['Đăng ký Open Day', 25] as [string, number]] : []),
    ];
    rawLeads.push({
      id: `L${101 + i}`,
      name,
      phone,
      camp: po.camp,
      post: po.id,
      src,
      prog,
      prov,
      at,
      stage,
      consent: con,
      mkt,
      owner,
      crm: age > 1.5 && con,
      sig,
    });
  }
  rawLeads.sort((a, b) => b.at.localeCompare(a.at));
  rawLeads.slice(0, 2).forEach((l) => {
    l.owner = '';
    l.crm = false;
  });
  const dupA = rawLeads[3];
  const dupB = rawLeads[22];
  dupB.name = dupA.name;
  dupB.phone = dupA.phone || (dupA.phone = '0900 000 199');
  dupA.consent = dupB.consent = true;

  const qPost = (ch: Platform) => rawPosts.find((p) => p.ch === ch && p.status === 'published')!.id;
  const fbPub = rawPosts.filter((p) => p.ch === 'fb' && p.status === 'published');
  const rawComments: RawComment[] = (
    [
      ['Bảo Ngọc', fbPub[4].id, 'Ngành CNTT học phí một năm bao nhiêu vậy ạ?', '2026-12-19T14:52'],
      ['Mẹ Tú Anh', fbPub[3].id, 'Phụ huynh có được đi cùng con hôm Open Day không trường ơi', '2026-12-19T13:20'],
      ['Hữu Phước', qPost('tt'), 'Em muốn đăng ký tư vấn ngành quản trị kinh doanh', '2026-12-19T11:05'],
      ['Kiều My', qPost('ig'), 'Poster đẹp quá', '2026-12-19T09:41'],
      ['Tấn Lộc', fbPub[4].id, 'Nhắn tin từ tuần trước mà không ai trả lời, thất vọng thật sự', '2026-12-19T08:15'],
      ['Hà Vi', fbPub[0].id, 'Học bổng nộp hồ sơ đến khi nào ạ?', '2026-12-18T21:30'],
      ['Quang Huy', qPost('yt'), 'Xét học bạ được không ạ, em tổ hợp A01', '2026-12-18T20:02'],
    ] as const
  ).map(([who, post, text, at], i) => ({ id: `m${i}`, who, post, text, at, st: 'new' }));

  // 3) seed2()
  const r2 = rng(51);
  const R0 = (o: Partial<RawAudRule> = {}): RawAudRule => ({ g: [], prog: [], prov: [], st: [], act: 0, ...o });
  const rawAuds: RawAud[] = [
    { id: 'a1', name: 'Học sinh 12 quan tâm CNTT và Marketing', rule: R0({ g: ['hs12'], prog: ['cntt', 'mkt'], st: [0, 1, 2] }) },
    { id: 'a2', name: 'Phụ huynh tại TP. Hồ Chí Minh và Đồng Nai', rule: R0({ g: ['ph'], prov: [PROV[0], PROV[1]] }) },
    { id: 'a3', name: 'Đã nộp hồ sơ, còn hoạt động', rule: R0({ g: ['hs12'], st: [3], act: 90 }) },
    { id: 'a4', name: 'Người đi làm quan tâm thạc sĩ', rule: R0({ g: ['cn'] }) },
    { id: 'a5', name: 'Cựu sinh viên', rule: R0({ g: ['csv'] }) },
  ];
  const B: Record<string, number> = { c1: 60e6, c2: 25e6, c4: 15e6, c3: 30e6 };
  camps.forEach((c) => {
    c.budget = B[c.id];
  });

  const mkAd = (
    id: string,
    name: string,
    camp: string,
    ch: Platform | 'gg',
    content: string,
    t: string,
    aud: string,
    area: string,
    dayBudget: number,
    from: string,
    to: string,
    spend: number,
    imp: number,
    clk: number,
    n: number,
    max: number,
    st: RawAd['st'] = 'on',
  ): RawAd => ({ id, name, camp, ch, content, t, aud, area, budget: dayBudget, from, to, spend, imp, clk, max, auto: true, st, n });

  const rawAds: RawAd[] = [
    mkAd('d1', 'Form tư vấn ngành CNTT', 'c1', 'fb', 'n2', 'sim', 'a1', '', 500e3, '2026-12-05', '2027-01-31', 6.9e6, 152400, 2310, 21, 400e3),
    mkAd('d2', 'Video hỏi đáp QTKD', 'c1', 'tt', 'n3', 'area', '', 'TP. Hồ Chí Minh, Đồng Nai', 400e3, '2026-12-08', '2027-01-15', 4.5e6, 208700, 2890, 13, 400e3),
    mkAd('d3', 'Từ khóa xét tuyển đại học', 'c1', 'gg', 'n1', 'area', '', 'Đông Nam Bộ', 300e3, '2026-12-10', '2027-02-28', 2.8e6, 19300, 960, 11, 350e3),
    mkAd('d4', 'Mời tham dự Open Day', 'c2', 'ig', 'n5', 'sim', 'a1', '', 350e3, '2026-12-12', '2027-01-16', 2.6e6, 74100, 890, 5, 450e3),
    mkAd('d5', 'Thạc sĩ cho người đi làm', 'c4', 'fb', 'n7', 'aud', 'a4', '', 250e3, '2026-12-08', '2027-01-31', 2.9e6, 41200, 410, 6, 600e3),
  ];

  const ho2 = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Võ', 'Huỳnh', 'Đặng', 'Bùi'];
  const dem2 = ['Gia', 'Minh', 'Khánh', 'Thanh', 'Bảo', 'Ngọc'];
  const ten2 = ['Huy', 'Trân', 'Phát', 'Như', 'Khoa', 'My', 'Tín', 'Uyên', 'Long', 'Thư'];
  let kIdx = 0;
  const mkLead2 = (o: { from: string; camp: string; post: string; ad?: string; pt?: string; src: string; prog: string }) => {
    const span = D(SIM_NOW).getTime() - D(o.from).getTime();
    const con = r2() > 0.05;
    rawLeads.push({
      id: `L${301 + kIdx}`,
      name: [pick(ho2, r2), pick(dem2, r2), pick(ten2, r2)].join(' '),
      phone: `0900 001 ${100 + kIdx++}`,
      prov: pick(PROV, r2),
      at: iso(new Date(D(o.from).getTime() + span * r2())),
      stage: Math.floor(r2() * r2() * 4),
      consent: con,
      mkt: con && r2() > 0.3,
      crm: con,
      sig: [],
      camp: o.camp,
      post: o.post,
      ad: o.ad,
      pt: o.pt,
      src: o.src,
      prog: o.prog,
    });
  };
  for (const a of rawAds) {
    const cBrief = rawContents.find((c) => c.id === a.content)!.brief;
    for (let i = 0; i < a.n; i++) {
      mkLead2({
        from: `${a.from}T09:00`,
        camp: a.camp,
        post: '',
        ad: a.id,
        src: 'Quảng cáo',
        prog: a.camp === 'c4' ? 'mba' : cBrief.prog,
      });
    }
  }
  const rawPts: RawPt[] = [
    { id: 't1', name: 'Landing page Tuyển sinh 2027', type: 'landing', camp: 'c1', views: 1840 },
    { id: 't2', name: 'QR ngày hội hướng nghiệp tại trường THPT', type: 'qr', camp: 'c2', views: 126 },
    { id: 't3', name: 'Form tư vấn trên trang ngành CNTT', type: 'web', camp: 'c1', views: 960 },
  ];
  (
    [
      ['t1', 9],
      ['t2', 14],
      ['t3', 6],
    ] as const
  ).forEach(([id, n]) => {
    const p = rawPts.find((x) => x.id === id)!;
    for (let i = 0; i < n; i++) {
      mkLead2({
        from: '2026-12-09T08:00',
        camp: p.camp,
        post: '',
        pt: id,
        src: p.type === 'qr' ? 'Sự kiện' : 'Form',
        prog: pick(['cntt', 'qtkd', 'mkt'], r2),
      });
    }
  });

  rawPosts.push({ id: `p${++seq}`, content: 'n1', camp: 'c2', ch: 'fb', at: '2026-12-26T20:00', status: 'scheduled' });
  rawLeads.sort((a, b) => b.at.localeCompare(a.at));
  const dupOf = (l: RawLead) => {
    if (!l.phone) return null;
    const pNorm = l.phone.replace(/\s/g, '');
    return rawLeads.find((x) => x.id !== l.id && x.phone.replace(/\s/g, '') === pNorm) || null;
  };
  rawLeads.forEach((l) => {
    l.crm = !!(l.consent && l.phone && !dupOf(l));
  });

  const rawCasts: RawCast[] = [
    { id: 'k1', name: 'Mời Open Day, đợt 1', kind: 'qc', aud: 'a1', ch: 'email', content: 'n6', ab: true, camp: 'c2', at: '2026-12-15T09:30', st: 'scheduled' },
    { id: 'k2', name: 'Giới thiệu chương trình thạc sĩ', kind: 'qc', aud: 'a4', ch: 'zalo', text: `Chào {{ten}}, ${UNI} đang nhận hồ sơ Thạc sĩ Quản trị kinh doanh. Lịch học tối và cuối tuần. Xem chi tiết: ${URL_}`, camp: 'c4', at: '2026-12-10T09:00', st: 'scheduled' },
    { id: 'k3', name: 'Nhắc bổ sung hồ sơ', kind: 'tb', aud: 'a3', ch: 'sms', text: `${UNI}: hồ sơ của {{ten}} còn thiếu giấy tờ. Vui lòng kiểm tra tại ${URL_}`, camp: 'c1', at: '2026-12-21T09:00', st: 'scheduled' },
    { id: 'k4', name: 'Mời phụ huynh dự Open Day', kind: 'qc', aud: 'a2', ch: 'zalo', text: `Kính mời quý phụ huynh tham dự Open Day của ${UNI} ngày ${F('od_ngay')}. Giữ chỗ: ${URL_}`, camp: 'c2', at: '2027-01-05T09:00', st: 'review' },
  ];

  const castM = (k: RawCast) => {
    const v = Object.values(k.rc || {});
    const n = (s: string) => v.filter((x) => x.s === s).length;
    const rep = n('rep');
    const rd = k.ch === 'sms' ? null : n('read') + rep;
    const sent = n('sent') + n('read') + rep;
    const click = Math.min(k.m?.click || 0, rd ?? sent);
    k.m = { ...k.m, sent, fail: n('fail'), open: rd, rep, click };
  };
  const mkRc = (k: RawCast, ids: number[], rcRng: () => number) => {
    const q = { email: [0.03, 0.34, 0.035], zalo: [0.05, 0.62, 0.07], sms: [0.04, 0, 0.02] }[k.ch];
    const er = ERR[k.ch];
    k.rc = {};
    for (const id of ids) {
      const z = rcRng();
      const rd = rcRng();
      const mn = Math.floor(3 + rcRng() * rcRng() * 2400);
      const t0 = k.sat || k.at;
      let x: { s: string; t: string; e?: number; n?: string; nt?: string } = { s: 'sent', t: t0 };
      if (z < q[0]) {
        x = { s: 'fail', t: t0, e: Math.floor(rcRng() * er.length) };
      } else {
        const t = iso(new Date(D(t0).getTime() + mn * 6e4));
        const s = rd < q[2] ? 'rep' : rd < q[1] ? 'read' : '';
        if (s && t <= SIM_NOW) x = { s, t };
        else if (s) x = { s: 'sent', t: t0, n: s, nt: t };
      }
      k.rc[id] = x;
    }
  };
  const sendCast = (k: RawCast, cRng: () => number) => {
    const aud = rawAuds.find((a) => a.id === k.aud)!;
    const x = reach(aud, k.ch, k.kind);
    const n = x.ok.length;
    const v = () => 0.88 + cRng() * 0.24;
    k.sat = SIM_NOW > k.at ? k.sat || k.at : k.at;
    mkRc(
      k,
      x.ok.map((c) => c.id),
      cRng,
    );
    const clickRate = { email: 0.06, zalo: 0.09, sms: 0.03 }[k.ch];
    k.m = { sent: 0, fail: 0, open: 0, rep: 0, click: Math.round(n * clickRate * v()) };
    if (k.ab) k.m.ab = [0.96 + cRng() * 0.03, 1.02 + cRng() * 0.03].sort(() => cRng() - 0.5);
    k.st = 'sent';
    castM(k);
    for (const c of x.ok) {
      if (k.kind === 'qc' && k.rc![c.id].s !== 'fail') sentMap[c.id] = (sentMap[c.id] || 0) + 1;
    }
  };
  sendCast(rawCasts[1], rng(5));
  sendCast(rawCasts[0], rng(7));

  // 4) norm()..norm7()
  rawContents.forEach((c, i) => {
    c.tags = [...(TGS[c.id] || [])];
    if (c.exp === undefined) c.exp = expFor(c.brief);
    if (c.at.length < 19) c.at = `${c.at.slice(0, 16)}:${p2((i * 17 + 11) % 60)}`;
    if (!c.created) {
      const d = D(c.at);
      if (i % 2) d.setDate(d.getDate() - 1);
      d.setHours(i % 2 ? 14 : 8, (i * 13 + 5) % 60);
      if (iso(d) >= c.at.slice(0, 16)) d.setMinutes(d.getMinutes() - 90);
      c.created = `${iso(d)}:${p2((i * 23 + 7) % 60)}`;
    }
  });

  // split()
  const rawPlans: Array<{
    id: string;
    name: string;
    goal: string;
    from: string;
    to: string;
    target: number;
    budget: number;
    owner: string;
    st: 'on' | 'draft';
  }> = [];
  const splitCamps: RawCamp[] = [];
  for (const c of camps) {
    const n = NMP[c.id];
    const pid = `m${c.id}`;
    rawPlans.push({
      id: pid,
      name: n[0],
      goal: `${TP[c.topic]} cho ${AU[c.aud].toLowerCase()}`,
      from: c.from,
      to: c.to,
      target: c.target,
      budget: c.budget || 0,
      owner: c.owner,
      st: c.on ? 'on' : 'draft',
    });
    const has = {
      ads: rawAds.some((a) => a.camp === c.id),
      cast: rawCasts.some((k) => k.camp === c.id),
      lead: rawPts.some((t) => t.camp === c.id),
    };
    const w = { social: 0.4, ads: has.ads ? 0.4 : 0, lead: has.lead ? 0.2 : 0 };
    const wSum = w.social + w.ads + w.lead;
    const tg = (k: 'social' | 'ads' | 'lead') => Math.round((c.target * w[k]) / wSum);
    const ids = { ads: `${c.id}_a`, cast: `${c.id}_n`, lead: `${c.id}_p` };
    const base = { ...c, plan: pid };
    splitCamps.push({ ...base, kind: 'social', name: n[1], target: tg('social'), budget: 0, ch: c.ch.filter((k) => k !== 'email') });
    if (has.ads) splitCamps.push({ ...base, id: ids.ads, kind: 'ads', name: n[2], target: tg('ads'), ch: [...new Set(rawAds.filter((a) => a.camp === c.id).map((a) => a.ch))] });
    if (has.cast) splitCamps.push({ ...base, id: ids.cast, kind: 'cast', name: n[3], target: 60, budget: 0, ch: [...new Set(rawCasts.filter((k) => k.camp === c.id).map((k) => k.ch))] });
    if (has.lead) splitCamps.push({ ...base, id: ids.lead, kind: 'lead', name: n[4], target: tg('lead'), budget: 0, ch: [] });
    rawLeads.forEach((l) => {
      if (l.camp === c.id) {
        if (l.ad) l.camp = ids.ads;
        else if ((l.pt || l.src === 'Nhập file') && has.lead) l.camp = ids.lead;
      }
    });
    rawAds.forEach((x) => {
      if (x.camp === c.id) x.camp = ids.ads;
    });
    rawCasts.forEach((x) => {
      if (x.camp === c.id) x.camp = ids.cast;
    });
    rawPts.forEach((x) => {
      if (x.camp === c.id) x.camp = ids.lead;
    });
    if (has.cast) {
      rawContents.forEach((x) => {
        if (x.camp === c.id && x.type === 'email') x.camp = ids.cast;
      });
    }
  }
  splitCamps.forEach((c) => {
    const d = DT[c.id];
    if (d && d[0] >= c.from && d[1] <= c.to) {
      c.from = d[0];
      c.to = d[1];
    }
    c.desc = DSC[c.id] || '';
  });
  camps = splitCamps;

  // norm5: t2.sch = 'gd', aud desc
  const t2 = rawPts.find((x) => x.id === 't2');
  if (t2 && t2.camp === 'c2_p') t2.sch = 'gd';
  rawAuds.forEach((a) => {
    a.desc = DSA[a.id] || '';
  });

  // norm2: mkMail
  rawLeads.forEach((l) => {
    const n = Number(String(l.id).replace(/\D/g, '')) || 0;
    l.email = n % 6 === 0 ? '' : `${mailN(l.name)}${n}@vidu.example`;
  });

  // norm7: sdL (social accounts + feedback + sentiment)
  const lCh = (l: RawLead) =>
    l.post ? rawPosts.find((p) => p.id === l.post)?.ch || '' : l.ad ? rawAds.find((a) => a.id === l.ad)?.ch || '' : '';

  rawLeads.forEach((l) => {
    if (l.src === 'Inbox' && lCh(l) === 'yt') l.src = 'Bình luận';
    const n = Number(String(l.id).replace(/\D/g, '')) || 0;
    const rl = rng(n * 7 + 3);
    const sc = l.src === 'Bình luận' || l.src === 'Inbox';
    const ch = lCh(l);
    const h = (c: string) => (['ig', 'tt', 'yt'].includes(c) ? `@${mailN(l.name)}${n}` : l.name);
    l.soc = [];
    l.fb = [];
    if (!sc && !/^0900 00/.test(l.phone)) return;
    const aMs = D(l.at).getTime();
    const zMs = D(SIM_NOW).getTime();
    const addFb = (t: string, c: string, via: string, frac: number) => {
      const sRes = analyzeSentiment(t);
      l.fb!.unshift({ t, ch: c, at: iso(new Date(aMs + (zMs - aMs) * frac)), via, s: sRes.s, w: sRes.w });
    };
    if (SOC_NAMES[ch] && (sc || rl() < 0.5)) {
      const ib = l.src === 'Inbox' || (!sc && ch !== 'yt' && rl() < 0.25);
      const postTitle = l.post
        ? rawContents.find((c) => c.id === rawPosts.find((p) => p.id === l.post)?.content)?.title
        : rawAds.find((a) => a.id === l.ad)?.name;
      l.soc.push({ ch: ch as Platform, n: h(ch), by: ib ? 'Đã nhắn tin' : 'Đã bình luận', postTitle });
      addFb(pick(FBT.c, rl), ch, ib ? 'Tin nhắn' : 'Bình luận', 0);
    }
    if (zMs - aMs > 36e5 && rl() < 0.4) {
      const o: [string, string] = l.soc[0] && rl() < 0.5 ? [ch, 'Tin nhắn'] : ['email', 'Email'];
      addFb(pick(FBT.m, rl), o[0], o[1], 0.3 + rl() * 0.2);
      if (rl() < 0.3) addFb(pick(FBT.m, rl), o[0], o[1], 0.6 + rl() * 0.3);
    }
  });

  // ===== Map to React Store Interfaces =====
  const contents: ContentItem[] = rawContents.map((c) => {
    let body = '';
    const d: ContentStructuredData = {};
    if (c.type === 'article' && c.data.articleByCh) {
      d.articleByCh = c.data.articleByCh;
      body = c.data.articleByCh.fb || Object.values(c.data.articleByCh)[0] || '';
    } else if (c.type === 'poster' && c.data.poster) {
      d.poster = c.data.poster;
      body = [c.data.poster.title, c.data.poster.sub, c.data.poster.info, c.data.poster.cta].filter(Boolean).join('\n');
    } else if (c.type === 'video' && c.data.video) {
      d.video = c.data.video;
      body = c.data.video.scenes.map((s) => `${s.tx}\n${s.vo}`).join('\n\n');
    } else if (c.type === 'email' && c.data.email) {
      d.email = c.data.email;
      body = [c.data.email.head, c.data.email.body, c.data.email.pts, c.data.email.cta, c.data.email.end].filter(Boolean).join('\n\n');
    } else if (c.data.panels) {
      d.panels = c.data.panels;
      body = c.data.panels.map((p) => `${p.h}\n${p.t}`).join('\n\n');
    }
    return {
      id: c.id,
      type: c.type,
      title: c.title,
      campId: c.camp,
      status: c.status,
      by: c.by,
      at: c.at.replace('T', ' '),
      created: c.created ? c.created.replace('T', ' ') : c.at.replace('T', ' '),
      ver: c.ver,
      mode: 'ai',
      exp: c.exp || '',
      tags: c.tags || [],
      aiLabeled: true,
      body,
      brief: {
        topic: TP[c.brief.topic] || c.brief.topic,
        prog: PG[c.brief.prog] || c.brief.prog,
        aud: AU[c.brief.aud] || c.brief.aud,
        tone: ({ gan: 'Gần gũi', trang: 'Trang trọng', nang: 'Năng động' } as Record<string, string>)[c.brief.tone] || c.brief.tone,
        msg: c.brief.msg,
      },
      data: d,
      articleByCh: d.articleByCh,
    };
  });

  const localPosts: LocalPostItem[] = rawPosts.map((p) => ({
    id: p.id,
    contentId: p.content,
    title: rawContents.find((c) => c.id === p.content)?.title || p.content,
    campId: p.camp,
    ch: p.ch,
    at: p.at,
    status: p.status,
    publicUrl: p.status === 'published' ? plink(p) : undefined,
    error: p.err,
    metrics: p.m
      ? {
          v: p.m.v,
          l: p.m.l ?? 0,
          s: p.m.s ?? 0,
          c: p.m.c ?? 0,
          k: p.m.k,
        }
      : undefined,
  }));

  const ads: AdItem[] = rawAds.map((a) => ({
    id: a.id,
    campId: a.camp,
    name: a.name,
    ch: a.ch,
    audId: a.aud || undefined,
    contentId: a.content,
    budget: a.budget,
    spend: a.spend,
    imp: a.imp,
    clk: a.clk,
    leads: a.n,
    maxCpl: a.max,
    autoStop: a.auto,
    targetType: (a.t === 'sim' || a.t === 'area' || a.t === 'aud' ? a.t : undefined),
    area: a.area || undefined,
    from: a.from,
    to: a.to,
    st: a.st,
  }));

  const casts: CastItem[] = rawCasts.map((k) => ({
    id: k.id,
    campId: k.camp,
    audId: k.aud,
    name: k.name,
    ch: k.ch,
    contentId: k.content,
    at: k.at,
    st: k.st,
    sentCount: k.m?.sent,
    openCount: k.m?.open ?? undefined,
    replyCount: k.m?.rep,
  }));

  const leadPoints: LeadPointItem[] = rawPts.map((pt) => {
    const sch = pt.sch ? SCH[pt.sch] : undefined;
    return {
      id: pt.id,
      campId: pt.camp,
      name: pt.name,
      type: pt.type,
      schoolId: pt.sch,
      schoolName: sch ? `${sch[0]}, ${sch[1]}` : undefined,
      views: pt.views,
      leadsCount: rawLeads.filter((l) => l.pt === pt.id).length,
    };
  });

  const audiences: AudienceItem[] = rawAuds.map((a) => {
    const members = inAud(a);
    return {
      id: a.id,
      name: a.name,
      source: 'Smart CRM',
      desc: a.desc || '',
      total: members.length,
      emailOk: reach(a, 'email', 'qc').ok.length,
      zaloOk: reach(a, 'zalo', 'qc').ok.length,
      smsOk: reach(a, 'sms', 'qc').ok.length,
      members: members.map((c) => ({
        id: `crm_${c.id}`,
        name: c.name,
        phone: c.ph,
        email: c.em,
        group: GRP[c.g] || c.g,
        prog: PG[c.prog] || c.prog,
        prov: c.prov,
        crmStage: CST[c.st] || 'Mới',
        mkt: c.mkt,
      })),
      rule: {
        groups: a.rule.g.map((g) => GRP[g] || g),
        progs: a.rule.prog.map((p) => PG[p] || p),
        provs: [...a.rule.prov],
        stages: a.rule.st.map((s) => CST[s] || String(s)),
        actDays: a.rule.act || 0,
      },
    };
  });

  const leads: LeadItem[] = rawLeads.map((l) => {
    const score = Math.min(100, l.sig.reduce((acc, x) => acc + x[1], 0) + (l.phone ? 10 : 0));
    const latestSentiment = l.fb?.[0]?.s || 'neu';
    const adObj = l.ad ? rawAds.find((x) => x.id === l.ad) : undefined;
    const ptObj = l.pt ? rawPts.find((x) => x.id === l.pt) : undefined;
    const postObj = l.post ? rawPosts.find((x) => x.id === l.post) : undefined;
    const postContent = postObj ? rawContents.find((x) => x.id === postObj.content) : undefined;
    const fromCh = adObj ? adObj.ch : ptObj ? 'qr' : postObj ? postObj.ch : 'email';
    const fromTitle = adObj
      ? adObj.name
      : ptObj
        ? ptObj.name
        : postObj && postContent
          ? postContent.title
          : l.src === 'Nhập file'
            ? 'Danh sách nhập từ file'
            : 'Form của chiến dịch';
    return {
      id: l.id,
      name: l.name,
      phone: l.phone,
      email: l.email || '',
      src: l.src,
      fromCh,
      fromTitle,
      prog: PG[l.prog] || l.prog,
      campId: l.camp,
      sentiment: latestSentiment,
      score,
      crm: l.crm,
      stage: STG[l.stage] || 'Mới',
      at: l.at,
      prov: l.prov,
      consent: l.consent,
      mkt: l.mkt,
      soc: l.soc || [],
      fb: l.fb || [],
    };
  });

  const localComments: LocalCommentItem[] = rawComments.map((cm) => {
    const p = rawPosts.find((x) => x.id === cm.post)!;
    const c = rawContents.find((x) => x.id === p.content)!;
    return {
      id: cm.id,
      postId: cm.post,
      postTitle: c.title,
      ch: p.ch,
      campId: p.camp,
      who: cm.who,
      text: cm.text,
      at: cm.at,
      st: cm.st,
    };
  });

  const connDefault: Record<IntegrationChannel, boolean> = {
    fb: true,
    ig: true,
    tt: true,
    yt: true,
    zalo: true,
    li: false,
    email: true,
    gg: true,
    sms: true,
  };
  const localAccounts: LocalAccountItem[] = (Object.keys(ACC) as IntegrationChannel[]).map((ch, i) => ({
    id: `ac${i}`,
    ch,
    name: ACC[ch][0],
    handle: ACC[ch][1],
    on: connDefault[ch],
    def: true,
  }));

  const plans: MasterPlan[] = rawPlans.map((p) => {
    const pCamps = camps.filter((c) => c.plan === p.id);
    const campIds = new Set(pCamps.map((c) => c.id));
    const leadsCount = leads.filter((l) => campIds.has(l.campId)).length;
    const spentVnd = ads.filter((a) => campIds.has(a.campId)).reduce((t, a) => t + a.spend, 0);
    return {
      id: p.id,
      name: p.name,
      from: fd(p.from),
      to: fd(p.to),
      fromIso: p.from,
      toIso: p.to,
      goal: p.goal,
      status: p.st === 'on' ? 'active' : 'draft',
      campaignsCount: pCamps.length,
      leads: leadsCount,
      leadTarget: p.target,
      spentM: Math.round((spentVnd / 1e6) * 10) / 10,
      budgetM: Math.round((p.budget / 1e6) * 10) / 10,
      owner: p.owner,
    };
  });

  const campItems: CampaignItem[] = camps.map((c) => ({
    id: c.id,
    planId: c.plan!,
    name: c.name,
    kind: c.kind || 'social',
    desc: c.desc || '',
    topic: TP[c.topic] || c.topic,
    aud: AU[c.aud] || c.aud,
    from: c.from,
    to: c.to,
    target: c.target,
    budget: c.budget || 0,
    on: c.on,
    owner: c.owner,
    channels: c.ch.filter((ch): ch is Platform => ['fb', 'ig', 'tt', 'yt', 'zalo', 'li'].includes(ch)),
  }));

  return {
    plans,
    camps: campItems,
    contents,
    audiences,
    leads,
    localPosts,
    localComments,
    localAccounts,
    ads,
    casts,
    leadPoints,
    facts,
  };
}

export const LEGACY_SEED = buildLegacySeed();
