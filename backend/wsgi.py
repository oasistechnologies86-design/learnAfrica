import eventlet

# Match Gunicorn's EventletWorker setup: keep os unpatched. Gunicorn's master
# uses os.write() for its signal wakeup pipe; replacing it with eventlet.green
# os.write can raise "do not call blocking functions from the mainloop" while
# the arbiter is handling a restart or shutdown.
eventlet.monkey_patch(os=False)

import os, sys, traceback
from dotenv import load_dotenv
load_dotenv()

from app import create_app
from app.main import socketio
from app.database import init_db, get_db
from app.crud import seed_admin, seed_demo_courses, seed_instructor_guide, backfill_orphan_lessons

# Create the Flask app
flask_app = create_app()

# Required schema initialization is fatal: do not serve requests against a
# missing or partially migrated database. Optional seed steps remain non-fatal.
def _safe_step(label, fn):
    try:
        fn()
        print(f'✅ startup: {label}')
    except Exception as e:
        print(f'❌ startup: {label} FAILED — {e}')
        traceback.print_exc(file=sys.stdout)

with flask_app.app_context():
    init_db(flask_app)
    print('✅ startup: init_db')
    _safe_step('seed_admin',           lambda: seed_admin(flask_app, get_db()))
    _safe_step('seed_demo_courses',    lambda: seed_demo_courses(flask_app, get_db()))
    _safe_step('backfill_orphan_lessons', lambda: backfill_orphan_lessons(flask_app, get_db()))
    _safe_step('seed_instructor_guide',lambda: seed_instructor_guide(flask_app, get_db()))

app = flask_app
