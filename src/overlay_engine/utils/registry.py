import json

from overlay_engine.config import EngineConfig

EDU_TEMPLATE_PROFILES = {
    "agent-card": {
        "name": "Thẻ đại diện cơ sở",
        "guidance": "Giới thiệu người đại diện, tư vấn viên hoặc đầu mối liên hệ được nhắc trong phụ đề.",
        "variables": {"avatar": "", "name": "Đại diện nhà trường", "role": "Tư vấn tuyển sinh", "email": "", "phone": "", "cta": "ĐĂNG KÝ THAM QUAN"},
    },
    "amenity-list": {
        "name": "Danh sách tiện ích học tập",
        "guidance": "Liệt kê tối đa ba không gian, tiện ích hoặc dịch vụ thực sự xuất hiện trong video.",
        "variables": {"amenity1": "Phòng học hiện đại", "amenity2": "Phòng thí nghiệm", "amenity3": "Ký túc xá"},
    },
    "area-dimension": {
        "name": "Thẻ quy mô không gian",
        "guidance": "Nhấn mạnh diện tích, sức chứa hoặc thông số cơ sở vật chất chỉ khi phụ đề cung cấp số liệu.",
        "variables": {"area": "120", "dimension": "M²", "label": "DIỆN TÍCH", "length": "40", "width": "CHỖ"},
    },
    "direction-badge": {
        "name": "Nhãn khu vực tham quan",
        "guidance": "Đánh dấu hướng di chuyển, tòa nhà, tầng hoặc khu vực hiện tại trong campus.",
        "variables": {"direction": "TẦNG 2", "fengshui": "KHU THỰC HÀNH", "label": "TIẾP THEO"},
    },
    "highlight-features": {
        "name": "Điểm nổi bật cơ sở vật chất",
        "guidance": "Hiển thị tối đa ba đặc điểm nổi bật quan sát được của không gian đang review.",
        "variables": {"title": "ĐIỂM NỔI BẬT", "feat1": "Không gian sáng", "feat2": "Thiết bị đầy đủ", "feat3": "Bố trí linh hoạt", "feature1": "Không gian sáng", "feature2": "Thiết bị đầy đủ", "feature3": "Bố trí linh hoạt"},
    },
    "hot-deal-banner": {
        "name": "Thông báo tuyển sinh",
        "guidance": "Nhấn mạnh mốc tuyển sinh, học bổng hoặc CTA chỉ khi thông tin xuất hiện trong phụ đề.",
        "variables": {"alert": "TUYỂN SINH", "deal": "ĐĂNG KÝ THAM QUAN CAMPUS"},
    },
    "legal-status": {
        "name": "Thẻ thông tin cơ sở",
        "guidance": "Nêu thông tin kiểm định, chương trình hoặc trạng thái tuyển sinh có nguồn trong phụ đề; không tự suy diễn.",
        "variables": {"document": "THÔNG TIN CHÍNH THỨC", "label": "NHÀ TRƯỜNG", "legal": "CHƯƠNG TRÌNH", "status": "ĐANG TUYỂN SINH", "support": "XEM THÔNG TIN"},
    },
    "location-tag": {
        "name": "Nhãn vị trí campus",
        "guidance": "Gắn tên cơ sở, tòa nhà hoặc khu chức năng đang xuất hiện.",
        "variables": {"city": "CƠ SỞ CHÍNH", "distance": "KHU HỌC TẬP", "label": "VỊ TRÍ", "landmark": "TÒA NHÀ A", "street": "KHUÔN VIÊN"},
    },
    "price-badge": {
        "name": "Thẻ học phí hoặc học bổng",
        "guidance": "Nhấn mạnh học phí, học bổng hoặc tỷ lệ hỗ trợ chỉ khi con số có trong phụ đề.",
        "variables": {"price": "50", "unit": "%", "label": "HỌC BỔNG"},
    },
    "campus-summary": {
        "name": "Tóm tắt campus",
        "guidance": "Tóm tắt tên cơ sở và các khu vực nổi bật bằng hai đến bốn dòng ngắn.",
        "variables": {"line1": "CAMPUS", "line2": "HIỆN ĐẠI", "line3": "HỌC TẬP", "line4": "TRẢI NGHIỆM"},
    },
    "split-reveal-title": {
        "name": "Tiêu đề khu vực",
        "guidance": "Mở đầu một khu vực mới như lớp học, phòng lab, thư viện hoặc ký túc xá.",
        "variables": {"title": "PHÒNG THÍ NGHIỆM", "subtitle": "KHU THỰC HÀNH"},
    },
    "two-lines-text": {
        "name": "Điểm nhấn không gian",
        "guidance": "Tiêu đề ngắn hai dòng để nêu tên và đặc điểm của khu vực đang review.",
        "variables": {"line1": "LỚP HỌC HIỆN ĐẠI", "line2": "KHÔNG GIAN LINH HOẠT"},
    },
}

