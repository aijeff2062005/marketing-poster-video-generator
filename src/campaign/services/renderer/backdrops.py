import re

from campaign.schemas.design import DesignPlan


def _tech_ornament_svg() -> str:
    """Subtle tech honeycomb cluster, 45-degree circuit traces, and HUD tech ring."""
    return (
        '<g class="tech-honeycomb" fill="none" stroke="var(--slot-accent)" stroke-width="1.25" opacity=".24">'
        '<polygon points="486,18 504,8 522,18 522,38 504,48 486,38" fill="var(--slot-accent)" fill-opacity=".08"/>'
        '<polygon points="522,18 540,8 558,18 558,38 540,48 522,38"/>'
        '<polygon points="450,38 468,28 486,38 486,58 468,68 450,58"/>'
        '<polygon points="486,38 504,28 522,38 522,58 504,68 486,58"/>'
        '<polygon points="522,38 540,28 558,38 558,58 540,68 522,58" fill="var(--palette-secondary)" fill-opacity=".10"/>'
        '<polygon points="468,68 486,58 504,68 504,88 486,98 468,88"/>'
        '<polygon points="504,68 522,58 540,68 540,88 522,98 504,88"/>'
        '<polygon points="522,98 540,88 558,98 558,118 540,128 522,118" fill="var(--slot-accent)" fill-opacity=".06"/>'
        '<circle cx="508" cy="64" r="56" stroke-dasharray="18 7 6 7" stroke-width="1.4" opacity=".68"/>'
        '<circle cx="508" cy="64" r="42" stroke="var(--palette-secondary)" stroke-dasharray="3 6" stroke-width="1.1" opacity=".75"/>'
        '<circle cx="508" cy="64" r="30" stroke-width="0.9" opacity=".45"/>'
        '</g>'
        '<g class="tech-circuit" fill="none" stroke="var(--palette-secondary)" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" opacity=".26">'
        '<polyline points="560,26 516,26 496,46 440,46"/>'
        '<polyline points="560,72 528,72 504,96 456,96"/>'
        '<polyline points="560,114 536,114 514,136 476,136"/>'
        '<polyline points="0,704 42,704 64,682 104,682"/>'
        '<polyline points="0,726 30,726 52,704 82,704"/>'
        '<circle cx="440" cy="46" r="3.2" fill="var(--slot-accent)" stroke="none"/>'
        '<circle cx="456" cy="96" r="2.8" fill="var(--palette-secondary)" stroke="none"/>'
        '<circle cx="476" cy="136" r="2.8" fill="var(--slot-accent)" stroke="none"/>'
        '<circle cx="104" cy="682" r="3" fill="var(--slot-accent)" stroke="none"/>'
        '<circle cx="82" cy="704" r="2.6" fill="var(--palette-secondary)" stroke="none"/>'
        '</g>'
    )


def _flowing_silk_wave_svg(uid: str) -> str:
    """Flowing multi-strand Bezier silk ribbons along the bottom and subtle top sweep."""
    return (
        f'<defs><linearGradient id="sw-{uid}" x1="0" y1="0" x2="1" y2="0">'
        '<stop offset="0%" stop-color="var(--palette-secondary)" stop-opacity=".20"/>'
        '<stop offset="50%" stop-color="var(--slot-accent)" stop-opacity=".18"/>'
        '<stop offset="100%" stop-color="var(--palette-secondary)" stop-opacity=".22"/>'
        '</linearGradient></defs>'
        '<g class="silk-wave" fill="none" stroke-linecap="round">'
        f'<path d="M-10,724 C120,656 260,776 410,704 C480,670 530,682 570,694 L570,794 L-10,794 Z" fill="url(#sw-{uid})" stroke="none"/>'
        '<path d="M-10,718 C115,654 252,768 408,698 C478,666 528,676 570,688" stroke="var(--palette-secondary)" stroke-width="1.3" opacity=".32"/>'
        '<path d="M-10,728 C122,664 260,776 416,708 C484,678 532,688 570,698" stroke="var(--slot-accent)" stroke-width="1.2" opacity=".30"/>'
        '<path d="M-10,738 C128,674 268,784 424,718 C490,690 536,698 570,708" stroke="var(--palette-secondary)" stroke-width="1.1" opacity=".26"/>'
        '<path d="M-10,748 C134,686 276,792 432,728 C496,702 540,708 570,718" stroke="var(--slot-accent)" stroke-width="1.0" opacity=".24"/>'
        '<path d="M-10,758 C142,698 286,798 440,738 C502,714 544,718 570,728" stroke="var(--palette-secondary)" stroke-width="0.9" opacity=".22"/>'
        '<path d="M-10,768 C150,710 296,804 448,748 C508,726 548,728 570,738" stroke="var(--slot-accent)" stroke-width="0.85" opacity=".20"/>'
        '<path d="M-10,32 C110,72 225,4 360,36" stroke="var(--slot-accent)" stroke-width="1.0" opacity=".18"/>'
        '<path d="M-10,40 C115,80 232,12 368,44" stroke="var(--palette-secondary)" stroke-width="0.9" opacity=".15"/>'
        '<path d="M-10,48 C120,88 238,20 376,52" stroke="var(--slot-accent)" stroke-width="0.8" opacity=".12"/>'
        '</g>'
    )


