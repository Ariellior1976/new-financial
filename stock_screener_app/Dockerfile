# Stage 1: Build the React Application
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# Stage 2: Build the FastAPI Application
FROM python:3.12-slim
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    sqlite3 \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend files
COPY backend/ ./backend/

# Copy the SQLite database template if needed
COPY screener_data.db .

# Copy built frontend from Stage 1
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

# Expose port
EXPOSE 8000

# Set environment variables (GEMINI_API_KEY should be passed during runtime)
ENV HOST=0.0.0.0
ENV PORT=8000

# Telegram alerts (optional): pass TELEGRAM_BOT_TOKEN at runtime (a bot made with @BotFather).
# Linked devices and shared accounts are kept in SQLite under backend/data, which is lost on restart
# unless that path has persistent storage (with Docker: -v alpha-data:/app/backend/data).
# Render's free plan has no disk: set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN to keep them in Turso Cloud.

# Start Uvicorn
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
