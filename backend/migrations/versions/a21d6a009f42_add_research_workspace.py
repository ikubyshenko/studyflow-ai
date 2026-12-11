"""add research workspace and materials library

Revision ID: a21d6a009f42
Revises: d3179a5f215e
Create Date: 2026-12-11
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a21d6a009f42"
down_revision: Union[str, Sequence[str], None] = "d3179a5f215e"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("tasks", sa.Column("research_phase", sa.String(length=30), nullable=True))
    op.create_table(
        "research_projects",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("university", sa.String(length=200), nullable=True),
        sa.Column("education_level", sa.String(length=30), nullable=False),
        sa.Column("education_program", sa.String(length=200), nullable=True),
        sa.Column("topic", sa.String(length=500), nullable=True),
        sa.Column("final_deadline", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id"),
    )
    op.create_index(op.f("ix_research_projects_id"), "research_projects", ["id"], unique=False)
    op.create_index(op.f("ix_research_projects_project_id"), "research_projects", ["project_id"], unique=True)
    op.create_table(
        "research_sources",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("research_project_id", sa.Integer(), nullable=False),
        sa.Column("document_id", sa.Integer(), nullable=True),
        sa.Column("title", sa.String(length=500), nullable=False),
        sa.Column("authors", sa.String(length=500), nullable=True),
        sa.Column("publication_year", sa.Integer(), nullable=True),
        sa.Column("source_type", sa.String(length=40), nullable=False),
        sa.Column("url", sa.String(length=2000), nullable=True),
        sa.Column("citation", sa.Text(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["document_id"], ["documents.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["research_project_id"], ["research_projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_research_sources_id"), "research_sources", ["id"], unique=False)
    op.create_index(op.f("ix_research_sources_document_id"), "research_sources", ["document_id"], unique=False)
    op.create_index(op.f("ix_research_sources_research_project_id"), "research_sources", ["research_project_id"], unique=False)
    op.create_table(
        "research_journal",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("research_project_id", sa.Integer(), nullable=False),
        sa.Column("entry_date", sa.Date(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("completed_work", sa.Text(), nullable=True),
        sa.Column("results", sa.Text(), nullable=True),
        sa.Column("issues", sa.Text(), nullable=True),
        sa.Column("next_steps", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["research_project_id"], ["research_projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_research_journal_id"), "research_journal", ["id"], unique=False)
    op.create_index(op.f("ix_research_journal_research_project_id"), "research_journal", ["research_project_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_research_journal_research_project_id"), table_name="research_journal")
    op.drop_index(op.f("ix_research_journal_id"), table_name="research_journal")
    op.drop_table("research_journal")
    op.drop_column("tasks", "research_phase")
    op.drop_index(op.f("ix_research_sources_research_project_id"), table_name="research_sources")
    op.drop_index(op.f("ix_research_sources_document_id"), table_name="research_sources")
    op.drop_index(op.f("ix_research_sources_id"), table_name="research_sources")
    op.drop_table("research_sources")
    op.drop_index(op.f("ix_research_projects_project_id"), table_name="research_projects")
    op.drop_index(op.f("ix_research_projects_id"), table_name="research_projects")
    op.drop_table("research_projects")
