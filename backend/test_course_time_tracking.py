"""Regression coverage for cumulative, capped course study-time enforcement.

Run by the repository backend test workflow with the other backend/test_*.py files.
Uses a temporary SQLite database; it never touches production data.
"""
import os
import tempfile
from datetime import datetime, timedelta

_tmp = tempfile.NamedTemporaryFile(suffix='.db', delete=False)
_tmp.close()
os.environ['DATABASE_PATH'] = _tmp.name
os.environ.setdefault('SECRET_KEY', 'test-secret-not-for-production')

from app import create_app  # noqa: E402
from app.database import get_db, init_db, ensure_column  # noqa: E402
from app.security import generate_token  # noqa: E402

app = create_app()
app.config['TESTING'] = True
app.config['DATABASE'] = _tmp.name
app.config['USE_POSTGRES'] = False

with app.app_context():
    init_db(app)
    db = get_db()
    ensure_column(db, 'courses', 'min_time_seconds', 'INTEGER DEFAULT 0')
    ensure_column(db, 'courses', 'enforce_min_time', 'INTEGER DEFAULT 0')
    db.execute(
        "INSERT INTO users (id,name,email,password_hash,role,is_active,token_version) VALUES (?,?,?,?,?,1,0)",
        ('student-1', 'Study Student', 'study@example.com', 'unused', 'student')
    )
    db.execute(
        "INSERT INTO users (id,name,email,password_hash,role,is_active,token_version) VALUES (?,?,?,?,?,1,0)",
        ('student-2', 'Other Student', 'other@example.com', 'unused', 'student')
    )
    db.execute(
        """INSERT INTO courses
           (id,title,description,instructor_id,instructor_name,min_time_seconds,enforce_min_time)
           VALUES (?,?,?,?,?,?,?)""",
        ('course-1', 'Timed Course', 'Course for time tracking tests', 'instructor-1', 'Instructor', 120, 1)
    )
    db.execute(
        """INSERT INTO courses
           (id,title,description,instructor_id,instructor_name,min_time_seconds,enforce_min_time)
           VALUES (?,?,?,?,?,?,?)""",
        ('course-2', 'Disabled Course', 'Course with time tracking disabled', 'instructor-1', 'Instructor', 120, 0)
    )
    db.execute(
        'INSERT INTO user_enrollments (id,user_id,course_id) VALUES (?,?,?)',
        ('enrol-1', 'student-1', 'course-1')
    )
    db.execute(
        'INSERT INTO lessons (id,course_id,title,is_final) VALUES (?,?,?,?)',
        ('final-lesson', 'course-1', 'Final Examination', 1)
    )
    db.execute(
        'INSERT INTO lessons (id,course_id,title,is_final) VALUES (?,?,?,?)',
        ('normal-lesson', 'course-1', 'Lesson Test', 0)
    )
    db.execute(
        'INSERT INTO quizzes (id,course_id,lesson_id,title) VALUES (?,?,?,?)',
        ('final-quiz', 'course-1', 'final-lesson', 'Final Examination')
    )
    db.execute(
        'INSERT INTO quizzes (id,course_id,lesson_id,title) VALUES (?,?,?,?)',
        ('normal-quiz', 'course-1', 'normal-lesson', 'Lesson Test')
    )
    db.execute(
        '''INSERT INTO quiz_questions
           (id,quiz_id,question_text,options,correct_answer,question_type,"order")
           VALUES (?,?,?,?,?,?,?)''',
        ('normal-q1', 'normal-quiz', 'One plus one?', '["1","2"]', 1, 'mcq', 1)
    )
    db.commit()

with app.app_context():
    token_1 = generate_token('student-1', 'study@example.com', 'student', 0)
    token_2 = generate_token('student-2', 'other@example.com', 'student', 0)

client = app.test_client()
headers_1 = {'Authorization': f'Bearer {token_1}'}
headers_2 = {'Authorization': f'Bearer {token_2}'}
failures = []


def check(name, condition, detail=''):
    print(('PASS' if condition else 'FAIL') + f' — {name}' + (f' [{detail}]' if detail else ''))
    if not condition:
        failures.append(name)


def age_last_seen(seconds):
    with app.app_context():
        db = get_db()
        old = (datetime.utcnow() - timedelta(seconds=seconds)).isoformat()
        db.execute(
            'UPDATE time_tracking SET last_seen=? WHERE user_id=? AND course_id=?',
            (old, 'student-1', 'course-1')
        )
        db.commit()


