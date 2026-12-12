from alembic import op
import sqlalchemy as sa

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "road_nodes",
        sa.Column("id", sa.String(length=40), primary_key=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("lat", sa.Float(), nullable=False),
        sa.Column("lng", sa.Float(), nullable=False),
    )
    op.create_table(
        "road_edges",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("source_id", sa.String(length=40), sa.ForeignKey("road_nodes.id"), nullable=False),
        sa.Column("target_id", sa.String(length=40), sa.ForeignKey("road_nodes.id"), nullable=False),
        sa.Column("distance_m", sa.Float(), nullable=False),
        sa.Column("pedestrian", sa.Boolean(), nullable=False),
        sa.Column("vehicle", sa.Boolean(), nullable=False),
    )
    op.create_table(
        "shelters",
        sa.Column("id", sa.String(length=40), primary_key=True),
        sa.Column("name", sa.String(length=140), nullable=False),
        sa.Column("address", sa.String(length=220), nullable=False),
        sa.Column("lat", sa.Float(), nullable=False),
        sa.Column("lng", sa.Float(), nullable=False),
        sa.Column("capacity", sa.Integer(), nullable=False),
        sa.Column("occupied", sa.Integer(), nullable=False),
        sa.Column("accessible", sa.Boolean(), nullable=False),
        sa.Column("contact", sa.String(length=40), nullable=False),
    )
    op.create_table(
        "hazard_reports",
        sa.Column("id", sa.String(length=40), primary_key=True),
        sa.Column("kind", sa.String(length=40), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("lat", sa.Float(), nullable=False),
        sa.Column("lng", sa.Float(), nullable=False),
        sa.Column("severity", sa.Integer(), nullable=False),
        sa.Column("verified", sa.Boolean(), nullable=False),
        sa.Column("reported_by", sa.String(length=100), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_hazard_reports_created_at", "hazard_reports", ["created_at"])
    op.create_table(
        "sos_pins",
        sa.Column("id", sa.String(length=40), primary_key=True),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("phone", sa.String(length=30), nullable=False),
        sa.Column("lat", sa.Float(), nullable=False),
        sa.Column("lng", sa.Float(), nullable=False),
        sa.Column("people", sa.Integer(), nullable=False),
        sa.Column("details", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_sos_pins_created_at", "sos_pins", ["created_at"])
    op.create_table(
        "volunteer_tasks",
        sa.Column("id", sa.String(length=40), primary_key=True),
        sa.Column("volunteer", sa.String(length=100), nullable=False),
        sa.Column("phone", sa.String(length=30), nullable=False),
        sa.Column("task", sa.String(length=220), nullable=False),
        sa.Column("lat", sa.Float(), nullable=False),
        sa.Column("lng", sa.Float(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_volunteer_tasks_created_at", "volunteer_tasks", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_volunteer_tasks_created_at", table_name="volunteer_tasks")
    op.drop_table("volunteer_tasks")
    op.drop_index("ix_sos_pins_created_at", table_name="sos_pins")
    op.drop_table("sos_pins")
    op.drop_index("ix_hazard_reports_created_at", table_name="hazard_reports")
    op.drop_table("hazard_reports")
    op.drop_table("shelters")
    op.drop_table("road_edges")
    op.drop_table("road_nodes")
