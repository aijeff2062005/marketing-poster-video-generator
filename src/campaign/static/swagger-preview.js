(() => {
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const response = await originalFetch(...args);
    const requestUrl = String(args[0]?.url || args[0] || "");
    if (
      response.ok &&
      /\/v1\/(email|brochure|leaflet)-design\/generate(?:\?|$)/.test(requestUrl)
    ) {
      try {
        const result = await response.clone().json();
        if (result.preview_url) showPreview(result.preview_url, result.design_summary || "");
      } catch (_) {
        // Keep Swagger behavior unchanged for non-JSON or malformed responses.
      }
    }
    return response;
  };

  function showPreview(previewUrl, summary) {
    document.getElementById("gdu-design-preview")?.remove();
    const panel = document.createElement("section");
    panel.id = "gdu-design-preview";
    Object.assign(panel.style, {
      position: "fixed",
      zIndex: "99999",
      top: "72px",
      right: "12px",
      width: "min(760px, 62vw)",
      height: "min(900px, calc(100vh - 92px))",
      background: "#fff",
      border: "1px solid #c9d4e4",
      borderRadius: "12px",
      boxShadow: "0 12px 40px #10284b40",
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
      fontFamily: "Arial, sans-serif",
    });

    const toolbar = document.createElement("header");
    Object.assign(toolbar.style, {
      minHeight: "48px",
      display: "flex",
      alignItems: "center",
      gap: "10px",
      padding: "10px 14px",
      borderBottom: "1px solid #dce4f1",
      color: "#173f8a",
      fontSize: "13px",
    });
    const title = document.createElement("strong");
    title.textContent = "AI template preview";
    title.style.flex = "1";
    const open = document.createElement("a");
    open.href = previewUrl;
    open.target = "_blank";
    open.rel = "noopener";
    open.textContent = "Mở tab riêng";
    open.style.color = "#173f8a";
    Object.assign(open.style, {
      display: "inline-flex",
      alignItems: "center",
      padding: "9px 12px",
      borderRadius: "8px",
      background: "#edf3ff",
      fontWeight: "700",
      whiteSpace: "nowrap",
    });
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "Đóng";
    close.addEventListener("click", () => panel.remove());
    close.style.whiteSpace = "nowrap";
    toolbar.append(title, open, close);

    const note = document.createElement("div");
    note.textContent = summary;
    Object.assign(note.style, {
      padding: "6px 12px",
      color: "#52627a",
      fontSize: "12px",
      borderBottom: "1px solid #edf0f5",
    });
    const frame = document.createElement("iframe");
    frame.src = previewUrl;
    frame.title = "Generated GDU campaign design preview";
    frame.setAttribute("sandbox", "allow-scripts allow-modals");
    Object.assign(frame.style, { border: "0", width: "100%", flex: "1" });
    panel.append(toolbar, note, frame);
    document.body.append(panel);
  }
})();
