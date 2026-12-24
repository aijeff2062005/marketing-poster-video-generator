/* ===== Kết nối Backend API thật cho Poster & Video ===== */
const _uiIdx = location.pathname.indexOf('/ui');
const API_BASE = location.protocol === 'file:' ? 'http://localhost:8111' : (_uiIdx > 0 ? location.pathname.slice(0, _uiIdx) : '');
const apiUrl = p => `${API_BASE}${p}`;
window._dynamicVoices = null;
window._dynamicBgm = null;
fetch(apiUrl('/v1/projects/voices')).then(r => r.ok ? r.json() : null).then(d => {
  if (d && Array.isArray(d.voices) && d.voices.length) window._dynamicVoices = d.voices;
}).catch(() => {});
fetch(apiUrl('/v1/projects/bgm')).then(r => r.ok ? r.json() : null).then(d => {
  if (d && Array.isArray(d.tracks) && d.tracks.length) window._dynamicBgm = d.tracks;
}).catch(() => {});

async function pollJob(statusPath, onProgress, maxTries = 120, intervalMs = 2000) {
  for (let i = 0; i < maxTries; i++) {
    const res = await fetch(apiUrl(statusPath));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (onProgress) onProgress(data);
    const st = (data.status || '').toLowerCase();
    if (st === 'completed' || st === 'done' || st === 'succeeded') return data;
    if (st === 'failed' || st === 'error') throw new Error(data.error || 'Job thất bại trên máy chủ');
    await new Promise(r => setTimeout(r, intervalMs));
  }
  throw new Error('Hết thời gian chờ xử lý trên máy chủ');
}

function buildPosterPrompt(c) {
  const d = c.data || {};
  const lines = [
    d.title ? `Tiêu đề chính (giữ nguyên văn): ${d.title}` : '',
    d.sub ? `Dòng phụ (giữ nguyên văn): ${d.sub}` : '',
    d.info ? `Thông tin chi tiết (giữ nguyên số liệu): ${d.info}` : '',
    d.cta ? `Lời kêu gọi hành động: ${d.cta}` : '',
    'Phong cách poster giáo dục chuyên nghiệp của Đại học Gia Định (GDU), bố cục rõ ràng, dễ đọc.'
  ].filter(Boolean);
  return lines.join('\n');
}

function buildDefaultVideoPrompt(b) {
  return [
    `Tạo video marketing ${(TP[b.topic] || b.topic || 'tuyển sinh').toLowerCase()}`,
    b.prog ? `ngành ${PG[b.prog] || b.prog}` : '',
    `tại trường Đại học Gia Định (GDU)`,
    `dành cho ${AU[b.aud] || b.aud || 'học sinh lớp 12'}.`,
    `Giọng văn: ${TO[b.tone] || b.tone || 'Gần gũi'}.`,
    `Nhấn mạnh học thực chiến, giá trị khác biệt và cơ hội nghề nghiệp rõ ràng.`
  ].filter(Boolean).join(' ');
}

function buildVideoPrompt(b, f) {
  const base = (b.msg || '').trim() || buildDefaultVideoPrompt(b);
  const useFacts = b.vidUseFacts !== false;
  const factsStr = useFacts ? f.map(x => `${x.label}: ${x.value}`).join('; ') : '';
  return [
    base,
    factsStr ? `Số liệu chính xác bắt buộc dùng: ${factsStr}.` : ''
  ].filter(Boolean).join(' ');
}

