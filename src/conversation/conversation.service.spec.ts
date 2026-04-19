import { describe, it, expect, vi, beforeEach } from "vitest";
import { ConversationService } from "./conversation.service";
import { NotFoundException } from "@nestjs/common";

const mockDb = { queryOne: vi.fn(), query: vi.fn() };

describe("ConversationService", () => {
  let service: ConversationService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ConversationService(mockDb as never);
  });

  it("creates a conversation and returns it", async () => {
    const row = {
      id: "conv-1",
      user_id: "user-1",
      status: "active",
      title: "My Conv",
      created_at: "",
      updated_at: "",
    };
    mockDb.queryOne.mockResolvedValue(row);

    const result = await service.createConversation("user-1", "My Conv");

    expect(result).toEqual(row);
    expect(mockDb.queryOne).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO conversations"),
      expect.any(Array),
    );
  });

  it("throws when insert returns no row", async () => {
    mockDb.queryOne.mockResolvedValue(null);

    await expect(service.createConversation("user-1")).rejects.toThrow();
  });

  it("findOne returns conversation when found", async () => {
    const row = {
      id: "conv-1",
      user_id: "user-1",
      status: "active",
      title: null,
      created_at: "",
      updated_at: "",
    };
    mockDb.queryOne.mockResolvedValue(row);

    const result = await service.findOne("conv-1", "user-1");

    expect(result).toEqual(row);
  });

  it("findOne throws NotFoundException when not found", async () => {
    mockDb.queryOne.mockResolvedValue(null);

    await expect(service.findOne("conv-1", "user-1")).rejects.toThrow(
      NotFoundException,
    );
  });

  it("listByUser returns paginated conversations", async () => {
    const rows = [{ id: "c1" }, { id: "c2" }];
    mockDb.query.mockResolvedValue(rows);
    mockDb.queryOne.mockResolvedValue({ count: "2" });

    const result = await service.listByUser("user-1", { limit: 10, offset: 0 });

    expect(result.data).toHaveLength(2);
    expect(result.total).toBe(2);
  });
});
