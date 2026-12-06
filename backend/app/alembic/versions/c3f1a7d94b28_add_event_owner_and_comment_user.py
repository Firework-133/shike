"""add event owner and comment user

Revision ID: c3f1a7d94b28
Revises: f2b6dfcbd609
Create Date: 2026-12-06 12:40:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'c3f1a7d94b28'
down_revision = 'f2b6dfcbd609'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('event', sa.Column('owner_id', sa.Uuid(), nullable=True))
    op.create_index(op.f('ix_event_owner_id'), 'event', ['owner_id'], unique=False)
    op.create_foreign_key('fk_event_owner_id_user', 'event', 'user', ['owner_id'], ['id'], ondelete='SET NULL')

    op.add_column('comment', sa.Column('user_id', sa.Uuid(), nullable=True))
    op.create_index(op.f('ix_comment_user_id'), 'comment', ['user_id'], unique=False)
    op.create_foreign_key('fk_comment_user_id_user', 'comment', 'user', ['user_id'], ['id'], ondelete='SET NULL')


def downgrade():
    op.drop_constraint('fk_comment_user_id_user', 'comment', type_='foreignkey')
    op.drop_index(op.f('ix_comment_user_id'), table_name='comment')
    op.drop_column('comment', 'user_id')

    op.drop_constraint('fk_event_owner_id_user', 'event', type_='foreignkey')
    op.drop_index(op.f('ix_event_owner_id'), table_name='event')
    op.drop_column('event', 'owner_id')