/* Ghi đè modal AI để hiển thị trạng thái kết nối backend & tùy chọn nâng cao cho Video */
const _G_ai_orig = G.ai;
G.ai = () => {
  let html = _G_ai_orig();
  const t = U.st.cur?.type;
  if (t === 'poster' || t === 'video') {
    html = html.replace(
      'Bản mẫu soạn bằng khuôn có sẵn. Khi triển khai, bước này gọi mô hình AI qua máy chủ.',
      'Đã kết nối máy chủ AI backend (/v1/posters & /v1/projects/generate).'
    );
  }
  if (t === 'video') {
    const b = U.st.brief;
    if (!b.vidDur) b.vidDur = 45;
    if (!b.vidQuality) b.vidQuality = 'final';
    if (!b.vidTheme) b.vidTheme = 'auto';
    if (b.vidImages === undefined) b.vidImages = true;
    if (b.vidBgm === undefined) b.vidBgm = true;
    if (b.vidBgmTrack === undefined) b.vidBgmTrack = 'truyen_cam_hung_uplifting.mp3';
    if (b.vidUseFacts === undefined) b.vidUseFacts = true;
    if (!b.vidVoice) b.vidVoice = 'bschool-9s.wav';
    if (!(b.msg || '').trim()) {
      b.msg = buildDefaultVideoPrompt(b);
      html = _G_ai_orig().replace(
        'Bản mẫu soạn bằng khuôn có sẵn. Khi triển khai, bước này gọi mô hình AI qua máy chủ.',
        'Đã kết nối máy chủ AI backend (/v1/posters & /v1/projects/generate).'
      );
    }
    html = html.replace(
      'Nội dung <span style="color:#dc2626">*</span>',
      'Prompt / Yêu cầu nội dung video <span class="mute" style="font-weight:400">(đã tự điền sẵn từ Bước 2 — bạn có thể chỉnh sửa trực tiếp)</span>'
    );
    html = html.replace('Ý cần nhấn mạnh', 'Prompt / Yêu cầu nội dung video');
    html = html.replace('(không bắt buộc)', '(đã tự điền sẵn từ Bước 2 — bạn có thể chỉnh sửa trực tiếp)');

    const extraVideoOpts = `
      <div class="mts" style="border-top:1px solid var(--ln);padding-top:12px">
        <div class="row" style="gap:12px;flex-wrap:wrap">
          <div style="flex:1;min-width:140px">
            <label class="sm mute" style="display:block;margin-bottom:4px">Thời lượng mục tiêu</label>
            <select class="in" onchange="U.st.brief.vidDur=+this.value">
              <option value="30" ${+b.vidDur===30?'selected':''}>30 giây (Nhanh)</option>
              <option value="45" ${+b.vidDur===45?'selected':''}>45 giây (Khuyên dùng)</option>
              <option value="60" ${+b.vidDur===60?'selected':''}>60 giây (Chi tiết)</option>
            </select>
          </div>
          <div style="flex:1;min-width:140px">
            <label class="sm mute" style="display:block;margin-bottom:4px">Chất lượng xuất</label>
            <select class="in" onchange="U.st.brief.vidQuality=this.value">
              <option value="final" ${b.vidQuality==='final'?'selected':''}>Bản chính (1080p Full HD)</option>
              <option value="preview" ${b.vidQuality==='preview'?'selected':''}>Xem nhanh (720p)</option>
            </select>
          </div>
        </div>
        <div class="row mts" style="gap:12px;flex-wrap:wrap">
          <div style="flex:1;min-width:160px">
            <label class="sm mute" style="display:block;margin-bottom:4px">Giọng đọc MC</label>
            <select class="in" onchange="U.st.brief.vidVoice=this.value;const vp=document.getElementById('voice-preview-player');if(vp){vp.pause();vp.src=apiUrl('/v1/projects/voices/'+encodeURIComponent(this.value));}">
              <option value="bschool-9s.wav" ${b.vidVoice==='bschool-9s.wav'?'selected':''}>Bschool (Nữ trẻ năng động)</option>
              <option value="Hoai-Thu-qc-pond-forwp.wav" ${b.vidVoice==='Hoai-Thu-qc-pond-forwp.wav'?'selected':''}>Hoài Thu (Nữ quảng cáo)</option>
              <option value="male-corporate.wav" ${b.vidVoice==='male-corporate.wav'?'selected':''}>Nam doanh nghiệp (Trầm rõ)</option>
              <option value="voice-hong-phat.wav" ${b.vidVoice==='voice-hong-phat.wav'?'selected':''}>Hồng Phát (Nam thuyết minh)</option>
            </select>
            <audio id="voice-preview-player" controls preload="none" style="width:100%;height:32px;margin-top:6px" src="${esc(apiUrl('/v1/projects/voices/'+encodeURIComponent(b.vidVoice||'bschool-9s.wav')))}"></audio>
          </div>
          <div style="flex:1;min-width:160px">
            <label class="sm mute" style="display:block;margin-bottom:4px">Tông màu giao diện</label>
            <select class="in" onchange="U.st.brief.vidTheme=this.value">
              <option value="auto" ${b.vidTheme==='auto'?'selected':''}>Tự động theo ngành (Auto)</option>
              <option value="dark-pink" ${b.vidTheme==='dark-pink'?'selected':''}>Tối nổi bật</option>
              <option value="light-blue" ${b.vidTheme==='light-blue'?'selected':''}>Sáng năng động</option>
            </select>
          </div>
        </div>
        <div class="row mts" style="gap:12px;flex-wrap:wrap">
          <div style="flex:1;min-width:220px">
            <label class="sm mute" style="display:block;margin-bottom:4px">Nhạc nền (BGM — 100% không bản quyền)</label>
            <select class="in" onchange="U.st.brief.vidBgmTrack=this.value;U.st.brief.vidBgm=Boolean(this.value);const p=document.getElementById('bgm-preview-player');if(p){p.pause();if(this.value){p.src=apiUrl('/v1/projects/bgm/'+encodeURIComponent(this.value));p.style.display='block';}else{p.removeAttribute('src');p.style.display='none';}}">
              <option value="" ${!b.vidBgmTrack?'selected':''}>Không dùng nhạc nền</option>
              ${(window._dynamicBgm || [
                {id:'truyen_cam_hung_uplifting.mp3', label:'Truyền cảm hứng (Uplifting)'},
                {id:'vui_tuoi_happy.mp3', label:'Vui tươi / Tích cực (Happy)'},
                {id:'pop_hien_dai.mp3', label:'Pop hiện đại (TikTok/Reels)'},
                {id:'acoustic_am_ap.mp3', label:'Acoustic ấm áp (Tư vấn gần gũi)'},
                {id:'ambient_cong_nghe.mp3', label:'Ambient công nghệ / Chuyên nghiệp'}
              ]).map(tr => `<option value="${esc(tr.id)}" ${b.vidBgmTrack===tr.id?'selected':''}>${esc(tr.label)}</option>`).join('')}
            </select>
            <audio id="bgm-preview-player" controls preload="none" style="width:100%;height:32px;margin-top:6px;display:${b.vidBgmTrack?'block':'none'}" ${b.vidBgmTrack?`src="${esc(apiUrl('/v1/projects/bgm/'+encodeURIComponent(b.vidBgmTrack)))}"`:''}></audio>
          </div>
          <div style="flex:1;min-width:160px;display:flex;flex-direction:column;justify-content:flex-end;gap:6px">
            <label class="row" style="gap:6px;cursor:pointer;font-size:13px">
              <input type="checkbox" ${b.vidImages?'checked':''} onchange="U.st.brief.vidImages=this.checked"> Xen kẽ ảnh minh họa AI
            </label>
            <label class="row" style="gap:6px;cursor:pointer;font-size:13px">
              <input type="checkbox" ${b.vidUseFacts?'checked':''} onchange="U.st.brief.vidUseFacts=this.checked"> Đưa số liệu (chỉ tiêu, học phí) vào video
            </label>
          </div>
        </div>
      </div>`;
    html = html.replace('Đã kết nối máy chủ AI backend', extraVideoOpts + '<div class="mts">Đã kết nối máy chủ AI backend');
    html = html.replace('(/v1/posters & /v1/projects/generate).', '(/v1/posters & /v1/projects/generate).</div>');
  }
  return html;
};