def _slot_backdrop_svg(background_style: str, slot: str) -> str:
    if background_style in {"solid", "bento_modular"}:
        return ""
    uid = re.sub(r"[^a-z0-9]", "", slot.lower()) or "s"
    if background_style == "wave_bottom":
        return (
            '<svg class="slot-backdrop-svg" viewBox="0 0 560 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="wb-{uid}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-primary)"/>'
            '<stop offset="100%" stop-color="var(--palette-accent)"/>'
            '</linearGradient></defs>'
            '<path d="M365,0 L560,0 L560,135 C485,120 425,70 365,0 Z" fill="var(--slot-accent)" opacity=".22"/>'
            '<path d="M0,585 C155,530 315,645 475,570 C515,552 542,555 560,565 L560,794 L0,794 Z" '
            'fill="var(--slot-accent)" opacity=".24"/>'
            '<path d="M0,635 C180,585 355,695 560,605 L560,794 L0,794 Z" '
            f'fill="url(#wb-{uid})" opacity=".86"/>'
            '</svg>'
        )
    if background_style == "wave_top":
        return (
            '<svg class="slot-backdrop-svg" viewBox="0 0 560 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="wt-{uid}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-primary)"/>'
            '<stop offset="100%" stop-color="var(--palette-secondary)"/>'
            '</linearGradient></defs>'
            '<path d="M0,0 L560,0 L560,170 C425,235 285,110 145,180 C65,215 25,195 0,175 Z" '
            'fill="var(--slot-accent)" opacity=".24"/>'
            '<path d="M0,0 L560,0 L560,128 C410,190 270,82 125,145 C55,175 20,160 0,140 Z" '
            f'fill="url(#wt-{uid})" opacity=".18"/>'
            '<path d="M0,715 C185,670 365,755 560,690 L560,794 L0,794 Z" fill="var(--slot-accent)" opacity=".22"/>'
            '</svg>'
        )
    if background_style == "split_top_bottom":
        return (
            '<svg class="slot-backdrop-svg" viewBox="0 0 560 794" preserveAspectRatio="none" aria-hidden="true">'
            '<path d="M0,540 L560,475 L560,794 L0,794 Z" fill="var(--slot-accent)" opacity=".16"/>'
            '<path d="M0,625 L560,575 L560,794 L0,794 Z" fill="var(--palette-primary)" opacity=".14"/>'
            '</svg>'
        )
    if background_style == "framed_band":
        return (
            '<svg class="slot-backdrop-svg" viewBox="0 0 560 794" preserveAspectRatio="none" aria-hidden="true">'
            '<circle cx="515" cy="735" r="78" fill="var(--slot-accent)" opacity=".22"/>'
            '<circle cx="45" cy="65" r="46" fill="var(--slot-accent)" opacity=".14"/>'
            '</svg>'
        )
    if background_style == "diagonal_prism":
        return (
            '<svg class="slot-backdrop-svg" viewBox="0 0 560 794" preserveAspectRatio="none" aria-hidden="true">'
            '<polygon points="360,0 560,0 560,210" fill="var(--slot-accent)" opacity=".24"/>'
            '<polygon points="440,0 560,0 560,130" fill="var(--palette-primary)" opacity=".22"/>'
            '<polygon points="0,610 560,520 560,794 0,794" fill="var(--palette-secondary)" opacity=".14"/>'
            '<polygon points="0,695 360,635 190,794 0,794" fill="var(--slot-accent)" opacity=".32"/>'
            '</svg>'
        )
    if background_style == "ribbon_header":
        return (
            '<svg class="slot-backdrop-svg" viewBox="0 0 560 794" preserveAspectRatio="none" aria-hidden="true">'
            '<rect x="0" y="0" width="560" height="16" fill="var(--palette-primary)"/>'
            '<polygon points="0,16 260,16 232,42 0,42" fill="var(--slot-accent)" opacity=".85"/>'
            '<polygon points="330,746 560,746 560,794 300,794" fill="var(--palette-primary)" opacity=".16"/>'
            '<rect x="0" y="782" width="560" height="12" fill="var(--slot-accent)"/>'
            '</svg>'
        )
    if background_style == "editorial_gradient":
        return (
            '<svg class="slot-backdrop-svg" viewBox="0 0 560 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="eg-{uid}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-accent)" stop-opacity=".14"/>'
            '<stop offset="55%" stop-color="var(--slot-bg)" stop-opacity="0"/>'
            '<stop offset="100%" stop-color="var(--palette-primary)" stop-opacity=".12"/>'
            '</linearGradient></defs>'
            f'<rect width="560" height="794" fill="url(#eg-{uid})"/>'
            f'{_flowing_silk_wave_svg(uid)}'
            f'{_tech_ornament_svg()}'
            '<line x1="36" y1="744" x2="524" y2="744" stroke="var(--slot-accent)" stroke-width="2" opacity=".55"/>'
            '</svg>'
        )
    if background_style == "tech_grid":
        return (
            '<svg class="slot-backdrop-svg" viewBox="0 0 560 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><pattern id="tg-{uid}" width="28" height="28" patternUnits="userSpaceOnUse">'
            '<path d="M28 0H0V28" fill="none" stroke="var(--slot-text)" stroke-opacity=".07" stroke-width="1"/>'
            '</pattern></defs>'
            f'<rect width="560" height="794" fill="url(#tg-{uid})"/>'
            f'{_tech_ornament_svg()}'
            '<rect x="445" y="0" width="115" height="8" fill="var(--slot-accent)"/>'
            '<polygon points="0,710 140,710 175,794 0,794" fill="var(--slot-accent)" opacity=".22"/>'
            '</svg>'
        )
    if background_style == "swiss_grid":
        return (
            '<svg class="slot-backdrop-svg" viewBox="0 0 560 794" preserveAspectRatio="none" aria-hidden="true">'
            '<line x1="186" y1="0" x2="186" y2="794" stroke="var(--slot-text)" stroke-opacity=".08" stroke-width="1"/>'
            '<line x1="373" y1="0" x2="373" y2="794" stroke="var(--slot-text)" stroke-opacity=".08" stroke-width="1"/>'
            '<line x1="0" y1="264" x2="560" y2="264" stroke="var(--slot-text)" stroke-opacity=".08" stroke-width="1"/>'
            '<line x1="0" y1="528" x2="560" y2="528" stroke="var(--slot-text)" stroke-opacity=".08" stroke-width="1"/>'
            '<rect x="476" y="0" width="84" height="84" fill="var(--slot-accent)" opacity=".26"/>'
            '<rect x="0" y="758" width="186" height="36" fill="var(--palette-primary)" opacity=".18"/>'
            '</svg>'
        )
    if background_style == "neo_pop":
        return (
            '<svg class="slot-backdrop-svg" viewBox="0 0 560 794" preserveAspectRatio="none" aria-hidden="true">'
            '<circle cx="510" cy="70" r="34" fill="var(--slot-accent)" opacity=".35"/>'
            '<rect x="24" y="728" width="96" height="22" rx="11" fill="var(--slot-accent)" opacity=".32"/>'
            '</svg>'
        )
    return ""


