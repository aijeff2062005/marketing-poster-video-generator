import cv2
import logging
import statistics
from pathlib import Path
from typing import List, Tuple
from scenedetect import open_video, SceneManager, StatsManager
from scenedetect.detectors import ContentDetector

from common.logging_utils import log_event

logger = logging.getLogger("edu_media.scene_processor")


class SceneProcessor:
    KEYFRAME_PERCENTILES = (0.05, 0.50, 0.90)

    def __init__(self, min_scene_duration_sec: float = 2.0, alpha: float = 1.5):
        self.min_scene_duration_sec = min_scene_duration_sec
        self.alpha = alpha

    def detect_and_extract(self, video_path: Path, output_dir: Path) -> List[Tuple[float, float, Path, Path, Path]]:
        """Detects scenes, groups short scenes, and extracts keyframes at 5%, 50%, and 90% percentiles."""
        if not video_path.exists():
            raise FileNotFoundError(f"Video file not found: {video_path}")

        output_dir.mkdir(parents=True, exist_ok=True)

        log_event(logger, logging.INFO, "scene_detection_started", video=video_path.name)
        video = open_video(str(video_path))
        stats_manager = StatsManager()
        scene_manager_pass1 = SceneManager(stats_manager=stats_manager)
        scene_manager_pass1.add_detector(ContentDetector())
        scene_manager_pass1.detect_scenes(video)

        diffs = [
            metrics['content_val']
            for _, metrics in stats_manager._frame_metrics.items()
            if 'content_val' in metrics and metrics['content_val'] is not None
        ]

        if diffs:
            mean_diff = statistics.mean(diffs)
            std_diff = statistics.pstdev(diffs)
            threshold = mean_diff + self.alpha * std_diff
            log_event(
                logger,
                logging.INFO,
                "scene_threshold_calculated",
                mean=round(mean_diff, 3),
                std=round(std_diff, 3),
                threshold=round(threshold, 3),
                alpha=self.alpha,
            )
        else:
            threshold = 15.0
            log_event(logger, logging.WARNING, "scene_threshold_fallback", threshold=threshold)

        log_event(logger, logging.INFO, "scene_cutting_started", threshold=round(threshold, 3))
        video = open_video(str(video_path))
        scene_manager_pass2 = SceneManager()
        scene_manager_pass2.add_detector(ContentDetector(threshold=threshold))
        scene_manager_pass2.detect_scenes(video)
        raw_scenes = scene_manager_pass2.get_scene_list()

        if not raw_scenes:
            cap = cv2.VideoCapture(str(video_path))
            duration = cap.get(cv2.CAP_PROP_FRAME_COUNT) / cap.get(cv2.CAP_PROP_FPS)
            cap.release()
            merged_time_segments = [(0.0, duration)]
        else:
            segments = [[start.get_seconds(), end.get_seconds()] for start, end in raw_scenes]
            
            while len(segments) > 1:
                under_limit_idx = -1
                for i, (s, e) in enumerate(segments):
                    if (e - s) < self.min_scene_duration_sec:
                        under_limit_idx = i
                        break
                
                if under_limit_idx == -1:
                    break
                
                i = under_limit_idx
                if i == 0:
                    segments[1][0] = segments[0][0]
                    segments.pop(0)
                elif i == len(segments) - 1:
                    segments[i-1][1] = segments[i][1]
                    segments.pop(i)
                else:
                    prev_dur = segments[i-1][1] - segments[i-1][0]
                    next_dur = segments[i+1][1] - segments[i+1][0]
                    if prev_dur < next_dur:
                        segments[i-1][1] = segments[i][1]
                        segments.pop(i)
                    else:
                        segments[i+1][0] = segments[i][0]
                        segments.pop(i)
                        
            merged_time_segments = segments

        results = []
        cap = cv2.VideoCapture(str(video_path))
        fps = cap.get(cv2.CAP_PROP_FPS)
        p10, p50, p90 = self.KEYFRAME_PERCENTILES

        for idx, (start_sec, end_sec) in enumerate(merged_time_segments, start=1):
            duration = end_sec - start_sec
            sec_10 = start_sec + duration * p10
            sec_50 = start_sec + duration * p50
            sec_90 = start_sec + duration * p90

            frames = {}
            for label, sec in [("05", sec_10), ("50", sec_50), ("90", sec_90)]:
                frame_idx = int(sec * fps)
                cap.set(cv2.CAP_PROP_POS_FRAMES, frame_idx)
                success, frame = cap.read()
                frames[label] = frame if success else None

            if all(f is not None for f in frames.values()):
                paths = {}
                for label in ("05", "50", "90"):
                    name = f"scene_{idx:02d}_frame_{label}.jpg"
                    path = output_dir / name
                    cv2.imwrite(str(path), frames[label])
                    paths[label] = path

                results.append((start_sec, end_sec, paths["05"], paths["50"], paths["90"]))
                log_event(
                    logger,
                    logging.INFO,
                    "scene_keyframes_extracted",
                    scene=idx,
                    start_s=round(start_sec, 2),
                    end_s=round(end_sec, 2),
                )
            else:
                # Fallback to absolute endpoints and midpoint in case percentiles fail
                fallback_secs = [start_sec, start_sec + duration * 0.5, max(start_sec, end_sec - 1.0 / fps)]
                fallback_paths = []
                for fi, fs in enumerate(fallback_secs):
                    cap.set(cv2.CAP_PROP_POS_FRAMES, int(fs * fps))
                    ok, fr = cap.read()
                    if ok:
                        label = ["05", "50", "90"][fi]
                        name = f"scene_{idx:02d}_frame_{label}.jpg"
                        path = output_dir / name
                        cv2.imwrite(str(path), fr)
                        fallback_paths.append(path)

                if len(fallback_paths) == 3:
                    results.append((start_sec, end_sec, fallback_paths[0], fallback_paths[1], fallback_paths[2]))

        cap.release()
        log_event(logger, logging.INFO, "scene_detection_completed", video=video_path.name, scenes=len(results))
        return results