/* Ghi đè nút "Tạo nội dung" trong modal AI cho Poster & Video */
let _aiProgTimer = null;
function startAiVideoProgress() {
  stopAiVideoProgress();
  const t0 = Date.now();
  const paint = () => {
    const sec = Math.floor((Date.now() - t0) / 1000);
    let pct = 8, stage = 'Đang phân tích prompt & viết kịch bản Marketing...';
    if (sec < 12) {
      pct = Math.min(30, 8 + Math.round((sec / 12) * 22));
      stage = '1/3 • Đang phân tích prompt & viết kịch bản Marketing...';
    } else if (sec < 32) {
      pct = Math.min(65, 30 + Math.round(((sec - 12) / 20) * 35));
      stage = '2/3 • Đang thiết kế giao diện & hoạt ảnh từng cảnh...';
    } else {
      pct = Math.min(95, 65 + Math.round(((sec - 32) / 25) * 30));
      stage = '3/3 • Đang tổng hợp giọng đọc MC nghe thử...';
    }
    let box = $('#ai-video-progress');
    if (!box) {
      const targetLine = Array.from(document.querySelectorAll('div,p,li,span')).find(
        el => el.children.length === 0 && (el.textContent || '').includes('Đọc yêu cầu và chân dung người đọc')
      );
      const host = targetLine?.parentElement || document.querySelector('main');
      if (!host) return;
      box = document.createElement('div');
      box.id = 'ai-video-progress';
      box.style.cssText = 'max-width:460px;width:100%;margin:0 auto 20px;text-align:left;padding:14px 16px;border:1px solid var(--ln);border-radius:12px;background:#fff';
      if (targetLine && host.contains(targetLine)) host.insertBefore(box, targetLine);
      else host.prepend(box);
    }
    box.innerHTML =
      `<div class="row" style="justify-content:space-between;font-size:13px;font-weight:600;margin-bottom:8px">` +
        `<span>${stage}</span><span>${pct}%</span>` +
      `</div>` +
      `<div style="height:8px;border-radius:999px;background:#e2e8f0;overflow:hidden">` +
        `<div style="height:100%;width:${pct}%;background:#2563eb;border-radius:999px;transition:width .4s ease"></div>` +
      `</div>` +
      `<div class="sm mute" style="margin-top:8px">Đã chạy: <b>${sec}s</b> • Dự kiến ~35–50 giây</div>`;
  };
  paint();
  _aiProgTimer = setInterval(paint, 500);
}
function stopAiVideoProgress() {
  if (_aiProgTimer) { clearInterval(_aiProgTimer); _aiProgTimer = null; }
  const box = $('#ai-video-progress');
  if (box) box.remove();
}

