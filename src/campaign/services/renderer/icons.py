ICON_CALENDAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'
ICON_PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>'
ICON_PHONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>'
ICON_CAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/></svg>'
ICON_GIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>'
ICON_USERS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
ICON_WORKSHOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>'
ICON_SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
ICON_CLOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>'
ICON_MAIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/></svg>'
ICON_QR = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3h-3M14 20h6"/></svg>'
ICON_BRIEFCASE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><path d="M2 13h20"/></svg>'
ICON_ARROW_RIGHT = '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>'


def _match_icon_text(lowered: str) -> str | None:
    if any(k in lowered for k in ("email", "mail", "hộp thư")):
        return ICON_MAIL
    if any(k in lowered for k in ("hotline", "điện thoại", "liên hệ", "zalo")):
        return ICON_PHONE
    if any(k in lowered for k in ("đăng ký", "qr", "link", "website", "truy cập", "cách thức")):
        return ICON_QR
    if any(k in lowered for k in ("thời gian", "giờ", "hạn chót", "deadline", "check-in")):
        return ICON_CLOCK
    if any(k in lowered for k in ("ngày", "lịch")):
        return ICON_CALENDAR
    if any(k in lowered for k in ("địa điểm", "cơ sở", "sân trường", "hội trường", "địa chỉ")):
        return ICON_PIN
    if any(k in lowered for k in ("học bổng", "ưu đãi", "quà", "quyền lợi", "chứng nhận", "miễn phí")):
        return ICON_GIFT
    if any(k in lowered for k in ("hoạt động", "workshop", "studio", "thực hành", "trải nghiệm", "tham quan", "lab")):
        return ICON_WORKSHOP
    if any(k in lowered for k in ("chuyên ngành", "ngành", "đào tạo", "chương trình", "giảng viên", "tuyển sinh")):
        return ICON_CAP
    if any(k in lowered for k in ("nội dung", "thực tập", "việc làm", "doanh nghiệp", "sự nghiệp")):
        return ICON_BRIEFCASE
    if any(k in lowered for k in ("học sinh", "sinh viên", "phụ huynh", "đối tượng")):
        return ICON_USERS
    return None


def _icon_for_point(text: str, *, label: str = "") -> str:
    if label:
        matched = _match_icon_text(label.lower())
        if matched is not None:
            return matched
    matched = _match_icon_text(text.lower())
    return matched if matched is not None else ICON_SPARK
