FROM nvidia/cuda:12.4.1-runtime-ubuntu22.04

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3.11 \
    python3.11-venv \
    python3-pip \
    ffmpeg \
    git \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN python3.11 -m pip install --upgrade pip && \
    python3.11 -m pip install -r requirements.txt && \
    python3.11 -m pip install --index-url https://download.pytorch.org/whl/cu124 torch==2.5.1 && \
    python3.11 -m pip install "diffusers>=0.33.1" "transformers>=4.49.0" "accelerate>=1.3.0" "safetensors>=0.4.5" "huggingface_hub>=0.28.0" sentencepiece==0.2.0 ftfy==6.3.1 imageio==2.36.1 imageio-ffmpeg==0.5.1

COPY app ./app
COPY .env.example ./.env.example

EXPOSE 8100

CMD ["python3.11", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8100"]