def _resolve_spread_style(plan: DesignPlan) -> str:
    if plan.spread_style != "auto":
        return plan.spread_style
    styles = {s.background_style for s in plan.slot_designs}
    if styles & {"tech_grid", "swiss_grid"}:
        return "tech_grid"
    if styles & {"diagonal_prism", "split_top_bottom"}:
        return "diagonal_ribbon"
    if styles & {"ribbon_header", "framed_band", "bento_modular"}:
        return "horizontal_band"
    if styles & {"neo_pop"}:
        return "playful_circle"
    if styles & {"editorial_gradient"}:
        return "editorial_clean"
    return "organic_wave"


def _resolve_effective_style(
    format: str, plan: DesignPlan, style_id: str | None
) -> str | None:
    if style_id:
        return style_id.strip().lower()
    if format == "leaflet" and plan.slot_designs:
        bg = plan.slot_designs[0].background_style
        mapping = {
            "wave_bottom": "eco-double-wave",
            "wave_top": "eco-double-wave",
            "swiss_grid": "swiss-promo-grid",
            "bento_modular": "minimalist-bento-card",
            "diagonal_prism": "nature-minimal-curve",
            "ribbon_header": "nature-minimal-curve",
        }
        return mapping.get(bg)
    return None


def _leaflet_style_backdrop_svg(style_id: str | None, uid: str) -> str:
    if style_id == "eco-double-wave":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="edw-{uid}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-primary)" stop-opacity=".16"/>'
            '<stop offset="50%" stop-color="var(--palette-background)" stop-opacity=".04"/>'
            '<stop offset="100%" stop-color="var(--palette-accent)" stop-opacity=".20"/>'
            '</linearGradient></defs>'
            f'<rect width="1122" height="794" fill="url(#edw-{uid})"/>'
            '<path d="M0,0 L561,0 L561,96 C420,142 210,58 0,118 Z" fill="var(--palette-primary)" opacity=".28"/>'
            '<path d="M0,126 C210,66 420,150 561,104 L561,113 C420,159 210,75 0,135 Z" fill="var(--palette-accent)" opacity=".78"/>'
            '<path d="M561,0 L1122,0 L1122,68 C940,116 750,48 561,94 Z" fill="var(--palette-primary)" opacity=".22"/>'
            '<circle cx="1076" cy="112" r="58" fill="var(--palette-accent)" opacity=".22"/>'
            '<circle cx="48" cy="645" r="52" fill="var(--palette-primary)" opacity=".16"/>'
            '<path d="M0,710 C220,645 380,750 561,705 C750,660 930,745 1122,688 L1122,794 L0,794 Z" fill="var(--palette-accent)" opacity=".45"/>'
            '<path d="M0,730 C210,672 390,762 561,722 C740,680 935,758 1122,710 L1122,794 L0,794 Z" fill="var(--palette-primary)" opacity="1"/>'
            '</svg>'
        )
    if style_id == "nature-concentric-arc":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="nca-{uid}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-primary)" stop-opacity=".14"/>'
            '<stop offset="55%" stop-color="var(--palette-background)" stop-opacity=".04"/>'
            '<stop offset="100%" stop-color="var(--palette-accent)" stop-opacity=".18"/>'
            '</linearGradient>'
            f'<pattern id="ncad-{uid}" width="18" height="18" patternUnits="userSpaceOnUse">'
            '<circle cx="3" cy="3" r="1.8" fill="var(--palette-primary)" opacity=".24"/>'
            '</pattern></defs>'
            f'<rect width="1122" height="794" fill="url(#nca-{uid})"/>'
            '<circle cx="0" cy="0" r="228" fill="var(--palette-primary)" opacity=".20"/>'
            '<circle cx="0" cy="0" r="160" fill="var(--palette-primary)" opacity=".28"/>'
            '<circle cx="0" cy="0" r="98" fill="var(--palette-secondary)" opacity=".26"/>'
            f'<rect x="18" y="545" width="96" height="96" fill="url(#ncad-{uid})"/>'
            '<path d="M970,22 C995,98 1052,146 1106,158" fill="none" stroke="var(--palette-accent)" stroke-width="2.6" opacity=".88"/>'
            '<circle cx="970" cy="22" r="6" fill="var(--palette-accent)"/>'
            '<circle cx="1106" cy="158" r="6" fill="var(--palette-primary)"/>'
            '<path d="M0,718 C190,665 380,765 561,720 C760,670 940,750 1122,682 L1122,794 L0,794 Z" fill="var(--palette-accent)" opacity=".55"/>'
            '<path d="M0,738 C210,692 385,772 561,735 C760,692 945,765 1122,708 L1122,794 L0,794 Z" fill="var(--palette-primary)" opacity="1"/>'
            '</svg>'
        )
    if style_id == "nature-minimal-curve":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="nmc-{uid}" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-primary)" stop-opacity=".16"/>'
            '<stop offset="45%" stop-color="var(--palette-background)" stop-opacity=".04"/>'
            '<stop offset="100%" stop-color="var(--palette-accent)" stop-opacity=".18"/>'
            '</linearGradient>'
            f'<pattern id="nmcd-{uid}" width="16" height="16" patternUnits="userSpaceOnUse">'
            '<circle cx="3" cy="3" r="1.6" fill="var(--palette-accent)" opacity=".36"/>'
            '</pattern></defs>'
            f'<rect width="1122" height="794" fill="url(#nmc-{uid})"/>'
            f'<rect x="1006" y="18" width="96" height="80" fill="url(#nmcd-{uid})"/>'
            '<path d="M985,18 C1015,92 1068,136 1110,148" fill="none" stroke="var(--palette-accent)" stroke-width="2.4" opacity=".88"/>'
            '<circle cx="985" cy="18" r="5.5" fill="var(--palette-accent)"/>'
            '<circle cx="1110" cy="148" r="5.5" fill="var(--palette-accent)"/>'
            '<path d="M0,712 C180,674 360,740 561,732 L561,794 L0,794 Z" fill="var(--palette-accent)" opacity=".55"/>'
            '<path d="M0,730 C175,698 350,746 561,740 L1122,740 L1122,794 L0,794 Z" fill="var(--palette-primary)" opacity="1"/>'
            '</svg>'
        )
    if style_id == "swiss-promo-grid":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="spgw-{uid}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-accent)" stop-opacity=".14"/>'
            '<stop offset="55%" stop-color="var(--palette-background)" stop-opacity=".04"/>'
            '<stop offset="100%" stop-color="var(--palette-primary)" stop-opacity=".14"/>'
            '</linearGradient>'
            f'<pattern id="spg-{uid}" width="56" height="56" patternUnits="userSpaceOnUse">'
            '<path d="M56 0H0V56" fill="none" stroke="var(--palette-text)" stroke-opacity=".09" stroke-width="1"/>'
            '</pattern></defs>'
            f'<rect width="1122" height="794" fill="url(#spgw-{uid})"/>'
            f'<rect width="1122" height="794" fill="url(#spg-{uid})"/>'
            '<rect x="0" y="0" width="1122" height="14" fill="var(--palette-text)"/>'
            '<rect x="0" y="14" width="561" height="10" fill="var(--palette-accent)"/>'
            '<rect x="1028" y="24" width="94" height="94" fill="var(--palette-accent)" opacity=".24"/>'
            '<rect x="0" y="756" width="1122" height="38" fill="var(--palette-text)"/>'
            '<rect x="561" y="756" width="220" height="38" fill="var(--palette-accent)"/>'
            '</svg>'
        )
    if style_id == "minimalist-bento-card":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="mbc-{uid}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-primary)" stop-opacity=".18"/>'
            '<stop offset="50%" stop-color="var(--palette-background)" stop-opacity=".05"/>'
            '<stop offset="100%" stop-color="var(--palette-accent)" stop-opacity=".22"/>'
            '</linearGradient>'
            f'<pattern id="mbcd-{uid}" width="20" height="20" patternUnits="userSpaceOnUse">'
            '<circle cx="4" cy="4" r="2" fill="var(--palette-primary)" opacity=".24"/>'
            '</pattern></defs>'
            f'<rect width="1122" height="794" fill="url(#mbc-{uid})"/>'
            '<rect x="0" y="0" width="1122" height="10" fill="var(--palette-primary)"/>'
            '<rect x="561" y="0" width="561" height="10" fill="var(--palette-accent)"/>'
            f'<rect x="966" y="18" width="146" height="128" fill="url(#mbcd-{uid})"/>'
            f'<rect x="10" y="650" width="146" height="128" fill="url(#mbcd-{uid})"/>'
            '<circle cx="1110" cy="784" r="140" fill="var(--palette-primary)" opacity=".16"/>'
            '<circle cx="16" cy="18" r="108" fill="var(--palette-accent)" opacity=".18"/>'
            '</svg>'
        )
    if style_id == "editorial-storytelling":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="edst-{uid}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-accent)" stop-opacity=".15"/>'
            '<stop offset="50%" stop-color="var(--palette-background)" stop-opacity=".04"/>'
            '<stop offset="100%" stop-color="var(--palette-primary)" stop-opacity=".14"/>'
            '</linearGradient></defs>'
            f'<rect width="1122" height="794" fill="url(#edst-{uid})"/>'
            '<rect x="0" y="0" width="1122" height="22" fill="var(--palette-primary)" opacity=".14"/>'
            '<line x1="36" y1="26" x2="1086" y2="26" stroke="var(--palette-text)" stroke-width="2.2" opacity=".82"/>'
            '<line x1="36" y1="33" x2="1086" y2="33" stroke="var(--palette-text)" stroke-width="1" opacity=".55"/>'
            '<line x1="36" y1="760" x2="1086" y2="760" stroke="var(--palette-text)" stroke-width="1" opacity=".5"/>'
            '<line x1="36" y1="767" x2="1086" y2="767" stroke="var(--palette-text)" stroke-width="2.2" opacity=".75"/>'
            '<polygon points="1074,14 1086,26 1074,38 1062,26" fill="var(--palette-accent)" opacity=".75"/>'
            '</svg>'
        )
    if style_id == "crafted-organic-tactile":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="cot-{uid}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-accent)" stop-opacity=".15"/>'
            '<stop offset="50%" stop-color="var(--palette-background)" stop-opacity=".06"/>'
            '<stop offset="100%" stop-color="var(--palette-primary)" stop-opacity=".16"/>'
            '</linearGradient></defs>'
            f'<rect width="1122" height="794" fill="url(#cot-{uid})"/>'
            '<circle cx="1050" cy="90" r="155" fill="var(--palette-accent)" opacity=".22"/>'
            '<circle cx="90" cy="720" r="185" fill="var(--palette-primary)" opacity=".20"/>'
            '<circle cx="1028" cy="712" r="7" fill="var(--palette-accent)" opacity=".60"/>'
            '<circle cx="1054" cy="694" r="4.5" fill="var(--palette-primary)" opacity=".50"/>'
            '<circle cx="1006" cy="728" r="4" fill="var(--palette-primary)" opacity=".44"/>'
            '<rect x="24" y="24" width="1074" height="746" rx="14" fill="none" stroke="var(--palette-primary)" stroke-width="1.4" stroke-dasharray="6 6" opacity=".36"/>'
            '</svg>'
        )
    if style_id == "vibrant-minimal-contrast":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="vmc-{uid}" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-primary)" stop-opacity=".22"/>'
            '<stop offset="48%" stop-color="var(--palette-background)" stop-opacity=".04"/>'
            '<stop offset="100%" stop-color="var(--palette-accent)" stop-opacity=".20"/>'
            '</linearGradient></defs>'
            f'<rect width="1122" height="794" fill="url(#vmc-{uid})"/>'
            '<rect x="0" y="0" width="1122" height="16" fill="var(--palette-primary)"/>'
            '<polygon points="0,635 561,565 561,794 0,794" fill="var(--palette-primary)" opacity=".18"/>'
            '<polygon points="561,720 1122,645 1122,794 561,794" fill="var(--palette-accent)" opacity=".32"/>'
            '<rect x="0" y="778" width="1122" height="16" fill="var(--palette-accent)"/>'
            '</svg>'
        )
    if style_id == "neo-pop-youthful":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="npy-{uid}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-secondary)" stop-opacity=".18"/>'
            '<stop offset="50%" stop-color="var(--palette-background)" stop-opacity=".06"/>'
            '<stop offset="100%" stop-color="var(--palette-accent)" stop-opacity=".22"/>'
            '</linearGradient>'
            f'<pattern id="npyd-{uid}" width="22" height="22" patternUnits="userSpaceOnUse">'
            '<circle cx="4" cy="4" r="2.2" fill="var(--palette-secondary)" opacity=".24"/>'
            '</pattern></defs>'
            f'<rect width="1122" height="794" fill="url(#npy-{uid})"/>'
            f'<rect x="976" y="20" width="126" height="110" fill="url(#npyd-{uid})"/>'
            '<circle cx="88" cy="70" r="76" fill="var(--palette-accent)" opacity=".30"/>'
            '<circle cx="1062" cy="712" r="108" fill="var(--palette-secondary)" opacity=".24"/>'
            '<rect x="28" y="728" width="136" height="28" rx="14" fill="var(--palette-primary)" opacity=".22"/>'
            '<circle cx="1010" cy="116" r="18" fill="var(--palette-accent)" opacity=".42"/>'
            '</svg>'
        )
    if style_id == "bold-typo-poster":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="btp-{uid}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-primary)" stop-opacity=".18"/>'
            '<stop offset="55%" stop-color="var(--palette-background)" stop-opacity=".04"/>'
            '<stop offset="100%" stop-color="var(--palette-accent)" stop-opacity=".16"/>'
            '</linearGradient></defs>'
            f'<rect width="1122" height="794" fill="url(#btp-{uid})"/>'
            '<polygon points="0,0 440,0 160,794 0,794" fill="var(--palette-primary)" opacity=".14"/>'
            '<polygon points="790,0 1122,0 1122,290" fill="var(--palette-accent)" opacity=".28"/>'
            '<rect x="554" y="0" width="14" height="794" fill="var(--palette-accent)" opacity=".32"/>'
            '<polygon points="0,720 1122,640 1122,794 0,794" fill="var(--palette-primary)" opacity=".22"/>'
            '</svg>'
        )
    return _leaflet_spread_backdrop_svg(uid)


