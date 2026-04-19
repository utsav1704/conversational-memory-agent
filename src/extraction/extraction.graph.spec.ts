import { describe, it, expect, vi, beforeEach } from "vitest";
import { buildExtractionGraph } from "./extraction.graph";
import { FIXTURE_EXTRACTION_RESPONSE } from "../../test/fixtures/llm-fixtures";
import { FIXTURE_EMBEDDING_1 } from "../../test/fixtures/embedding-fixtures";
import type { ChatOllama } from "@langchain/ollama";

const mockEntityService = {
  upsertPerson: vi.fn().mockResolvedValue({ id: "person-1", name: "Lily" }),
  findByName: vi.fn().mockResolvedValue(null),
  createMemoryEntry: vi.fn().mockResolvedValue({ id: "mem-1" }),
};

const mockEmbeddingService = {
  generateEmbedding: vi.fn().mockResolvedValue(FIXTURE_EMBEDDING_1),
  storeEmbedding: vi.fn().mockResolvedValue({ id: "emb-1" }),
};

function makeMockLlm(responseContent: string = FIXTURE_EXTRACTION_RESPONSE) {
  const mockInvoke = vi.fn().mockResolvedValue({ content: responseContent });
  return { invoke: mockInvoke, _mockInvoke: mockInvoke };
}

describe("ExtractionGraph", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("extracts people from message content and upserts to entity service", async () => {
    const llm = makeMockLlm();
    const graph = buildExtractionGraph(
      llm as unknown as ChatOllama,
      mockEntityService as unknown as Parameters<
        typeof buildExtractionGraph
      >[1],
      mockEmbeddingService as unknown as Parameters<
        typeof buildExtractionGraph
      >[2],
    );

    await graph.invoke({
      userId: "user-1",
      content: "My sister Lily lives in Vancouver",
      conversationId: "conv-1",
    });

    expect(llm._mockInvoke).toHaveBeenCalled();
    expect(mockEntityService.upsertPerson).toHaveBeenCalledWith(
      "user-1",
      "Lily",
      "sister",
      expect.objectContaining({ location: "Vancouver" }),
    );
  });

  it("creates memory entries via entity service", async () => {
    const llm = makeMockLlm();
    const graph = buildExtractionGraph(
      llm as unknown as ChatOllama,
      mockEntityService as unknown as Parameters<
        typeof buildExtractionGraph
      >[1],
      mockEmbeddingService as unknown as Parameters<
        typeof buildExtractionGraph
      >[2],
    );

    await graph.invoke({
      userId: "user-1",
      content: "My sister Lily lives in Vancouver",
      conversationId: "conv-1",
    });

    expect(mockEntityService.createMemoryEntry).toHaveBeenCalled();
  });

  it("calls mocked invoke (no real Ollama fetch)", async () => {
    const llm = makeMockLlm();
    const graph = buildExtractionGraph(
      llm as unknown as ChatOllama,
      mockEntityService as unknown as Parameters<
        typeof buildExtractionGraph
      >[1],
      mockEmbeddingService as unknown as Parameters<
        typeof buildExtractionGraph
      >[2],
    );

    await graph.invoke({ userId: "u1", content: "test", conversationId: "c1" });

    expect(llm._mockInvoke).toHaveBeenCalled();
  });

  it("handles malformed LLM response gracefully (no throw)", async () => {
    const llm = makeMockLlm("not valid json at all }{");
    const graph = buildExtractionGraph(
      llm as unknown as ChatOllama,
      mockEntityService as unknown as Parameters<
        typeof buildExtractionGraph
      >[1],
      mockEmbeddingService as unknown as Parameters<
        typeof buildExtractionGraph
      >[2],
    );

    await expect(
      graph.invoke({ userId: "u1", content: "test", conversationId: "c1" }),
    ).resolves.not.toThrow();
  });
});
