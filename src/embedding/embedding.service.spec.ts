import { describe, it, expect, vi, beforeEach } from "vitest";
import { Test } from "@nestjs/testing";
import { ConfigService } from "@nestjs/config";
import { EmbeddingService } from "./embedding.service";
import { DatabaseService } from "../database/database.service";
import { FIXTURE_EMBEDDING_1 } from "../../test/fixtures/embedding-fixtures";

vi.mock("@langchain/ollama", () => ({
  OllamaEmbeddings: vi.fn().mockImplementation(() => ({
    embedDocuments: vi.fn().mockResolvedValue([FIXTURE_EMBEDDING_1]),
  })),
}));

const storedEmbedding = {
  id: "emb-1",
  user_id: "u1",
  content: "test",
  source: "message",
  created_at: "2026-01-01",
};

function buildDb(opts: { storeResult?: typeof storedEmbedding | null } = {}) {
  return {
    queryOne: vi.fn().mockResolvedValue(opts.storeResult ?? storedEmbedding),
    query: vi.fn().mockResolvedValue([]),
  };
}

describe("EmbeddingService", () => {
  let service: EmbeddingService;
  let mockDb: ReturnType<typeof buildDb>;

  beforeEach(async () => {
    vi.clearAllMocks();
    mockDb = buildDb();
    const module = await Test.createTestingModule({
      providers: [
        EmbeddingService,
        {
          provide: ConfigService,
          useValue: { get: vi.fn().mockReturnValue("test") },
        },
        { provide: DatabaseService, useValue: mockDb },
      ],
    }).compile();
    service = module.get(EmbeddingService);
  });

  it("generates embedding and returns vector", async () => {
    const result = await service.generateEmbedding("hello");
    expect(result).toEqual(FIXTURE_EMBEDDING_1);
    expect(result?.length).toBe(768);
  });

  it("returns null and does not throw when Ollama is unavailable", async () => {
    const { OllamaEmbeddings } = await import("@langchain/ollama");
    vi.mocked(OllamaEmbeddings).mockImplementationOnce(
      () =>
        ({
          embedDocuments: vi
            .fn()
            .mockRejectedValue(new Error("Connection refused")),
        }) as unknown as InstanceType<typeof OllamaEmbeddings>,
    );

    const failing = new EmbeddingService(
      { get: vi.fn().mockReturnValue("test") } as unknown as ConfigService,
      mockDb as unknown as DatabaseService,
    );
    const result = await failing.generateEmbedding("hello");
    expect(result).toBeNull();
  });

  it("stores embedding and returns stored record", async () => {
    const result = await service.storeEmbedding(
      "u1",
      "test",
      FIXTURE_EMBEDDING_1,
      "message",
    );
    expect(result?.id).toBe("emb-1");
  });

  it("returns null when storage fails", async () => {
    mockDb.queryOne.mockRejectedValueOnce(new Error("DB error"));
    const result = await service.storeEmbedding(
      "u1",
      "test",
      FIXTURE_EMBEDDING_1,
      "message",
    );
    expect(result).toBeNull();
  });
});
