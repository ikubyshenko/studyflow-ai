# StudyFlow AI

AI-powered study management platform.

## Tech Stack

### Frontend
- Next.js
- TypeScript
- Tailwind CSS
- shadcn/ui

### Backend
- Python
- FastAPI
- SQLAlchemy
- PostgreSQL

### Infrastructure
- Docker
- Redis
- Celery

## Project Structure

- backend/ — Backend application
- frontend/ — Frontend application

core - настройки, безопасность, конфигурация.
api - REST endpoints.
models - SQLAlchemy-модели базы данных.
schemas - Pydantic-схемы запросов и ответов.
services - бизнес-логика приложения.
main.py - точка входа FastAPI.

uvicorn app.main:app --reload

Docker:
Запустить базу
```docker compose up -d db```
Проверить состояние
```docker compose ps```
логи
```docker compose logs db```
Проверить подключение
```docker exec -it studyflow_db psql -U studyflow_user -d studyflow_db```