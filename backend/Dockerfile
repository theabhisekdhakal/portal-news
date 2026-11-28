# Django API image — served by gunicorn on :8000 behind docker-entrypoint.sh
# (collectstatic on boot; migrations + seeds run in its `init` mode — see
# docker-compose.yml). See docker-compose.yml for the
# Postgres/Redis services this expects, and .env.example for required vars.

FROM python:3.12-slim-bookworm AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# psycopg2-binary ships its own libpq, so no libpq-dev/gcc needed here.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Windows checkouts don't preserve the unix exec bit, so set it explicitly
# rather than relying on what git stored.
RUN chmod +x docker-entrypoint.sh

RUN addgroup --system --gid 1001 django \
    && adduser --system --uid 1001 --gid 1001 --no-create-home django \
    && mkdir -p /app/staticfiles /app/media \
    && chown -R django:django /app

USER django

EXPOSE 8000

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["gunicorn", "core.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "3"]
