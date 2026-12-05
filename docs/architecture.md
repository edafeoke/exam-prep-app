# Architecture

The NestJS API is a modular monolith. Domain modules group each feature's controllers and services. All applications consume the shared request contracts and exchange JSON through the versioned REST API. PostgreSQL holds permanent server data. The separate BullMQ worker uses the same API package and Redis connection configuration.

| Boundary              | Responsibility                                                                                                                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mobile                | Expo Router navigation, Redux session and exam state, TanStack Query for server data, SQLite for the exam catalog and pending events, SecureStore for session credentials                             |
| Admin                 | Next.js App Router shell, shadcn components, React Hook Form and shared Zod validation, TanStack Query, same-origin API routes, HTTP-only admin session cookie                                        |
| API                   | Nest controllers, Zod request validation, services, PostgreSQL through Prisma, structured responses and request identifiers                                                                           |
| Worker                | Separate process consuming the single foundation BullMQ queue. A smoke job validates the round-trip and processor                                                                                     |
| Storage               | An injected S3-compatible adapter. The database uses object keys. A separate signing endpoint can be supplied if URLs must resolve outside the container network                                      |
| External integrations | Interfaces for Google identity, OTP, payment, AI tutoring, push and email. The initial adapters return unavailable. Only the separate token-based development account mechanism issues local sessions |

The API exposes `/api/v1/health` and documents the REST surface at `/api/docs`. Success responses have a `data` field. Errors carry `error.code`, `error.message` and `error.requestId`. Request validation errors may add details. API logs include method, path, status, duration and request ID. The admin proxy uses its designated REST endpoints for all server data.

The mobile outbox stores a stable event identifier and explicit account scope. The API accepts an exact retry and rejects reuse of an identifier for different data. This proves the sync path for exam selection. Later domain changes can add event kinds and conflict rules through the shared schema. Production scheduling, real identity providers, entitlements, reporting, ranked play and live tutoring are future module implementations.

Teacher-reviewed answer explanations are represented in PostgreSQL so later content packs can support offline feedback. The AI interface accepts the question, approved explanation, follow-up and optional selected answer. A later provider implementation can assist students online while the verified answer key remains the source for scoring.
