import { describe, it, expect, vi, beforeEach } from "vitest";
import { ChatService } from "./chat.service";

const mockConversationService = { findOne: vi.fn() };
const mockMessageService = { saveMessage: vi.fn(), getRecentMessages: vi.fn() };
const mockEmbeddingService = {
  generateEmbedding: vi.fn(),
  storeEmbedding: vi.fn(),
};
const mockSemanticSearch = { findSimilar: vi.fn() };
const mockContextAssembly = {
  assembleContext: vi.fn(),
  assembleContextWithMemory: vi.fn(),
};
const mockStreamService = { streamResponse: vi.fn() };
const mockEntityService = { findByName: vi.fn() };
const mockEventEmitter = { emit: vi.fn() };

describe("ChatService", () => {
  let service: ChatService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ChatService(
      mockConversationService as never,
      mockMessageService as never,
      mockEmbeddingService as never,
      mockSemanticSearch as never,
      mockContextAssembly as never,
      mockStreamService as never,
      mockEntityService as never,
      mockEventEmitter as never,
    );
  });

  it("processes message end-to-end and returns full response", async () => {
    const userId = "user-1";
    const conversationId = "conv-1";
    mockConversationService.findOne.mockResolvedValue({ id: conversationId });
    mockMessageService.saveMessage.mockResolvedValue({ id: "msg-1" });
    mockEmbeddingService.generateEmbedding.mockResolvedValue([0.1, 0.2]);
    mockEmbeddingService.storeEmbedding.mockResolvedValue({ id: "emb-1" });
    mockMessageService.getRecentMessages.mockResolvedValue([]);
    mockSemanticSearch.findSimilar.mockResolvedValue([]);
    mockEntityService.findByName.mockResolvedValue(null);
    mockContextAssembly.assembleContext.mockReturnValue([]);
    mockStreamService.streamResponse.mockResolvedValue("Hello!");

    const onChunk = vi.fn();
    const result = await service.processMessage(
      userId,
      conversationId,
      "Hi",
      "req-1",
      onChunk,
    );

    expect(result).toBe("Hello!");
    expect(mockMessageService.saveMessage).toHaveBeenCalledTimes(2);
    expect(mockEventEmitter.emit).toHaveBeenCalledWith(
      "message.stored",
      expect.objectContaining({ userId }),
    );
  });

  it("uses assembleContextWithMemory when semantic chunks exist", async () => {
    const userId = "user-1";
    const conversationId = "conv-1";
    mockConversationService.findOne.mockResolvedValue({ id: conversationId });
    mockMessageService.saveMessage.mockResolvedValue({ id: "msg-1" });
    mockEmbeddingService.generateEmbedding.mockResolvedValue([0.1]);
    mockEmbeddingService.storeEmbedding.mockResolvedValue({ id: "emb-1" });
    mockMessageService.getRecentMessages.mockResolvedValue([]);
    mockSemanticSearch.findSimilar.mockResolvedValue([
      {
        content: "past memory",
        source: "message",
        similarity: 0.9,
        id: "e1",
        metadata: null,
      },
    ]);
    mockEntityService.findByName.mockResolvedValue(null);
    mockContextAssembly.assembleContextWithMemory.mockReturnValue([]);
    mockStreamService.streamResponse.mockResolvedValue("I remember!");

    const result = await service.processMessage(
      userId,
      conversationId,
      "Remember me?",
      "req-2",
      vi.fn(),
    );

    expect(result).toBe("I remember!");
    expect(mockContextAssembly.assembleContextWithMemory).toHaveBeenCalled();
    expect(mockContextAssembly.assembleContext).not.toHaveBeenCalled();
  });

  it("uses assembleContextWithMemory when person facts found", async () => {
    const userId = "user-1";
    mockConversationService.findOne.mockResolvedValue({ id: "conv-1" });
    mockMessageService.saveMessage.mockResolvedValue({ id: "msg-1" });
    mockEmbeddingService.generateEmbedding.mockResolvedValue([0.1]);
    mockEmbeddingService.storeEmbedding.mockResolvedValue({ id: "emb-1" });
    mockMessageService.getRecentMessages.mockResolvedValue([]);
    mockSemanticSearch.findSimilar.mockResolvedValue([]);
    mockEntityService.findByName.mockResolvedValue({
      name: "Alice",
      relationship: "friend",
      facts: { city: "Toronto" },
      id: "p-1",
      user_id: userId,
      first_mentioned_at: "",
      last_mentioned_at: "",
    });
    mockContextAssembly.assembleContextWithMemory.mockReturnValue([]);
    mockStreamService.streamResponse.mockResolvedValue(
      "Alice lives in Toronto.",
    );

    const result = await service.processMessage(
      userId,
      "conv-1",
      "Tell me about Alice",
      "req-3",
      vi.fn(),
    );

    expect(result).toBe("Alice lives in Toronto.");
    expect(mockContextAssembly.assembleContextWithMemory).toHaveBeenCalled();
  });

  it("falls back to assembleContext when no embedding and no memory", async () => {
    mockConversationService.findOne.mockResolvedValue({ id: "conv-1" });
    mockMessageService.saveMessage.mockResolvedValue({ id: "msg-1" });
    mockEmbeddingService.generateEmbedding.mockResolvedValue(null);
    mockMessageService.getRecentMessages.mockResolvedValue([]);
    mockSemanticSearch.findSimilar.mockResolvedValue([]);
    mockContextAssembly.assembleContext.mockReturnValue([]);
    mockStreamService.streamResponse.mockResolvedValue("fallback");

    const result = await service.processMessage(
      "u",
      "c",
      "hello",
      "r",
      vi.fn(),
    );

    expect(result).toBe("fallback");
    expect(mockContextAssembly.assembleContext).toHaveBeenCalled();
    expect(
      mockContextAssembly.assembleContextWithMemory,
    ).not.toHaveBeenCalled();
  });
});
