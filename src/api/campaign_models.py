"""SQLAlchemy 2.0 schema for Master Plans, Campaigns, Audiences, and Leads."""

from sqlalchemy import BigInteger, Boolean, ForeignKey, Index, Integer, JSON, Text
from sqlalchemy.orm import Mapped, mapped_column

from .models import Base


class MasterPlanModel(Base):
    """Top-level campaign plan; leads and spend are computed live from child tables."""

    __tablename__ = "master_plans"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    org_id: Mapped[str] = mapped_column(Text, nullable=False, default="gdu")
    name: Mapped[str] = mapped_column(Text, nullable=False)
    goal: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(Text, nullable=False, default="draft")
    from_date: Mapped[str] = mapped_column(Text, nullable=False)
    to_date: Mapped[str] = mapped_column(Text, nullable=False)
    lead_target: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    budget_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    owner_name: Mapped[str] = mapped_column(Text, nullable=False, default="Nguyễn Thu Hà")
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_master_plans_org_status", "org_id", "status"),
    )


class CampaignModel(Base):
    """Child campaign belonging to a Master Plan (social | ads | cast | lead)."""

    __tablename__ = "campaigns"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    org_id: Mapped[str] = mapped_column(Text, nullable=False, default="gdu")
    plan_id: Mapped[str] = mapped_column(
        Text,
        ForeignKey("master_plans.id", ondelete="CASCADE"),
        nullable=False,
    )
    kind: Mapped[str] = mapped_column(Text, nullable=False, default="social")
    name: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    topic: Mapped[str] = mapped_column(Text, nullable=False, default="Tuyển sinh")
    audience_label: Mapped[str] = mapped_column(Text, nullable=False, default="Học sinh lớp 12")
    from_date: Mapped[str] = mapped_column(Text, nullable=False)
    to_date: Mapped[str] = mapped_column(Text, nullable=False)
    target: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    budget_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    owner_name: Mapped[str] = mapped_column(Text, nullable=False, default="Nguyễn Thu Hà")
    channels: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_campaigns_plan_kind", "plan_id", "kind"),
        Index("ix_campaigns_org_active", "org_id", "is_active"),
    )


class CampaignAdModel(Base):
    """Paid Media ad item under a campaign."""

    __tablename__ = "campaign_ads"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    camp_id: Mapped[str] = mapped_column(
        Text,
        ForeignKey("campaigns.id", ondelete="CASCADE"),
        nullable=False,
    )
    content_id: Mapped[str | None] = mapped_column(Text)
    aud_id: Mapped[str | None] = mapped_column(Text)
    ch: Mapped[str] = mapped_column(Text, nullable=False, default="fb")
    name: Mapped[str] = mapped_column(Text, nullable=False)
    target_type: Mapped[str | None] = mapped_column(Text)
    area: Mapped[str | None] = mapped_column(Text)
    daily_budget_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    spend_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    impressions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    clicks: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    leads_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    max_cpl_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    auto_stop: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    from_date: Mapped[str] = mapped_column(Text, nullable=False)
    to_date: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(Text, nullable=False, default="on")
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_campaign_ads_camp", "camp_id", "status"),
    )


class CampaignCastModel(Base):
    """Direct Marketing broadcast item (Email / Zalo OA / SMS) under a campaign."""

    __tablename__ = "campaign_casts"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    camp_id: Mapped[str] = mapped_column(
        Text,
        ForeignKey("campaigns.id", ondelete="CASCADE"),
        nullable=False,
    )
    aud_id: Mapped[str | None] = mapped_column(Text)
    content_id: Mapped[str | None] = mapped_column(Text)
    remote_broadcast_id: Mapped[str | None] = mapped_column(Text)
    ch: Mapped[str] = mapped_column(Text, nullable=False, default="email")
    kind: Mapped[str] = mapped_column(Text, nullable=False, default="qc")
    name: Mapped[str] = mapped_column(Text, nullable=False)
    subject: Mapped[str | None] = mapped_column(Text)
    subject_b: Mapped[str | None] = mapped_column(Text)
    body_text: Mapped[str | None] = mapped_column(Text)
    attachments: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    scheduled_at: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(Text, nullable=False, default="scheduled")
    sent_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    open_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reply_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    failed_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_campaign_casts_camp", "camp_id", "status"),
    )


