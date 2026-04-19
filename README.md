# Know Me — Conversational Memory Agent

A NestJS backend that remembers people, facts, and context across conversations. Uses Ollama for local LLM inference, pgvector for semantic search, and LangGraph for entity extraction pipelines.

## What it does

- Maintains persistent memory of people mentioned in conversations (names, relationships, facts)
- Stores message embeddings and performs semantic similarity search to surface relevant context
- Streams LLM responses in real time over WebSocket
- Accepts document uploads (`.txt`, `.md`) and extracts entities in the background
- After each message, runs an extraction pipeline to identify and store new people/facts automatically

## Tech Stack

- **NestJS 11** — HTTP + WebSocket server
- **Socket.io** — real-time bidirectional communication
- **Ollama** — local LLM (`llama3.1:8b` for chat, `llama3.2:3b` for extraction)
- **PostgreSQL + pgvector** — vector storage with HNSW indexing
- **LangGraph** — entity extraction state machine
- **EventEmitter2** — background extraction after message save

---

## Prerequisites

- Node.js 20+
- pnpm
- Docker
- [Ollama](https://ollama.ai) running locally

---

## Setup

### 1. Clone and install

```bash
git clone <repo-url>
cd know-me-agent
pnpm install
```

### 2. Pull Ollama models

```bash
ollama pull llama3.1:8b
ollama pull llama3.2:3b
ollama pull nomic-embed-text
```

### 3. Start the database

```bash
docker-compose up -d
```

This starts a PostgreSQL 16 + pgvector instance on port `54322`.

### 4. Configure environment

```bash
cp .env.example .env
```

`.env` values:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:54322/postgres
OLLAMA_BASE_URL=http://localhost:11434
CHAT_MODEL=llama3.1:8b
EXTRACTION_MODEL=llama3.2:3b
EMBEDDING_MODEL=nomic-embed-text
PORT=3000
```

### 5. Run migrations

```bash
pnpm run migrate
```

### 6. Start the server

```bash
# Development (watch mode)
pnpm run start:dev

# Production
pnpm run build
pnpm run start:prod
```

Server runs on `http://localhost:3000`. All HTTP endpoints are prefixed with `/api`.

---

## HTTP Endpoints

### Conversations

#### `POST /api/conversations`

Create a new conversation.

**Headers:** `x-user-id: <uuid>`

**Body:**
```json
{ "title": "My Journal" }
```

**Response:**
```json
{ "id": "uuid", "userId": "uuid", "title": "My Journal", "status": "active", "createdAt": "..." }
```

---

#### `GET /api/conversations`

List conversations for a user.

**Headers:** `x-user-id: <uuid>`

**Query params:** `status`, `limit`, `offset`

**Response:**
```json
[{ "id": "uuid", "title": "...", "status": "active", ... }]
```

---

#### `POST /api/conversations/:conversationId/upload`

Upload a document (`.txt` or `.md`, max 50KB) to a conversation. Returns `202` immediately and processes in the background. When done, emits a `chat:complete` WebSocket event to the user's room.

**Headers:**
- `x-user-id: <uuid>`
- `x-request-id: <uuid>` (optional)

**Body:** `multipart/form-data` with field `file`

**Response `202`:**
```json
{
  "message": "Document received and processing started",
  "filename": "journal.txt",
  "chunkCount": 4
}
```

---

## WebSocket

**Namespace:** `/chat`  
**Connection URL:** `ws://localhost:3000/chat?userId=<uuid>`

The `userId` query param is required. On connect, the client is joined to the `user:<userId>` room to receive upload completion events.

---

### Events (client → server)

#### `chat:send`

Send a message and receive a streaming response.

**Payload:**
```json
{
  "conversationId": "uuid",
  "content": "Tell me about Jake",
  "requestId": "uuid"
}
```

---

### Events (server → client)

#### `chat:chunk`

Streamed delta during LLM response generation.

```json
{ "requestId": "uuid", "delta": "Jake is" }
```

#### `chat:complete`

Full response once streaming is done, or after document processing completes.

```json
{
  "requestId": "uuid",
  "content": "Jake is your friend who...",
  "conversationId": "uuid"
}
```

#### `chat:error`

Sent when validation or processing fails.

```json
{
  "requestId": "uuid",
  "message": "Conversation not found",
  "code": "CONVERSATION_NOT_FOUND"
}
```

---

## Memory Pipeline

After each `chat:send`:

1. Message saved to `conversation_messages`
2. Embedding generated and stored in `message_embeddings`
3. Extraction pipeline runs via `EventEmitter2` (`message.stored` event)
4. LangGraph extracts people names → classifies relationships → stores/updates `people` table

On next message, the system:
- Retrieves last 10 messages (recency context)
- Runs semantic search against stored embeddings (top 5 relevant chunks)
- Looks up known people from `people` table
- Assembles all context into system prompt before calling the LLM

---

## Development Commands

```bash
pnpm run test              # Unit tests (Vitest)
pnpm run test:coverage     # Coverage report (≥90% threshold)
pnpm run test:integration  # Integration tests (requires running DB)
pnpm run lint              # ESLint
pnpm run format            # Prettier
pnpm run build             # TypeScript compile
```
