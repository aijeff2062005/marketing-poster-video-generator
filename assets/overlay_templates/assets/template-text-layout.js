(function () {
  function $(selector) {
    return document.querySelector(selector);
  }

  function px(value) {
    return Number.parseFloat(value || "0") || 0;
  }

  function setWrap(el, align) {
    if (!el) return;
    el.style.maxWidth = "100%";
    el.style.whiteSpace = "normal";
    el.style.overflowWrap = "anywhere";
    el.style.wordBreak = "break-word";
    el.style.textWrap = "balance";
    if (align) {
      el.style.textAlign = align;
    }
  }

  function fitText(el, bounds, minScale) {
    if (!el || !bounds) return;
    const baseFontSize = px(getComputedStyle(el).fontSize);
    const baseLetterSpacing = px(getComputedStyle(el).letterSpacing);
    if (!baseFontSize) return;

    const limitWidth = Math.max(bounds.clientWidth, px(getComputedStyle(bounds).width));
    const limitHeight = Math.max(bounds.clientHeight, px(getComputedStyle(bounds).maxHeight));
    let scale = 1;

    while (scale >= minScale) {
      el.style.fontSize = (baseFontSize * scale).toFixed(2) + "px";
      if (baseLetterSpacing) {
        el.style.letterSpacing = (baseLetterSpacing * Math.max(scale, 0.65)).toFixed(2) + "px";
      }
      const widthOk = !limitWidth || el.scrollWidth <= limitWidth + 2;
      const heightOk = !limitHeight || el.scrollHeight <= limitHeight + 2;
      if (widthOk && heightOk) {
        break;
      }
      scale -= 0.04;
    }
  }

  function fitPair(row, bounds, minScale) {
    if (!row || !bounds) return;
    const targets = Array.from(row.children).filter((el) => el instanceof HTMLElement);
    const base = targets.map((el) => ({
      el,
      fontSize: px(getComputedStyle(el).fontSize),
      letterSpacing: px(getComputedStyle(el).letterSpacing),
    }));
    let scale = 1;

    while (scale >= minScale) {
      for (const item of base) {
        if (!item.fontSize) continue;
        item.el.style.fontSize = (item.fontSize * scale).toFixed(2) + "px";
        if (item.letterSpacing) {
          item.el.style.letterSpacing = (item.letterSpacing * Math.max(scale, 0.65)).toFixed(2) + "px";
        }
      }
      if (row.scrollWidth <= bounds.clientWidth + 2) {
        break;
      }
      scale -= 0.04;
    }
  }

  function applySplitRevealTitle() {
    const title = $(".title-text");
    const subtitle = $(".subtitle-text");
    const maskTop = $(".mask-top");
    const maskBottom = $(".mask-bottom");
    const frame = $(".reveal-container") || $(".luxury-title-box") || $(".minimalist-title-box") || $(".eco-title-box") || $(".neon-title-box");

    setWrap(title, "center");
    setWrap(subtitle, "center");

    if (maskTop) {
      maskTop.style.width = "950px";
      maskTop.style.maxWidth = "92%";
      maskTop.style.minHeight = "0";
    }
    if (maskBottom) {
      maskBottom.style.width = "950px";
      maskBottom.style.maxWidth = "92%";
      maskBottom.style.minHeight = "0";
    }

    requestAnimationFrame(() => {
      if (maskTop && title) {
        maskTop.style.height = Math.ceil(title.getBoundingClientRect().height + 20) + "px";
        fitText(title, maskTop, 0.48);
      } else if (title && frame) {
        fitText(title, frame, 0.48);
      }
      if (maskBottom && subtitle) {
        maskBottom.style.height = Math.ceil(subtitle.getBoundingClientRect().height + 16) + "px";
        fitText(subtitle, maskBottom, 0.52);
      } else if (subtitle && frame) {
        fitText(subtitle, frame, 0.52);
      }
    });
  }

  function applyTwoLinesText() {
    const card = $(".text-card") || $(".composition-wrapper");
    const first = $(".first-line") || $(".line-1-container");
    const second = $(".second-line") || $(".line-2-box");
    const outlineLayers = document.querySelectorAll(".line-1-container .outline-layer, .line-1-container .fill-layer");

    if (first) {
      first.style.width = "900px";
      first.style.maxWidth = "92%";
      setWrap(first, "center");
    }
    outlineLayers.forEach((el) => {
      el.style.display = "block";
      el.style.width = "100%";
      el.style.whiteSpace = "inherit";
    });
    if (second) {
      second.style.width = "900px";
      second.style.maxWidth = "92%";
      setWrap(second, "center");
    }

    requestAnimationFrame(() => {
      if (first) fitText(first, first, 0.48);
      if (second) fitText(second, second, 0.58);
      if (card) {
        card.style.height = "auto";
      }
    });
  }

  function applyPriceBadge() {
    const card = $(".badge-card") || $(".eco-badge-card") || $(".price-card");
    const row = $(".price-row");
    const label = $(".badge-label");

    if (card) {
      card.style.width = "760px";
      card.style.maxWidth = "86%";
      card.style.height = "auto";
    }
    if (row) {
      row.style.flexWrap = "wrap";
      row.style.justifyContent = "center";
      row.style.rowGap = "8px";
      row.style.maxWidth = "100%";
    }
    setWrap(label, "center");

    requestAnimationFrame(() => {
      if (label && card) fitText(label, card, 0.6);
      if (row && card) fitPair(row, card, 0.52);
    });
  }

  function applyLocationTag() {
    const card = $(".location-card") || $(".bubble-card");
    const textBox = $(".text-content") || $(".bubble-card");
    const label = $(".tag-label");
    const street = $(".street-name") || $(".landmark-text");
    const city = $(".city-name") || $(".distance-text");

    if (card) {
      card.style.width = "760px";
      card.style.maxWidth = "88%";
      card.style.height = "auto";
    }
    if (textBox) {
      textBox.style.minWidth = "0";
      textBox.style.flex = "1";
    }
    setWrap(label);
    setWrap(street);
    setWrap(city);

    requestAnimationFrame(() => {
      if (label && card) fitText(label, card, 0.64);
      if (street && card) fitText(street, card, 0.5);
      if (city && card) fitText(city, card, 0.62);
    });
  }

  function applyAgentCard() {
    const card = $(".agent-card");
    const details = $(".details-wrapper");
    const name = $(".agent-name");
    const role = $(".agent-role");
    const phone = $(".phone-text");
    const email = $(".email-text");

    if (card) {
      card.style.width = "820px";
      card.style.maxWidth = "90%";
      card.style.height = "auto";
      card.style.alignItems = "flex-start";
    }
    if (details) {
      details.style.minWidth = "0";
      details.style.flex = "1";
    }
    document.querySelectorAll(".contact-item").forEach((el) => {
      el.style.alignItems = "flex-start";
    });
    setWrap(name);
    setWrap(role);
    setWrap(phone);
    setWrap(email);

    requestAnimationFrame(() => {
      if (details && name) fitText(name, details, 0.62);
      if (details && role) fitText(role, details, 0.62);
    });
  }

  function applyHighlightFeatures() {
    const card = $(".features-card");
    const title = $(".card-title");
    if (card) {
      card.style.width = "760px";
      card.style.maxWidth = "88%";
      card.style.height = "auto";
    }
    setWrap(title);
    document.querySelectorAll(".feature-item").forEach((item) => {
      item.style.alignItems = "flex-start";
    });
    document.querySelectorAll(".feature-text").forEach((el) => {
      setWrap(el);
    });

    requestAnimationFrame(() => {
      if (title && card) fitText(title, card, 0.62);
    });
  }

  function apply() {
    const root = document.querySelector("[data-composition-id]");
    const compositionId = root ? root.getAttribute("data-composition-id") : "";
    if (compositionId === "split-reveal-title") applySplitRevealTitle();
    if (compositionId === "two-lines-text") applyTwoLinesText();
    if (compositionId === "price-badge") applyPriceBadge();
    if (compositionId === "location-tag") applyLocationTag();
    if (compositionId === "agent-card") applyAgentCard();
    if (compositionId === "highlight-features") applyHighlightFeatures();
  }

  window.__videoStudioTextLayoutBoot = function () {
    apply();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(apply).catch(function () {});
    }
    window.addEventListener("load", apply, { once: true });
  };
})();
