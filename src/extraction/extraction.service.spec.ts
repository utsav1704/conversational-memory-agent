import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  type MockInstance,
} from "vitest";
import { ExtractionService } from "./extraction.service";
import * as ExtractionGraph from "./extraction.graph";

vi.mock("@langchain/ollama", () => ({
  ChatOllama: vi.fn().mockImplementation(() => ({})),
}));

vi.mock("./extraction.graph", () => ({
  buildExtractionGraph: vi.fn().mockReturnValue({
    invoke: vi.fn().mockResolvedValue({ extractedNames: ["Alice", "Bob"] }),
  }),
}));

const mockConfig = { get: vi.fn((key: string, def: string) => def) };
const mockEntityService = {};
const mockEmbeddingService = {};

describe("ExtractionService", () => {
  let service: ExtractionService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ExtractionService(
      mockConfig as never,
      mockEntityService as never,
      mockEmbeddingService as never,
    );
  });

  it("runPipeline returns extracted names", async () => {
    const names = await service.runPipeline(
      "user-1",
      "Hello Alice and Bob",
      "conv-1",
    );

    expect(names).toEqual(["Alice", "Bob"]);
  });

  it("runPipeline returns empty array on graph error", () => {
    (
      vi.mocked(ExtractionGraph.buildExtractionGraph) as MockInstance
    ).mockReturnValueOnce({
      invoke: vi.fn().mockRejectedValue(new Error("Graph failed")),
    });

    const service2 = new ExtractionService(
      mockConfig as never,
      mockEntityService as never,
      mockEmbeddingService as never,
    );
    return expect(
      service2.runPipeline("user-1", "Hello", "conv-1"),
    ).resolves.toEqual([]);
  });

  it("handleMessageStored delegates to runPipeline", async () => {
    const spy = vi.spyOn(service, "runPipeline").mockResolvedValue(["X"]);

    await service.handleMessageStored({
      userId: "u",
      content: "hi",
      conversationId: "c",
      messageId: "m",
    });

    expect(spy).toHaveBeenCalledWith("u", "hi", "c");
  });
});