def _brochure_style_backdrop_svg(
    style_id: str | None, spread_style: str, spread_id: str
) -> str:
    if style_id == "trifold-fnb-geometric":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            '<polygon points="880,0 1122,0 1122,120" fill="var(--palette-accent)" opacity=".28"/>'
            '<polygon points="1030,0 1122,0 1122,88 995,88" fill="var(--palette-primary)" opacity=".24"/>'
            '<polygon points="0,700 185,794 0,794" fill="var(--palette-primary)" opacity=".88"/>'
            '<polygon points="374,0 510,0 440,68 374,68" fill="var(--palette-accent)" opacity=".28"/>'
            '</svg>'
        )
    if style_id == "trifold-eco-botanical":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            '<rect x="374" y="0" width="374" height="794" fill="var(--palette-primary)" opacity=".14"/>'
            '<polygon points="0,680 374,590 374,794 0,794" fill="var(--palette-accent)" opacity=".20"/>'
            '<polygon points="748,794 1122,640 1122,794" fill="var(--palette-accent)" opacity=".45"/>'
            '</svg>'
        )
    if style_id == "trifold-corporate-ribbon":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            '<rect x="0" y="0" width="1122" height="10" fill="var(--palette-accent)"/>'
            '<path d="M0,694 C280,664 560,736 1122,704 L1122,794 L0,794 Z" fill="var(--palette-primary)" opacity="1"/>'
            '<path d="M0,676 C280,646 560,718 1122,686" fill="none" stroke="var(--palette-accent)" stroke-width="14"/>'
            '<path d="M0,692 C280,662 560,734 1122,702" fill="none" stroke="#FFFFFF" stroke-width="4"/>'
            '</svg>'
        )
    if style_id == "swiss-grid-corporate":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><pattern id="sgc-{spread_id}" width="62" height="62" patternUnits="userSpaceOnUse">'
            '<path d="M62 0H0V62" fill="none" stroke="var(--palette-text)" stroke-opacity=".07" stroke-width="1"/>'
            '</pattern></defs>'
            f'<rect width="1122" height="794" fill="url(#sgc-{spread_id})"/>'
            '<rect x="0" y="0" width="1122" height="12" fill="var(--palette-text)"/>'
            '<rect x="0" y="754" width="1122" height="40" fill="var(--palette-text)"/>'
            '<rect x="0" y="754" width="374" height="40" fill="var(--palette-accent)"/>'
            '</svg>'
        )
    if style_id == "editorial-luxury-magazine":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="elm-{spread_id}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-accent)" stop-opacity=".14"/>'
            '<stop offset="50%" stop-color="var(--palette-background)" stop-opacity=".04"/>'
            '<stop offset="100%" stop-color="var(--palette-primary)" stop-opacity=".12"/>'
            '</linearGradient></defs>'
            f'<rect width="1122" height="794" fill="url(#elm-{spread_id})"/>'
            '<line x1="28" y1="30" x2="1094" y2="30" stroke="var(--palette-accent)" stroke-width="1.6" opacity=".78"/>'
            '<line x1="28" y1="764" x2="1094" y2="764" stroke="var(--palette-accent)" stroke-width="1.6" opacity=".78"/>'
            '</svg>'
        )
    if style_id == "modern-tech-gradient":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="mtg-{spread_id}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-primary)" stop-opacity=".16"/>'
            '<stop offset="100%" stop-color="var(--palette-accent)" stop-opacity=".18"/>'
            '</linearGradient></defs>'
            f'<rect width="1122" height="794" fill="url(#mtg-{spread_id})"/>'
            '<rect x="0" y="0" width="1122" height="6" fill="var(--palette-accent)"/>'
            '<circle cx="1020" cy="80" r="190" fill="var(--palette-accent)" opacity=".22"/>'
            '<circle cx="120" cy="700" r="170" fill="var(--palette-secondary)" opacity=".20"/>'
            '</svg>'
        )
    if style_id == "infographic-data-trifold":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="idt-{spread_id}" x1="0" y1="0" x2="1" y2="0">'
            '<stop offset="0%" stop-color="var(--palette-primary)" stop-opacity=".14"/>'
            '<stop offset="50%" stop-color="var(--palette-background)" stop-opacity=".04"/>'
            '<stop offset="100%" stop-color="var(--palette-accent)" stop-opacity=".16"/>'
            '</linearGradient>'
            f'<pattern id="idtg-{spread_id}" width="32" height="32" patternUnits="userSpaceOnUse">'
            '<path d="M32 0H0V32" fill="none" stroke="var(--palette-accent)" stroke-opacity=".09" stroke-width="1"/>'
            '</pattern></defs>'
            f'<rect width="1122" height="794" fill="url(#idt-{spread_id})"/>'
            f'<rect width="1122" height="794" fill="url(#idtg-{spread_id})"/>'
            '<rect x="0" y="0" width="1122" height="14" fill="var(--palette-primary)"/>'
            '<rect x="0" y="758" width="1122" height="36" fill="var(--palette-primary)" opacity="1"/>'
            '<rect x="374" y="758" width="374" height="36" fill="var(--palette-accent)" opacity="1"/>'
            '<line x1="374" y1="24" x2="374" y2="746" stroke="var(--palette-accent)" stroke-width="1.2" stroke-dasharray="6 6" opacity=".32"/>'
            '<line x1="748" y1="24" x2="748" y2="746" stroke="var(--palette-accent)" stroke-width="1.2" stroke-dasharray="6 6" opacity=".32"/>'
            '</svg>'
        )
    if style_id == "phygital-qr-minimal-trifold":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="pqm-{spread_id}" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-primary)" stop-opacity=".10"/>'
            '<stop offset="50%" stop-color="var(--palette-background)" stop-opacity=".03"/>'
            '<stop offset="100%" stop-color="var(--palette-accent)" stop-opacity=".14"/>'
            '</linearGradient></defs>'
            f'<rect width="1122" height="794" fill="url(#pqm-{spread_id})"/>'
            '<rect x="0" y="0" width="1122" height="8" fill="var(--palette-accent)"/>'
            '<line x1="374" y1="36" x2="374" y2="758" stroke="var(--palette-primary)" stroke-width="1" opacity=".18"/>'
            '<line x1="748" y1="36" x2="748" y2="758" stroke="var(--palette-primary)" stroke-width="1" opacity=".18"/>'
            '<path d="M24,60 L24,24 L60,24 M1098,60 L1098,24 L1062,24 M24,734 L24,770 L60,770 M1098,734 L1098,770 L1062,770" fill="none" stroke="var(--palette-accent)" stroke-width="2.4" opacity=".68"/>'
            '<rect x="978" y="646" width="120" height="120" rx="10" fill="none" stroke="var(--palette-accent)" stroke-width="2" stroke-dasharray="8 6" opacity=".45"/>'
            '</svg>'
        )
    if style_id == "vibrant-colorblock-trifold":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            '<rect x="0" y="0" width="374" height="794" fill="var(--palette-primary)" opacity=".18"/>'
            '<rect x="374" y="0" width="374" height="794" fill="var(--palette-accent)" opacity=".16"/>'
            '<rect x="748" y="0" width="374" height="794" fill="var(--palette-secondary)" opacity=".18"/>'
            '<circle cx="374" cy="70" r="82" fill="var(--palette-accent)" opacity=".32"/>'
            '<circle cx="748" cy="724" r="96" fill="var(--palette-primary)" opacity=".28"/>'
            '<rect x="0" y="770" width="1122" height="24" fill="var(--palette-primary)" opacity="1"/>'
            '<rect x="374" y="770" width="374" height="24" fill="var(--palette-accent)"/>'
            '</svg>'
        )
    return _spread_master_svg(spread_style, spread_id)


