export type FactCategory = 'context' | 'program' | 'audience' | 'contact';

export interface FactRow {
  id?: string;
  label: string;
  value: string;
  ok?: boolean;
  category?: FactCategory;
}

export interface FactContextInput {
  topic: string;
  program?: string;
  audience?: string;
  campaignName?: string;
}

export const COMMON_GDU_FACTS: FactRow[] = [
  { id: 'cm_hl', label: 'Hotline tư vấn', value: '0961 12 10 18', ok: true, category: 'contact' },
  { id: 'cm_web', label: 'Website đăng ký', value: 'tuyensinh.giadinh.edu.vn', ok: true, category: 'contact' },
  { id: 'cm_dc', label: 'Địa chỉ cơ sở', value: '371 Nguyễn Kiệm, phường Hạnh Thông, TP.HCM', ok: true, category: 'contact' },
];

type ProgramKey = 'cntt' | 'qtkd' | 'mkt' | 'mba';

const PROGRAM_FACTS_MAP: Record<ProgramKey, { name: string; rows: FactRow[] }> = {
  cntt: {
    name: 'Công nghệ thông tin',
    rows: [
      { id: 'cntt_ct', label: 'Chỉ tiêu Công nghệ thông tin', value: '320 sinh viên', ok: true, category: 'program' },
      { id: 'cntt_hp', label: 'Học phí Công nghệ thông tin', value: '32,000,000 đồng/năm', ok: true, category: 'program' },
    ],
  },
  qtkd: {
    name: 'Quản trị kinh doanh',
    rows: [
      { id: 'qtkd_ct', label: 'Chỉ tiêu Quản trị kinh doanh', value: '280 sinh viên', ok: true, category: 'program' },
      { id: 'qtkd_hp', label: 'Học phí Quản trị kinh doanh', value: '28,000,000 đồng/năm', ok: true, category: 'program' },
    ],
  },
  mkt: {
    name: 'Marketing',
    rows: [
      { id: 'mkt_ct', label: 'Chỉ tiêu Marketing', value: '120 sinh viên', ok: true, category: 'program' },
      { id: 'mkt_hp', label: 'Học phí Marketing', value: '34,000,000 đồng/năm', ok: true, category: 'program' },
    ],
  },
  mba: {
    name: 'Thạc sĩ Quản trị kinh doanh',
    rows: [
      { id: 'mba_ct', label: 'Chỉ tiêu Thạc sĩ QTKD', value: '60 học viên', ok: true, category: 'program' },
      { id: 'mba_hp', label: 'Học phí Thạc sĩ QTKD', value: '48,000,000 đồng/năm', ok: true, category: 'program' },
    ],
  },
};

