FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY ../prompts ./prompts 2>/dev/null || true
COPY ../sample_output ./sample_output 2>/dev/null || true
COPY ../reference ./reference 2>/dev/null || true

ENV PORT=8000

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port $PORT"]
