
from fastapi import FastAPI

app = FastAPI(
    title="StudyFlow AI",
    description="AI-powered study management platform",
    version="0.0.1",
)


@app.get("/")
async def root():
    return {
        "message": "Welcome to StudyFlow AI API",
        "status": "running",
    }


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
    }