export const DEFAULT_FACTS_BY_TOPIC: Record<'openday' | 'hocbong' | 'gioithieu' | 'tuyensinh', FactRow[]> = {
  openday: [
    { id: 'nam', label: 'Năm tuyển sinh', value: '2027', ok: true, category: 'context' },
    { id: 'od_ngay', label: 'Ngày Open Day', value: '17/01/2027', ok: true, category: 'context' },
    { id: 'od_gio', label: 'Giờ mở cửa Open Day', value: '08:00 đến 16:00', ok: true, category: 'context' },
    { id: 'od_noi', label: 'Địa điểm Open Day', value: 'Sân trường, cơ sở chính', ok: true, category: 'context' },
    { id: 'od_phi', label: 'Phí tham dự', value: 'Miễn phí', ok: true, category: 'context' },
    { id: 'od_ht', label: 'Hình thức tham gia', value: 'Đăng ký giữ chỗ trước', ok: true, category: 'context' },
  ],
  hocbong: [
    { id: 'nam', label: 'Năm tuyển sinh', value: '2027', ok: true, category: 'context' },
    { id: 'hb_suat', label: 'Số suất học bổng Tài năng', value: '50 suất', ok: true, category: 'context' },
    { id: 'hb_muc', label: 'Mức học bổng cao nhất', value: '100% học phí năm nhất', ok: true, category: 'context' },
    { id: 'hb_han', label: 'Hạn nộp hồ sơ học bổng', value: '28/02/2027', ok: true, category: 'context' },
    { id: 'hb_dk', label: 'Điều kiện xét tuyển', value: 'Học bạ THPT hoặc điểm thi tốt nghiệp đạt mức quy định', ok: true, category: 'context' },
    { id: 'hb_hs', label: 'Hồ sơ cần chuẩn bị', value: 'Học bạ, bài luận ngắn và giấy tờ thành tích nếu có', ok: true, category: 'context' },
  ],
  gioithieu: [
    { id: 'nam', label: 'Năm tuyển sinh', value: '2027', ok: true, category: 'context' },
    { id: 'ts_tg', label: 'Thời gian đào tạo', value: '3 năm (8 học kỳ)', ok: true, category: 'context' },
    { id: 'gt_nb', label: 'Điểm nổi bật chương trình', value: 'Có dự án làm cùng doanh nghiệp trong chương trình', ok: true, category: 'context' },
  ],
  tuyensinh: [
    { id: 'nam', label: 'Năm tuyển sinh', value: '2027', ok: true, category: 'context' },
    { id: 'ts_tg', label: 'Thời gian đào tạo', value: '3 năm (8 học kỳ)', ok: true, category: 'context' },
    { id: 'ts_pt', label: 'Phương thức xét tuyển', value: 'Xét học bạ THPT, điểm thi tốt nghiệp THPT, điểm ĐGNL', ok: true, category: 'context' },
    { id: 'ts_han', label: 'Hạn nộp hồ sơ', value: '31/07/2027', ok: true, category: 'context' },
  ],
};

export const ALL_GDU_VERIFIED_FACTS: FactRow[] = [
  ...DEFAULT_FACTS_BY_TOPIC.tuyensinh,
  ...DEFAULT_FACTS_BY_TOPIC.openday,
  ...DEFAULT_FACTS_BY_TOPIC.hocbong,
  ...Object.values(PROGRAM_FACTS_MAP).flatMap((p) => p.rows),
  { id: 'mba_pt', label: 'Phương thức xét tuyển Thạc sĩ', value: 'Xét hồ sơ và phỏng vấn', ok: true, category: 'context' },
  { id: 'mba_lh', label: 'Lịch học Thạc sĩ', value: 'Tối và cuối tuần, phù hợp người đi làm', ok: true, category: 'audience' },
  ...COMMON_GDU_FACTS,
];

function normalizeTopicKey(topic: string): 'openday' | 'hocbong' | 'gioithieu' | 'tuyensinh' {
  const t = (topic || '').toLowerCase();
  if (t.includes('open day') || t.includes('openday')) return 'openday';
  if (t.includes('học bổng') || t.includes('hoc bong') || t.includes('hocbong')) return 'hocbong';
  if (t.includes('giới thiệu') || t.includes('gioi thieu')) return 'gioithieu';
  return 'tuyensinh';
}

function normalizeProgramKey(program?: string): ProgramKey | null {
  const p = (program || '').toLowerCase().trim();
  if (!p) return null;
  if (p.includes('thạc sĩ') || p.includes('thac si') || p.includes('mba')) return 'mba';
  if (p.includes('công nghệ thông tin') || p.includes('cntt')) return 'cntt';
  if (p.includes('quản trị kinh doanh') || p.includes('qtkd')) return 'qtkd';
  if (p.includes('marketing') || p.includes('mkt')) return 'mkt';
  return null;
}

function dedupeFacts(rows: FactRow[]): FactRow[] {
  const seen = new Set<string>();
  const out: FactRow[] = [];
  for (const row of rows) {
    const key = (row.id || row.label).trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ ...row });
  }
  return out;
}

/**
 * 4-Layer Fact Resolver:
 * 1) Mục đích (topic) -> core facts
 * 2) Ngành (program) -> ONLY the selected program (switches MBA to postgrad context)
 * 3) Người đọc (audience) -> 1-2 audience-specific context facts
 * 4) Liên hệ chung GDU -> tagged with category: 'contact'
 */
