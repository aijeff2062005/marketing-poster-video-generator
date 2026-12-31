import React, { useMemo, useState } from 'react';
import {
  formatDisplayDate,
  todayIsoDay,
  type AudienceItem,
  type CampaignItem,
  type CastItem,
  type ContentItem,
  type LocalAccountItem,
} from '../../application/useCampaignStore';
import { campaignSocialApi } from '../../infrastructure/api/campaignSocialApi';
import { Icon, type IconName } from './Icons';

const UNI = 'Đại học Gia Định';
const URL_ = 'giadinh.edu.vn';

type T6Key = 'teaser' | 'alumni' | 'tour' | 'scholar' | 'workshop' | 'student';
type BroadcastChannel = 'email' | 'zalo' | 'sms';

interface T6Record {
  id: string;
  n: string;
  i: Array<[string, string]>;
  l: string[];
  end?: string;
}

interface T6Def {
  n: string;
  g: string;
  d: string;
  ic: IconName;
  c: string;
  h: string;
  cta: string;
  pick?: string;
  lt?: string;
  rec?: T6Record[];
  sj: (x?: T6Record) => string;
  sec: (x?: T6Record) => string[][];
  msg: (x?: T6Record) => string;
}

const T6: Record<T6Key, T6Def> = {
  teaser: {
    n: 'Chào mừng tân sinh viên',
    g: 'Chào mừng',
    d: 'Chuỗi tin truyền cảm hứng dành riêng cho thế hệ sinh viên khóa mới',
    ic: 'party-popper',
    c: '#1F5BD8',
    h: 'THƯ CHÀO MỪNG TÂN SINH VIÊN',
    cta: 'Xem hành trình tân sinh viên',
    sj: () => `{{ten}} ơi, ${UNI} chào đón bạn`,
    sec: () => [
      [
        `Chào mừng bạn đến với ${UNI}. Chúng tôi rất vui khi bạn quan tâm và lựa chọn đồng hành cùng trường.`,
        `${UNI} gửi đến bạn lời chào mừng thân mến. Một chặng đường mới đang chờ bạn phía trước.`,
      ],
      [
        'Những tuần đầu tiên, bạn sẽ làm quen với giảng viên, bạn cùng lớp, câu lạc bộ và cách học ở đại học.',
        'Bạn sẽ có thời gian làm quen với lớp học, khuôn viên trường và các hoạt động sinh viên trước khi bước vào học kỳ chính.',
      ],
      [
        'Nếu cần hỗ trợ về hồ sơ, chỗ ở hoặc lịch học, bạn chỉ cần trả lời tin này, Phòng Tuyển sinh sẽ liên hệ lại.',
        'Có điều gì chưa rõ, bạn cứ phản hồi ngay tại đây. Chúng tôi sẽ hỗ trợ từng bước cho đến ngày nhập học.',
      ],
    ],
    msg: () => `${UNI} chào mừng {{ten}}. Trường gửi bạn thư chào mừng và những điều cần biết cho tân sinh viên.`,
  },
  alumni: {
    n: 'Giới thiệu Cựu sinh viên tiêu biểu',
    g: 'Cựu sinh viên',
    d: 'Xây dựng lòng tin qua câu chuyện của cựu sinh viên',
    ic: 'graduation-cap',
    c: '#7C3AED',
    h: 'THƯ GIỚI THIỆU CỰU SINH VIÊN TIÊU BIỂU',
    cta: 'Xem câu chuyện cựu sinh viên',
    pick: 'Chọn cựu sinh viên',
    lt: 'Thành tích',
    rec: [
      {
        id: 'al1',
        n: 'Trần Minh Khang',
        i: [['Ngành', 'Công nghệ thông tin'], ['Khóa', '2021']],
        l: ['Top 1 cuộc thi lập trình cấp quốc gia'],
      },
      {
        id: 'al2',
        n: 'Lê Hoàng Yến',
        i: [['Ngành', 'Quản trị kinh doanh'], ['Khóa', '2020']],
        l: ['Đồng sáng lập một dự án khởi nghiệp sinh viên'],
      },
    ],
    sj: (x) => `Gặp ${x?.n || ''}, cựu sinh viên ngành ${x?.i[0]?.[1] || ''}`,
    sec: (x) => [
      [
        `Trường xin giới thiệu với bạn ${x?.n || ''}, cựu sinh viên khóa ${x?.i[1]?.[1] || ''}, ngành ${x?.i[0]?.[1] || ''}.`,
        `Hôm nay, ${UNI} muốn kể cho bạn nghe về ${x?.n || ''}, từng là sinh viên ngành ${x?.i[0]?.[1] || ''} khóa ${x?.i[1]?.[1] || ''}.`,
      ],
      [
        'Câu chuyện của cựu sinh viên giúp bạn hình dung rõ hơn việc học trên lớp gắn với công việc sau này như thế nào.',
        'Qua hành trình này, bạn có thể thấy những gì học ở trường được dùng ra sao khi đi làm.',
      ],
      [
        'Nếu muốn trao đổi trực tiếp về ngành học, bạn hãy phản hồi tin này, trường sẽ sắp xếp buổi tư vấn.',
        'Bạn muốn hỏi thêm về ngành hoặc cơ hội thực tập, hãy trả lời tin này để được kết nối.',
      ],
    ],
    msg: (x) =>
      `Chào {{ten}}, trường gửi bạn câu chuyện của ${x?.n || ''}, cựu sinh viên ngành ${x?.i[0]?.[1] || ''}. Phản hồi tin này nếu bạn muốn được tư vấn về ngành.`,
  },
  tour: {
    n: 'Tham quan GDU',
    g: 'Tham quan ảo',
    d: 'Khám phá không gian học tập qua chuyến tham quan ảo 360 độ',
    ic: 'map',
    c: '#0F766E',
    h: 'THƯ MỜI THAM QUAN GDU',
    cta: 'Bắt đầu tham quan 360 độ',
    pick: 'Chọn chuyến tham quan',
    lt: 'Điểm dừng chính',
    rec: [
      { id: 'to1', n: 'Một ngày là sinh viên GDU', i: [], l: ['Cổng trường', 'Sân bóng', 'Căn tin'] },
      { id: 'to2', n: 'Sinh viên năng động', i: [], l: ['Cổng trường', 'Sân trường', 'Khu hoạt động nhóm'] },
      { id: 'to3', n: 'Dấu ấn GDU', i: [], l: ['Sân bóng', 'Căn tin'] },
    ],
    sj: (x) => `Mời {{ten}} tham quan GDU: ${x?.n || ''}`,
    sec: (x) => [
      [
        `Trường mời bạn tham gia chuyến tham quan ảo “${x?.n || ''}”, xem trước không gian học tập ngay trên điện thoại.`,
        `Chưa có dịp ghé trường, bạn vẫn có thể đi một vòng cùng chuyến tham quan ảo “${x?.n || ''}”.`,
      ],
      [
        `Chuyến đi có ${x?.l.length || 0} điểm dừng: ${(x?.l || []).map((q) => q.toLowerCase()).join(', ')}. Bạn xoay màn hình để nhìn toàn cảnh từng nơi.`,
        `Bạn sẽ đi qua ${(x?.l || []).map((q) => q.toLowerCase()).join(', ')} với góc nhìn 360 độ.`,
      ],
      [
        'Sau khi xem, nếu muốn đến tham quan trực tiếp, hãy phản hồi tin này để trường xếp lịch đón bạn.',
        'Muốn ghé trường thật, bạn chỉ cần trả lời tin này, chúng tôi sẽ hẹn ngày phù hợp.',
      ],
    ],
    msg: (x) =>
      `Chào {{ten}}, mời bạn tham quan ảo GDU 360 độ với chuyến “${x?.n || ''}”. Phản hồi tin này nếu bạn muốn đến trường trực tiếp.`,
  },
  scholar: {
    n: 'Thông báo học bổng',
    g: 'Học bổng',
    d: 'Thông tin học bổng, giá trị, thời hạn và điều kiện chi tiết',
    ic: 'award',
    c: '#B45309',
    h: 'THÔNG BÁO HỌC BỔNG',
    cta: 'Xem điều kiện và đăng ký',
    pick: 'Chọn học bổng',
    lt: 'Điều kiện học bổng',
    rec: [
      {
        id: 'sc1',
        n: 'Học bổng cấp 1',
        i: [['Giá trị', '25%'], ['Hiệu lực', '01/01/2027 đến 28/02/2027']],
        l: ['GPA từ 8.0', 'Có giải thưởng cấp tỉnh', 'Có chứng chỉ IELTS 6.0'],
        end: '2027-02-28',
      },
      {
        id: 'sc2',
        n: 'Học bổng cấp 2',
        i: [['Giá trị', '50%'], ['Hiệu lực', '01/01/2027 đến 28/02/2027']],
        l: ['GPA từ 8.5', 'Có giải thưởng cấp tỉnh', 'Có chứng chỉ IELTS 6.5'],
        end: '2027-02-28',
      },
    ],
    sj: (x) => `{{ten}} ơi, xem điều kiện ${x?.n || ''} của GDU`,
    sec: (x) => [
      [
        `${UNI} thông báo chương trình ${x?.n || ''}, giá trị ${x?.i[0]?.[1] || ''} học phí.`,
        `Trường gửi bạn thông tin về ${x?.n || ''} với mức hỗ trợ ${x?.i[0]?.[1] || ''} học phí.`,
      ],
      [
        `Học bổng áp dụng từ ${x?.i[1]?.[1] || ''}. Bạn hãy đối chiếu các điều kiện bên dưới trước khi nộp.`,
        `Thời gian nhận hồ sơ từ ${x?.i[1]?.[1] || ''}. Danh sách điều kiện nằm ngay bên dưới.`,
      ],
      [
        'Nếu chưa chắc mình đủ điều kiện, hãy phản hồi tin này để được kiểm tra hồ sơ.',
        'Bạn cần hỗ trợ chuẩn bị hồ sơ, hãy trả lời tin này để Phòng Tuyển sinh liên hệ.',
      ],
    ],
    msg: (x) =>
      `Chào {{ten}}, GDU có ${x?.n || ''}, giá trị ${x?.i[0]?.[1] || ''} học phí, áp dụng ${x?.i[1]?.[1] || ''}. Phản hồi tin này để được kiểm tra điều kiện.`,
  },
  workshop: {
    n: 'Mời tham gia Workshop',
    g: 'Workshop',
    d: 'Thư mời sự kiện, kèm thời gian và hạn đăng ký',
    ic: 'presentation',
    c: '#BE185D',
    h: 'THƯ MỜI THAM GIA WORKSHOP',
    cta: 'Đăng ký tham gia',
    pick: 'Chọn workshop',
    rec: [
      {
        id: 'wk1',
        n: 'Workshop ngành CNTT',
        i: [['Thời gian', '10:00 đến 12:00, 16/01/2027'], ['Hạn đăng ký', '14/01/2027']],
        l: [],
        end: '2027-01-14',
      },
      {
        id: 'wk2',
        n: 'Sự kiện cuộc thi Trí tuệ nhân tạo',
        i: [['Thời gian', '10:00 đến 12:00, 23/01/2027'], ['Hạn đăng ký', '20/01/2027']],
        l: [],
        end: '2027-01-20',
      },
      {
        id: 'wk3',
        n: 'Trải nghiệm 1 ngày sinh viên GDU',
        i: [['Thời gian', '10:00 đến 12:00, 10/04/2026'], ['Hạn đăng ký', '08/04/2026']],
        l: [],
        end: '2026-04-08',
      },
    ],
    sj: (x) => `Mời {{ten}} tham gia ${x?.n || ''}`,
    sec: (x) => [
      [
        `${UNI} trân trọng mời bạn tham gia “${x?.n || ''}”.`,
        `Trường dành cho bạn một chỗ tại “${x?.n || ''}”.`,
      ],
      [
        `Chương trình diễn ra lúc ${x?.i[0]?.[1] || ''}. Hạn đăng ký là ${x?.i[1]?.[1] || ''}.`,
        `Bạn ghi lại lịch nhé: ${x?.i[0]?.[1] || ''}, nhớ đăng ký trước ${x?.i[1]?.[1] || ''}.`,
      ],
      [
        'Số chỗ có hạn. Bạn phản hồi tin này hoặc bấm nút bên dưới để giữ chỗ.',
        'Để giữ chỗ, bạn chỉ cần trả lời tin này hoặc đăng ký theo nút bên dưới.',
      ],
    ],
    msg: (x) =>
      `Chào {{ten}}, GDU mời bạn tham gia “${x?.n || ''}”, ${x?.i[0]?.[1] || ''}. Hạn đăng ký ${x?.i[1]?.[1] || ''}. Phản hồi tin này để giữ chỗ.`,
  },
  student: {
    n: 'Giới thiệu Sinh viên ưu tú đang theo học',
    g: 'Sinh viên đang học',
    d: 'Góc nhìn thực tế từ sinh viên đang học tại trường',
    ic: 'user-round-check',
    c: '#15803D',
    h: 'THƯ GIỚI THIỆU SINH VIÊN ĐẠI SỨ',
    cta: 'Xem thông tin và đặt câu hỏi',
    pick: 'Chọn sinh viên',
    lt: 'Thành tích',
    rec: [
      {
        id: 'st1',
        n: 'Phạm Khánh Linh',
        i: [['Ngành', 'Công nghệ truyền thông'], ['Chuyên ngành', 'Đồ họa kỹ thuật số'], ['Khóa', '2023']],
        l: ['Top 1 cuộc thi thiết kế cấp trường'],
      },
      {
        id: 'st2',
        n: 'Đỗ Gia Huy',
        i: [['Ngành', 'Công nghệ thông tin'], ['Chuyên ngành', 'Trí tuệ nhân tạo'], ['Khóa', '2024']],
        l: ['Thành viên đội thi lập trình của trường'],
      },
    ],
    sj: (x) => `Hỏi chuyện học cùng ${x?.n || ''}, sinh viên GDU`,
    sec: (x) => [
      [
        `Để bạn có thêm góc nhìn trước khi chọn ngành, trường xin giới thiệu ${x?.n || ''}, sinh viên khóa ${x?.i[2]?.[1] || ''} ngành ${x?.i[0]?.[1] || ''}.`,
        `${x?.n || ''} đang học chuyên ngành ${x?.i[1]?.[1] || ''} tại ${UNI}, và sẵn sàng chia sẻ trải nghiệm học tập với bạn.`,
      ],
      [
        'Bạn có thể hỏi về chương trình học, cách cân bằng việc học với hoạt động câu lạc bộ hoặc làm thêm.',
        'Từ lịch học, đồ án đến đời sống sinh viên, bạn đều có thể đặt câu hỏi.',
      ],
      [
        'Phản hồi tin này kèm câu hỏi của bạn, trường sẽ chuyển đến bạn sinh viên đại sứ.',
        'Hãy trả lời tin này với điều bạn muốn biết, chúng tôi sẽ kết nối cho bạn.',
      ],
    ],
    msg: (x) =>
      `Chào {{ten}}, ${x?.n || ''}, sinh viên ngành ${x?.i[0]?.[1] || ''} tại GDU, sẵn sàng trả lời câu hỏi của bạn về việc học. Phản hồi tin này để đặt câu hỏi.`,
  },
};