def _leaflet_spread_backdrop_svg(uid: str) -> str:
    """Single continuous master SVG backdrop spanning both halves of a 2-panel leaflet spread."""
    return (
        '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
        f'<defs>'
        f'<linearGradient id="lfbg-{uid}" x1="0" y1="0" x2="1" y2="1">'
        '<stop offset="0%" stop-color="var(--palette-accent)" stop-opacity=".18"/>'
        '<stop offset="48%" stop-color="var(--palette-background)" stop-opacity="0"/>'
        '<stop offset="100%" stop-color="var(--palette-primary)" stop-opacity=".16"/>'
        '</linearGradient>'
        f'<linearGradient id="lfsw-{uid}" x1="0" y1="0" x2="1" y2="0">'
        '<stop offset="0%" stop-color="var(--palette-primary)" stop-opacity=".18"/>'
        '<stop offset="35%" stop-color="var(--palette-secondary)" stop-opacity=".16"/>'
        '<stop offset="68%" stop-color="var(--palette-accent)" stop-opacity=".18"/>'
        '<stop offset="100%" stop-color="var(--palette-primary)" stop-opacity=".22"/>'
        '</linearGradient>'
        '</defs>'
        f'<rect width="1122" height="794" fill="url(#lfbg-{uid})"/>'
        '<g class="silk-wave" fill="none" stroke-linecap="round">'
        f'<path d="M-10,722 C190,652 380,774 561,708 C742,642 930,762 1132,688 L1132,794 L-10,794 Z" fill="url(#lfsw-{uid})" stroke="none"/>'
        '<path d="M-10,716 C190,646 380,766 561,700 C742,634 930,754 1132,680" stroke="var(--palette-secondary)" stroke-width="1.35" opacity=".32"/>'
        '<path d="M-10,726 C195,658 386,776 561,712 C736,648 928,766 1132,692" stroke="var(--palette-accent)" stroke-width="1.2" opacity=".30"/>'
        '<path d="M-10,736 C200,670 392,786 561,724 C730,662 926,776 1132,704" stroke="var(--palette-primary)" stroke-width="1.05" opacity=".24"/>'
        '<path d="M-10,746 C206,682 398,794 561,736 C724,678 924,784 1132,716" stroke="var(--palette-accent)" stroke-width="0.95" opacity=".22"/>'
        '<path d="M-10,758 C212,694 404,802 561,748 C718,694 922,792 1132,728" stroke="var(--palette-secondary)" stroke-width="0.85" opacity=".20"/>'
        '<path d="M-10,30 C210,72 410,6 561,38 C712,70 912,8 1132,42" stroke="var(--palette-accent)" stroke-width="1.0" opacity=".20"/>'
        '<path d="M-10,40 C215,82 415,16 561,48 C707,80 907,18 1132,52" stroke="var(--palette-secondary)" stroke-width="0.85" opacity=".16"/>'
        '</g>'
        '<g class="tech-honeycomb" fill="none" stroke="var(--palette-accent)" stroke-width="1.3" opacity=".28">'
        '<polygon points="1038,16 1056,6 1074,16 1074,36 1056,46 1038,36" fill="var(--palette-accent)" fill-opacity=".10"/>'
        '<polygon points="1074,16 1092,6 1110,16 1110,36 1092,46 1074,36"/>'
        '<polygon points="1002,36 1020,26 1038,36 1038,56 1020,66 1002,56"/>'
        '<polygon points="1038,36 1056,26 1074,36 1074,56 1056,66 1038,56"/>'
        '<polygon points="1074,36 1092,26 1110,36 1110,56 1092,66 1074,56" fill="var(--palette-secondary)" fill-opacity=".12"/>'
        '<polygon points="1020,66 1038,56 1056,66 1056,86 1038,96 1020,86"/>'
        '<polygon points="1056,66 1074,56 1092,66 1092,86 1074,96 1056,86"/>'
        '<polygon points="1074,96 1092,86 1110,96 1110,116 1092,126 1074,116" fill="var(--palette-accent)" fill-opacity=".08"/>'
        '<circle cx="1062" cy="62" r="58" stroke-dasharray="18 7 6 7" stroke-width="1.4" opacity=".68"/>'
        '<circle cx="1062" cy="62" r="43" stroke="var(--palette-secondary)" stroke-dasharray="3 6" stroke-width="1.1" opacity=".75"/>'
        '</g>'
        '<g class="tech-circuit" fill="none" stroke="var(--palette-primary)" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" opacity=".24">'
        '<polyline points="1122,26 1076,26 1056,46 996,46"/>'
        '<polyline points="1122,74 1086,74 1062,98 1014,98"/>'
        '<polyline points="1122,118 1094,118 1070,142 1034,142"/>'
        '<polyline points="0,694 48,694 72,670 124,670"/>'
        '<polyline points="0,718 36,718 60,694 98,694"/>'
        '<circle cx="996" cy="46" r="3.2" fill="var(--palette-accent)" stroke="none"/>'
        '<circle cx="1014" cy="98" r="2.8" fill="var(--palette-secondary)" stroke="none"/>'
        '<circle cx="1034" cy="142" r="2.6" fill="var(--palette-accent)" stroke="none"/>'
        '<circle cx="124" cy="670" r="3.2" fill="var(--palette-accent)" stroke="none"/>'
        '<circle cx="98" cy="694" r="2.6" fill="var(--palette-secondary)" stroke="none"/>'
        '</g>'
        '<line x1="44" y1="754" x2="1078" y2="754" stroke="var(--palette-accent)" stroke-width="2" opacity=".55"/>'
        '</svg>'
    )