const _A_airun_orig = A.airun;
A.airun = async function() {
  const s = U.st, c = s.cur;
  if (!c || (c.type !== 'poster' && c.type !== 'video')) {
    return _A_airun_orig.call(this);
  }
  s.undo = hasTx(c) ? { data: JSON.parse(JSON.stringify(c.data)), mode: c.mode, id: c } : null;
  close();
  s.busy = 1;
  s.play = false;
  clearTimeout(vt);
  render();
  if (c.type === 'video') startAiVideoProgress();

  const b = { ...s.brief };
  const f = (typeof ensureCustomFacts === 'function' ? ensureCustomFacts(b) : factsFor(b)).filter(x => (x.label || '').trim() && (x.value || '').trim());

  try {
    if (c.type === 'poster') {
      const res = await fetch(apiUrl('/v1/posters/generate-copy'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: TP[b.topic] || b.topic,
          major: b.prog ? (PG[b.prog] || b.prog) : '',
          audience: AU[b.aud] || b.aud,
          tone: TO[b.tone] || b.tone,
          highlights: b.msg || '',
          facts: f.map(x => ({ label: x.label, value: x.value }))
        })
      });
      if (!res.ok) throw new Error(await res.text());
      const out = await res.json();
      c.data.title = out.title || c.data.title;
      c.data.sub = out.subtitle || c.data.sub;
      c.data.info = out.info || c.data.info;
      c.data.cta = out.cta || c.data.cta;
      c.mode = 'ai';
      c.brief = b;
      stopAiVideoProgress();
      s.busy = -1;
      touch();
      render();
      toast('Đã tạo nội dung poster bằng AI từ máy chủ');
    } else if (c.type === 'video') {
      const vidOpts = {
        theme: b.vidTheme || 'auto',
        target_duration_sec: +(b.vidDur || 45),
        allow_image_scenes: b.vidImages !== false,
        creative_mode: 'dynamic_html',
        quality: b.vidQuality || 'final',
        aspect_ratio: c.data.ratio === '16:9' ? '16:9' : '9:16',
        voice: b.vidVoice || 'bschool-9s.wav',
        enable_bgm: Boolean(b.vidBgmTrack),
        bgm_name: b.vidBgmTrack || null,
      };
      const res = await fetch(apiUrl('/v1/projects/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: buildVideoPrompt(b, f),
          ...vidOpts,
          render_video: false,
          generate_audio: true,
        })
      });
      if (!res.ok) throw new Error(await res.text());
      const out = await res.json();
      const sb = out.storyboard;
      if (sb && Array.isArray(sb.scenes) && sb.scenes.length) {
        c.data.scenes = sb.scenes.map(sc => ({
          d: Math.max(2, Math.round(sc.actual_sec || sc.estimated_sec || 5)),
          tx: sc.title || '',
          vo: sc.narration || '',
          sh: sc.image_prompt || sc.layout_type || 'Infographic động'
        }));
        c.data._storyboard = sb;
        c.data._vidOpts = vidOpts;
        c.data._audioUrl = out.audio_url ? apiUrl(out.audio_url + '?t=' + Date.now()) : '';
        c.data._audioSnapshot = JSON.stringify(c.data.scenes.map(x => (x.vo || '').trim()));
        delete c.data._videoUrl;
      }
      c.mode = 'ai';
      c.brief = b;
      s.sc = 0;
      stopAiVideoProgress();
      s.busy = -1;
      touch();
      render();
      toast('Đã tạo kịch bản & giọng đọc nghe thử! Kiểm tra xong hãy bấm Chốt & Xuất Video.');
    }
  } catch (err) {
    console.warn('Backend AI fallback:', err);
    s.busy = -1;
    gen(c.mode === 'ai' ? s.v + 1 : 0);
    toast('Không gọi được máy chủ AI (' + (err.message || 'lỗi mạng') + '), đang dùng bản mẫu cục bộ.');
  }
};

