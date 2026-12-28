"""Interactive 60fps HTML + Audio Lecture Player builder (E-Learning only)."""

from __future__ import annotations

import html
import json
import re
from pathlib import Path
from typing import Any


def sanitize_gsap_cdn_urls(raw_html: str) -> str:
    """Normalize any GSAP / SplitText / DrawSVGPlugin / MotionPathPlugin CDN URL to free jsDelivr 3.13.0."""
    if not raw_html:
        return raw_html
    raw_html = re.sub(r"gsap@3\.\d+\.\d+", "gsap@3.13.0", raw_html)
    replacements = {
        r"https?://[^\"'\s>]+/gsap(?:\.min)?\.js": "https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js",
        r"https?://[^\"'\s>]+/SplitText(?:\.min)?\.js": "https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/SplitText.min.js",
        r"https?://[^\"'\s>]+/DrawSVGPlugin(?:\.min)?\.js": "https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/DrawSVGPlugin.min.js",
        r"https?://[^\"'\s>]+/MotionPathPlugin(?:\.min)?\.js": "https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/MotionPathPlugin.min.js",
    }
    for pattern, target in replacements.items():
        raw_html = re.sub(pattern, target, raw_html, flags=re.IGNORECASE)
    # Fix invalid SVG attribute transform="origin: ..." that crashes GSAP (reading 'matrix' of null)
    raw_html = re.sub(r'\s+transform=["\'][^"\']*origin:[^"\']*["\']', "", raw_html, flags=re.IGNORECASE)
    # Fix legacy auto-fit script extra closing brace if present in previously generated scenes
    raw_html = raw_html.replace("r.style.transform='scale('+s.toFixed(4)+')';}}})();</script>", "r.style.transform='scale('+s.toFixed(4)+')';}})();</script>")
    return raw_html


def collect_lecture_playlist(job_dir: Path, job_id: str) -> dict[str, Any]:
    """Build a unified playlist from either a single-slide or multi-section lecture job."""
    sections_dirs = sorted(
        p for p in job_dir.iterdir() if p.is_dir() and p.name.startswith("section_") and (p / "storyboard.json").is_file()
    )

    items: list[dict[str, Any]] = []
    lecture_title = f"Bài giảng {job_id}"
    aspect_ratio = "16:9"

    if sections_dirs:
        for sec_idx, sec_dir in enumerate(sections_dirs, start=1):
            sb = json.loads((sec_dir / "storyboard.json").read_text(encoding="utf-8"))
            if sec_idx == 1 and sb.get("title"):
                lecture_title = sb["title"]
            aspect_ratio = sb.get("aspect_ratio") or aspect_ratio
            sec_title = sb.get("title") or f"Phần {sec_idx}"
            for sc in sb.get("scenes") or []:
                sid = int(sc["scene_id"])
                dur = float(sc.get("actual_sec") or sc.get("estimated_sec") or 6.0)
                items.append(
                    {
                        "section_idx": sec_idx,
                        "section_title": sec_title,
                        "scene_id": sid,
                        "title": sc.get("title") or f"Cảnh {sid}",
                        "narration": sc.get("narration") or "",
                        "duration": round(dur, 2),
                        "kind": sc.get("kind") or "infographic",
                        "html_url": f"/v1/lectures/{job_id}/scenes/{sec_idx}/{sid}/html",
                        "audio_url": f"/v1/lectures/{job_id}/scenes/{sec_idx}/{sid}/audio",
                    }
                )
    elif (job_dir / "storyboard.json").is_file():
        sb = json.loads((job_dir / "storyboard.json").read_text(encoding="utf-8"))
        lecture_title = sb.get("title") or lecture_title
        aspect_ratio = sb.get("aspect_ratio") or aspect_ratio
        for sc in sb.get("scenes") or []:
            sid = int(sc["scene_id"])
            dur = float(sc.get("actual_sec") or sc.get("estimated_sec") or 6.0)
            items.append(
                {
                    "section_idx": 0,
                    "section_title": lecture_title,
                    "scene_id": sid,
                    "title": sc.get("title") or f"Cảnh {sid}",
                    "narration": sc.get("narration") or "",
                    "duration": round(dur, 2),
                    "kind": sc.get("kind") or "infographic",
                    "html_url": f"/v1/lectures/{job_id}/scenes/0/{sid}/html",
                    "audio_url": f"/v1/lectures/{job_id}/scenes/0/{sid}/audio",
                }
            )

    total_duration = round(sum(it["duration"] for it in items), 2)
    return {
        "job_id": job_id,
        "title": lecture_title,
        "aspect_ratio": aspect_ratio,
        "total_duration": total_duration,
        "items": items,
    }


