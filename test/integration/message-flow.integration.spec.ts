import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { AppModule } from "../../src/app.module";
import { ContextAssemblyService } from "../../src/context/context-assembly.service";
import { MessageService } from "../../src/conversation/message.service";
import { ConversationService } from "../../src/conversation/conversation.service";

/**
 * Integration test: end-to-end message flow
 * Requires: docker-compose up -d && pnpm run migrate
 * Uses real local Supabase, mocks Ollama LLM/embeddings
 */

vi.mock("@langchain/ollama", () => ({
  ChatOllama: vi.fn().mockImplementation(() => ({
    stream: vi.fn().mockImplementation(function* () {
      yield { content: "I remember you mentioned Lily. Tell me more." };
    }),
    pipe: vi.fn().mockReturnValue({
      invoke: vi.fn().mockResolvedValue({
        content: JSON.stringify({
          people: [
            {
              name: "Lily",
              relationship: "sister",
              facts: { location: "Vancouver" },
            },
          ],
          memories: [
            {
              content: "User has a sister named Lily in Vancouver",
              category: "relationship",
            },
          ],
          emotionalTone: "neutral",
          topics: ["family"],
        }),
      }),
    }),
  })),
  OllamaEmbeddings: vi.fn().mockImplementation(() => ({
    embedDocuments: vi.fn().mockResolvedValue([new Array(768).fill(0.1)]),
  })),
}));

describe("Message Flow Integration", () => {
  let app: INestApplication;
  let conversationService: ConversationService;
  let messageService: MessageService;
  let contextService: ContextAssemblyService;
  const TEST_USER_ID = "00000000-0000-0000-0000-000000000099";

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    conversationService = module.get(ConversationService);
    messageService = module.get(MessageService);
    contextService = module.get(ContextAssemblyService);
  });

  afterAll(async () => {
    await app.close();
  });

  it("stores message and retrieves it", async () => {
    const conversation = await conversationService.createConversation(
      TEST_USER_ID,
      "Integration Test",
    );
    expect(conversation.id).toBeTruthy();

    const message = await messageService.saveMessage(
      conversation.id,
      TEST_USER_ID,
      "user",
      "My sister Lily lives in Vancouver.",
    );
    expect(message.id).toBeTruthy();
    expect(message.role).toBe("user");

    const recent = await messageService.getRecentMessages(conversation.id);
    expect(recent.some((m) => m.content.includes("Lily"))).toBe(true);
  });

  it("assembles context with memory after extraction", () => {
    const chunks = [{ content: "Lily lives in Vancouver", source: "message" }];
    const personFacts = [
      {
        name: "Lily",
        relationship: "sister",
        facts: { location: "Vancouver" },
      },
    ];

    const messages = contextService.assembleContextWithMemory(
      [],
      chunks,
      personFacts,
    );
    const rawContent = messages[0]?.content;
    const systemContent =
      typeof rawContent === "string" ? rawContent : JSON.stringify(rawContent);
    expect(systemContent).toContain("Lily");
    expect(systemContent).toContain("Vancouver");
  });
});
