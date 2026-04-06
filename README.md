# Momentum Event Service

Manages events, venues, and ticket availability with Redis caching and outbox pattern for the Momentum ticketing platform.

## Features
- Event listing and detail with pagination
- Redis cache-aside with stampede protection
- Transactional outbox for reliable event propagation
- Prisma ORM with PostgreSQL
- Health checks with @nestjs/terminus

## Setup
```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

## Endpoints
| Method | Path | Description |
|--------|------|-------------|
| GET | /events | List published events |
| GET | /events/:id | Event details with tickets |
| GET | /health | Health check |
| GET | /docs | Swagger UI |

## Database
This service requires the `@momentum/database` Prisma schema. Copy or link the `prisma/` directory from the database package.

## Testing
```bash
npm test
```
