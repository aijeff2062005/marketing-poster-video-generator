__all__ = [
    "SceneProcessor",
    "SceneSegmentScript",
    "ScriptGenerator",
    "VideoScriptManifest",
    "VLMDescriber",
    "VoiceGenerator",
]


def __getattr__(name: str):
    if name in {"SceneSegmentScript", "VideoScriptManifest"}:
        from scene_pipeline.models import SceneSegmentScript, VideoScriptManifest

        return {"SceneSegmentScript": SceneSegmentScript, "VideoScriptManifest": VideoScriptManifest}[name]
    if name == "SceneProcessor":
        from scene_pipeline.scene_processor import SceneProcessor

        return SceneProcessor
    if name == "ScriptGenerator":
        from scene_pipeline.script_generator import ScriptGenerator

        return ScriptGenerator
    if name == "VLMDescriber":
        from scene_pipeline.vlm_describer import VLMDescriber

        return VLMDescriber
    if name == "VoiceGenerator":
        from scene_pipeline.voice_generator import VoiceGenerator

        return VoiceGenerator
    raise AttributeError(name)
