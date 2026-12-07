"""add parent task relationship

Revision ID: 38f699652670
Revises: 17a34bfc74b6
Create Date: 2026-12-07 04:08:51.023379

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '38f699652670'
down_revision: Union[str, Sequence[str], None] = '17a34bfc74b6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "tasks",
        sa.Column("parent_task_id", sa.Integer(), nullable=True),
    )

    op.create_index(
        op.f("ix_tasks_parent_task_id"),
        "tasks",
        ["parent_task_id"],
        unique=False,
    )

    op.create_foreign_key(
        "fk_tasks_parent_task_id_tasks",
        "tasks",
        "tasks",
        ["parent_task_id"],
        ["id"],
        ondelete="CASCADE",
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_tasks_parent_task_id_tasks",
        "tasks",
        type_="foreignkey",
    )

    op.drop_index(
        op.f("ix_tasks_parent_task_id"),
        table_name="tasks",
    )

    op.drop_column("tasks", "parent_task_id")
