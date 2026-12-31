export type SentimentKey = 'pos' | 'neu' | 'neg';

const NEG_RX =
  /(?<!\p{L})(?:thất vọng|không ai (?:trả lời|gọi|liên hệ)|chưa ai (?:trả lời|gọi|liên hệ)|chưa thấy (?:trả lời|phản hồi|gọi lại)|không hài lòng|không quan tâm|không thích|không rõ ràng|khó hiểu|khó chịu|bực(?: mình)?|tệ|làm phiền|phiền quá|spam|đừng (?:gọi|gửi|nhắn)|(?:cao|đắt|mắc|lâu|chậm) quá|quá (?:cao|đắt|lâu|chậm|tệ)|hơi (?:cao|đắt|chậm)|hủy đăng ký|lừa đảo|kém)(?!\p{L})/giu;

const POS_RX =
  /(?<!\p{L})(?:cảm ơn|cám ơn|hài lòng|nhiệt tình|hữu ích|rõ ràng|tuyệt(?: vời)?|rất hay|hay quá|hay lắm|đẹp|thích|dễ hiểu|yên tâm|háo hức|vui(?! lòng)|tốt(?! nghiệp)|sẽ (?:đăng ký|tham gia|nộp hồ sơ)|muốn (?:đăng ký|tham gia|học))(?!\p{L})/giu;

const NOT_RX = /(?:không|chưa|chẳng|đừng)\s+(?:phải là\s+|\p{L}+\s+)?$/iu;

export function analyzeSentiment(raw: string): { s: SentimentKey; w: string[] } {
  const t = String(raw || '').normalize('NFC');
  const negWords: string[] = [];
  const posWords: string[] = [];
  let score = 0;

  const cut = t.toLowerCase().search(/(?<!\p{L})nhưng(?!\p{L})/u);
  const weight = (idx: number) => (cut >= 0 && idx > cut ? 2 : 1);

  const stripped = t.replace(NEG_RX, (match, offset: number) => {
    if (NOT_RX.test(t.slice(0, offset))) return ' '.repeat(match.length);
    negWords.push(match.toLowerCase());
    score -= weight(offset);
    return ' '.repeat(match.length);
  });

  for (const m of stripped.matchAll(POS_RX)) {
    const idx = m.index ?? 0;
    if (NOT_RX.test(stripped.slice(0, idx))) {
      negWords.push(`không ${m[0].toLowerCase()}`);
      score -= weight(idx);
    } else {
      posWords.push(m[0].toLowerCase());
      score += weight(idx);
    }
  }

  const s: SentimentKey = score > 0 ? 'pos' : score < 0 ? 'neg' : 'neu';
  return { s, w: Array.from(new Set(s === 'pos' ? posWords : s === 'neg' ? negWords : [])) };
}

export interface CommentIntent {
  label: string;
  kind: 'good' | 'warn' | 'bad' | '';
  suggestedReply: string;
}

export function analyzeCommentIntent(text: string): CommentIntent {
  const t = String(text || '').toLowerCase();
  if (/học phí|bao nhiêu|tiền|chi phí/.test(t)) {
    return {
      label: 'Hỏi học phí',
      kind: 'good',
      suggestedReply:
        'Chào bạn! Học phí Đại học Gia Định minh bạch theo từng học kỳ và có nhiều suất học bổng hỗ trợ. Bạn để lại thông tin ở form tư vấn tại tuyensinh.giadinh.edu.vn để trường gửi bảng chi tiết nhé!',
    };
  }
  if (/học bổng|ưu đãi|giảm/.test(t)) {
    return {
      label: 'Hỏi học bổng',
      kind: 'good',
      suggestedReply:
        'Chào bạn! Chương trình Học bổng Tài năng 2027 có nhiều mức hỗ trợ hấp dẫn cho tân sinh viên. Bạn xem điều kiện và đăng ký xét tuyển tại tuyensinh.giadinh.edu.vn nhé!',
    };
  }
  if (/open day|sự kiện|tham gia|đăng ký|tư vấn|học bạ|hồ sơ|xét tuyển/.test(t)) {
    return {
      label: 'Quan tâm đăng ký',
      kind: 'good',
      suggestedReply:
        'Cảm ơn bạn đã quan tâm! Trường gửi bạn link đăng ký giữ chỗ & nhận tư vấn 1-1: tuyensinh.giadinh.edu.vn. Hẹn gặp bạn tại cơ sở 371 Nguyễn Kiệm!',
    };
  }
  if (/chưa ai|không ai|chậm|lâu|đắt|cao quá|spam|phiền|tệ|thất vọng/.test(t)) {
    return {
      label: 'Cần hỗ trợ gấp',
      kind: 'bad',
      suggestedReply:
        'Rất xin lỗi bạn vì sự bất tiện này! Bộ phận tư vấn sẽ kiểm tra và liên hệ lại bạn ngay. Bạn có thể gọi Hotline 0961 12 10 18 để được hỗ trợ trực tiếp.',
    };
  }
  return {
    label: 'Bình luận chung',
    kind: '',
    suggestedReply:
      'Cảm ơn bạn đã quan tâm đến Trường Đại học Gia Định! Nếu cần tư vấn thêm, bạn có thể nhắn tin cho trang hoặc gọi 0961 12 10 18 nhé.',
  };
}

export function csvCell(value: unknown): string {
  const s = String(value ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""');
  return `"${s}"`;
}

export function exportLeadsCsv(
  rows: Array<{
    id: string;
    name: string;
    phone: string;
    email: string;
    campName: string;
    src: string;
    prog: string;
    sentimentLabel: string;
    crm: boolean;
    stage: string;
  }>,
): void {
  const header = ['Mã', 'Họ tên', 'Số điện thoại', 'Email', 'Chiến dịch', 'Nguồn', 'Ngành', 'Cảm xúc', 'Smart CRM', 'Trạng thái'];
  const lines = [
    header.map(csvCell).join(','),
    ...rows.map((r) =>
      [
        r.id,
        r.name,
        r.phone,
        r.email,
        r.campName,
        r.src,
        r.prog,
        r.sentimentLabel,
        r.crm ? 'Đã chuyển' : 'Chưa chuyển',
        r.stage,
      ]
        .map(csvCell)
        .join(','),
    ),
  ];
  const blob = new Blob([`\ufeff${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lead.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