class LeadPointModel(Base):
    """Web & Event capture point (QR code, embedded web form, landing page)."""

    __tablename__ = "lead_points"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    camp_id: Mapped[str] = mapped_column(
        Text,
        ForeignKey("campaigns.id", ondelete="CASCADE"),
        nullable=False,
    )
    type: Mapped[str] = mapped_column(Text, nullable=False, default="qr")
    name: Mapped[str] = mapped_column(Text, nullable=False)
    school_id: Mapped[str | None] = mapped_column(Text)
    school_name: Mapped[str | None] = mapped_column(Text)
    utm_url: Mapped[str] = mapped_column(Text, nullable=False, default="")
    views_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    leads_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_lead_points_camp", "camp_id"),
    )


class AudienceModel(Base):
    """Audience segment: dynamic Smart CRM filter rule or static external import."""

    __tablename__ = "audiences"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    org_id: Mapped[str] = mapped_column(Text, nullable=False, default="gdu")
    name: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    source: Mapped[str] = mapped_column(Text, nullable=False, default="Smart CRM")
    rule: Mapped[dict | None] = mapped_column(JSON)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_audiences_org_source", "org_id", "source"),
    )


class AudienceMemberModel(Base):
    """Static member row for external imported audiences."""

    __tablename__ = "audience_members"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    aud_id: Mapped[str] = mapped_column(
        Text,
        ForeignKey("audiences.id", ondelete="CASCADE"),
        nullable=False,
    )
    lead_id: Mapped[str | None] = mapped_column(Text)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    phone: Mapped[str | None] = mapped_column(Text)
    email: Mapped[str | None] = mapped_column(Text)
    mkt_consent: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    dnc: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_audience_members_aud", "aud_id"),
    )


class LeadModel(Base):
    """Captured lead with attribution, consent audit fields, and Smart CRM sync status."""

    __tablename__ = "leads"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    org_id: Mapped[str] = mapped_column(Text, nullable=False, default="gdu")
    camp_id: Mapped[str | None] = mapped_column(
        Text,
        ForeignKey("campaigns.id", ondelete="SET NULL"),
    )
    lead_point_id: Mapped[str | None] = mapped_column(
        Text,
        ForeignKey("lead_points.id", ondelete="SET NULL"),
    )
    source: Mapped[str] = mapped_column(Text, nullable=False, default="Form")
    from_ch: Mapped[str | None] = mapped_column(Text)
    from_title: Mapped[str | None] = mapped_column(Text)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    phone: Mapped[str] = mapped_column(Text, nullable=False, default="")
    phone_normalized: Mapped[str] = mapped_column(Text, nullable=False, default="")
    email: Mapped[str | None] = mapped_column(Text)
    province: Mapped[str | None] = mapped_column(Text)
    program: Mapped[str] = mapped_column(Text, nullable=False, default="")
    consent_consult: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    consent_mkt: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    consent_at: Mapped[str | None] = mapped_column(Text)
    crm_synced: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    crm_external_id: Mapped[str | None] = mapped_column(Text)
    crm_stage: Mapped[str] = mapped_column(Text, nullable=False, default="Mới")
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_leads_org_camp", "org_id", "camp_id"),
        Index("ix_leads_phone_norm", "phone_normalized"),
        Index("ix_leads_crm_synced", "org_id", "crm_synced"),
    )


class LeadSocialAccountModel(Base):
    """Social profile linked to a lead via comment or inbox message."""

    __tablename__ = "lead_social_accounts"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    lead_id: Mapped[str] = mapped_column(
        Text,
        ForeignKey("leads.id", ondelete="CASCADE"),
        nullable=False,
    )
    platform: Mapped[str] = mapped_column(Text, nullable=False)
    account_name: Mapped[str] = mapped_column(Text, nullable=False)
    via: Mapped[str] = mapped_column(Text, nullable=False, default="Bình luận")
    post_title: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_lead_social_lead", "lead_id"),
    )


class LeadFeedbackModel(Base):
    """Lead reply/feedback log with sentiment analysis result."""

    __tablename__ = "lead_feedbacks"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    lead_id: Mapped[str] = mapped_column(
        Text,
        ForeignKey("leads.id", ondelete="CASCADE"),
        nullable=False,
    )
    via: Mapped[str] = mapped_column(Text, nullable=False, default="Điện thoại")
    platform: Mapped[str | None] = mapped_column(Text)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    sentiment: Mapped[str] = mapped_column(Text, nullable=False, default="neu")
    sentiment_edited: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    keywords: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        Index("ix_lead_feedbacks_lead", "lead_id", "created_at"),
    )
