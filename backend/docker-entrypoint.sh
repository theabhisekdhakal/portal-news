#!/bin/sh
# Container entrypoint for the Django image. Two modes:
#
#   init     One-shot setup against DATABASE_URL, then exit: migrations plus
#            whichever seed steps are switched on below. docker-compose.yml
#            runs this as the `init` service, and `web` only starts after it
#            exits 0 — so setup runs once per `docker compose up`, not once
#            per gunicorn container. Re-run it any time with
#            `docker compose run --rm init`.
#
#   <cmd>    Anything else (the image's CMD is gunicorn): collectstatic, then
#            exec the command. INIT_ON_START=True also runs the init steps
#            first — only for a bare `docker run` with no init service.
#
# Each step is switched by an env var (see .env.example), so what runs on a
# server is decided by its .env, not by someone remembering a manual command:
#
#   RUN_MIGRATIONS     True   manage.py migrate
#   SEED_LOCATIONS     True   provinces / districts / municipalities / wards
#   SEED_CATEGORIES    True   news categories the frontend lays out by slug
#   SUPERADMIN_EMAIL   (unset) with SUPERADMIN_PASSWORD: create that superadmin,
#                             or reset its password to this value — .env is the
#                             source of truth for the superadmin login. Unset
#                             with DEBUG=True: dev login superadmin@newsportal.local
#                             / ChangeMe123! (see seed_superadmin)
#   SEED_DEV_ACCOUNTS  False  sample users sharing a PUBLIC dev password, plus
#                             sample articles — refused unless DEBUG=True
#
# Every seed command is idempotent (rows matched by code/slug), so leaving
# them on is how an extended list reaches an existing server on redeploy.
set -e

is_true() {
    case "$1" in True|true|1) return 0 ;; *) return 1 ;; esac
}

run_init() {
    if is_true "${RUN_MIGRATIONS:-True}"; then
        echo "init: applying migrations..."
        python manage.py migrate --noinput
    fi

    if is_true "${SEED_LOCATIONS:-True}"; then
        echo "init: seeding locations..."
        python manage.py seed_locations
    fi

    if is_true "${SEED_CATEGORIES:-True}"; then
        echo "init: seeding categories..."
        python manage.py seed_categories
    fi

    # Created or reset on every `up`, so the .env values are always the
    # working login — including right after a database flush.
    echo "init: seeding superadmin..."
    python manage.py seed_superadmin

    if is_true "${SEED_DEV_ACCOUNTS:-False}"; then
        # settings.py treats only the exact string 'True' as debug.
        if [ "${DEBUG:-True}" != "True" ]; then
            echo "init: refusing SEED_DEV_ACCOUNTS with DEBUG=False — those accounts share a public password." >&2
            exit 1
        fi
        echo "init: seeding dev accounts and sample articles..."
        python manage.py seed_editions
    fi
}

if [ "$1" = "init" ]; then
    run_init
    echo "init: done."
    exit 0
fi

if is_true "${INIT_ON_START:-False}"; then
    run_init
fi

echo "entrypoint: collecting static files..."
python manage.py collectstatic --noinput --clear

exec "$@"
