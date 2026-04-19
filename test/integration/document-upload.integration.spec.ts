import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { AppModule } from "../../src/app.module";
import { ConversationService } from "../../src/conversation/conversation.service";
import { UploadService } from "../../src/upload/upload.service";
import { readFileSync } from "fs";
import { join } from "path";

/**
 * Integration test: document upload flow
 * Requires: docker-compose up -d && pnpm run migrate && sample_journal.txt in repo root
 * Mocks Ollama LLM/embeddings
 */

vi.mock("@langchain/ollama", () => ({
  ChatOllama: vi.fn().mockImplementation(() => ({
    pipe: vi.fn().mockReturnValue({
      invoke: vi.fn().mockResolvedValue({
        content: JSON.stringify({
          people: [
            {
              name: "Marcus",
              relationship: "tech lead",
              facts: { role: "coworker" },
            },
            {
              name: "Jake",
              relationship: "roommate",
              facts: { startup: "ResumeAI" },
            },
            { name: "Sophie", relationship: "girlfriend", facts: {} },
            {
              name: "Lily",
              relationship: "sister",
              facts: { location: "Vancouver" },
            },
          ],
          memories: [
            { content: "Marcus is the tech lead", category: "relationship" },
            { content: "Jake founded ResumeAI", category: "fact" },
          ],
          emotionalTone: "reflective",
          topics: ["work", "relationships"],
        }),
      }),
    }),
  })),
  OllamaEmbeddings: vi.fn().mockImplementation(() => ({
    embedDocuments: vi.fn().mockResolvedValue([new Array(768).fill(0.05)]),
  })),
}));

describe("Document Upload Integration", () => {
  let app: INestApplication;
  let conversationService: ConversationService;
  let uploadService: UploadService;
  const TEST_USER_ID = "00000000-0000-0000-0000-000000000098";

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    conversationService = module.get(ConversationService);
    uploadService = module.get(UploadService);
  });

  afterAll(async () => {
    await app.close();
  });

  it("processes sample journal and produces chunks", async () => {
    const conversation = await conversationService.createConversation(
      TEST_USER_ID,
      "Journal Test",
    );

    let journalPath: string;
    try {
      journalPath = join(process.cwd(), "sample_journal.txt");
      readFileSync(journalPath);
    } catch {
      journalPath = join(process.cwd(), "sample-journal.txt");
    }

    const buffer = readFileSync(journalPath);
    const result = uploadService.processDocument(
      TEST_USER_ID,
      conversation.id,
      "sample_journal.txt",
      buffer,
      "req-test-001",
    );

    expect(result.chunkCount).toBeGreaterThan(0);
  });

  it("rejects files over 50KB", async () => {
    const conversation = await conversationService.createConversation(
      TEST_USER_ID,
      "Size Test",
    );
    const largeBuffer = Buffer.alloc(51_000, "x");

    await expect(
      uploadService.processDocument(
        TEST_USER_ID,
        conversation.id,
        "big.txt",
        largeBuffer,
        "req-size",
      ),
    ).rejects.toThrow("50KB");
  });

  it("rejects unsupported file types", async () => {
    const conversation = await conversationService.createConversation(
      TEST_USER_ID,
      "Type Test",
    );
    const buffer = Buffer.from("some content");

    await expect(
      uploadService.processDocument(
        TEST_USER_ID,
        conversation.id,
        "file.pdf",
        buffer,
        "req-type",
      ),
    ).rejects.toThrow("Unsupported");
  });
});
