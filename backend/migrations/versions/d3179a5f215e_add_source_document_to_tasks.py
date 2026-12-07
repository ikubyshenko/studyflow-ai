"""add source document to tasks

Revision ID: d3179a5f215e
Revises: 44834b86bc7f
Create Date: 2026-12-07 05:14:09.554874

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd3179a5f215e'
down_revision: Union[str, Sequence[str], None] = '44834b86bc7f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "tasks",
        sa.Column("source_document_id", sa.Integer(), nullable=True),
    )

    op.create_index(
        "ix_tasks_source_document_id",
        "tasks",
        ["source_document_id"],
        unique=False,
    )

    op.create_foreign_key(
        "fk_tasks_source_document_id_documents",
        "tasks",
        "documents",
        ["source_document_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_tasks_source_document_id_documents",
        "tasks",
        type_="foreignkey",
    )

    op.drop_index(
        "ix_tasks_source_document_id",
        table_name="tasks",
    )

    op.drop_column("tasks", "source_document_id")
