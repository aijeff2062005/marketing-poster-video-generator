from overlay_engine.utils.registry import TemplateRegistry

from .services.artifact_storage import MinioArtifactStorage
from .services.course_thumbnail_service import CourseThumbnailService
from .services.project_event_service import ProjectEventService
from .services.project_pipeline_service import ProjectPipelineService
from .services.project_runner import ProjectRunner
from .services.project_service import ProjectService
from .services.poster_service import PosterService
from .services.review_service import ReviewService
from .services.session_store import FileSessionStore

_registry = TemplateRegistry()
_event_service = ProjectEventService()
_artifact_storage = MinioArtifactStorage()
_store = FileSessionStore(_artifact_storage, _event_service)
_review_service = ReviewService(_store)
_project_runner = ProjectRunner(_store, _event_service)
_project_pipeline = ProjectPipelineService(_store, _review_service, _event_service)
_project_service = ProjectService(
    _store,
    _review_service,
    _project_runner,
)
_poster_service = PosterService(_artifact_storage)
_course_thumbnail_service = CourseThumbnailService(_artifact_storage)


def get_template_registry() -> TemplateRegistry:
    return _registry


def get_session_store() -> FileSessionStore:
    return _store


def get_review_service() -> ReviewService:
    return _review_service


def get_project_service() -> ProjectService:
    return _project_service


def get_project_pipeline_service() -> ProjectPipelineService:
    return _project_pipeline


def get_project_event_service() -> ProjectEventService:
    return _event_service


def get_project_runner() -> ProjectRunner:
    return _project_runner


def get_poster_service() -> PosterService:
    return _poster_service


def get_course_thumbnail_service() -> CourseThumbnailService:
    return _course_thumbnail_service