/* Thêm nút Render AI thật cho Poster (Gemini) và Video (MP4) */
A.genAiPoster = async function() {
  const c = U.st.cur;
  if (!c || c.type !== 'poster') return;
  const d = c.data;
  const ratio = ['1:1', '4:5', '9:16', '16:9'].includes(d.size) ? d.size : '4:5';
  const prompt = buildPosterPrompt(c);
  if (!prompt.trim()) return toast('Nhập tiêu đề hoặc nội dung poster trước khi tạo ảnh AI.');
  d._aiBusy = 'Đang gửi yêu cầu tạo ảnh Gemini AI...';
  outDraw();
  try {
    const fd = new FormData();
    fd.append('mode', 'ai');
    fd.append('prompt', prompt);
    fd.append('aspect_ratio', ratio);
    fd.append('image_size', '2K');
    const res = await fetch(apiUrl('/v1/posters'), { method: 'POST', body: fd });
    if (!res.ok) throw new Error(await res.text());
    const job = await res.json();
    const posterId = job.id || job.poster_id;
    d._aiBusy = `Đang vẽ poster AI (ID: ${posterId})...`;
    outDraw();
    await pollJob(`/v1/posters/${posterId}`, st => {
      d._aiBusy = `Trạng thái poster AI: ${st.status || 'processing'}...`;
      const el = $('#ai-status-msg');
      if (el) el.textContent = d._aiBusy;
    });
    d.img = apiUrl(`/v1/posters/${posterId}/image?t=${Date.now()}`);
    d.ai = true;
    delete d._aiBusy;
    touch();
    outDraw();
    toast('Đã tạo ảnh poster bằng Gemini AI thành công!');
  } catch (err) {
    delete d._aiBusy;
    outDraw();
    toast('Lỗi tạo ảnh poster AI: ' + (err.message || err));
  }
};