class TemplateRegistry:
    """Discovers and parses composition templates grouped by theme within the assets repository."""
    
    def __init__(self, config: type[EngineConfig] = EngineConfig):
        self.config = config
        self.compositions_root = self.config.ASSETS_REPO / "compositions"
        self.catalog = self._load_template_catalog()

    def _load_template_catalog(self) -> dict:
        """Load all templates categorized by theme into a nested registry.
        
        Returns:
            dict: { theme_id: { template_id: metadata_dict } }
        """
        catalog: dict = {}
        if not self.compositions_root.exists():
            return catalog

        for theme_dir in sorted(self.compositions_root.iterdir()):
            if not theme_dir.is_dir() or theme_dir.name.startswith("."):
                continue

            theme_name = theme_dir.name
            catalog[theme_name] = {}

            for template_dir in sorted(theme_dir.iterdir()):
                if not template_dir.is_dir() or template_dir.name.startswith("."):
                    continue

                template_id = template_dir.name
                json_path = template_dir / "template.json"
                readme_path = template_dir / "readme.md"

                if not json_path.exists():
                    continue

                with json_path.open(encoding="utf-8") as f:
                    json_data = json.load(f)

                readme_text = readme_path.read_text(encoding="utf-8") if readme_path.exists() else ""
                profile = EDU_TEMPLATE_PROFILES.get(template_id, {})

                catalog[theme_name][template_id] = {
                    "id": template_id,
                    "theme": theme_name,
                    "name": profile.get("name", json_data.get("name", template_id)),
                    "templatePath": f"compositions/{theme_name}/{template_id}/template.html",
                    "width": json_data.get("width", 1080),
                    "height": json_data.get("height", 600),
                    "hasBackground": json_data.get("hasBackground", False),
                    "format": json_data.get("format", "webm"),
                    "defaultDuration": json_data.get("duration", 5),
                    "variables": profile.get("variables", json_data.get("variables", {})),
                    "sound": json_data.get("sound", {}),
                    "readme": profile.get("guidance", readme_text),
                }

        return catalog

    def _resolve_template(self, template_id: str) -> tuple[str, str, dict] | tuple[None, None, None]:
        """Resolve template_id to (theme_id, sub_template_id, metadata).

        Rules:
        1. Exact 'theme/template_id' lookup must match that exact theme.
        2. Bare 'template_id' without theme prefix may scan all themes.
        """
        if "/" in template_id:
            theme_id, temp_id = template_id.split("/", 1)
            meta = self.catalog.get(theme_id, {}).get(temp_id)
            if meta:
                return theme_id, temp_id, meta
            return None, None, None
        else:
            for theme_id, templates in self.catalog.items():
                if template_id in templates:
                    return theme_id, template_id, templates[template_id]
        return None, None, None

    def get_catalog_summary(self, theme_id: str | None = None) -> str:
        """Return a compact summary of available templates grouped by theme for LLM context."""
        lines = []
        catalog = self.catalog
        if theme_id:
            catalog = {theme_id: self.catalog.get(theme_id, {})}

        for current_theme_id, templates in catalog.items():
            if not templates:
                continue
            lines.append(f"Theme: `{current_theme_id}`")
            for tid, meta in templates.items():
                var_keys = list(meta["variables"].keys())
                lines.append(
                    f"  - ID: `{current_theme_id}/{tid}` (or `{tid}`) | Name: {meta['name']} | Variables: {var_keys} | Duration: {meta['defaultDuration']}s"
                )
        return "\n".join(lines)

    def get_template_readme(self, template_id: str) -> str:
        """Return the full readme for a specific template."""
        _, _, meta = self._resolve_template(template_id)
        if not meta:
            return f"Template '{template_id}' not found."
        return meta["readme"]

    def get_template_json_schema(self, template_id: str) -> dict:
        """Return the base JSON schema for a given template (without overriding variables)."""
        _, _, meta = self._resolve_template(template_id)
        if not meta:
            return {}
        return {
            "name": meta["name"],
            "templatePath": meta["templatePath"],
            "width": meta["width"],
            "height": meta["height"],
            "hasBackground": meta["hasBackground"],
            "format": meta["format"],
            "duration": meta["defaultDuration"],
            "variables": meta["variables"],
            "sound": meta["sound"],
        }
