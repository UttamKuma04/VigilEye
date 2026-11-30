FROM python:3.10-slim

# 3.10 matches the interpreter the project was developed and tested against
# (the local venv is 3.10.10); mediapipe and the pinned opencv wheels are
# fussy about newer Pythons, so this is not worth "upgrading" casually.

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# opencv and mediapipe link against these even when no window is ever opened:
# libGL + libglib for cv2, libgomp for the ONNX / torch thread pools, and
# libEGL + libGLESv2 for MediaPipe's C bindings.
#
# Do not drop libegl1/libgles2. Without them MediaPipe's FaceLandmarker fails
# to load with "libEGL.so.1: cannot open shared object file", which
# engine.analyze_frame swallows into gaze=None — silently disabling gaze
# tracking, calibration, the liveness challenge and lip-movement speaker
# attribution, with nothing in the logs to show for it.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      libgl1 \
      libglib2.0-0 \
      libgomp1 \
      libegl1 \
      libgles2 \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt requirements-prod.txt ./

# torch defaults to a ~2.5GB CUDA build. This box has no GPU, so install the
# CPU wheel from PyTorch's own index first; the pinned versions then already
# satisfy requirements.txt and pip leaves them alone.
RUN pip install --upgrade pip \
 && pip install \
      --index-url https://download.pytorch.org/whl/cpu \
      torch==2.14.1 torchvision==0.29.1 \
 && pip install -r requirements-prod.txt

# Run as an unprivileged user: this process handles untrusted uploads
# (webcam frames and audio) all day.
RUN useradd --create-home --uid 10001 app

COPY --chown=app:app . /app

# ml_models is a mount point, not baked in — the weights are 47MB of binaries
# kept out of git, fetched to the host from S3 and mounted read-only.
RUN mkdir -p /app/media /app/staticfiles /app/ml_models \
 && chmod +x /app/scripts/entrypoint.sh \
 && chown -R app:app /app

USER app

EXPOSE 8000

ENTRYPOINT ["/app/scripts/entrypoint.sh"]