def _spread_master_svg(spread_style: str, spread_id: str) -> str:
    if spread_style == "organic_wave":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            f'<defs><linearGradient id="sm-{spread_id}" x1="0" y1="0" x2="1" y2="0">'
            '<stop offset="0%" stop-color="var(--palette-primary)"/>'
            '<stop offset="55%" stop-color="var(--palette-secondary)"/>'
            '<stop offset="100%" stop-color="var(--palette-accent)"/>'
            '</linearGradient></defs>'
            '<path d="M0,695 C195,645 360,745 560,695 C740,645 915,735 1122,675 L1122,794 L0,794 Z" '
            'fill="var(--palette-accent)" opacity=".20"/>'
            '<path d="M0,728 C215,685 390,765 600,722 C780,685 945,752 1122,712 L1122,794 L0,794 Z" '
            f'fill="url(#sm-{spread_id})" opacity=".72"/>'
            '</svg>'
        )
    if spread_style == "diagonal_ribbon":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            '<polygon points="0,0 120,0 0,120" fill="var(--palette-accent)" opacity=".28"/>'
            '<polygon points="340,0 410,0 780,370 710,370" fill="var(--palette-accent)" opacity=".14"/>'
            '<polygon points="0,748 1122,688 1122,794 0,794" fill="var(--palette-primary)" opacity=".12"/>'
            '<polygon points="748,742 1122,682 1122,716 748,776" fill="var(--palette-accent)" opacity=".55"/>'
            '</svg>'
        )
    if spread_style == "horizontal_band":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            '<rect x="0" y="0" width="1122" height="10" fill="var(--palette-primary)"/>'
            '<rect x="0" y="772" width="1122" height="22" fill="var(--palette-accent)" opacity=".85"/>'
            '<rect x="374" y="772" width="374" height="22" fill="var(--palette-primary)" opacity=".75"/>'
            '</svg>'
        )
    if spread_style == "playful_circle":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            '<circle cx="374" cy="40" r="64" fill="var(--palette-accent)" opacity=".26"/>'
            '<circle cx="748" cy="726" r="34" fill="var(--palette-accent)" opacity=".28"/>'
            '<circle cx="1085" cy="740" r="68" fill="var(--palette-accent)" opacity=".32"/>'
            '</svg>'
        )
    if spread_style == "tech_grid":
        return (
            '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
            '<rect x="0" y="0" width="1122" height="5" fill="var(--palette-accent)" opacity=".85"/>'
            '<polygon points="0,762 210,762 232,794 0,794" fill="var(--palette-accent)" opacity=".7"/>'
            '<rect x="242" y="786" width="880" height="8" fill="var(--palette-primary)" opacity=".45"/>'
            '</svg>'
        )
    return (
        '<svg class="spread-master-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" aria-hidden="true">'
        '<line x1="28" y1="766" x2="1094" y2="766" stroke="var(--palette-accent)" stroke-width="2" opacity=".5"/>'
        '</svg>'
    )
