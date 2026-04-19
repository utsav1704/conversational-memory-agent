import { describe, it, expect, vi } from "vitest";
import { Test } from "@nestjs/testing";
import { MessageService } from "./message.service";
import { DatabaseService } from "../database/database.service";

describe("MessageService", () => {
  it("saves a user message and returns it", async () => {
    const saved = {
      id: "msg-1",
      conversation_id: "conv-1",
      user_id: "user-1",
      role: "user",
      content: "Hello",
      metadata: null,
      created_at: "2026-01-01",
    };
    const mockDb = {
      queryOne: vi.fn().mockResolvedValue(saved),
      query: vi.fn(),
    };
    const module = await Test.createTestingModule({
      providers: [
        MessageService,
        { provide: DatabaseService, useValue: mockDb },
      ],
    }).compile();
    const service = module.get(MessageService);

    const result = await service.saveMessage(
      "conv-1",
      "user-1",
      "user",
      "Hello",
    );
    expect(result.id).toBe("msg-1");
    expect(result.role).toBe("user");
  });

  it("returns empty array when recent messages query fails", async () => {
    const mockDb = {
      queryOne: vi.fn(),
      query: vi.fn().mockRejectedValue(new Error("DB error")),
    };
    const module = await Test.createTestingModule({
      providers: [
        MessageService,
        { provide: DatabaseService, useValue: mockDb },
      ],
    }).compile();
    const service = module.get(MessageService);

    const result = await service.getRecentMessages("conv-1");
    expect(result).toEqual([]);
  });

  it("returns messages in chronological order", async () => {
    const messages = [
      { id: "2", role: "assistant", content: "Hi", created_at: "2026-01-02" },
      { id: "1", role: "user", content: "Hello", created_at: "2026-01-01" },
    ];
    const mockDb = {
      queryOne: vi.fn(),
      query: vi.fn().mockResolvedValue(messages),
    };
    const module = await Test.createTestingModule({
      providers: [
        MessageService,
        { provide: DatabaseService, useValue: mockDb },
      ],
    }).compile();
    const service = module.get(MessageService);

    const result = await service.getRecentMessages("conv-1");
    expect(result[0]?.id).toBe("1");
  });
});