function syncStoryboardFromScenes(d) {
  if (!d._storyboard || !Array.isArray(d._storyboard.scenes)) return null;
  const sb = JSON.parse(JSON.stringify(d._storyboard));
  sb.scenes = d.scenes.map((sc, idx) => {
    const orig = sb.scenes[idx] || sb.scenes[sb.scenes.length - 1] || {};
    return {
      ...orig,
      scene_id: idx + 1,
      title: sc.tx || orig.title || `Cảnh ${idx + 1}`,
      narration: sc.vo || orig.narration || '',
      estimated_sec: Math.max(2, +sc.d || orig.estimated_sec || 5),
    };
  });
  return sb;
}

A.regenAiAudio = async function() {
  const c = U.st.cur;
  if (!c || c.type !== 'video') return;
  const d = c.data;
  const sb = syncStoryboardFromScenes(d);
  if (!sb) return toast('Chưa có kịch bản AI để tạo lại giọng đọc.');
  const opts = d._vidOpts || {};
  d._audioBusy = 'Đang tạo lại giọng đọc cho phần đã sửa...';
  outDraw();
  try {
    const res = await fetch(apiUrl('/v1/projects/preview-audio'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyboard: sb,
        voice: opts.voice || 'bschool-9s.wav',
        enable_bgm: false,
      })
    });
    if (!res.ok) throw new Error(await res.text());
    const out = await res.json();
    d._storyboard = out.storyboard;
    if (out.storyboard && Array.isArray(out.storyboard.scenes)) {
      out.storyboard.scenes.forEach((sc, i) => {
        if (d.scenes[i] && sc.actual_sec) d.scenes[i].d = Math.max(2, Math.round(sc.actual_sec));
      });
    }
    d._audioUrl = apiUrl(out.audio_url + '?t=' + Date.now());
    d._audioSnapshot = JSON.stringify(d.scenes.map(x => (x.vo || '').trim()));
    delete d._audioBusy;
    touch();
    outDraw();
    toast(`Đã cập nhật giọng đọc (${out.tts_sec}s, giữ cache ${out.cache_hits} cảnh)!`);
  } catch (err) {
    delete d._audioBusy;
    outDraw();
    toast('Lỗi tạo lại giọng đọc: ' + (err.message || err));
  }
};

let _vidProgTimer = null;
function startRenderVideoProgress(d, jobId) {
  stopRenderVideoProgress();
  const t0 = Date.now();
  const isPreview = (d._vidOpts?.quality || 'final') === 'preview';
  const estTotal = isPreview ? 120 : 210;
  const paint = () => {
    const sec = Math.floor((Date.now() - t0) / 1000);
    const pct = Math.min(95, 5 + Math.round((sec / estTotal) * 90));
    let stage = '1/3 • Đang chuẩn bị giọng đọc & khởi tạo worker...';
    if (sec >= 15 && sec < estTotal - 25) stage = '2/3 • Đang render các cảnh hoạt ảnh HTML & ảnh AI...';
    else if (sec >= estTotal - 25) stage = '3/3 • Đang ghép video MP4 & lồng nhạc nền...';
    const mm = Math.floor(sec / 60), ss = sec % 60;
    const elapsedStr = mm > 0 ? `${mm}p ${String(ss).padStart(2, '0')}s` : `${ss}s`;
    const box = $('#vid-render-progress');
    if (!box) return;
    box.innerHTML =
      `<div class="row" style="justify-content:space-between;font-size:13px;font-weight:600;margin-bottom:8px">` +
        `<span>${stage}</span><span>${pct}%</span>` +
      `</div>` +
      `<div style="height:8px;border-radius:999px;background:#e2e8f0;overflow:hidden">` +
        `<div style="height:100%;width:${pct}%;background:#2563eb;border-radius:999px;transition:width .4s ease"></div>` +
      `</div>` +
      `<div class="sm mute" style="margin-top:8px">Job: <b>${jobId || '...'}</b> • Đã chạy: <b>${elapsedStr}</b> • Dự kiến ~${isPreview ? '2 phút (720p)' : '3–4 phút (1080p)'}</div>`;
  };
  paint();
  _vidProgTimer = setInterval(paint, 500);
}
function stopRenderVideoProgress() {
  if (_vidProgTimer) { clearInterval(_vidProgTimer); _vidProgTimer = null; }
}