const T6_KEYS: T6Key[] = ['teaser', 'alumni', 'tour', 'scholar', 'workshop', 'student'];
const TPV: Record<'gold' | 'navy', [string, string]> = {
  gold: ['Thư trang trọng', 'Nền trắng, đường viền vàng đồng'],
  navy: ['Thư nền xanh', 'Phần đầu xanh đậm của trường'],
};

const CH_LABEL: Record<BroadcastChannel, string> = {
  email: 'Email',
  zalo: 'Zalo OA',
  sms: 'SMS',
};

function addDaysIso(isoDay: string, days: number): string {
  const [y, m, d] = isoDay.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

export function BroadcastModal({
  camps,
  audiences,
  contents,
  localAccounts = [],
  role,
  defaultCampId,
  defaultAudId,
  defaultContentId,
  editingCast,
  onClose,
  onSaveCast,
  onUpdateCast,
  onToast,
}: {
  camps: CampaignItem[];
  audiences: AudienceItem[];
  contents: ContentItem[];
  localAccounts?: LocalAccountItem[];
  role: 'staff' | 'lead';
  defaultCampId?: string;
  defaultAudId?: string;
  defaultContentId?: string;
  editingCast?: CastItem | null;
  onClose: () => void;
  onSaveCast: (cast: Omit<CastItem, 'id'>) => void;
  onUpdateCast?: (id: string, patch: Partial<CastItem>) => void;
  onToast: (msg: string) => void;
}) {
  const castCamps = useMemo(() => {
    const dm = camps.filter((c) => c.kind === 'cast');
    return dm.length > 0 ? dm : camps;
  }, [camps]);

  const approvedEmails = useMemo(
    () => contents.filter((c) => c.type === 'email' && c.status === 'approved'),
    [contents],
  );

  const initialContentId = useMemo(() => {
    if (defaultContentId && approvedEmails.some((e) => e.id === defaultContentId)) {
      return defaultContentId;
    }
    return approvedEmails[0]?.id || '';
  }, [approvedEmails, defaultContentId]);

  const initialCampId = useMemo(() => {
    if (defaultCampId && castCamps.some((c) => c.id === defaultCampId)) {
      return defaultCampId;
    }
    return castCamps[0]?.id || camps[0]?.id || '';
  }, [camps, castCamps, defaultCampId]);

  const initialAudId = useMemo(() => {
    if (defaultAudId && audiences.some((a) => a.id === defaultAudId)) {
      return defaultAudId;
    }
    return audiences[0]?.id || '';
  }, [audiences, defaultAudId]);

  const today = todayIsoDay();
  const [name, setName] = useState(editingCast?.name || '');
  const [tp, setTp] = useState<T6Key | ''>('');
  const [kind, setKind] = useState<'qc' | 'tb'>('qc');
  const [recId, setRecId] = useState('');
  const [tpl, setTpl] = useState<'gold' | 'navy'>('gold');
  const [sec, setSec] = useState<string[]>([]);
  const [secVariants, setSecVariants] = useState<number[]>([]);
  const [showLetter, setShowLetter] = useState(false);

  const [audId, setAudId] = useState(editingCast?.audId || initialAudId);
  const [campId, setCampId] = useState(editingCast?.campId || initialCampId);
  const [ch, setCh] = useState<BroadcastChannel>(editingCast?.ch || 'email');
  const [activeTag, setActiveTag] = useState('');
  const [contentId, setContentId] = useState(editingCast?.contentId || initialContentId);
  const [ab, setAb] = useState(Boolean(editingCast?.subjectB));
  const [sj, setSj] = useState(editingCast?.subject || '');
  const [text, setText] = useState(editingCast?.text || '');
  const [attachPdf, setAttachPdf] = useState(true);
  const [at, setAt] = useState(editingCast?.at || `${addDaysIso(today, 1)}T09:00`);
  const [attachments, setAttachments] = useState<Array<{ id?: string; name: string; size?: number }>>(
    editingCast?.attachments || [],
  );
  const [submitting, setSubmitting] = useState(false);

  const attachableContents = useMemo(
    () =>
      contents.filter(
        (c) =>
          c.status === 'approved' &&
          ['poster', 'video', 'brochure', 'leaflet'].includes(c.type),
      ),
    [contents],
  );

  const tpDef = tp ? T6[tp] : null;
  const activeRec = tpDef?.rec?.find((r) => r.id === recId);
  const tpReady = !tpDef || !tpDef.pick || Boolean(activeRec);

  const allEmailTags = useMemo(() => {
    const s = new Set<string>();
    approvedEmails.forEach((em) => (em.tags || []).forEach((t) => s.add(t)));
    return Array.from(s);
  }, [approvedEmails]);

  const filteredEmails = useMemo(() => {
    if (!activeTag) return approvedEmails;
    return approvedEmails.filter((em) => (em.tags || []).includes(activeTag));
  }, [activeTag, approvedEmails]);

  const selectedEmail = useMemo(
    () => approvedEmails.find((e) => e.id === contentId) || filteredEmails[0] || null,
    [approvedEmails, contentId, filteredEmails],
  );

  const selectedAud = audiences.find((a) => a.id === audId) || audiences[0];

  const applyT6Content = (nextTp: T6Key, nextRec: T6Record | undefined, nextCh: BroadcastChannel) => {
    const def = T6[nextTp];
    if (def.pick && !nextRec) {
      setSec([]);
      setSecVariants([]);
      setSj('');
      setText('');
      return;
    }
    const groups = def.sec(nextRec);
    setSecVariants(groups.map(() => 0));
    setSec(groups.map((g) => g[0]));
    setSj(def.sj(nextRec));
    setText(def.msg(nextRec) + (nextCh === 'email' ? '' : ` Xem chi tiết: ${URL_}`));
  };

  const handleSelectType = (next: T6Key | 'qc' | 'tb') => {
    setShowLetter(false);
    if (next === 'qc' || next === 'tb') {
      if (tp) {
        setText('');
        setSj('');
        setSec([]);
      }
      setTp('');
      setRecId('');
      setKind(next);
      return;
    }
    if (tp === next) return;
    setTp(next);
    setKind('qc');
    setRecId('');
    setAb(false);
    setAttachPdf(true);
    applyT6Content(next, undefined, ch);
  };

  const handleSelectRec = (r: T6Record) => {
    if (!tp || recId === r.id) return;
    setRecId(r.id);
    applyT6Content(tp, r, ch);
  };

  const handleSelectCh = (nextCh: BroadcastChannel) => {
    setCh(nextCh);
    if (tp && tpReady) {
      const def = T6[tp];
      setText(def.msg(activeRec) + (nextCh === 'email' ? '' : ` Xem chi tiết: ${URL_}`));
    }
  };

  const handleRewrite = (idx: 'all' | number) => {
    if (!tp || !tpReady) return;
    const groups = T6[tp].sec(activeRec);
    const nextSec = [...sec];
    const nextVar = [...secVariants];
    const step = (i: number) => {
      const v = ((nextVar[i] || 0) + 1) % groups[i].length;
      nextVar[i] = v;
      nextSec[i] = groups[i][v];
    };
    if (idx === 'all') groups.forEach((_, i) => step(i));
    else step(idx);
    setSec(nextSec);
    setSecVariants(nextVar);
    onToast(idx === 'all' ? 'Đã viết lại toàn bộ thư' : `Đã viết lại đoạn ${idx + 1}`);
  };

  // Compute reach & deterministic exclusion breakdown
  const total = selectedAud?.total || 0;
  const baseOk =
    ch === 'email'
      ? selectedAud?.emailOk || 0
      : ch === 'zalo'
        ? selectedAud?.zaloOk || 0
        : selectedAud?.smsOk || 0;
  const okCount = kind === 'tb' ? Math.min(total, Math.round(baseOk * 1.25)) : Math.min(total, baseOk);
  const excluded = Math.max(0, total - okCount);
  const noCon = kind === 'qc' ? Math.round(excluded * 0.63) : Math.round(excluded * 0.15);
  const noCh =
    kind === 'qc'
      ? Math.min(excluded - noCon, Math.round(excluded * 0.3))
      : Math.max(0, excluded - noCon);
  const noCap = kind === 'qc' ? Math.max(0, excluded - noCon - noCh) : 0;

  const chAccounts = localAccounts.filter((a) => a.ch === ch);
  const chDisconnected = chAccounts.length > 0 && chAccounts.every((a) => !a.on);

  const errors: string[] = [];
  if (!name.trim()) errors.push('Nhập tên thông báo.');
  if (tpDef && !tpReady) errors.push(`${tpDef.pick}.`);
  if (!tp && ch === 'email' && !selectedEmail) errors.push('Chọn một email đã duyệt.');
  if ((tp && tpReady || (!tp && ch !== 'email')) && !text.trim()) errors.push('Nhập nội dung tin.');
  if (okCount === 0) errors.push('Không có ai trong tệp nhận được tin qua kênh này.');
  if (chDisconnected) errors.push(`${CH_LABEL[ch]} đang mất kết nối.`);
  if (activeRec?.end && at.slice(0, 10) > activeRec.end) {
    errors.push(`“${activeRec.n}” hết hạn ngày ${formatDisplayDate(activeRec.end)}, trước giờ gửi.`);
  }
  const uploadSize = attachments.filter((f) => !f.id).reduce((s, f) => s + (f.size || 0), 0);
  const maxAttachMb = ch === 'zalo' ? 5 : 20;
  if (ch !== 'sms' && uploadSize > maxAttachMb * 1048576) {
    errors.push(`Tổng dung lượng file đính kèm vượt giới hạn ${maxAttachMb} MB của ${CH_LABEL[ch]}.`);
  }

  const previewRaw =
    ch === 'sms' && kind === 'qc' && text.trim()
      ? `[QC] ${text.trim().replace(/[.!?]?$/, '.')} Tu choi: soan TC gui [dau so]`
      : text;
  const previewText = previewRaw.replace(/\{\{ten\}\}/g, 'Minh Anh');
  const isUnicode = /[^\x00-\x7f]/.test(previewText);
  const smsLen = previewText.length;
  const smsSeg = smsLen <= (isUnicode ? 70 : 160) ? 1 : Math.ceil(smsLen / (isUnicode ? 67 : 153));
  const pdfFileName = tpDef ? `Thư GDU - ${activeRec?.n || tpDef.n}.pdf` : '';

  const handleSave = async () => {
    if (errors.length > 0) {
      onToast(errors[0]);
      return;
    }
    const cleanName = name.trim();
    const useContentId = ch === 'email' && !tp ? selectedEmail?.id : undefined;
    const subjA = tp
      ? sj.trim() || tpDef?.n || cleanName
      : selectedEmail?.data?.email?.sa || selectedEmail?.title || cleanName;
    const subjB =
      !tp && ch === 'email' && ab ? selectedEmail?.data?.email?.sb || undefined : undefined;
    const bodyText = tp
      ? text.trim()
      : ch === 'email'
        ? selectedEmail?.data?.email?.body || selectedEmail?.body || cleanName
        : text.trim();

    if (editingCast && onUpdateCast) {
      onUpdateCast(editingCast.id, {
        campId: campId || editingCast.campId,
        audId: audId || editingCast.audId,
        name: cleanName,
        ch,
        contentId: useContentId,
        at,
        subject: ch === 'email' ? subjA : undefined,
        subjectB: ch === 'email' ? subjB : undefined,
        text: bodyText,
        attachments: ch === 'sms' ? [] : attachments,
      });
      onClose();
      onToast(`Đã cập nhật thông báo “${cleanName}”`);
      return;
    }

    setSubmitting(true);
    let remoteBroadcastId: string | undefined;
    try {
      const created = await campaignSocialApi.createBroadcast({
        campaign_id: campId || camps[0]?.id || 'c1',
        channel: ch,
        name: cleanName,
        subject_a: ch === 'email' ? subjA : undefined,
        subject_b: ch === 'email' ? subjB : undefined,
        body: bodyText,
      });
      remoteBroadcastId = created.id;
    } catch {
      // Best-effort sync to social-publishing-service; local cast is still saved.
    } finally {
      setSubmitting(false);
    }

    onSaveCast({
      campId: campId || camps[0]?.id || 'c1',
      audId: audId || audiences[0]?.id || 'a1',
      name: cleanName,
      ch,
      contentId: useContentId,
      at,
      st: role === 'lead' ? 'scheduled' : 'review',
      remoteBroadcastId,
      subject: ch === 'email' ? subjA : undefined,
      subjectB: ch === 'email' ? subjB : undefined,
      text: bodyText,
      attachments: ch === 'sms' ? [] : attachments,
    });

    onClose();
    onToast(role === 'lead' ? `Đã lên lịch “${cleanName}”` : `Đã gửi duyệt “${cleanName}”`);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 140,
        padding: 16,
      }}
      onClick={onClose}
    >
      <dialog
        open
        className="md"
        style={{
          position: 'relative',
          margin: '0 auto',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          border: 0,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dh">
          <h2>{editingCast ? 'Chỉnh sửa thông báo' : 'Soạn thông báo'}</h2>
          <button type="button" className="btn s" onClick={onClose}>
            Đóng
          </button>
        </div>

        <div className="db" style={{ overflowY: 'auto', flex: 1 }}>
          <div className="edit">
            <div>
              <label className="f">
                Tên thông báo
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Nhắc lịch Open Day"
                />
              </label>

              <div className="sub">Loại tin</div>
              <div className="tkg">
                {T6_KEYS.map((key) => {
                  const def = T6[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      className="tkc"
                      style={{ '--c': def.c } as React.CSSProperties}
                      aria-pressed={tp === key}
                      onClick={() => handleSelectType(key)}
                    >
                      <i>
                        <Icon name={def.ic} size={18} />
                      </i>
                      <span>
                        <b>{def.n}</b>
                        <small>{def.d}</small>
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="tkc"
                  style={{ '--c': '#4F46E5' } as React.CSSProperties}
                  aria-pressed={!tp && kind === 'qc'}
                  onClick={() => handleSelectType('qc')}
                >
                  <i>
                    <Icon name="megaphone" size={18} />
                  </i>
                  <span>
                    <b>Quảng cáo, mời gọi</b>
                    <small>Tự soạn hoặc dùng email đã duyệt, chỉ gửi người đồng ý nhận quảng cáo</small>
                  </span>
                </button>
                <button
                  type="button"
                  className="tkc"
                  style={{ '--c': '#475569' } as React.CSSProperties}
                  aria-pressed={!tp && kind === 'tb'}
                  onClick={() => handleSelectType('tb')}
                >
                  <i>
                    <Icon name="bell" size={18} />
                  </i>
                  <span>
                    <b>Thông báo dịch vụ</b>
                    <small>Nhắc lịch, bổ sung hồ sơ, báo kết quả, không có nội dung mời gọi</small>
                  </span>
                </button>
              </div>

              {tpDef && tpDef.pick && tpDef.rec && (
                <>
                  <div className="sub">{tpDef.pick}</div>
                  <div className="rcs">
                    {tpDef.rec.map((r) => {
                      const expired = Boolean(r.end && r.end < today);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          className="rcd"
                          aria-pressed={recId === r.id}
                          disabled={expired}
                          onClick={() => handleSelectRec(r)}
                        >
                          <span className="row sp">
                            <b>{r.n}</b>
                            {expired && <span className="tag bad">Đã hết hạn</span>}
                          </span>
                          {r.i.length > 0 && (
                            <dl>
                              {r.i.map(([k, v]) => (
                                <div key={k}>
                                  <dt>{k}</dt>
                                  <dd>{v}</dd>
                                </div>
                              ))}
                            </dl>
                          )}
                          {r.l.length > 0 && (
                            <>
                              <small>{tpDef.lt}</small>
                              <ul>
                                {r.l.map((item) => (
                                  <li key={item}>{item}</li>
                                ))}
                              </ul>
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {tpDef && tpReady && (
                <>
                  <div className="sub">Mẫu thư</div>
                  <div className="ops">
                    {(['gold', 'navy'] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={tpl === v}
                        onClick={() => setTpl(v)}
                      >
                        <b>{TPV[v][0]}</b>
                        <small>{TPV[v][1]}</small>
                      </button>
                    ))}
                  </div>

                  <div className="atb">
                    <div className="row sp">
                      <b>Nội dung thư</b>
                      <span className="row" style={{ gap: 6 }}>
                        <button
                          type="button"
                          className="btn s aiw"
                          onClick={() => handleRewrite('all')}
                        >
                          <Icon name="sparkles" size={14} /> AI viết lại toàn bộ
                        </button>
                        <button
                          type="button"
                          className="btn s"
                          onClick={() => setShowLetter((v) => !v)}
                        >
                          <Icon name="eye" size={14} /> {showLetter ? 'Ẩn thư' : 'Xem thư'}
                        </button>
                      </span>
                    </div>

                    {showLetter ? (
                      <div
                        className="panel"
                        style={{
                          marginTop: 12,
                          padding: 16,
                          borderTop: tpl === 'navy' ? '6px solid #0B3577' : '4px solid #C89B3C',
                        }}
                      >
                        <div className="sm mute" style={{ fontWeight: 700, marginBottom: 4 }}>
                          PHÒNG TUYỂN SINH — {UNI}
                        </div>
                        <h3 style={{ margin: '6px 0', fontSize: 15 }}>{tpDef.h}</h3>
                        {activeRec && <p className="sm mute">{activeRec.n}</p>}
                        <p className="sm">
                          Kính gửi: <b>Minh Anh</b>
                        </p>
                        {sec.map((p, idx) => (
                          <p key={idx} className="sm" style={{ marginTop: 8 }}>
                            {p.replace(/\{\{ten\}\}/g, 'Minh Anh')}
                          </p>
                        ))}
                      </div>
                    ) : (
                      sec.map((p, idx) => (
                        <div key={idx} className="sec">
                          <div className="row sp">
                            <label htmlFor={`bc-sec-${idx}`}>Đoạn {idx + 1}</label>
                            <button
                              type="button"
                              className="link sm"
                              onClick={() => handleRewrite(idx)}
                            >
                              AI viết lại
                            </button>
                          </div>
                          <textarea
                            id={`bc-sec-${idx}`}
                            rows={3}
                            value={p}
                            onChange={(e) => {
                              const next = [...sec];
                              next[idx] = e.target.value;
                              setSec(next);
                            }}
                          />
                        </div>
                      ))
                    )}
                    <p className="sm mute" style={{ marginTop: 8 }}>
                      Dùng {'{{ten}}'} để chèn tên người nhận. Bản demo dùng các câu viết sẵn thay cho AI.
                    </p>
                  </div>
                </>
              )}

              <label className="f">
                Tệp nhận
                <select value={audId} onChange={(e) => setAudId(e.target.value)}>
                  {audiences.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="f">
                Chiến dịch
                <select value={campId} onChange={(e) => setCampId(e.target.value)}>
                  {castCamps.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="sub">Kênh</div>
              <div className="chips">
                {(['email', 'zalo', 'sms'] as BroadcastChannel[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={ch === k}
                    onClick={() => handleSelectCh(k)}
                  >
                    <Icon
                      name={k === 'email' ? 'mail' : k === 'zalo' ? 'message-square' : 'send'}
                      size={14}
                    />
                    {CH_LABEL[k]}
                  </button>
                ))}
              </div>

              {!tp && ch === 'email' && (
                <>
                  {allEmailTags.length > 0 && (
                    <div
                      className="row"
                      style={{ flexWrap: 'wrap', gap: 6, margin: '-4px 0 12px', alignItems: 'center' }}
                    >
                      <span className="sm mute" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Icon name="tag" size={13} /> Đề xuất theo tag
                      </span>
                      {allEmailTags.map((tg) => (
                        <button
                          key={tg}
                          type="button"
                          className="btn s"
                          style={
                            activeTag === tg
                              ? { borderColor: 'var(--violet)', color: 'var(--violet)', background: '#EDF3FF' }
                              : undefined
                          }
                          onClick={() => setActiveTag((prev) => (prev === tg ? '' : tg))}
                        >
                          {tg}
                        </button>
                      ))}
                    </div>
                  )}

                  <label className="f">
                    Email đã duyệt
                    <select
                      value={selectedEmail?.id || ''}
                      onChange={(e) => setContentId(e.target.value)}
                    >
                      {filteredEmails.length === 0 ? (
                        <option value="">Chưa có email đã duyệt phù hợp</option>
                      ) : (
                        filteredEmails.map((em) => (
                          <option key={em.id} value={em.id}>
                            {em.title}
                          </option>
                        ))
                      )}
                    </select>
                  </label>

                  {selectedEmail && (
                    <div className="emp">
                      <span className="ib2">
                        <Icon name="mail" size={18} />
                      </span>
                      <span>
                        <b>{selectedEmail.data?.email?.sa || selectedEmail.title}</b>
                        <small>
                          {(selectedEmail.data?.email?.body || selectedEmail.body || '').slice(0, 100)}
                        </small>
                      </span>
                    </div>
                  )}

                  <label className="ck" style={{ marginBottom: 14 }}>
                    <input type="checkbox" checked={ab} onChange={(e) => setAb(e.target.checked)} />
                    <span>
                      Thử tiêu đề A và B với 20% tệp, sau đó gửi bản có tỉ lệ mở cao hơn cho phần còn lại
                    </span>
                  </label>
                </>
              )}

              {!tp && ch !== 'email' && (
                <>
                  <label className="f">
                    Nội dung
                    <textarea
                      rows={5}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Dùng {{ten}} để chèn tên người nhận"
                    />
                  </label>
                  {ch === 'sms' && (
                    <p className="sm mute" style={{ margin: '-6px 0 14px' }}>
                      SMS không hỗ trợ file đính kèm.
                    </p>
                  )}
                </>
              )}

              {tpDef && !tpReady && (
                <p className="note" style={{ marginBottom: 14 }}>
                  {tpDef.pick} để hệ thống soạn nội dung.
                </p>
              )}

              {tpDef && tpReady && (
                <>
                  {ch === 'email' && (
                    <label className="f">
                      Tiêu đề email
                      <input type="text" value={sj} onChange={(e) => setSj(e.target.value)} />
                    </label>
                  )}
                  <label className="f">
                    {ch === 'email' ? 'Nội dung email' : 'Nội dung tin'}
                    <textarea
                      rows={4}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                    />
                  </label>
                  {ch !== 'sms' && (
                    <label className="ck" style={{ marginBottom: 14 }}>
                      <input
                        type="checkbox"
                        checked={attachPdf}
                        onChange={(e) => setAttachPdf(e.target.checked)}
                      />
                      <span>Đính kèm thư dạng PDF ({pdfFileName})</span>
                    </label>
                  )}
                </>
              )}

              {ch !== 'sms' && (
                <div style={{ marginBottom: 14, padding: 12, border: '1px solid var(--line)', borderRadius: 12, background: '#F8FAFC' }}>
                  <div className="row sp" style={{ marginBottom: 8 }}>
                    <b style={{ fontSize: 13.5 }}>
                      <Icon name="paperclip" size={14} /> Đính kèm nội dung
                    </b>
                    <span className="sm mute">
                      Tối đa {maxAttachMb} MB ({CH_LABEL[ch]})
                    </span>
                  </div>
                  {attachableContents.length > 0 && (
                    <div className="chips" style={{ marginBottom: 8 }}>
                      {attachableContents.map((c) => {
                        const selected = attachments.some((f) => f.id === c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() =>
                              setAttachments((prev) =>
                                selected
                                  ? prev.filter((f) => f.id !== c.id)
                                  : [...prev, { id: c.id, name: c.title }],
                              )
                            }
                          >
                            {c.title}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <input
                    type="file"
                    multiple
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      if (files.length === 0) return;
                      setAttachments((prev) => [
                        ...prev,
                        ...files.map((f) => ({ name: f.name, size: f.size })),
                      ]);
                      e.target.value = '';
                    }}
                  />
                  {attachments.length > 0 && (
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                      {attachments.map((att, idx) => (
                        <span key={`${att.name}_${idx}`} className="tag v" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          {att.name}
                          {att.size ? ` (${att.size < 1048576 ? `${Math.max(1, Math.round(att.size / 1024))} KB` : `${(att.size / 1048576).toFixed(1)} MB`})` : ''}
                          <button
                            type="button"
                            aria-label={`Bỏ ${att.name}`}
                            style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 0, color: 'inherit', fontWeight: 700 }}
                            onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <label className="f">
                Thời gian gửi
                <input
                  type="datetime-local"
                  value={at}
                  onChange={(e) => setAt(e.target.value)}
                />
              </label>
            </div>

            <div className="sumbox">
              <span>Sẽ nhận tin</span>
              <b>{okCount.toLocaleString('vi-VN')}</b>
              <span className="sm">trên {total.toLocaleString('vi-VN')} người trong tệp</span>

              <ul className="sm mts ex">
                {noCon > 0 && (
                  <li>
                    Loại {noCon} người{' '}
                    {kind === 'qc' ? 'chưa đồng ý nhận tin quảng cáo' : 'chưa đồng ý xử lý dữ liệu'}
                  </li>
                )}
                {noCh > 0 && (
                  <li>
                    Loại {noCh} người không có{' '}
                    {ch === 'email' ? 'email' : ch === 'zalo' ? 'kết nối Zalo OA' : 'số điện thoại'}
                  </li>
                )}
                {noCap > 0 && <li>Loại {noCap} người đã nhận đủ 3 tin trong tuần</li>}
              </ul>

              {text.trim() && (ch !== 'email' || Boolean(tp)) && (
                <>
                  <h3 className="mt">Xem trước</h3>
                  <div className="bub">
                    {previewText}
                    {tpDef && attachPdf && ch !== 'sms' && (
                      <div className="bat">
                        <span>
                          <Icon name="paperclip" size={14} /> {pdfFileName}
                        </span>
                      </div>
                    )}
                  </div>
                  {ch === 'sms' && (
                    <p className="sm">
                      {smsLen} ký tự, tính {smsSeg} tin mỗi người
                    </p>
                  )}
                </>
              )}

              {errors.length > 0 ? (
                <ul className="note bad mts">
                  {errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              ) : (
                <p className="note ok mts">Đủ điều kiện gửi.</p>
              )}
            </div>
          </div>

          <p className="sm mute" style={{ marginTop: 14 }}>
            Thông báo dịch vụ là tin nhắc lịch, bổ sung hồ sơ hoặc báo kết quả, không chứa nội dung mời gọi.
            Nhờ pháp chế xác nhận cách phân loại trước khi dùng.
          </p>
        </div>

        <div className="df">
          <button type="button" className="btn" onClick={onClose}>
            Hủy
          </button>
          <button
            type="button"
            className="btn p"
            disabled={submitting}
            onClick={() => void handleSave()}
          >
            {editingCast ? 'Lưu thay đổi' : role === 'lead' ? 'Lên lịch gửi' : 'Gửi duyệt'}
          </button>
        </div>
      </dialog>
    </div>
  );
}
