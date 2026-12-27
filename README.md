# Social App API

A social networking backend built with TypeScript and Express 5: accounts, follows, privacy-aware posts, threaded comments, reactions, notifications, and real-time private and group chat.

![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2022.12-339933?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-node--redis%206-DC382D?logo=redis&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.8-010101?logo=socketdotio&logoColor=white)
![GraphQL](https://img.shields.io/badge/GraphQL-partial-E10098?logo=graphql&logoColor=white)

> **Type:** Backend API (REST, Socket.IO, and a small GraphQL endpoint). No frontend is included.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
  - [Conventions](#conventions)
  - [Authentication endpoints](#authentication-endpoints)
  - [User endpoints](#user-endpoints)
  - [Follow endpoints](#follow-endpoints)
  - [Post endpoints](#post-endpoints)
  - [Comment endpoints](#comment-endpoints)
  - [Notification endpoints](#notification-endpoints)
  - [Chat endpoints](#chat-endpoints)
  - [Socket.IO events](#socketio-events)
  - [GraphQL](#graphql)
- [Authentication and Security](#authentication-and-security)
- [Database Design](#database-design)
- [Error Handling](#error-handling)
- [Testing](#testing)
- [Deployment](#deployment)
- [Known Limitations](#known-limitations)
- [Future Improvements](#future-improvements)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

Social App API is the server side of a social network. It gives a web or mobile client everything needed to:

- register and sign in with email and password (verified by one-time code) or with Google;
- follow other users, with approval required for private accounts;
- publish posts visible to everyone, to friends only, or to the author only;
- discuss posts through comments, replies, and reactions;
- receive in-app and push notifications;
- chat one-to-one or in groups in real time.

It is aimed at developers building a social client on top of it, and at contributors who want a modular Express + Mongoose codebase to work in.

**Terminology:** two users are **friends** when each follows the other and both follows are accepted.

## Features

| Area | What is implemented |
|---|---|
| **Accounts** | Email sign-up with OTP confirmation, login, Google sign-in, password reset by OTP, access/refresh tokens, token rotation, logout from one device or all |
| **Profiles** | Own and public profiles, partial privacy for private accounts, profile editing, profile and cover images, public/private switch |
| **Social graph** | Follow and unfollow, follow requests (accept/reject), friend list, user search, follow suggestions |
| **Posts** | Create, update, delete, list, image attachments, mentions, `public` / `friends` / `onlyMe` visibility, reactions |
| **Comments** | Comments and replies with one image, mentions, reactions, pagination |
| **Notifications** | Stored notifications, unread count, mark one or all as read, Firebase push |
| **Chat** | Private and group messaging over Socket.IO, group creation among friends, message history |
| **Files** | S3-compatible storage, server-side upload, presigned upload and download URLs |
| **Protection** | Zod validation, bcrypt hashing, encrypted phone numbers, token revocation, rate limiting, file signature checks |

Reactions are `like`, `love`, `sad`, and `happy`. Sending the same reaction again removes it; sending a different one replaces it.

## Technology Stack

| Category | Technology | Role in this project |
|---|---|---|
| Runtime and language | Node.js, TypeScript 7 | Typed source compiled by `tsc` to CommonJS in `dist/` |
| Framework | Express 5 | Routing and middleware; async errors reach the error handler |
| Database | MongoDB | Users, follows, posts, comments, notifications, chats |
| ODM | Mongoose 9 | Schemas, hooks, virtuals, aggregation-pipeline updates |
| Cache / state | Redis (`redis` 6) | OTPs, revoked tokens, socket IDs, push device tokens |
| Authentication | `jsonwebtoken`, `google-auth-library` | JWT issue and verification; Google ID token verification |
| Hashing / encryption | `bcrypt`, `node:crypto` | Passwords and OTPs; AES-256-CBC for phone numbers |
| Validation | Zod 4 | Body, params, query, file, and socket payload schemas |
| Real time | Socket.IO 4 | Chat events and session disconnection |
| Query API | GraphQL 17, `graphql-http` | `/graphql` endpoint |
| Uploads | Multer, `file-type` | In-memory multipart parsing and content-based type detection |
| Object storage | AWS SDK v3 | Any S3-compatible bucket (configured through `R2_ENDPOINT`) |
| Email | Nodemailer (Gmail) | OTP delivery |
| Push | Firebase Admin | Cloud Messaging |
| Rate limiting | `express-rate-limit` | Global and authentication limits |
| Development | `nodemon`, `concurrently`, `cross-env`, `dotenv` | Watch mode and environment loading |

## Architecture

The application is a single modular monolith. One Node.js process serves HTTP, GraphQL, and WebSocket traffic.

```mermaid
flowchart LR
    Client([Client])

    subgraph Server[Node.js process]
        MW[Global middleware<br/>JSON, CORS, rate limit]
        REST[REST routers]
        GQL[GraphQL handler]
        WS[Socket.IO gateway]
        SVC[Services]
        REPO[Repositories]
    end

    Mongo[(MongoDB)]
    Redis[(Redis)]
    S3[(S3-compatible storage)]
    FCM[Firebase Cloud Messaging]
    Mail[Gmail SMTP]
    Google[Google Identity]

    Client -->|HTTP| MW
    MW --> REST
    MW --> GQL
    Client <-->|WebSocket| WS
    REST --> SVC
    GQL --> SVC
    WS --> SVC
    SVC --> REPO --> Mongo
    SVC --> Redis
    SVC --> S3
    SVC --> FCM
    SVC --> Mail
    SVC --> Google
```

### Layers

| Layer | Location | Responsibility |
|---|---|---|
| Controller | `src/modules/*/*.controller.ts` | Declares routes and their middleware chain, calls a service |
| Validation | `src/modules/*/*.validation.ts` | Zod schemas for the module |
| Service | `src/modules/*/*.service.ts` | Business rules, authorization on resources, side effects |
| Repository | `src/DB/repositories/` | Generic data access (`MainRepo<T>`) specialised per model |
| Model | `src/DB/models/` | Mongoose schemas, indexes, hooks, virtuals |
| Common | `src/common/` | Tokens, storage, push, email, security, exceptions, shared types |

### Request lifecycle

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Global middleware
    participant A as authentication / authorization
    participant V as Upload and Validation
    participant S as Service
    participant D as MongoDB / Redis

    C->>G: HTTP request
    G->>A: Parse JSON, apply CORS and rate limit
    A->>D: Verify JWT, load user, check revocation
    A->>V: req.user and req.payload set
    V->>S: Parsed files and validated input
    S->>D: Read and write
    D-->>S: Documents
    S-->>C: responseFormatter: { message, status, data, extra }
    Note over A,S: Any thrown error goes to globalError
```

### Data flow example: a comment

1. The service checks that the caller is allowed to see the post.
2. An optional image is uploaded to object storage.
3. The comment is saved. If saving fails, the uploaded image is deleted.
4. A notification is stored for the post author and pushed to their devices. Notification failures are logged and do not fail the request.

## Project Structure

```text
.
├── package.json
├── tsconfig.json
└── src
    ├── index.ts                  # Entry point, calls bootstrap()
    ├── app.bootstrap.ts          # Express app, connections, routes, Socket.IO, 404 and error handlers
    ├── config
    │   └── config.service.ts     # Loads .env.<NODE_ENV> and exports typed settings
    ├── DB
    │   ├── connection.db.ts      # MongoDB connection
    │   ├── redis.connection.ts   # Redis client and helper methods
    │   ├── models/               # user, follow, post, comment, notification, chat
    │   └── repositories/         # main.repo.ts (generic) plus one repository per model
    ├── middleware
    │   ├── authentication.middleware.ts   # JWT checks for REST, GraphQL, and sockets
    │   ├── authorization.middleware.ts    # Role checks
    │   ├── validation.middleware.ts       # Zod validation
    │   ├── multer.middleware.ts           # Upload handling
    │   ├── response.middleware.ts         # Success response envelope
    │   └── error.middleware.ts            # Global error handler
    ├── modules
    │   ├── auth/                 # Sign-up, login, OTP, Google, password reset
    │   ├── user/                 # Profiles, images, search, follow requests (+ gql/)
    │   ├── follow/               # Follow and unfollow
    │   ├── post/                 # Posts and reactions (+ gql/)
    │   ├── comment/              # Comments, replies, reactions
    │   ├── notification/         # Notification storage and push orchestration
    │   ├── chat/                 # REST history and groups (+ gateway/ for socket events)
    │   ├── gateway/              # Socket.IO server and session rooms
    │   └── graphql/              # Root GraphQL schema
    ├── common
    │   ├── events/               # Email event emitter
    │   ├── exception/            # AppException hierarchy
    │   ├── interface/            # TypeScript interfaces
    │   ├── security/             # Hashing and encryption
    │   ├── service/              # token, s3, notification (FCM), cloudinary (unused)
    │   └── utils/                # Enums, shared Zod rules, email, multer, sorting
    └── types/express.d.ts        # Express Request augmentation
```

## Getting Started

### Prerequisites

| Requirement | Notes |
|---|---|
| Node.js **22.12 or newer** (22.x, 24.x, or 26+) | Required by `graphql`, `firebase-admin`, and `file-type`. On Node below 24.12, npm prints engine warnings for two Firebase sub-packages |
| npm | `package-lock.json` is included |
| MongoDB 4.2+ | Update pipelines require 4.2 or newer |
| Redis | Required at startup |
| S3-compatible bucket | For all file features |
| Firebase project | A service account key is required at startup |
| Gmail account with an App Password | For OTP email |
| Google OAuth web client ID | Only for Google sign-in |

### 1. Clone and install

```bash
git clone https://github.com/Eslam-Alaa-ElDeen/social_app.git
cd socail-app
npm ci
```

### 2. Configure environment variables

Create `src/config/.env.development` using the [template below](#environment-variables).

### 3. Set up MongoDB and Redis

Start both services, or use hosted instances, and put their URIs in `DB_URI` and `REDIS_URI`. There are no migrations or seed scripts. Mongoose creates collections and indexes on use.

### 4. Configure external services

**Firebase.** In the Firebase console, generate a service account private key and save it at this exact path, which is hard-coded in `notification.service.ts`:

```text
src/config/socail-app-eslam-firebase-adminsdk-fbsvc-2d115f5557.json
```

The file is listed in `.gitignore`. Never commit it.

**Object storage.** Create a bucket and an access key. If browsers will upload through presigned URLs, allow `PUT` from your client origin in the bucket's CORS rules.

**Email.** Enable 2-Step Verification on the Gmail account and create an App Password for `APP_PASSWORD`.

**Google sign-in.** Create an OAuth web client and set its ID as `WEB_CLIENT_ID`.

### 5. Run in development

```bash
npx tsc               # first build
npm run start:conc    # recompile on change and restart the server
```

| Command | What it does |
|---|---|
| `npm start` | Runs `dist/index.js` with nodemon and `NODE_ENV=development`. Does **not** compile. |
| `npm run start:conc` | Runs `tsc --watch` and nodemon together |

Run commands from the project root: configuration paths are resolved from the working directory.

Verify the server:

```bash
curl http://localhost:7000/
```

```json
{ "message": "welcome to eslam alaa server" }
```

Use your `PORT` value if it is not `7000`.

### 6. Build and run for production

There are no `build` or production start scripts, so use the commands directly:

```bash
npx tsc
NODE_ENV=production node dist/index.js
```

On Windows PowerShell:

```powershell
npx tsc
$env:NODE_ENV="production"; node dist/index.js
```

## Environment Variables

Variables are read from `src/config/.env.<NODE_ENV>`. Variables already set in the process environment take precedence. The application does not validate them at startup.

| Variable | Description | Required | Example |
|---|---|---|---|
| `NODE_ENV` | Selects the env file. Set in the shell, not inside the file. | No (`development`) | `production` |
| `PORT` | HTTP and WebSocket port | No (`7000`) | `3000` |
| `DB_URI` | MongoDB connection string | Yes | `mongodb://localhost:27017/social_app` |
| `REDIS_URI` | Redis connection string | Yes | `redis://localhost:6379` |
| `SALT` | bcrypt cost factor | No (`10`) | `12` |
| `ENCRYPTION_KEY` | AES-256 key, **exactly 32 bytes** | Yes | `<32-character-random-string>` |
| `IVLENGTH` | AES IV length; keep at 16 | No (`16`) | `16` |
| `ACCESS_TOKEN_SIGNATURE` | Access token secret | Yes | `<long-random-secret>` |
| `ACCESS_TOKEN_EXPIRES_IN` | Access token lifetime in **seconds** | Yes | `3600` |
| `REFRESH_TOKEN_SIGNATURE` | Refresh token secret, different from the access secret | Yes | `<another-long-random-secret>` |
| `REFRESH_TOKEN_EXPIRES_IN` | Refresh token lifetime in **seconds** | Yes | `604800` |
| `APP_EMAIL` | Gmail sender address | For OTP email | `you@gmail.com` |
| `APP_PASSWORD` | Gmail App Password | For OTP email | `<app-password>` |
| `PROJECT_NAME` | Email sender name | No (`Social App`) | `Social App` |
| `WEB_CLIENT_ID` | Google OAuth client ID | For Google sign-in | `<id>.apps.googleusercontent.com` |
| `AWS_REGION` | Storage region | For files | `auto` |
| `R2_ENDPOINT` | S3-compatible endpoint URL | For files | `https://<account-id>.r2.cloudflarestorage.com` |
| `AWS_BUCKET_NAME` | Bucket name | For files | `social-app` |
| `AWS_ACCESS_KEY` | Storage access key ID | For files | `<access-key-id>` |
| `AWS_SECRET_ACCESS_KEY` | Storage secret | For files | `<secret-access-key>` |
| `ALLOWED_ORIGINS` | Parsed but **not applied** to CORS | No | `http://localhost:5173` |
| `BREVO_API_KEY` | Loaded but **unused** | No | |
| `CLOUDINARY_CLOUD_NAME` | Used only by the unused Cloudinary service | No | |
| `CLOUDINARY_API_KEY` | Same as above | No | |
| `CLOUDINARY_API_SECRET` | Same as above | No | |

<details>
<summary><strong>Template for <code>.env.development</code></strong></summary>

```dotenv
PORT=7000
DB_URI=mongodb://localhost:27017/social_app
REDIS_URI=redis://localhost:6379

SALT=12
ENCRYPTION_KEY=replace_with_exactly_32_bytes_xx
IVLENGTH=16

ACCESS_TOKEN_SIGNATURE=replace_me
ACCESS_TOKEN_EXPIRES_IN=3600
REFRESH_TOKEN_SIGNATURE=replace_me_too
REFRESH_TOKEN_EXPIRES_IN=604800

APP_EMAIL=you@gmail.com
APP_PASSWORD=replace_me
PROJECT_NAME=Social App

WEB_CLIENT_ID=replace_me.apps.googleusercontent.com

AWS_REGION=auto
R2_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
AWS_BUCKET_NAME=replace_me
AWS_ACCESS_KEY=replace_me
AWS_SECRET_ACCESS_KEY=replace_me
```

</details>

## API Reference

### Conventions

**Base URL:** `http://localhost:<PORT>` (no `/api` prefix or version segment).

**Authentication:** protected endpoints require `Authorization: Bearer <access_token>`.

**Access labels used below**

| Label | Meaning |
|---|---|
| Public | No token |
| User/Admin | Valid access token and role `user` or `admin` |
| User only | Valid access token and role `user` |
| Authenticated | Valid access token, no role check |
| Refresh token | Valid **refresh** token in the `Authorization` header |

**Success envelope**

```json
{
  "message": true,
  "status": 200,
  "data": {},
  "extra": "optional text"
}
```

`data` and `extra` are omitted when empty. Examples below show only what differs.

**Paginated `data`**

```json
{
  "dataInfo": { "count": 42, "totalPages": 5, "page": 1, "limit": 10 },
  "data": []
}
```

**Common errors** (not repeated per endpoint)

| Status | When |
|---|---|
| `400` | Validation failed, or malformed JSON |
| `401` | Missing or malformed `Authorization` header, or revoked session |
| `403` | Role not allowed |
| `404` | Unknown route, or the token's user no longer exists |
| `427` | Global rate limit exceeded (non-standard code) |
| `500` | Unhandled errors, including **expired or invalid JWTs** and most upload errors |

**IDs** are MongoDB ObjectIds. Routes are case-sensitive, and trailing slashes matter inside modules.

**Uploads** use `multipart/form-data`, accept JPEG, PNG, and GIF, and are limited to 5 MB per file.

### Authentication endpoints

<details open>
<summary><strong>7 endpoints under <code>/auth</code>, all public</strong></summary>

**Shared field rules**

| Field | Rule |
|---|---|
| `email` | Valid, up to 254 characters, lower-cased. Domain must be `gmail.com`, `outlook.com`, `hotmail.com`, `live.com`, `yahoo.com`, `icloud.com`, `proton.me`, or `protonmail.com` |
| `password` | 8 to 128 characters with uppercase, lowercase, digit, and special character |
| `otp` | String of exactly 6 characters |

Routes marked **limited** share one limiter: 10 requests per IP per 15 minutes, then `429` with `{ "message": "Too many attempts, please try again later" }`.

#### `POST /auth/signup`

Creates an unconfirmed account and emails a 6-digit code.

| Body field | Rule |
|---|---|
| `fName`, `lName` | Required, 2 to 30 characters |
| `email`, `password` | Required, see above |
| `cPassword` | Required, must equal `password` |
| `age` | Integer 20 to 80. Optional in validation but **required by the database** |
| `phone` | Exactly 11 digits. Optional in validation, but omitting it currently causes `500` |
| `gender` | Optional: `male` (default) or `female` |

```json
{
  "fName": "Sara",
  "lName": "Ali",
  "email": "sara@gmail.com",
  "password": "Str0ng!Pass",
  "cPassword": "Str0ng!Pass",
  "age": 25,
  "phone": "01000000000",
  "gender": "female"
}
```

`201`:

```json
{
  "message": true,
  "status": 201,
  "data": { "fName": "Sara", "lName": "Ali", "email": "sara@gmail.com", "gender": "female", "age": 25 },
  "extra": "user signup successfully"
}
```

Errors: `409` email already registered.

#### `PATCH /auth/confirm_otp` (limited)

Confirms the email address.

```json
{ "email": "sara@gmail.com", "otp": "123456" }
```

`200`: `{ "message": true, "status": 200 }`

Errors: `400` unknown or already confirmed user, expired or wrong code. `429` after 5 wrong codes, which invalidates the code.

#### `POST /auth/resend_otp`

Body: `{ "email": "sara@gmail.com" }`. Returns `200`.

Errors: `400` user unknown or already confirmed. `409` the previous code is still valid. `429` more than 3 codes requested in the window.

#### `POST /auth/login` (limited)

| Body field | Rule |
|---|---|
| `email`, `password` | Required, see above |
| `FCM` | Optional Firebase device token for push notifications |

`201`:

```json
{
  "message": true,
  "status": 201,
  "data": { "access_token": "<jwt>", "refresh_token": "<jwt>" },
  "extra": "user signup successfully"
}
```

The `extra` text is what the code returns for login. Previously registered devices receive a "new login" push.

Errors: `403` email not confirmed. `404` wrong email or password.

#### `POST /auth/login-gmail`

Signs in, or registers, with a Google ID token. This route has no Zod validation.

```json
{ "idToken": "<google-id-token>" }
```

`201` for a new account, `200` for an existing one. `data` holds `access_token` and `refresh_token`.

Errors: `400` Google email not verified. `409` the email belongs to a password account. `500` invalid token.

#### `POST /auth/forget_password_send_otp` (limited)

Body: `{ "email": "sara@gmail.com" }`.

`200`: `{ "message": true, "status": 200, "extra": "otp sent successfully" }`

Errors: `400` no confirmed password account. `409` / `429` as for resend.

#### `PATCH /auth/update_password` (limited)

Resets the password with the emailed code and ends existing sessions.

```json
{ "email": "sara@gmail.com", "otp": "123456", "newPassword": "N3w!Password" }
```

`200`: `{ "message": true, "status": 200, "extra": "password updated successfully" }`

Errors: `400` unknown user, expired or wrong code. `429` too many wrong codes.

</details>

### User endpoints

<details>
<summary><strong>17 endpoints under <code>/user</code></strong></summary>

#### Summary

| Method | Path | Access |
|---|---|---|
| GET | `/user/profile` | User/Admin |
| GET | `/user/profile/:id` | User/Admin |
| PATCH | `/user/profile` | User/Admin |
| POST | `/user/rotate-token` | Refresh token |
| POST | `/user/logout` | Authenticated |
| PATCH | `/user/privacy` | User/Admin |
| PATCH | `/user/profile-image` | User/Admin |
| PATCH | `/user/cover-images` | User/Admin |
| GET | `/user/image/*path` | **Public** |
| POST | `/user/uploads/presigned-url` | User/Admin |
| POST | `/user/api/media/confirm` | User/Admin |
| GET | `/user/uploads/presigned-url/*path` | User/Admin |
| GET | `/user/users/search` | User/Admin |
| GET | `/user/suggestions` | User/Admin |
| GET | `/user/follows/requests` | User/Admin |
| PATCH | `/user/follows/requests/:followerId/accept` | User/Admin |
| DELETE | `/user/follows/requests/:followerId/reject` | User/Admin |

#### `GET /user/profile`

Returns your profile, friends, and groups. Each group includes only its latest message.

```json
{
  "data": {
    "user": {
      "_id": "665f1c2e9b1d4a0012a3b4c5",
      "name": "Sara Ali",
      "email": "sara@gmail.com",
      "gender": "female",
      "image": null,
      "friends": [{ "_id": "665f1c2e9b1d4a0012a3b4c6", "fName": "Omar", "lName": "Said", "fullName": "Omar Said" }]
    },
    "groups": [
      {
        "_id": "665f1c2e9b1d4a0012a3b4d0",
        "group": "Study",
        "participants": ["665f1c2e9b1d4a0012a3b4c5", "665f1c2e9b1d4a0012a3b4c6"],
        "roomId": "6f1c0c9e-0000-4000-8000-000000000000",
        "messages": []
      }
    ]
  },
  "extra": "done on search"
}
```

#### `GET /user/profile/:id`

Path: `id` (ObjectId).

```json
{
  "data": {
    "fName": "Omar",
    "lName": "Said",
    "profilePicture": "social_app/User/<id>/profile/<uuid>__me.png",
    "age": 27,
    "profileStatus": "public",
    "gender": "male",
    "followersCount": 12,
    "followingCount": 8
  }
}
```

For a private account you do not follow, `age` and `gender` are omitted. Errors: `404` user not found.

#### `PATCH /user/profile`

At least one of `fName`, `lName` (2 to 30), `age` (20 to 80), or `phone` (11 digits).

```json
{ "fName": "Sarah", "age": 26 }
```

`200`: `data` contains `fName`, `lName`, `phone`, `age`. `phone` is returned in its **encrypted** form.

#### `POST /user/rotate-token`

Issues a new token pair. Send the refresh token as the Bearer token. No body.

`200`: `data` holds `access_token` and `refresh_token`; `extra` is `"token rotated successfully"`. The old pair is revoked and its sockets are disconnected.

Errors: `409` the current access token still has more than 5 minutes left.

#### `POST /user/logout`

A JSON body is required, even if empty (`{}`). Unknown fields are rejected.

| Field | Value |
|---|---|
| `actions` | Number: `1` this session (default), `0` all sessions |

```json
{ "actions": 0 }
```

`200`: `extra` is `"users logged out successfully"` or `"user logged out successfully"`.

#### `PATCH /user/privacy`

Body: `{ "status": "private" }` (`private` or `public`; no other fields).

```json
{ "message": "Account set to private", "status": 200, "data": "private" }
```

Errors: `409` the account already has that status.

#### `PATCH /user/profile-image`

Multipart field `attachment` (one file; send it, because a missing file returns `500`). Replaces and deletes the previous image. `data` is the new object key.

#### `PATCH /user/cover-images`

Multipart field `attachments` (one or more files). Replaces the cover list. `data` is an array of object keys. Old objects are not deleted.

#### `GET /user/image/*path`

Streams an object by its key, for example `/user/image/social_app/User/<id>/profile/<file>`.

| Query | Rule |
|---|---|
| `download` | `true` or `false` |
| `filename` | 1 to 255 characters, used when downloading |

Returns the raw file. Errors: `500` object not found.

#### `POST /user/uploads/presigned-url`

Returns a URL for uploading directly to storage. Parameters go in the **query string** and are not validated, so send all three.

| Query | Example |
|---|---|
| `fileName` | `me.png` |
| `ContentType` | `image/png` |
| `expiresIn` | `3600` (seconds) |

```json
{ "data": { "url": "https://<presigned-url>", "Key": "social_app/User/<id>/profile/<uuid>__me.png" } }
```

#### `POST /user/api/media/confirm`

Attaches a directly uploaded object to your profile.

```json
{ "key": "social_app/User/<id>/profile/<uuid>__me.png", "type": "profile" }
```

`type` is `profile` or `cover`. Other values succeed without saving anything. `data` is the key.

Errors: `400` missing key or already attached. `401` key belongs to another user. `500` object not uploaded.

#### `GET /user/uploads/presigned-url/*path`

Returns a one-hour download URL (a string in `data`) for the object key in the path. Query `download=true` forces an attachment download.

#### `GET /user/users/search`

| Query | Rule |
|---|---|
| `page` | Integer, 1 or more (default 1) |
| `limit` | 1 to 100 (default 10) |
| `search` | Up to 100 characters, case-insensitive regex on full name |
| `sort` | Field name, prefix `-` for descending (default `-createdAt`) |

Other query parameters are rejected. You are excluded from the results.

```json
{
  "data": {
    "dataInfo": { "count": 1, "totalPages": 1, "page": 1, "limit": 10 },
    "data": [
      {
        "_id": "665f1c2e9b1d4a0012a3b4c6",
        "fName": "Omar",
        "lName": "Said",
        "fullName": "Omar Said",
        "profilePicture": null,
        "profileStatus": "public",
        "isPrivate": false
      }
    ]
  }
}
```

#### `GET /user/suggestions`

Users you have no follow or pending request for, newest first. Query: `page`, `limit` only. Same response shape as search.

#### `GET /user/follows/requests`

```json
{
  "data": [
    {
      "_id": "665f1c2e9b1d4a0012a3b4e0",
      "followerId": { "_id": "665f1c2e9b1d4a0012a3b4c6", "fName": "Omar", "lName": "Said", "profileStatus": "public" },
      "followingId": "665f1c2e9b1d4a0012a3b4c5",
      "status": "pending"
    }
  ],
  "extra": "Follow requests fetched successfully"
}
```

With no requests, `data` is `[]` and `extra` is `"No Requests For You"`.

#### `PATCH /user/follows/requests/:followerId/accept`

`200`: `data` is `"Request Accepted successfully"`. The requester is notified. Errors: `404` no pending request.

#### `DELETE /user/follows/requests/:followerId/reject`

`200`: `data` is `"Request rejected successfully"`. Errors: `404` no pending request.

</details>

### Follow endpoints

<details>
<summary><strong>2 endpoints under <code>/follow</code> (User/Admin)</strong></summary>

Both take the same JSON body:

```json
{ "followerId": "<your-user-id>", "followingId": "<other-user-id>" }
```

Both IDs must be valid and different, and `followerId` must be your own ID (`401` otherwise).

#### `POST /follow`

Public target: `data` is the follow record and `extra` is `"Followed successfully"`.

Private target:

```json
{ "message": true, "status": 200, "data": "", "extra": "Follow request sent" }
```

Errors: `400` target not found, or already followed or requested.

#### `DELETE /follow/unFollow`

Unfollows or cancels a request and removes related notifications. `data` is the deleted record; `extra` is `"Unfollowed successfully"`.

Errors: `400` you are not following that user.

</details>

### Post endpoints

<details>
<summary><strong>6 endpoints under <code>/post</code> (User/Admin)</strong></summary>

**Visibility**

| `privacy` | Visible to |
|---|---|
| `public` (default) | All authenticated users |
| `friends` | The author and the author's friends |
| `onlyMe` | The author |

A post the caller cannot see is reported as `404`.

#### `POST /post/create`

JSON or multipart. At least one of `content` or a file is required.

| Field | Rule |
|---|---|
| `content` | 5 to 5000 characters |
| `attachment` | Image files (multipart); no count limit is enforced on create |
| `allowShare` | **Required string**, `"true"` or `"false"` |
| `privacy` | `public`, `friends`, `onlyMe` |
| `mentions` | Array of 1 to 5 user IDs |
| `sharedBy` | Array of 1 to 5 user IDs |

```json
{ "content": "Hello everyone", "allowShare": "true", "privacy": "friends" }
```

`201`:

```json
{
  "message": true,
  "status": 201,
  "data": {
    "_id": "665f1c2e9b1d4a0012a3b4f0",
    "author": "665f1c2e9b1d4a0012a3b4c5",
    "content": "Hello everyone",
    "attachment": [],
    "mentions": [],
    "reactions": [],
    "privacy": "friends",
    "allowShare": true,
    "folderId": 482913
  }
}
```

Errors: `400` empty post. `404` a mentioned account does not exist.

#### `PATCH /post/updatePost/:postId`

Author only. Returns the updated post with status `201`.

| Field | Rule |
|---|---|
| `content` | 5 to 5000 characters |
| `attachment` | New image files |
| `removeAttachments` | 1 to 3 existing object keys |
| `mentions` / `removeMentions` | 1 to 5 user IDs each |
| `privacy` | `public`, `friends`, `onlyMe` |
| `allowShare` | Accepted as boolean, but currently has no effect |

A post may hold at most 3 attachments after an update. Errors: `400` too many files or empty post. `404` not found or not yours.

#### `GET /post/list`

Lists posts visible to you, with comments and replies populated.

Query: `page`, `limit` (validated up to 100, capped at 50), `search` (on `content`), `sort`. Other parameters are rejected. Returns paginated `data`.

#### `GET /post/get-post/:postId`

Returns one visible post, with `author` populated as `{ _id, fName, lName, age }`. Errors: `404`.

#### `DELETE /post/delete/:postId`

Author only. Deletes the post, its comments, stored files, and related notifications.

```json
{ "data": { "acknowledged": true, "deletedCount": 1 }, "extra": "post deleted successfully" }
```

Errors: `404` not found or not yours.

#### `POST /post/reaction/:postId`

Body: `{ "reaction": "love" }` (defaults to `like` for `{}`). Returns the updated post. Errors: `404` not found or not visible.

</details>

### Comment endpoints

<details>
<summary><strong>7 endpoints under <code>/comment</code> (User/Admin)</strong></summary>

#### `POST /comment/create`

| Field | Rule |
|---|---|
| `postId` | Required |
| `content` | 5 to 500 characters; optional if a file is sent |
| `attachment` | At most one image |
| `mentions` | Array of 1 to 5 user IDs |

```json
{ "postId": "665f1c2e9b1d4a0012a3b4f0", "content": "Great post!" }
```

`201`: `data` is the comment (`_id`, `author`, `content`, `attachment`, `mentions`, `reactions`, `postId`, `assetsId`, timestamps).

Errors: `400` empty or more than one file. `404` post not visible or mentioned account missing.

#### `POST /comment/reply`

Same fields plus required `replyCommentId`. `postId` is required by validation, but the server uses the parent comment's post. `201`.

Errors: `404` parent comment or post not available.

#### `GET /comment/list/:postId`

Top-level comments with `replies` populated. Query: `page`, `limit` (capped at 50), `search`, `sort`. Returns paginated `data`. Errors: `404` post not visible.

#### `GET /comment/get-one/:commentId`

Returns the comment with `postId` and `replyCommentId` populated. Errors: `404`.

#### `PATCH /comment/updateComment/:commentId`

Author only. Fields: `content` (5 to 5000), `attachment`, `removeAttachments`, `mentions`, `removeMentions`. At most one attachment may remain. Returns `201`.

Errors: `400` too many files or empty comment. `401` not the author. `404`.

#### `DELETE /comment/delete/:commentId`

Author only. Deletes the comment and its direct replies.

```json
{ "data": { "acknowledged": true, "deletedCount": 3 } }
```

Errors: `401` not the author. `404`.

#### `POST /comment/reaction/:commentId`

Body: `{ "reaction": "happy" }`. Returns the updated comment. Errors: `404` comment or post not visible.

</details>

### Notification endpoints

<details>
<summary><strong>4 endpoints under <code>/notification</code> (User/Admin)</strong></summary>

| Method | Path | Description | `data` |
|---|---|---|---|
| GET | `/notification` | Your notifications, newest first. Query `page`, `limit` (capped at 50) | Paginated list |
| GET | `/notification/count-unread` | Unread total | `{ "count": 3 }` |
| PATCH | `/notification/read/:notificationId` | Mark one as read | Confirmation string; `404` if none unread |
| PATCH | `/notification/read-all` | Mark all as read | Confirmation string |

List item:

```json
{
  "_id": "665f1c2e9b1d4a0012a3b500",
  "recipientId": "665f1c2e9b1d4a0012a3b4c5",
  "senderId": { "_id": "665f1c2e9b1d4a0012a3b4c6", "fullName": "Omar Said" },
  "type": "post_reaction",
  "targetId": "665f1c2e9b1d4a0012a3b4f0",
  "targetModel": "Post",
  "isRead": false,
  "createdAt": "2026-01-01T10:00:00.000Z"
}
```

Types in use: `follow`, `follow_request`, `follow_accepted`, `post_reaction`, `comment`, `reply`, `comment_reaction`. A `mention` type is defined but never sent. Title and body text are sent in the push message only and are not stored.

</details>

### Chat endpoints

<details>
<summary><strong>3 endpoints for history and group management</strong></summary>

The chat router is mounted at `/chat` and also at `/auth/:userId/chat`.

#### `GET /auth/:userId/chat` (Authenticated)

Private conversation with `userId`. Query: `page` (default 1), `limit` (default 5, max 100).

```json
{
  "data": {
    "data": {
      "_id": "665f1c2e9b1d4a0012a3b600",
      "participants": [{ "_id": "665f1c2e9b1d4a0012a3b4c5", "fName": "Sara" }],
      "messages": [{ "content": "Hi", "createdBy": "665f1c2e9b1d4a0012a3b4c5" }]
    }
  }
}
```

`data.data` is `null` when no conversation exists. `GET /chat` has no `userId` and therefore always returns `400`.

#### `GET /chat/group/:groupId` (Authenticated)

Group history for members, with participants and message authors populated. Same pagination. Errors: `404` not found or not a member.

#### `POST /chat/create` (User only)

Creates a group.

| Field | Rule |
|---|---|
| `group` | Required name, 2 to 50 characters |
| `participants` | One or more user IDs; each must be your friend |
| `attachment` | Optional group image (multipart) |

```json
{ "group": "Study", "participants": ["665f1c2e9b1d4a0012a3b4c6"] }
```

`201`: the new chat is in `data.data`. Errors: `400` no participant other than yourself. `409` a participant does not exist or is not a friend.

</details>

### Socket.IO events

Connect to the server's base URL with an access token:

```js
import { io } from "socket.io-client";

const socket = io("http://localhost:7000", {
  auth: { authorization: `Bearer ${accessToken}` },
});

socket.on("newMessage", console.log);
socket.on("custom_error", console.error);
socket.emit("sendMessage", { sendTo: "<user-id>", content: "Hello" });
```

| Direction | Event | Payload |
|---|---|---|
| Client to server | `sendMessage` | `{ sendTo, content }` |
| Client to server | `join_room` | `{ roomId }` (group members only) |
| Client to server | `sendGroupMessage` | `{ groupId, content }` |
| Server to client | `hi` | Greeting string on connect |
| Server to client | `successMessage` | `{ content, sendTo }` or `{ content, groupId }`, sent to all of the sender's sockets |
| Server to client | `newMessage` | `{ content, from: { _id, fName, lName, image }, groupId? }` |
| Server to client | `custom_error` | `{ message }` |

- `content` is trimmed and must be 1 to 5000 characters.
- Call `join_room` for each group after every connection; otherwise group messages are not delivered to that socket.
- Logout, password reset, and token rotation disconnect the affected sockets.

### GraphQL

Endpoint: `/graphql`. No GraphiQL UI is served.

| Operation | Signature | Auth | Notes |
|---|---|---|---|
| Query | `getPost(id: ID!) { content }` | Bearer token, User/Admin | Reads MongoDB. **Does not apply post privacy** |
| Query | `getUsers { id name age }` | None | Hard-coded sample data |
| Query | `getUser(id: Int!) { id name age }` | None | Hard-coded sample data |
| Mutation | `createUser(id: Int, age: Int, name: String) { id name age }` | None | Appends to the in-memory sample list |

```bash
curl -X POST http://localhost:7000/graphql \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <access_token>" \
  -d '{"query":"{ getPost(id: \"<post-id>\") { content } }"}'
```

```json
{ "data": { "getPost": { "content": "Hello everyone" } } }
```

Errors are returned in the GraphQL `errors` array.

## Authentication and Security

### Registration and login

```mermaid
sequenceDiagram
    participant C as Client
    participant API
    participant DB as MongoDB
    participant R as Redis
    participant M as Gmail

    C->>API: POST /auth/signup
    API->>DB: Create user (password hashed, phone encrypted)
    API->>R: Store hashed OTP (5 min)
    API-->>M: Send OTP email (asynchronous)
    API-->>C: 201
    C->>API: PATCH /auth/confirm_otp
    API->>R: Compare OTP
    API->>DB: Set confirmEmail
    C->>API: POST /auth/login
    API-->>C: access_token and refresh_token
```

Email delivery runs through an in-process event, so a mail failure is logged but the request still succeeds.

### Tokens

- Access and refresh tokens are JWTs signed with **separate secrets**.
- Claims include `sub`, `user.sub`, `jti`, `iat`, `exp`, and `iss` (the request's protocol and host; not checked on verification).
- A pair shares one `jti`, so revoking a session invalidates both tokens.
- Every authenticated request loads the user, checks Redis for a revoked `jti`, and rejects tokens issued before `changeCredentialTime`.
- Single-session logout writes a revocation key that lives until the refresh token would expire. Logout from all devices and password reset update `changeCredentialTime`.

### Data protection

| Concern | Implementation |
|---|---|
| Passwords | bcrypt with `SALT` rounds, applied in a Mongoose pre-save hook |
| OTP codes | Generated with `crypto.randomInt`, stored hashed, 5-minute lifetime, 5 attempts |
| OTP sending | One active code per action, up to 3 sends per window |
| Phone numbers | AES-256-CBC with a random IV per value |
| Uploads | Size limit, and type detected from file content |
| Email templates | Interpolated values are HTML-escaped |

### Authorization

Roles are `user` (default) and `admin`. Most routes accept both, group creation accepts `user` only, and there are no admin-only endpoints. Ownership and membership checks live in the services.

### Rate limiting, CORS, and headers

| Item | Current configuration |
|---|---|
| Global limit | 3000 requests per IP per 10 minutes, status `427` |
| Auth limit | 10 per IP per 15 minutes, shared across login, OTP confirmation, and password reset routes |
| CORS | All origins, for both HTTP and Socket.IO |
| Proxy | `trust proxy` is `1` (one reverse proxy in front) |
| Security headers | No header middleware such as Helmet |

## Database Design

```mermaid
erDiagram
    USER ||--o{ FOLLOW : "follower"
    USER ||--o{ FOLLOW : "following"
    USER ||--o{ POST : authors
    USER ||--o{ COMMENT : authors
    POST ||--o{ COMMENT : has
    COMMENT |o--o{ COMMENT : "replied to by"
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ NOTIFICATION : sends
    USER }o--o{ CHAT : "participates in"
    CHAT ||--o{ MESSAGE : embeds

    USER {
        string email UK
        string password
        string provider
        string role
        string profileStatus
        string status
        date changeCredentialTime
    }
    FOLLOW {
        objectId followerId FK
        objectId followingId FK
        string status
    }
    POST {
        objectId author FK
        string content
        string privacy
        array attachment
        array reactions
    }
    COMMENT {
        objectId postId FK
        objectId replyCommentId FK
        objectId author FK
        string content
        array reactions
    }
    NOTIFICATION {
        objectId recipientId FK
        objectId senderId FK
        string type
        objectId targetId
        string targetModel
        boolean isRead
    }
    CHAT {
        objectId createdBy
        array participants
        string group
        string roomId
    }
    MESSAGE {
        string content
        objectId createdBy FK
    }
```

All collections have `createdAt` and `updatedAt` timestamps.

### Collections

| Model | Important fields | Constraints and behavior |
|---|---|---|
| **User** | `fName`, `lName`, `fullName`, `email`, `password`, `age`, `phone`, `gender`, `role`, `provider`, `confirmEmail`, `image`, `coverImages`, `profileStatus`, `status` | `email` unique. `lName`, `age`, `password` required for `system` accounts |
| **Follow** | `followerId`, `followingId`, `status` (`pending`, `accepted`) | Unique per pair; status defaults to `accepted` |
| **Post** | `author`, `content`, `attachment`, `mentions`, `reactions`, `privacy`, `allowShare`, `sharedBy`, `folderId` | `content` 5 to 8000, required without attachment. Virtual `comments` |
| **Comment** | `author`, `postId`, `replyCommentId`, `content`, `attachment`, `mentions`, `reactions`, `assetsId` | `content` 1 to 800 on create. Virtual `replies` |
| **Notification** | `recipientId`, `senderId`, `type`, `targetId`, `targetModel`, `isRead`, `readAt` | `targetId` is polymorphic through `refPath` |
| **Chat** | `createdBy`, `participants`, `messages`, `group`, `groupImage`, `roomId` | `group` present for group chats only; messages are embedded |

### Indexes

| Collection | Index |
|---|---|
| User | `{ email: 1 }` unique |
| Follow | `{ followerId: 1 }`, `{ followingId: 1 }`, `{ followerId: 1, followingId: 1 }` unique |
| Notification | `{ recipientId: 1, createdAt: -1 }`, `{ recipientId: 1, isRead: 1 }` |

Post, Comment, and Chat have no custom indexes.

**Soft archive:** user query hooks exclude records with `status: "archive"`. No endpoint currently archives a user.

<details>
<summary><strong>Redis keys</strong></summary>

| Key pattern | Contents |
|---|---|
| `User::<email>::<action>::OTP` | Hashed OTP (`ConfirmEmail` or `ForgotPassword`) |
| `User::<email>::<action>::trails::OTP` | Number of codes sent |
| `otp_attempts:<email>:<action>` | Wrong attempts |
| `User::<userId>::Revoke_Token::<jti>` | Revoked session |
| `Socket::<userId>` | Set of connected socket IDs |
| `user:FCM:<userId>` | Set of push device tokens |

</details>

## Error Handling

Services and middleware throw subclasses of `AppException` (`BadRequestException`, `UnauthorizedException`, `ForbiddenException`, `NotFoundException`, `ConflictException`, `TooManyRequestsException`, `InternalServerErrorException`). The `globalError` middleware returns `err.status`, or `500` if there is none.

```json
{
  "err_message": "UnAuthorized account",
  "err": { "status": 401, "name": "UnauthorizedException" },
  "stack": "UnauthorizedException: UnAuthorized account\n    at ..."
}
```

Validation errors add the Zod issues in `cause`:

```json
{
  "err_message": "Validation Error",
  "cause": [
    {
      "origin": "string",
      "code": "too_small",
      "minimum": 2,
      "inclusive": true,
      "path": ["fName"],
      "message": "First name must be at least 2 characters long."
    }
  ],
  "err": { "status": 400, "name": "AppException" },
  "stack": "AppException: Validation Error\n    at ..."
}
```

Clients should rely on the HTTP status and `err_message`. The `stack` field is currently returned in every environment.

Rate-limit responses and GraphQL errors use their own formats, described above.

## Testing

The project has **no automated tests**, test framework, or `test` script.

The available static check is the TypeScript compiler:

```bash
npx tsc --noEmit
```

## Deployment

The repository contains no Dockerfile, CI workflow, or platform configuration. Any host that runs a long-lived Node.js process with WebSocket support can run it.

**Steps**

```bash
npm ci
npx tsc
npm prune --omit=dev
NODE_ENV=production node dist/index.js
```

**Checklist**

- [ ] Set every required variable in the host environment or in `src/config/.env.production`, including the storage variables.
- [ ] Use secrets that differ from development, and a separate Redis instance or database.
- [ ] Provide the Firebase key at its expected path under `src/config/`.
- [ ] Start the process from the project root. The compiled code still reads files from `./src/config`.
- [ ] Put it behind one reverse proxy that terminates TLS and forwards WebSocket upgrades.
- [ ] Watch the startup logs. A failed MongoDB connection is logged but does **not** stop the server.
- [ ] Run a **single instance**. Socket.IO has no Redis adapter and rate-limit counters are held in memory.
- [ ] Review [Known Limitations](#known-limitations) before exposing the API publicly.

## Known Limitations

**Security and privacy**

- GraphQL `getPost` does not enforce post privacy.
- `GET /user/image/*path` is public, and the download-URL route does not check object ownership.
- CORS is open to all origins.
- Error responses include stack traces.
- Public posts from private accounts are visible to all authenticated users.

**Behavior**

- Expired or invalid tokens and most upload errors return `500` instead of `401` or `400`.
- Editing a post or comment with content that starts with `$` does not store the text as written.
- Private chat history pagination repeats messages on later pages; group history uses the same logic.
- Simultaneous first messages can create duplicate private chats.
- `allowShare` cannot be changed after a post is created.
- Chat messages are embedded in one document, which is bounded by MongoDB's 16 MB limit.

**Incomplete or unused**

- GraphQL user operations are placeholders.
- The Cloudinary service, `ALLOWED_ORIGINS`, and `BREVO_API_KEY` are not used.
- `/uploads` is served statically, but uploads go to object storage and nothing writes to that folder.

## Future Improvements

These are suggestions, not implemented features.

1. Apply privacy checks to GraphQL and file access, restrict CORS, and hide stack traces in production.
2. Map JWT, Multer, and Mongoose errors to correct status codes.
3. Add unit and integration tests and run them in CI.
4. Add `build` and `start:prod` scripts, startup environment validation, and a Dockerfile.
5. Move chat messages to their own collection with cursor pagination.
6. Add indexes for comments, posts, and chats.
7. Add the Socket.IO Redis adapter and a shared rate-limit store for horizontal scaling.
8. Publish an OpenAPI specification.

## Contributing

1. Fork the repository, or create a branch from `main`:

   ```bash
   git checkout -b feature/short-description   # or fix/short-description
   ```

2. Follow the module pattern: `controller`, `validation`, `service`, then repository and model. Validate input with Zod and throw `AppException` subclasses.
3. Confirm the project compiles with `npx tsc --noEmit`.
4. Never commit `.env` files or service account keys.
5. Update this README when endpoints or variables change.
6. Open a pull request describing what changed, why, and how you verified it.

**Reporting issues:** include steps to reproduce, the expected and actual results, and relevant logs with secrets removed. Report security problems privately to the maintainer.

## License

`package.json` declares the **ISC** license. The repository does not include a `LICENSE` file.
