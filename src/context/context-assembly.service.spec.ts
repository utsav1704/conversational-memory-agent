import { describe, it, expect, beforeEach } from "vitest";
import { Test } from "@nestjs/testing";
import { ContextAssemblyService } from "./context-assembly.service";
import { Message } from "../conversation/message.service";

const makeMessage = (role: "user" | "assistant", content: string): Message => ({
  id: "id",
  conversation_id: "conv",
  user_id: "user",
  role,
  content,
  metadata: null,
  created_at: new Date().toISOString(),
});

describe("ContextAssemblyService", () => {
  let service: ContextAssemblyService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [ContextAssemblyService],
    }).compile();
    service = module.get(ContextAssemblyService);
  });

  describe("assembleContext", () => {
    it("returns system message as first element", () => {
      const messages = service.assembleContext([]);
      expect(messages[0]?.constructor.name).toBe("SystemMessage");
    });

    it("includes up to last 3 recent messages", () => {
      const recent = [
        makeMessage("user", "msg1"),
        makeMessage("assistant", "reply1"),
        makeMessage("user", "msg2"),
        makeMessage("assistant", "reply2"),
      ];
      const result = service.assembleContext(recent);
      expect(result.length).toBe(4);
    });
  });

  describe("assembleContextWithMemory", () => {
    it("injects semantic chunks into system prompt", () => {
      const chunks = [
        { content: "Lily lives in Vancouver", source: "message" },
      ];
      const result = service.assembleContextWithMemory([], chunks);
      const systemMsg = result[0];
      expect(
        typeof systemMsg?.content === "string" &&
          systemMsg.content.includes("Lily"),
      ).toBe(true);
    });

    it("injects person facts into system prompt", () => {
      const personFacts = [
        {
          name: "Marcus",
          relationship: "coworker",
          facts: { role: "tech lead" },
        },
      ];
      const result = service.assembleContextWithMemory([], [], personFacts);
      const systemMsg = result[0];
      expect(
        typeof systemMsg?.content === "string" &&
          systemMsg.content.includes("Marcus"),
      ).toBe(true);
    });

    it("handles empty memory gracefully", () => {
      const result = service.assembleContextWithMemory([], [], []);
      expect(result.length).toBeGreaterThanOrEqual(1);
    });
  });
});
