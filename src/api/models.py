from sqlalchemy import Boolean, ForeignKey, Index, Integer, JSON, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[str] = mapped_column("project_id", Text, primary_key=True)
    mode: Mapped[str] = mapped_column(Text, nullable=False)
    execution_mode: Mapped[str] = mapped_column(Text, nullable=False, default="review")
    status: Mapped[str] = mapped_column(Text, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False, default="Video campus mới")
    state_revision: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    campus_brief: Mapped[str | None] = mapped_column(Text)
    style: Mapped[str | None] = mapped_column(Text)
    template_id: Mapped[str | None] = mapped_column(Text)
    error: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_projects_updated_id", "updated_at", "project_id"),
        Index("ix_projects_status", "status"),
    )


class ProjectRuntime(Base):
    """Durable pipeline state shared by the gateway and workers."""

    __tablename__ = "project_runtime"

    session_id: Mapped[str] = mapped_column(
        Text,
        ForeignKey("projects.project_id", ondelete="CASCADE"),
        primary_key=True,
    )
    active_run_id: Mapped[str | None] = mapped_column(Text)
    payload: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_project_runtime_active_run", "active_run_id", unique=True),
    )


class Poster(Base):
    """A public poster job; no user/owner column is required by this gateway."""

    __tablename__ = "posters"

    id: Mapped[str] = mapped_column("poster_id", Text, primary_key=True)
    status: Mapped[str] = mapped_column(Text, nullable=False)
    model: Mapped[str] = mapped_column(Text, nullable=False)
    payload: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    error: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (Index("ix_posters_created", "created_at"),)


class CourseThumbnail(Base):
    """A course thumbnail generation job."""

    __tablename__ = "course_thumbnails"

    id: Mapped[str] = mapped_column("thumbnail_id", Text, primary_key=True)
    status: Mapped[str] = mapped_column(Text, nullable=False)
    subject: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    theme: Mapped[str] = mapped_column(Text, nullable=False)
    payload: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    error: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (Index("ix_course_thumbnails_created", "created_at"),)


class ContentPoolPost(Base):
    """Curated Master Data social post ready to be picked by campaigns."""

    __tablename__ = "content_pool_posts"

    id: Mapped[str] = mapped_column("pool_id", Text, primary_key=True)
    org_id: Mapped[str] = mapped_column(Text, nullable=False, default="gdu")
    source_content_id: Mapped[str | None] = mapped_column(Text)
    platform: Mapped[str] = mapped_column(Text, nullable=False)
    post_type: Mapped[str] = mapped_column(Text, nullable=False, default="feed")
    title: Mapped[str] = mapped_column(Text, nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    media_url: Mapped[str | None] = mapped_column(Text)
    first_comment: Mapped[str | None] = mapped_column(Text)
    auto_utm: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    repeat_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    zalo_author: Mapped[str | None] = mapped_column(Text)
    zalo_cover_url: Mapped[str | None] = mapped_column(Text)
    content_expires_at: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(Text, nullable=False, default="ready")
    extra_payload: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_content_pool_org_status", "org_id", "status", "updated_at"),
        Index("ix_content_pool_platform", "platform"),
    )


class SocialJobCallback(Base):
    """Persistent store for async publish result webhooks from Social Publishing Service."""

    __tablename__ = "social_job_callbacks"

    job_id: Mapped[str] = mapped_column(Text, primary_key=True)
    campaign_id: Mapped[str] = mapped_column(Text, nullable=False)
    content_id: Mapped[str] = mapped_column(Text, nullable=False)
    platform: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(Text, nullable=False)
    platform_post_id: Mapped[str | None] = mapped_column(Text)
    public_url: Mapped[str | None] = mapped_column(Text)
    error_code: Mapped[str | None] = mapped_column(Text)
    error_message: Mapped[str | None] = mapped_column(Text)
    received_at: Mapped[str] = mapped_column(Text, nullable=False)
