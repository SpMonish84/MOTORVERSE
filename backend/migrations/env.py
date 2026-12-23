from alembic import context
from sqlalchemy import create_engine, pool

from app.core.config import Settings
from app.models.catalog import metadata

url = context.config.attributes.get("url") or Settings().url  # pyright: ignore[reportCallIssue]


if context.is_offline_mode():
    context.configure(url=url, target_metadata=metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    engine = create_engine(url, poolclass=pool.NullPool)
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=metadata)
        with context.begin_transaction():
            context.run_migrations()
