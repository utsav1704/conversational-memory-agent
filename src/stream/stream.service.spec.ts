import { describe, it, expect, vi, beforeEach } from "vitest";
import { Test } from "@nestjs/testing";
import { ConfigService } from "@nestjs/config";
import { StreamService } from "./stream.service";

vi.mock("@langchain/ollama", () => ({
  ChatOllama: vi.fn().mockImplementation(() => ({
    stream: vi.fn().mockImplementation(function* () {
      yield { content: "Hello" };
      yield { content: " world" };
    }),
  })),
}));

describe("StreamService", () => {
  let service: StreamService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        StreamService,
        {
          provide: ConfigService,
          useValue: { get: vi.fn().mockReturnValue("test-value") },
        },
      ],
    }).compile();

    service = module.get(StreamService);
  });

  it("calls onChunk for each delta token", async () => {
    const chunks: string[] = [];
    const { HumanMessage } = await import("@langchain/core/messages");
    const result = await service.streamResponse([new HumanMessage("hi")], (d) =>
      chunks.push(d),
    );

    expect(chunks).toEqual(["Hello", " world"]);
    expect(result).toBe("Hello world");
  });

  it("returns full assembled content", async () => {
    const { HumanMessage } = await import("@langchain/core/messages");
    const result = await service.streamResponse(
      [new HumanMessage("hi")],
      vi.fn(),
    );
    expect(result).toBe("Hello world");
  });
});