export function resolveDefaultFacts(ctx: FactContextInput): FactRow[] {
  const topicKey = normalizeTopicKey(ctx.topic);
  const progKey = normalizeProgramKey(ctx.program);
  const audLow = (ctx.audience || '').toLowerCase();
  const isMba = progKey === 'mba';

  // Layer 1: Topic core facts
  let core: FactRow[] = (DEFAULT_FACTS_BY_TOPIC[topicKey] || DEFAULT_FACTS_BY_TOPIC.tuyensinh).map((r) => ({ ...r }));

  if (isMba && (topicKey === 'tuyensinh' || topicKey === 'gioithieu')) {
    core = core
      .filter((r) => r.id !== 'ts_tg')
      .map((r) => {
        if (r.id === 'ts_pt') {
          return { ...r, value: 'Xét hồ sơ và phỏng vấn' };
        }
        if (r.id === 'gt_nb') {
          return { ...r, value: 'Lịch học tối và cuối tuần, phù hợp người đi làm' };
        }
        return r;
      });
  }

  // Layer 2: Selected program ONLY
  const programRows: FactRow[] = [];
  if (progKey) {
    const entry = PROGRAM_FACTS_MAP[progKey];
    programRows.push({ id: 'ts_nganh', label: 'Ngành trọng tâm', value: entry.name, ok: true, category: 'program' });
    programRows.push(...entry.rows.map((r) => ({ ...r })));
    if (isMba) {
      programRows.push({
        id: 'lh_linhhoat',
        label: 'Lịch học',
        value: 'Tối và cuối tuần, phù hợp người đi làm',
        ok: true,
        category: 'audience',
      });
    }
  } else if (ctx.program && ctx.program.trim()) {
    programRows.push({
      id: 'ts_nganh',
      label: 'Ngành trọng tâm',
      value: ctx.program.trim(),
      ok: true,
      category: 'program',
    });
  } else if (topicKey === 'tuyensinh' || topicKey === 'gioithieu') {
    programRows.push({
      id: 'ts_ds_nganh',
      label: 'Các ngành đào tạo',
      value: 'Công nghệ thông tin, Quản trị kinh doanh, Marketing, Thạc sĩ QTKD',
      ok: true,
      category: 'program',
    });
  }

  // Layer 3: Audience context facts
  const audienceRows: FactRow[] = [];
  if (audLow.includes('phụ huynh') || audLow.includes('phu huynh')) {
    if (topicKey === 'openday') {
      audienceRows.push({
        id: 'aud_ph_od',
        label: 'Quyền lợi phụ huynh',
        value: 'Phụ huynh được mời tham dự cùng con',
        ok: true,
        category: 'audience',
      });
    } else if (topicKey === 'tuyensinh' || topicKey === 'gioithieu') {
      audienceRows.push({
        id: 'aud_ph_hb',
        label: 'Chính sách học bổng',
        value: 'Tối đa 100% học phí năm nhất (50 suất)',
        ok: true,
        category: 'audience',
      });
    }
  } else if (audLow.includes('cử nhân') || audLow.includes('đi làm') || audLow.includes('nguoi di lam')) {
    audienceRows.push({
      id: 'lh_linhhoat',
      label: 'Lịch học',
      value: 'Tối và cuối tuần, phù hợp người đi làm',
      ok: true,
      category: 'audience',
    });
  } else if (audLow.includes('sinh viên') || audLow.includes('sinh vien')) {
    if (topicKey === 'openday' || topicKey === 'hocbong') {
      audienceRows.push({
        id: 'aud_sv',
        label: 'Đối tượng áp dụng',
        value: 'Sinh viên đang theo học tại GDU',
        ok: true,
        category: 'audience',
      });
    }
  }

  // Layer 4: Common GDU contact facts
  const contactRows: FactRow[] = COMMON_GDU_FACTS.map((r) => ({ ...r, category: 'contact' }));

  return dedupeFacts([...core, ...programRows, ...audienceRows, ...contactRows]);
}

export function getDefaultFacts(topic: string, program?: string, audience?: string): FactRow[] {
  return resolveDefaultFacts({ topic, program, audience });
}

export function factsListToRecord(facts: Array<{ label: string; value: string }>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const row of facts) {
    const label = (row.label || '').trim();
    const value = (row.value || '').trim();
    if (!label || !value) continue;
    out[label] = value;
  }
  return out;
}