A.renderAiVideo = async function() {
  const c = U.st.cur;
  if (!c || c.type !== 'video') return;
  const d = c.data;
  const opts = d._vidOpts || {};
  const sb = syncStoryboardFromScenes(d);
  d._vidBusy = 'Đang gửi job render video MP4 lên máy chủ...';
  outDraw();
  try {
    let res;
    if (sb) {
      res = await fetch(apiUrl('/v1/projects/render-storyboard'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storyboard: sb,
          quality: opts.quality || 'final',
          voice: opts.voice || 'bschool-9s.wav',
          enable_bgm: opts.enable_bgm !== false,
          bgm_name: opts.bgm_name || null,
        })
      });
    } else {
      const prompt = d.scenes.map((x, i) => `Cảnh ${i + 1}: ${x.tx}. Lời đọc: ${x.vo}`).join('\n');
      res = await fetch(apiUrl('/v1/projects/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          theme: opts.theme || 'auto',
          target_duration_sec: Math.max(15, d.scenes.reduce((a, x) => a + (+x.d || 4), 0)),
          allow_image_scenes: opts.allow_image_scenes !== false,
          creative_mode: 'dynamic_html',
          quality: opts.quality || 'final',
          voice: opts.voice || 'bschool-9s.wav',
          enable_bgm: opts.enable_bgm !== false,
          render_video: true
        })
      });
    }
    if (!res.ok) throw new Error(await res.text());
    const job = await res.json();
    const jobId = job.job_id;
    d._vidBusy = `Đang render video (Job: ${jobId})...`;
    outDraw();
    startRenderVideoProgress(d, jobId);
    await pollJob(job.status_url || `/v1/projects/generated/${jobId}`, st => {
      d._vidBusy = `Render video (${jobId}): ${st.status || 'processing'}${st.stage ? ' - ' + st.stage : ''}...`;
    }, 180, 3000);
    stopRenderVideoProgress();
    d._videoUrl = apiUrl(job.video_url || `/v1/projects/generated/${jobId}/video`);
    d.ai = true;
    delete d._vidBusy;
    touch();
    outDraw();
    toast('Đã render video MP4 thành công!');
  } catch (err) {
    stopRenderVideoProgress();
    delete d._vidBusy;
    outDraw();
    toast('Lỗi render video: ' + (err.message || err));
  }
};

