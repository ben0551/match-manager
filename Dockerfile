FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY server/server.py /app/server/server.py
COPY docs/ /app/docs/
RUN mkdir -p /app/data

EXPOSE 8000
CMD ["python", "/app/server/server.py"]
