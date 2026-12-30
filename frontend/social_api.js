/* Bridge connecting Smart CRM Campaign GDU UI to E:\social-publishing-service (FastAPI + Prefect) */
(function () {
  const SOCIAL_API_BASE = window.SOCIAL_API_BASE || 'http://127.0.0.1:8010';
  let socialConnected = false;

  async function api(path, opts = {}) {
    const res = await fetch(SOCIAL_API_BASE + path, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.detail?.issues
        ? data.detail.issues.map((i) => `${i.field}: ${i.message}`).join(' | ')
        : data?.detail || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    return data;
  }

  function buildPayload(p, c) {
    const ch = p.ch;
    const text =
      c.type === 'article'
        ? (c.data.t && (c.data.t[ch] || c.data.t.fb)) || c.title
        : c.type === 'poster'
        ? `${c.data.title || c.title}\n${c.data.sub || ''}\n${c.data.info || ''}`
        : c.type === 'video'
        ? (c.data.scenes || []).map((s) => s.tx).join('\n') || c.title
        : c.title;

    const media = [];
    if (c.data?.img) media.push({ url: c.data.img });

    if (ch === 'zalo') {
      return {
        type: 'normal',
        title: (c.title || 'Bài viết GDU').slice(0, 150),
        author: 'Đại học Gia Định',
        description: (text.split('\n')[0] || c.title || 'Thông tin từ GDU').slice(0, 300),
        cover: { cover_type: 'photo', photo_url: c.data?.img || 'https://giadinh.edu.vn/cover.jpg' },
        body: [{ type: 'text', content: text }],
        media,
      };
    }
    if (ch === 'yt') {
      return { title: (c.title || 'Video GDU').slice(0, 100), description: text, media };
    }
    if (ch === 'tt') {
      return { title: text, media };
    }
    if (ch === 'ig') {
      return { caption: text, media };
    }
    return { message: text, text, media };
  }

  async function syncLogs() {
    try {
      const logs = await api('/v1/posts/logs?org_id=gdu&limit=20');
      if (Array.isArray(logs)) {
        S.log = logs.map((l) => ({
          at: (l.created_at || S.now).slice(0, 16),
          t: `[${l.event_type}] ${l.message}`,
        }));
      }
    } catch (_) {}
  }

  async function syncAccounts() {
    try {
      const accs = await api('/v1/accounts?org_id=gdu');
      if (Array.isArray(accs) && accs.length) {
        const apiChs = new Set(accs.map((a) => a.platform));
        const keepNonSocial = (S.accs || []).filter((a) => !apiChs.has(a.ch));
        S.accs = [
          ...accs.map((a) => ({
            id: a.id,
            ch: a.platform,
            name: a.name,
            hd: a.handle,
            on: a.is_active && !a.refresh_needed,
            off: !a.is_active,
            def: a.is_default,
            _remote: true,
          })),
          ...keepNonSocial,
        ];
        if (typeof syncC === 'function') syncC();
      }
    } catch (_) {}
  }

  function addToolbarBadge() {
    if (document.getElementById('social-api-badge')) return;
    const bar = document.createElement('div');
    bar.id = 'social-api-badge';
    bar.style.cssText =
      'position:fixed;left:12px;bottom:12px;z-index:9999;background:#0F172A;color:#F8FAFC;padding:8px 12px;border-radius:10px;font:12px/1.4 system-ui,sans-serif;display:flex;align-items:center;gap:10px;box-shadow:0 6px 20px rgba(0,0,0,.25)';
    bar.innerHTML = `
      <span id="social-api-dot" style="width:8px;height:8px;border-radius:50%;background:${socialConnected ? '#22C55E' : '#EF4444'};display:inline-block"></span>
      <span>Social API (:8010)</span>
      <button id="btn-clear-mock" type="button" style="background:#2563EB;color:#fff;border:0;border-radius:6px;padding:4px 8px;cursor:pointer;font-size:11px;font-weight:600">Xóa data mẫu (Test trống)</button>
    `;
    document.body.appendChild(bar);
    document.getElementById('btn-clear-mock').onclick = () => {
      S.contents = [];
      S.posts = [];
      S.log = [];
      S.cms = [];
      S.casts = [];
      if (typeof save === 'function') save();
      if (typeof render === 'function') render();
      if (typeof toast === 'function') toast('Đã xóa sạch bài viết & lịch mẫu! Bạn có thể tạo bài mới và đăng thử ngay.');
    };
  }

  async function initSocialBridge() {
    try {
      await api('/health');
      socialConnected = true;
    } catch (_) {
      socialConnected = false;
    }

    addToolbarBadge();
    if (!socialConnected) return;

    await syncAccounts();
    await syncLogs();
    if (typeof render === 'function') render();

    // Hook A.now (Đăng ngay / Đăng lại -> gọi thật FastAPI + Prefect)
    const origNow = A.now;
    A.now = async function (d) {
      const p = post(d.id);
      if (!p) return origNow(d);
      const c = con(p.content);
      if (!c) return origNow(d);
      toast(`Đang gửi bài lên Social Service (${CH[p.ch]?.[1] || p.ch})...`);
      try {
        let remoteId = p._remoteId;
        if (!remoteId) {
          const created = await api('/v1/posts', {
            method: 'POST',
            body: JSON.stringify({
              org_id: 'gdu',
              campaign_id: p.camp || 'c1',
              content_id: p.content,
              platform: p.ch,
              post_type: c.type === 'video' ? 'video' : c.type === 'poster' ? 'photo' : p.ch === 'zalo' ? 'article' : 'feed',
              scheduled_at: new Date().toISOString(),
              campaign_active: true,
              content_approved: c.status === 'approved',
              payload: buildPayload(p, c),
            }),
          });
          remoteId = created.id;
          p._remoteId = remoteId;
        }
        const res = await api(`/v1/posts/${remoteId}/publish-now`, { method: 'POST' });
        if (res.status === 'PUBLISHED') {
          p.status = 'published';
          p.at = S.now;
          p._publicUrl = res.public_url;
          delete p.err;
          await syncLogs();
          if (typeof save === 'function') save();
          if (typeof render === 'function') render();
          if (U.dlg && U.dlg[0] === 'post') drawDlg();
          toast(`Đã đăng qua Prefect Flow! URL: ${res.public_url}`);
        } else {
          p.status = 'failed';
          p.err = res.error || 'Lỗi khi đăng bài';
          await syncLogs();
          if (typeof render === 'function') render();
          toast(p.err);
        }
      } catch (err) {
        p.status = 'failed';
        p.err = err.message;
        if (typeof render === 'function') render();
        toast('Lỗi Validator / API: ' + err.message);
      }
    };

    // Hook A.conn (Ngắt / Kết nối lại tài khoản thật trên DB)
    const origConn = A.conn;
    A.conn = async function (d) {
      const a = S.accs.find((x) => x.id === d.id);
      if (a && a._remote) {
        try {
          await api(`/v1/accounts/${a.id}/toggle`, { method: 'POST' });
          await syncAccounts();
          if (typeof render === 'function') render();
          toast(`Đã cập nhật trạng thái kết nối ${a.name} trên Social Service`);
          return;
        } catch (err) {
          toast('Lỗi cập nhật tài khoản: ' + err.message);
          return;
        }
      }
      return origConn(d);
    };
  }

  setTimeout(initSocialBridge, 300);
})();
