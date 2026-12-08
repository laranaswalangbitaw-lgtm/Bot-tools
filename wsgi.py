"""
WSGI entry point — use with gunicorn or uWSGI.

gunicorn:
  gunicorn -w 2 -b 0.0.0.0:5000 wsgi:app

uWSGI:
  uwsgi --http 0.0.0.0:5000 --module wsgi:app --master --processes 2
"""
import os
from app import app, init_db

init_db()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(debug=False, host="0.0.0.0", port=port)