def resolve_scene_dir(job_dir: Path, section_idx: int) -> Path:
    if section_idx <= 0:
        return job_dir
    return job_dir / f"section_{section_idx:02d}"


def build_image_motion_scene_html(
    *,
    image_url: str,
    title: str,
    duration_sec: float,
    motion_type: str = "zoom_in",
    width: int = 1920,
    height: int = 1080,
) -> str:
    """Wrap an AI-generated illustration image in a smooth 60fps GSAP Ken Burns HTML scene."""
    safe_title = html.escape(title or "")
    from_scale, to_scale = (1.0, 1.09) if motion_type != "zoom_out" else (1.09, 1.0)
    return f"""<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@600;700;800&display=swap" rel="stylesheet" />
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js"></script>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{ width: {width}px; height: {height}px; overflow: hidden; background: #0B1324; font-family: 'Be Vietnam Pro', sans-serif; }}
    #root {{ width: {width}px; height: {height}px; position: relative; overflow: hidden; }}
    #bg {{ width: 100%; height: 100%; object-fit: cover; transform-origin: center center; }}
    .scrim {{ position: absolute; inset: 0; background: linear-gradient(180deg, rgba(11,19,36,0.12) 0%, rgba(11,19,36,0.72) 100%); }}
    .caption {{ position: absolute; left: 72px; right: 72px; bottom: 72px; color: #FFFFFF; }}
    .caption h1 {{ font-size: 56px; font-weight: 800; line-height: 1.25; text-shadow: 0 6px 24px rgba(0,0,0,0.45); }}
    .bar {{ position: absolute; left: 0; bottom: 0; height: 5px; width: 0%; background: #D4A017; }}
  </style>
</head>
<body>
  <div id="root" data-composition-id="scene" data-width="{width}" data-height="{height}" data-start="0" data-duration="{duration_sec:.2f}">
    <img id="bg" src="{image_url}" alt="{safe_title}" />
    <div class="scrim"></div>
    <div class="caption"><h1 id="cap">{safe_title}</h1></div>
    <div class="bar" id="bar"></div>
  </div>
  <script>
    const tl = gsap.timeline();
    tl.fromTo("#bg", {{ scale: {from_scale} }}, {{ scale: {to_scale}, duration: {duration_sec:.2f}, ease: "none" }}, 0);
    tl.from("#cap", {{ y: 36, opacity: 0, duration: 0.7, ease: "power3.out" }}, 0.15);
    tl.to("#bar", {{ width: "100%", duration: {duration_sec:.2f}, ease: "none" }}, 0);
    window.__timelines = [tl];
  </script>
</body>
</html>"""


