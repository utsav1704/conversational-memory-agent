import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ChatOllama } from "@langchain/ollama";
import { BaseMessage } from "@langchain/core/messages";

@Injectable()
export class StreamService {
  private readonly logger = new Logger(StreamService.name);
  private readonly model: ChatOllama;

  constructor(private readonly config: ConfigService) {
    this.model = new ChatOllama({
      baseUrl: this.config.get<string>(
        "OLLAMA_BASE_URL",
        "http://localhost:11434",
      ),
      model: this.config.get<string>("LLM_MODEL_ID", "llama3.1:8b"),
      streaming: true,
      numCtx: 2048,
      numPredict: 512,
    });
  }

  async streamResponse(
    messages: BaseMessage[],
    onChunk: (delta: string) => void,
  ): Promise<string> {
    let fullContent = "";
    let firstTokenMs: number | null = null;
    const start = Date.now();

    const stream = await this.model.stream(messages);

    for await (const chunk of stream) {
      const delta = typeof chunk.content === "string" ? chunk.content : "";
      if (delta) {
        if (firstTokenMs === null) {
          firstTokenMs = Date.now() - start;
          this.logger.log(`[PERF] llm time-to-first-token: ${firstTokenMs}ms`);
        }
        fullContent += delta;
        onChunk(delta);
      }
    }

    return fullContent;
  }
}
