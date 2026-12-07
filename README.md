# nest-monorepo

`user-service` — REST API, переводы, outbox → Kafka  
`notification-service` — Socket.IO, Kafka consumer  
`@app/common` — logger, JWT, HTTP errors, `TransferNotification`

## Quick start

```bash
npm install
cp .env.example .env
docker compose up -d
npm run migration:run
npm run start:dev
npm run start:notification:dev
```

|                        |                                          |
| ---------------------- | ---------------------------------------- |
| User API / Swagger     | http://localhost:3000 · `/api`           |
| Notification HTTP / WS | http://localhost:3001 · `/notifications` |
| Metrics (Prometheus)   | http://localhost:3001/metrics            |
| Postgres               | `localhost:5432`                         |
| Redis                  | `localhost:6379`                         |
| MinIO                  | http://localhost:9000 · console `:9001`  |
| Kafka                  | `localhost:9092`                         |
| Kafka UI               | http://localhost:8080                    |
| MongoDB                | `localhost:27017` (db `notifications`)   |

## Health

| Endpoint            | Meaning                                       |
| ------------------- | --------------------------------------------- |
| `GET /health/live`  | process up                                    |
| `GET /health/ready` | deps up; **503** while draining after SIGTERM |

User ready: Postgres + Kafka. Notification ready: MongoDB + Kafka.

## Socket.IO

- URL: `http://localhost:3001/notifications`, path `/socket.io`
- Auth: `handshake.auth.token` = access JWT (`POST /auth/login`)
- Events: `welcome`, `notification`, `echo`
- Test push: `POST /notifications/test` + `x-internal-api-key`

Клиент - Socket.IO. Postman → New → Socket.IO.

## Scripts

```bash
npm run start:dev                 # user-service
npm run start:notification:dev
npm run build:user && npm run start:prod
npm run build:notification && npm run start:notification:prod
npm run migration:run
npm test
npm run lint
```
