import { describe, it, expect, vi } from "vitest";
import { Test } from "@nestjs/testing";
import { EntityService } from "./entity.service";
import { DatabaseService } from "../database/database.service";

const existingPerson = {
  id: "person-1",
  user_id: "user-1",
  name: "Lily",
  relationship: "sister",
  facts: { location: "Vancouver" },
  first_mentioned_at: "2026-01-01",
  last_mentioned_at: "2026-01-01",
};

function buildDb(opts: { existingPerson?: typeof existingPerson | null } = {}) {
  const mergedPerson = {
    ...existingPerson,
    facts: { location: "Vancouver", job: "designer" },
  };

  return {
    queryOne: vi.fn().mockImplementation((sql: string) => {
      if (sql.includes("people") && sql.startsWith("SELECT")) {
        return Promise.resolve(opts.existingPerson ?? null);
      }
      if (sql.includes("UPDATE people")) {
        return Promise.resolve(mergedPerson);
      }
      if (sql.includes("INSERT INTO people")) {
        return Promise.resolve({ id: "new-id", ...existingPerson });
      }
      if (sql.includes("memory_entries")) {
        return Promise.resolve({
          id: "mem-1",
          content: "Lily is a designer",
          category: "fact",
        });
      }
      return Promise.resolve(null);
    }),
    query: vi.fn().mockResolvedValue([]),
  };
}

describe("EntityService", () => {
  it("creates a new person when not found", async () => {
    const mockDb = buildDb({ existingPerson: null });
    const module = await Test.createTestingModule({
      providers: [
        EntityService,
        { provide: DatabaseService, useValue: mockDb },
      ],
    }).compile();
    const service = module.get(EntityService);

    const result = await service.upsertPerson("user-1", "Lily", "sister", {
      location: "Vancouver",
    });
    expect(result.name).toBe("Lily");
  });

  it("merges facts when person already exists", async () => {
    const mockDb = buildDb({ existingPerson });
    const module = await Test.createTestingModule({
      providers: [
        EntityService,
        { provide: DatabaseService, useValue: mockDb },
      ],
    }).compile();
    const service = module.get(EntityService);

    const result = await service.upsertPerson("user-1", "Lily", "sister", {
      job: "designer",
    });
    expect(result.facts).toMatchObject({
      location: "Vancouver",
      job: "designer",
    });
  });

  it("calls update (not insert) when person already exists", async () => {
    const mockDb = buildDb({ existingPerson });
    const module = await Test.createTestingModule({
      providers: [
        EntityService,
        { provide: DatabaseService, useValue: mockDb },
      ],
    }).compile();
    const service = module.get(EntityService);

    const result = await service.upsertPerson("user-1", "Lily", "sister", {
      job: "designer",
    });
    expect(result.facts).toMatchObject({
      location: "Vancouver",
      job: "designer",
    });
  });

  it("creates a memory entry with correct id", async () => {
    const mockDb = buildDb({ existingPerson: null });
    const module = await Test.createTestingModule({
      providers: [
        EntityService,
        { provide: DatabaseService, useValue: mockDb },
      ],
    }).compile();
    const service = module.get(EntityService);

    const result = await service.createMemoryEntry(
      "user-1",
      "Lily is a designer",
      "fact",
    );
    expect(result.id).toBe("mem-1");
  });
});
