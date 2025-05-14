FROM python:3.9-slim

WORKDIR /app

# Environment variables to suppress TensorFlow warnings
ENV TF_CPP_MIN_LOG_LEVEL=2
ENV PYTHONUNBUFFERED=1
ENV FLASK_APP=wsgi.py

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1-mesa-glx \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender1 \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements file
COPY requirements.txt .

# Install Python dependencies with specific optimization flags for CPU
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Create a directory for test videos if it doesn't exist
RUN mkdir -p resources

# Expose the port the app runs on
EXPOSE 5001

# Command to run the application
CMD ["gunicorn", "--bind", "0.0.0.0:5001", "wsgi:app"] 