__all__ = [
    "EngineConfig",
    "EngineManager",
    "SubtitleAggregator",
    "SubtitleEntry",
    "SubtitleParser",
    "TemplateRegistry",
    "TemplateRenderer",
    "VideoCompiler",
]


def __getattr__(name: str):
    if name == "EngineConfig":
        from overlay_engine.config import EngineConfig

        return EngineConfig
    if name == "EngineManager":
        from overlay_engine.core.manager import EngineManager

        return EngineManager
    if name == "TemplateRenderer":
        from overlay_engine.core.renderer import TemplateRenderer

        return TemplateRenderer
    if name == "VideoCompiler":
        from overlay_engine.core.compiler import VideoCompiler

        return VideoCompiler
    if name == "SubtitleAggregator":
        from overlay_engine.utils.llm_parser import SubtitleAggregator

        return SubtitleAggregator
    if name == "TemplateRegistry":
        from overlay_engine.utils.registry import TemplateRegistry

        return TemplateRegistry
    if name in {"SubtitleEntry", "SubtitleParser"}:
        from overlay_engine.utils.srt import SubtitleEntry, SubtitleParser

        return {"SubtitleEntry": SubtitleEntry, "SubtitleParser": SubtitleParser}[name]
    raise AttributeError(name)
