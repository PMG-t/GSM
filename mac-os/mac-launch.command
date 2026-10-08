#!/bin/bash
# activate the virtual environment and run the Flask app
cd "$(dirname "$0")" || exit 1

source venv/bin/activate && flask --app src/gsm/app.py run --debug
