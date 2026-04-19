import { describe, it, expect, vi, beforeEach } from "vitest";
import { UploadService } from "./upload.service";
import { BadRequestException } from "@nestjs/common";

const mockEmbeddingService = {
  generateEmbedding: vi.fn(),
  storeEmbedding: vi.fn(),
};
const mockExtractionService = { runPipeline: vi.fn() };

function makeService(): UploadService {
  return new UploadService(
    mockEmbeddingService as never,
    mockExtractionService as never,
  );
}

describe("UploadService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects files exceeding 50KB", () => {
    const service = makeService();
    const bigBuffer = Buffer.alloc(50_001, "x");

    expect(() =>
      service.processDocument("u", "c", "file.txt", bigBuffer, "r"),
    ).toThrow(BadRequestException);
  });

  it("rejects unsupported file types", () => {
    const service = makeService();
    const buf = Buffer.from("hello");

    expect(() =>
      service.processDocument("u", "c", "file.pdf", buf, "r"),
    ).toThrow(BadRequestException);
  });

  it("accepts .txt files and returns chunk count", () => {
    const service = makeService();
    mockEmbeddingService.generateEmbedding.mockResolvedValue([0.1, 0.2]);
    mockEmbeddingService.storeEmbedding.mockResolvedValue({ id: "e1" });
    mockExtractionService.runPipeline.mockResolvedValue([]);

    vi.stubGlobal("setImmediate", (fn: () => void) => {
      void Promise.resolve().then(fn);
    });

    const text =
      "This is paragraph one with enough characters to be a chunk.\n\nThis is paragraph two with enough characters as well.";
    const buf = Buffer.from(text);

    const result = service.processDocument(
      "user-1",
      "conv-1",
      "journal.txt",
      buf,
      "req-1",
    );

    expect(result.chunkCount).toBeGreaterThan(0);
    vi.unstubAllGlobals();
  });

  it("accepts .md files", () => {
    const service = makeService();
    mockEmbeddingService.generateEmbedding.mockResolvedValue(null);
    mockExtractionService.runPipeline.mockResolvedValue([]);

    const text =
      "## Section\n\nSome content with more than fifty characters to pass the filter.\n\n## Another\n\nMore content here too.";
    const buf = Buffer.from(text);

    const result = service.processDocument("u", "c", "notes.md", buf, "r");

    expect(result.chunkCount).toBeGreaterThan(0);
  });

  it("chunks long paragraphs into smaller pieces and emits chat:complete", async () => {
    const service = makeService();
    mockEmbeddingService.generateEmbedding.mockResolvedValue([0.1]);
    mockEmbeddingService.storeEmbedding.mockResolvedValue({ id: "e1" });

    const mockEmit = vi.fn();
    const mockTo = vi.fn().mockReturnValue({ emit: mockEmit });
    service.setWsServer({ to: mockTo } as never);

    let processingDone!: () => void;
    const processingPromise = new Promise<void>((r) => (processingDone = r));
    mockExtractionService.runPipeline.mockImplementation(() => {
      processingDone();
      return Promise.resolve(["Alice"]);
    });

    const longParagraph = "A".repeat(600);
    const result = service.processDocument(
      "user-1",
      "conv-1",
      "big.txt",
      Buffer.from(longParagraph),
      "req-1",
    );

    expect(result.chunkCount).toBeGreaterThan(1);

    await processingPromise;
    await new Promise<void>((r) => setTimeout(r, 20));

    expect(mockTo).toHaveBeenCalledWith("user:user-1");
    expect(mockEmit).toHaveBeenCalledWith(
      "chat:complete",
      expect.objectContaining({ content: expect.stringContaining("Alice") }),
    );
  });

  it("handles embedding errors per chunk without crashing", async () => {
    const service = makeService();
    mockEmbeddingService.generateEmbedding.mockRejectedValue(
      new Error("Embedding down"),
    );
    mockExtractionService.runPipeline.mockResolvedValue([]);

    const buf = Buffer.from(
      "Some paragraph content that is long enough to be included as chunk.",
    );
    expect(() =>
      service.processDocument("u", "c", "test.txt", buf, "r"),
    ).not.toThrow();
    await new Promise<void>((r) => setTimeout(r, 20));
  });

  it("setWsServer stores server reference", () => {
    const service = makeService();
    const mockServer = { to: vi.fn().mockReturnValue({ emit: vi.fn() }) };
    expect(() => service.setWsServer(mockServer as never)).not.toThrow();
  });
});
