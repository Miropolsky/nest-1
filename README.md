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
- Auth: `handshake.auth.token` = access JWT (`POST /auth/login` или `/auth/register`)
- Events: `welcome`, `notification`, `echo`
- Test push: `POST /notifications/test` + `x-internal-api-key`

Клиент — Socket.IO. Postman → New → Socket.IO.

### Сценарий: перевод A → B с уведомлениями

У новых пользователей `balance = 0`, поэтому первый перевод без подготовки баланса вернёт отказ (insufficient funds). Проверка целиком:

1. **Зарегистрируйте двух пользователей** A и B (`POST /auth/register`), сохраните их `access_token` и `id` (`GET /profile/my`).
2. **Пополните баланс A** (API пополнения нет — локальный скрипт):

```bash
npm run seed:balance -- --id <A_ID>
# или: npm run seed:balance -- --login <A_LOGIN> --amount 100.00
```

3. **Подключите два Socket.IO-клиента** к `http://localhost:3001/notifications` (path `/socket.io`):
   - клиент A: `auth.token` = access JWT пользователя A
   - клиент B: `auth.token` = access JWT пользователя B  
     Оба должны получить `welcome`.
4. **Сделайте перевод** от A к B:

```http
POST /users/transfer
Authorization: Bearer <A_access_token>
Content-Type: application/json

{ "amount": "10.00", "recipientId": <B_ID> }
```

5. **Ожидание:** после успешного ответа оба сокета (A и B) получают событие `notification` с полями `eventId`, `fromUserId`, `toUserId`, `amount`, `occurredAt`. Если баланс A недостаточен, HTTP вернёт 400 и события `notification` не будет.

## Scripts

```bash
npm run start:dev                 # user-service
npm run start:notification:dev
npm run build:user && npm run start:prod
npm run build:notification && npm run start:notification:prod
npm run migration:run
npm run seed:balance -- --id <userId>   # local demo top-up
npm test
npm run lint
```