def render_lecture_player_html(playlist: dict[str, Any]) -> str:
    """Render the self-contained 60fps interactive HTML + Audio Lecture Player."""
    title_escaped = html.escape(playlist.get("title") or "E-Learning Lecture Player")
    is_landscape = (playlist.get("aspect_ratio") or "16:9") == "16:9"
    stage_w, stage_h = (1920, 1080) if is_landscape else (1080, 1920)
    playlist_json = json.dumps(playlist, ensure_ascii=False).replace("</", "<\\/")

    return f"""<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{title_escaped} — GDU Interactive Lecture Player</title>
  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {{
      --bg: #0B1120; --panel: #111827; --border: #1F2937;
      --text: #F8FAFC; --muted: #94A3B8; --accent: #D4A017; --navy: #0F2B5C;
    }}
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      background: var(--bg); color: var(--text);
      font-family: 'Be Vietnam Pro', system-ui, sans-serif;
      height: 100vh; display: flex; flex-direction: column; overflow: hidden;
    }}
    header {{
      height: 52px; padding: 0 20px; background: var(--panel);
      border-bottom: 1px solid var(--border);
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
    }}
    .brand {{ display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 14px; }}
    .pill {{
      font-size: 11px; font-weight: 600; padding: 3px 9px; border-radius: 999px;
      background: rgba(212,160,23,0.16); color: var(--accent); border: 1px solid rgba(212,160,23,0.35);
    }}
    .main {{ flex: 1; display: flex; min-height: 0; }}
    .stage-wrap {{
      flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 16px; position: relative; min-width: 0;
    }}
    .viewport {{
      position: relative; background: #000; border-radius: 12px; overflow: hidden;
      box-shadow: 0 20px 60px rgba(0,0,0,0.55); border: 1px solid var(--border);
    }}
    #sceneFrame {{
      width: {stage_w}px; height: {stage_h}px; border: 0; display: block;
      transform-origin: top left; background: #0B1120;
    }}
    .subtitle-bar {{
      margin-top: 10px; max-width: 960px; width: 100%;
      background: rgba(17,24,39,0.85); border: 1px solid var(--border);
      border-radius: 10px; padding: 10px 16px; font-size: 14px; line-height: 1.45;
      color: #E2E8F0; text-align: center; min-height: 44px;
    }}
    .sidebar {{
      width: 310px; background: var(--panel); border-left: 1px solid var(--border);
      display: flex; flex-direction: column; overflow: hidden; transition: width 0.2s;
    }}
    .sidebar.hidden {{ width: 0; border-left: 0; }}
    .sidebar-head {{
      padding: 12px 16px; font-size: 12px; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--muted); border-bottom: 1px solid var(--border);
    }}
    .scene-list {{ flex: 1; overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 6px; }}
    .scene-item {{
      padding: 10px 12px; border-radius: 8px; cursor: pointer; border: 1px solid transparent;
      background: rgba(255,255,255,0.02); transition: 0.15s;
    }}
    .scene-item:hover {{ background: rgba(255,255,255,0.06); }}
    .scene-item.active {{
      background: rgba(212,160,23,0.12); border-color: rgba(212,160,23,0.45);
    }}
    .scene-item .meta {{ font-size: 11px; color: var(--muted); display: flex; justify-content: space-between; }}
    .scene-item .stitle {{ font-size: 13px; font-weight: 600; margin-top: 3px; color: var(--text); }}
    .controls {{
      height: 68px; padding: 0 20px; background: var(--panel);
      border-top: 1px solid var(--border); display: flex; align-items: center; gap: 14px;
    }}
    button {{
      background: #1E293B; color: var(--text); border: 1px solid #334155;
      border-radius: 8px; padding: 8px 13px; font-family: inherit; font-size: 13px;
      font-weight: 600; cursor: pointer; transition: 0.15s;
    }}
    button:hover {{ background: #334155; }}
    button.primary {{ background: var(--accent); color: #0B1120; border-color: var(--accent); }}
    button.primary:hover {{ filter: brightness(1.08); }}
    .scrubber {{ flex: 1; display: flex; align-items: center; gap: 10px; }}
    input[type="range"] {{ flex: 1; accent-color: var(--accent); cursor: pointer; }}
    .time {{ font-size: 12px; font-variant-numeric: tabular-nums; color: var(--muted); min-width: 92px; text-align: center; }}
    select {{
      background: #1E293B; color: var(--text); border: 1px solid #334155;
      border-radius: 8px; padding: 7px 10px; font-family: inherit; font-size: 13px;
    }}
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <span class="pill">60FPS LIVE HTML+AUDIO</span>
      <span id="lectureTitle">{title_escaped}</span>
    </div>
    <div style="display:flex;gap:8px;align-items:center;">
      <button id="toggleSubs">Phụ đề: Bật</button>
      <button id="toggleSidebar">Mục lục</button>
      <button id="fullscreenBtn">Toàn màn hình</button>
    </div>
  </header>

  <div class="main">
    <div class="stage-wrap" id="stageWrap">
      <div class="viewport" id="viewport">
        <iframe id="sceneFrame" sandbox="allow-scripts allow-same-origin"></iframe>
      </div>
      <div class="subtitle-bar" id="subtitleBar">Nhấn <strong>Phát (Play)</strong> để bắt đầu bài giảng tương tác 60fps.</div>
    </div>
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-head">Danh sách cảnh bài giảng</div>
      <div class="scene-list" id="sceneList"></div>
    </aside>
  </div>

  <div class="controls">
    <button id="prevBtn">⏮</button>
    <button id="playBtn" class="primary">▶ Phát</button>
    <button id="nextBtn">⏭</button>
    <div class="scrubber">
      <input type="range" id="seekBar" min="0" max="100" step="0.05" value="0" />
      <span class="time" id="timeLabel">00:00 / 00:00</span>
    </div>
    <select id="speedSelect" title="Tốc độ giảng">
      <option value="0.75">0.75x</option>
      <option value="1" selected>1.0x</option>
      <option value="1.25">1.25x</option>
      <option value="1.5">1.5x</option>
    </select>
  </div>

  <audio id="audio" preload="auto"></audio>

  <script>
    const PLAYLIST = {playlist_json};
    const STAGE_W = {stage_w}, STAGE_H = {stage_h};
    const items = PLAYLIST.items || [];
    const frame = document.getElementById('sceneFrame');
    const viewport = document.getElementById('viewport');
    const stageWrap = document.getElementById('stageWrap');
    const audio = document.getElementById('audio');
    const playBtn = document.getElementById('playBtn');
    const seekBar = document.getElementById('seekBar');
    const timeLabel = document.getElementById('timeLabel');
    const subtitleBar = document.getElementById('subtitleBar');
    const sceneList = document.getElementById('sceneList');
    const speedSelect = document.getElementById('speedSelect');

    let curIdx = 0;
    let isPlaying = false;
    let showSubs = true;
    let rafId = null;

    function fmt(sec) {{
      sec = Math.max(0, Math.floor(sec || 0));
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      return `${{m}}:${{s}}`;
    }}

    function fitStage() {{
      const padW = 32, padH = showSubs ? 90 : 36;
      const availW = Math.max(320, stageWrap.clientWidth - padW);
      const availH = Math.max(200, stageWrap.clientHeight - padH);
      const scale = Math.min(availW / STAGE_W, availH / STAGE_H);
      viewport.style.width = Math.round(STAGE_W * scale) + 'px';
      viewport.style.height = Math.round(STAGE_H * scale) + 'px';
      frame.style.transform = `scale(${{scale}})`;
    }}
    window.addEventListener('resize', fitStage);

    function getTimeline() {{
      try {{
        const w = frame.contentWindow;
        if (!w) return null;
        if (w.__timelines && w.__timelines.length) return w.__timelines[0];
        if (w.gsap && w.gsap.globalTimeline) return w.gsap.globalTimeline;
      }} catch (e) {{}}
      return null;
    }}

    function getSceneDeclaredDuration(fallback) {{
      try {{
        const root = frame.contentDocument && frame.contentDocument.getElementById('root');
        const d = root ? parseFloat(root.getAttribute('data-duration') || '0') : 0;
        if (d > 0 && isFinite(d)) return d;
      }} catch (e) {{}}
      return fallback;
    }}

    function syncLoop() {{
      const tl = getTimeline();
      const dur = (audio.duration && isFinite(audio.duration) && audio.duration > 0)
        ? audio.duration
        : (items[curIdx]?.duration || 1);
      if (tl && !isNaN(audio.currentTime)) {{
        tl.pause();
        const sceneDur = getSceneDeclaredDuration(dur);
        const targetT = dur < sceneDur
          ? Math.min(sceneDur, Math.max(0, (audio.currentTime / dur) * sceneDur))
          : Math.max(0, audio.currentTime);
        tl.time(targetT);
      }}
      seekBar.max = dur;
      seekBar.value = audio.currentTime || 0;
      timeLabel.textContent = `${{fmt(audio.currentTime)}} / ${{fmt(dur)}}`;
      if (isPlaying) rafId = requestAnimationFrame(syncLoop);
    }}

    function renderSidebar() {{
      sceneList.innerHTML = items.map((it, i) => `
        <div class="scene-item ${{i === curIdx ? 'active' : ''}}" data-idx="${{i}}">
          <div class="meta"><span>Cảnh ${{i + 1}}/${{items.length}}</span><span>${{fmt(it.duration)}}</span></div>
          <div class="stitle">${{it.title}}</div>
        </div>
      `).join('');
      sceneList.querySelectorAll('.scene-item').forEach(el => {{
        el.onclick = () => loadScene(Number(el.dataset.idx), true);
      }});
    }}

    function loadScene(idx, autoPlay) {{
      if (!items.length) return;
      curIdx = Math.max(0, Math.min(items.length - 1, idx));
      const it = items[curIdx];
      renderSidebar();
      subtitleBar.textContent = it.narration || it.title;
      audio.src = it.audio_url;
      audio.playbackRate = Number(speedSelect.value) || 1;
      frame.onload = () => {{
        const tl = getTimeline();
        if (tl) {{
          if (autoPlay) {{ tl.pause(0); playCurrent(); }}
          else {{ tl.pause(Math.min(1.5, getSceneDeclaredDuration(5) * 0.25)); }}
        }} else if (autoPlay) {{
          playCurrent();
        }}
      }};
      frame.src = it.html_url;
    }}

    function playCurrent() {{
      isPlaying = true;
      playBtn.textContent = '⏸ Tạm dừng';
      audio.play().catch(() => {{}});
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(syncLoop);
    }}

    function pauseCurrent() {{
      isPlaying = false;
      playBtn.textContent = '▶ Phát';
      audio.pause();
      cancelAnimationFrame(rafId);
    }}

    playBtn.onclick = () => isPlaying ? pauseCurrent() : playCurrent();
    document.getElementById('prevBtn').onclick = () => loadScene(curIdx - 1, isPlaying);
    document.getElementById('nextBtn').onclick = () => loadScene(curIdx + 1, isPlaying);
    seekBar.oninput = () => {{
      audio.currentTime = Number(seekBar.value);
      const dur = (audio.duration && isFinite(audio.duration) && audio.duration > 0)
        ? audio.duration
        : (items[curIdx]?.duration || 1);
      const tl = getTimeline();
      if (tl) {{
        tl.pause();
        const sceneDur = getSceneDeclaredDuration(dur);
        const targetT = dur < sceneDur
          ? Math.min(sceneDur, Math.max(0, (audio.currentTime / dur) * sceneDur))
          : Math.max(0, audio.currentTime);
        tl.time(targetT);
      }}
      timeLabel.textContent = `${{fmt(audio.currentTime)}} / ${{fmt(dur)}}`;
    }};
    speedSelect.onchange = () => {{ audio.playbackRate = Number(speedSelect.value) || 1; }};
    audio.onended = () => {{
      if (curIdx < items.length - 1) loadScene(curIdx + 1, true);
      else pauseCurrent();
    }};
    document.getElementById('toggleSidebar').onclick = () => {{
      document.getElementById('sidebar').classList.toggle('hidden');
      setTimeout(fitStage, 220);
    }};
    document.getElementById('toggleSubs').onclick = (e) => {{
      showSubs = !showSubs;
      subtitleBar.style.display = showSubs ? 'block' : 'none';
      e.target.textContent = showSubs ? 'Phụ đề: Bật' : 'Phụ đề: Tắt';
      fitStage();
    }};
    document.getElementById('fullscreenBtn').onclick = () => {{
      if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {{}});
      else document.exitFullscreen().catch(() => {{}});
    }};
    window.addEventListener('keydown', (e) => {{
      if (e.code === 'Space') {{ e.preventDefault(); isPlaying ? pauseCurrent() : playCurrent(); }}
      else if (e.code === 'ArrowRight') loadScene(curIdx + 1, isPlaying);
      else if (e.code === 'ArrowLeft') loadScene(curIdx - 1, isPlaying);
      else if (e.key === 'f' || e.key === 'F') document.getElementById('fullscreenBtn').click();
    }});

    fitStage();
    if (items.length) loadScene(0, false);
  </script>
</body>
</html>"""