/* Chèn nút gọi Backend thật vào khung Preview của Poster & Video */
const _pv_orig = pv;
pv = function() {
  _pv_orig();
  const c = U.st.cur, e = $('#pv');
  if (!c || !e) return;
  const d = c.data;
  if (c.type === 'poster') {
    const bar = document.createElement('div');
    bar.className = 'row mts';
    bar.innerHTML = `<button class="btn p" data-a="genAiPoster" ${d._aiBusy ? 'disabled' : ''}>${ico('sparkles')}${d._aiBusy ? 'Đang tạo ảnh AI...' : 'Tạo ảnh Poster bằng Gemini AI'}</button>` +
      (d._aiBusy ? `<span id="ai-status-msg" class="sm mute">${esc(d._aiBusy)}</span>` : '');
    e.appendChild(bar);
  }
  if (c.type === 'video') {
    const hasAiDraft = Boolean(d._storyboard || d._audioUrl);
    if (hasAiDraft) {
      const curVoSnap = JSON.stringify((d.scenes || []).map(x => (x.vo || '').trim()));
      const voChanged = Boolean(d._audioSnapshot && curVoSnap !== d._audioSnapshot);

      const audioBox = document.createElement('div');
      audioBox.className = 'mts';
      audioBox.style.cssText = 'padding:12px;border:1px solid var(--ln);border-radius:12px;background:#f8fafc';
      audioBox.innerHTML =
        `<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px">` +
          `<strong style="font-size:13px">Giọng đọc nghe thử (trước khi xuất video)</strong>` +
          `<button class="btn sm" data-a="regenAiAudio" ${d._audioBusy ? 'disabled' : ''}>${d._audioBusy ? 'Đang tạo lại giọng...' : 'Tạo lại giọng đọc'}</button>` +
        `</div>` +
        (voChanged ? `<div class="sm" style="margin-bottom:8px;padding:8px 10px;border-radius:8px;background:#fef3c7;color:#92400e">Lời đọc đã thay đổi so với bản audio hiện tại — bấm <b>Tạo lại giọng đọc</b> (~4s) để cập nhật trước khi xuất video.</div>` : '') +
        (d._audioUrl ? `<audio id="ai-preview-audio" controls style="width:100%" src="${esc(d._audioUrl)}"></audio>` : `<div class="sm mute">Chưa có file giọng đọc nghe thử.</div>`);
      e.appendChild(audioBox);
      const audioEl = audioBox.querySelector('#ai-preview-audio');
      if (audioEl && Array.isArray(d.scenes) && d.scenes.length) {
        audioEl.addEventListener('timeupdate', () => {
          const t = audioEl.currentTime || 0;
          let acc = 0, targetIdx = d.scenes.length - 1;
          for (let i = 0; i < d.scenes.length; i++) {
            const dur = Math.max(1, +(d._storyboard?.scenes?.[i]?.actual_sec || d.scenes[i].d || 5));
            acc += dur;
            if (t < acc) { targetIdx = i; break; }
          }
          if (U.st.sc !== targetIdx) {
            U.st.sc = targetIdx;
            const sc = d.scenes[targetIdx];
            const cardTitle = e.querySelector('h1,h2,h3,.pv-t,strong');
            const statusSpan = Array.from(e.querySelectorAll('span,div')).find(
              el => el.children.length === 0 && /^Cảnh \d+ trên \d+/.test((el.textContent || '').trim())
            );
            if (statusSpan) statusSpan.textContent = `Cảnh ${targetIdx + 1} trên ${d.scenes.length}. Đang phát giọng đọc cảnh ${targetIdx + 1}.`;
            if (sc) {
              const boxText = e.querySelector('.vid, .vprev, [style*="aspect-ratio"]');
              if (boxText) {
                const lines = boxText.querySelectorAll('div,p,h1,h2,h3');
                if (lines.length >= 2) {
                  lines[lines.length - 2].textContent = sc.tx || '';
                  lines[lines.length - 1].textContent = sc.vo || '';
                }
              }
            }
          }
        });
      }

      const bar = document.createElement('div');
      bar.className = 'row mts';
      bar.innerHTML = `<button class="btn p" data-a="renderAiVideo" ${d._vidBusy || d._audioBusy ? 'disabled' : ''}>${ico('sparkles')}${d._vidBusy ? 'Đang xuất video MP4...' : 'Chốt kịch bản & Xuất Video MP4'}</button>` +
        (d._videoUrl ? `<a class="btn" href="${esc(d._videoUrl)}" download="video-gdu.mp4">Tải MP4</a>` : '');
      e.appendChild(bar);
      if (d._vidBusy) {
        const pbox = document.createElement('div');
        pbox.id = 'vid-render-progress';
        pbox.className = 'mts';
        pbox.style.cssText = 'padding:12px 14px;border:1px solid var(--ln);border-radius:12px;background:#fff';
        e.appendChild(pbox);
      }
    }
    if (d._videoUrl) {
      const vw = document.createElement('div');
      vw.className = 'mts';
      vw.innerHTML = `<video controls playsinline style="width:100%;max-height:480px;border-radius:12px;background:#000" src="${esc(d._videoUrl)}"></video>`;
      e.appendChild(vw);
    }
  }
};

render();document.fonts?.ready.then(()=>render());

