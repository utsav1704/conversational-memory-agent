# AI Development Journal

## Overview

This journal documents my experience building the Know Me Conversational Memory Agent using Claude Code as the primary development tool.

---

## What Claude Code Generated vs What I Wrote/Modified

### Claude Code Generated (with review)
- Initial NestJS module structure and boilerplate
- Supabase service wrapper and RLS migration files
- LangGraph extraction graph skeleton (3-node structure)
- Vitest configuration and test fixture structure
- Docker Compose setup for pgvector
- REST endpoint contracts and WebSocket event definitions

### Manually Written or Heavily Modified
- Entity deduplication logic in `entity.service.ts` — Claude initially used `upsert` directly without the pre-check for existing records, which would have lost the fact-merging behavior. Rewrote to explicitly fetch-then-update.
- Context assembly prompt templates — adjusted the system prompt persona and memory injection format after testing showed the initial version was too verbose.
- Chunking strategy in `upload.service.ts` — Claude suggested a simple fixed-window split; I changed it to paragraph-first with fixed-window fallback.
- Integration test structure — Claude initially wrote tests that called real Ollama; refactored all to use fixture-based mocks.

---

## Instances Where Claude Code Generated Incorrect Output

1. **Initial RLS approach**: Claude generated policies using `auth.uid()` (Supabase Auth), but the spec uses simplified userId from query params. Fixed to use `current_setting('app.user_id', true)::uuid`.

2. **TypeScript `any` usage**: First pass of `chat.service.ts` had implicit `any` in the person name regex handler. Caught via ESLint, typed properly.

3. **Missing `await` on background tasks**: The initial `upload.service.ts` didn't use `setImmediate` — it awaited all chunks synchronously, blocking the 202 response. Refactored to truly async background processing.

4. **LangGraph API**: Claude Code's initial LangGraph implementation used an older API shape (`addEdge('__start__', ...)` instead of `addEdge(START, ...)`). Updated to current LangGraph.js v0.2 API.

### Fixed Later / Improved by User

5. **Migration ECONNREFUSED port 5432**: `pnpm run migrate` failed because the `migrate` script in `package.json` didn't load `.env` before connecting to the database. Fixed by adding an inline `.env` parser directly in the `migrate` script so environment variables are available before the migration runner executes.

6. **SQL syntax error at position 1537 in migration**: `UNIQUE (user_id, lower(name))` is invalid PostgreSQL syntax — function expressions are not allowed in inline column constraints. Fixed by splitting into a plain `UNIQUE (user_id, name)` constraint plus a separate functional index:
   ```sql
   CREATE UNIQUE INDEX IF NOT EXISTS idx_people_user_name_lower ON people(user_id, lower(name));
   ```

7. **WebSocket payload parse crash (`WsExceptionsHandler TypeError`)**: `plainToInstance` received a raw JSON string instead of an object, crashing validation. Fixed in `src/chat/chat.gateway.ts` by adding a string-parse guard and auto-generating `requestId` when absent:
   ```typescript
   const raw = typeof payload === 'string' ? JSON.parse(payload) : payload;
   if (!data['requestId']) data['requestId'] = crypto.randomUUID();
   ```

8. **TypeScript error — `string | undefined` not assignable to `string`**: `dto.requestId` was made optional but downstream code expected `string`. Fixed with a nullish coalescing fallback in `src/chat/chat.gateway.ts`:
   ```typescript
   const requestId = dto.requestId ?? '';
   ```

9. **`INVALID_PAYLOAD` — `conversationId: "conv-1"` rejected**: The DTO used `@IsUUID()` which rejects any non-UUID string. Since conversation IDs are user-supplied and not always UUIDs, changed the validator in `src/chat/dto/chat-send.dto.ts` to `@IsString() @IsNotEmpty()`.

10. **`fetch failed` — Supabase client incompatible with raw PostgreSQL**: `@supabase/supabase-js` requires a running PostgREST HTTP layer, not a direct Postgres connection. The Docker setup only exposed raw Postgres. Fixed by replacing the entire Supabase data layer with a direct `pg` Pool (`DatabaseService`). All services were rewritten: `conversation.service.ts`, `message.service.ts`, `entity.service.ts`, `embedding.service.ts`, `semantic-search.service.ts`. All unit test mocks updated from the Supabase `{ admin: { from: vi.fn() } }` pattern to `{ query: vi.fn(), queryOne: vi.fn() }`.

11. **UUID invalid input syntax error**: The `user_id` DB column is type `uuid` but test requests passed the string `"user-1"`. Fixed by using a valid UUID in all requests: `00000000-0000-0000-0000-000000000001`.

---

## Prompting Strategy

### What Worked
- Providing the full README + constitution upfront before asking for implementation
- Specifying exact file paths in prompts ("create `src/entity/entity.service.ts` with method X")
- Asking for one module at a time rather than the whole application
- Explicitly stating constraints ("no `any` types", "mock Ollama in tests")

### What Didn't Work
- Asking Claude to "implement the extraction pipeline" without specifying the LangGraph node structure — produced a flat service without the graph pattern
- Asking for "comprehensive tests" without specifying the fixture approach — produced tests with real API calls

---

## Architectural Decisions Where I Overrode Claude Code

1. **3-node LangGraph vs 2-node**: Claude suggested the minimum 2 nodes (extract + store). I added a classify node to separate category assignment from storage, making the graph independently testable.

2. **EventEmitter2 for background processing**: Claude suggested Bull queue. Overrode to EventEmitter2 — simpler, no Redis dependency, correct for eval scope.

3. **Paragraph-first chunking**: Claude defaulted to fixed 500-char windows. Changed to paragraph-first to preserve semantic coherence in journal entries.

4. **Mock Supabase in unit tests, real DB in integration**: Claude suggested mocking everywhere. Changed integration tests to use real local Supabase to catch RLS and pgvector query plan issues.