def run_checks():
    # Initial policy and identity/course isolation.
    response = client.get('/api/courses/course-1/time', headers=headers_1)
    data = response.get_json() or {}
    check('time policy loads for the enrolled course',
          response.status_code == 200 and data.get('required_seconds') == 120 and data.get('spent_seconds') == 0,
          data)

    response = client.get('/api/courses/course-1/time', headers=headers_2)
    check('study time is isolated per student',
          response.status_code == 200 and (response.get_json() or {}).get('spent_seconds') == 0,
          response.get_json())

    response = client.get('/api/courses/course-2/time', headers=headers_1)
    check('study time is isolated per course',
          response.status_code == 200 and (response.get_json() or {}).get('enforce') is False,
          response.get_json())

    # The first heartbeat establishes a server timestamp but credits no time,
    # regardless of the amount claimed by the browser.
    response = client.post('/api/courses/course-1/time', headers=headers_1, json={'seconds': 9999, 'session_start': True})
    data = response.get_json() or {}
    check('first heartbeat establishes a baseline without crediting claimed time',
          response.status_code == 200 and data.get('added') == 0 and data.get('total_seconds') == 0,
          data)

    # A new visit resets the server clock without crediting the inactive
    # period between sessions.
    age_last_seen(3600)
    response = client.post('/api/courses/course-1/time', headers=headers_1,
                           json={'seconds': 1, 'session_start': True})
    data = response.get_json() or {}
    check('resuming a course does not credit time away from the course',
          response.status_code == 200 and data.get('total_seconds') == 0 and data.get('added') == 0,
          data)

    # Simulate elapsed server time. Each heartbeat credits only the server-
    # measured gap, capped by the configured remaining requirement.
    age_last_seen(60)
    response = client.post('/api/courses/course-1/time', headers=headers_1, json={'seconds': 9999})
    data = response.get_json() or {}
    check('heartbeat credits server elapsed time, not claimed seconds',
          response.status_code == 200 and data.get('total_seconds') == 60 and data.get('added') == 60,
          data)

    age_last_seen(60)
    response = client.post('/api/courses/course-1/time', headers=headers_1, json={'seconds': 9999})
    data = response.get_json() or {}
    check('last heartbeat stops exactly at required time',
          response.status_code == 200 and data.get('total_seconds') == 120 and data.get('met') is True,
          data)

    age_last_seen(60)
    response = client.post('/api/courses/course-1/time', headers=headers_1, json={'seconds': 9999})
    data = response.get_json() or {}
    check('later heartbeats cannot increase time beyond the requirement',
          response.status_code == 200 and data.get('total_seconds') == 120 and data.get('added') == 0,
          data)
    with app.app_context():
        stored = get_db().execute(
            'SELECT total_seconds FROM time_tracking WHERE user_id=? AND course_id=?',
            ('student-1', 'course-1')
        ).fetchone()
    check('stored total remains capped at the exact requirement',
          stored is not None and int(stored['total_seconds']) == 120,
          stored['total_seconds'] if stored else None)

    # Increasing the instructor requirement preserves accumulated time.
    with app.app_context():
        db = get_db()
        db.execute('UPDATE courses SET min_time_seconds=180 WHERE id=?', ('course-1',))
        db.commit()
    response = client.get('/api/courses/course-1/time', headers=headers_1)
    data = response.get_json() or {}
    check('raising the requirement preserves cumulative time',
          response.status_code == 200 and data.get('spent_seconds') == 120
          and data.get('required_seconds') == 180 and data.get('met') is False,
          data)

    # Final examinations are gated on both start and submit; ordinary lesson
    # tests remain available even when the course requirement is incomplete.
    response = client.post('/api/quizzes/final-quiz/start', headers=headers_1)
    data = response.get_json() or {}
    check('final examination start is blocked below the requirement',
          response.status_code == 403 and data.get('error') == 'time_gate',
          data)

    response = client.post('/api/quizzes/submit', headers=headers_1,
                           json={'quiz_id': 'final-quiz', 'attempt_id': 'unneeded-before-time-gate', 'answers': {}})
    data = response.get_json() or {}
    check('final examination submission is blocked below the requirement',
          response.status_code == 403 and data.get('error') == 'time_gate',
          data)

    response = client.post('/api/quizzes/normal-quiz/start', headers=headers_1)
    check('ordinary lesson test is not blocked by course study time',
          response.status_code == 200,
          response.get_json())

    # Disabled tracking must neither create a time row nor return an active
    # requirement to the student.
    response = client.post('/api/courses/course-2/time', headers=headers_1, json={'seconds': 90})
    data = response.get_json() or {}
    check('disabled policy does not credit study time',
          response.status_code == 200 and data.get('total_seconds', 0) == 0 and data.get('added', 0) == 0,
          data)
    with app.app_context():
        row = get_db().execute(
            'SELECT total_seconds FROM time_tracking WHERE user_id=? AND course_id=?',
            ('student-1', 'course-2')
        ).fetchone()
    check('disabled policy does not create a tracking record', row is None, row)


if __name__ == '__main__':
    try:
        run_checks()
    finally:
        try:
            os.unlink(_tmp.name)
        except OSError:
            pass
    if failures:
        raise SystemExit(f'{len(failures)} course study-time checks failed: {failures}')
    print('ALL COURSE STUDY-TIME CHECKS PASSED')
