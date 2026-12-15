# The poller normally runs on the host because it owns the USB-RS485 adapter.
# This image is for Linux hosts where the device can be passed into a container:
#   docker compose -f docker-compose.prod.yml --profile poller up -d poller

FROM python:3.12-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends gcc libpq5 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY src ./src

ENV PYTHONPATH=/app/src \
    PYTHONUNBUFFERED=1

EXPOSE 8001

CMD ["python", "-m", "modbus_poller"]
