import { describe, it, expect, vi, beforeEach } from "vitest";
import { Test } from "@nestjs/testing";
import { SemanticSearchService } from "./semantic-search.service";
import { DatabaseService } from "../database/database.service";
import { FIXTURE_EMBEDDING_1 } from "../../test/fixtures/embedding-fixtures";

const sampleResults = [
  {
    id: "1",
    content: "Lily lives in Vancouver",
    source: "message",
    similarity: 0.95,
    metadata: null,
  },
  {
    id: "2",
    content: "Jake is a startup founder",
    source: "document",
    similarity: 0.88,
    metadata: null,
  },
];

function buildDb(results: typeof sampleResults | Error = sampleResults) {
  return {
    query: vi
      .fn()
      .mockImplementation(() =>
        results instanceof Error
          ? Promise.reject(results)
          : Promise.resolve(results),
      ),
    queryOne: vi.fn(),
  };
}

describe("SemanticSearchService", () => {
  let service: SemanticSearchService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const mockDb = buildDb();
    const module = await Test.createTestingModule({
      providers: [
        SemanticSearchService,
        { provide: DatabaseService, useValue: mockDb },
      ],
    }).compile();
    service = module.get(SemanticSearchService);
  });

  it("returns top-k results for a valid embedding", async () => {
    const results = await service.findSimilar("user-1", FIXTURE_EMBEDDING_1, 5);
    expect(results.length).toBe(2);
    expect(results[0]?.content).toBe("Lily lives in Vancouver");
  });

  it("returns empty array when embedding is null (graceful degradation)", async () => {
    const results = await service.findSimilar("user-1", null, 5);
    expect(results).toEqual([]);
  });

  it("filters by source when sourceFilter provided", async () => {
    const results = await service.findSimilar(
      "user-1",
      FIXTURE_EMBEDDING_1,
      5,
      "document",
    );
    expect(results.every((r) => r.source === "document")).toBe(true);
  });

  it("returns empty array on query error", async () => {
    const mockDb = buildDb(new Error("DB error"));
    const module = await Test.createTestingModule({
      providers: [
        SemanticSearchService,
        { provide: DatabaseService, useValue: mockDb },
      ],
    }).compile();
    const svc = module.get(SemanticSearchService);
    const results = await svc.findSimilar("user-1", FIXTURE_EMBEDDING_1, 5);
    expect(results).toEqual([]);
  });
});
