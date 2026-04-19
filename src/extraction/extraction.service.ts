import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { OnEvent } from "@nestjs/event-emitter";
import { ChatOllama } from "@langchain/ollama";
import { EntityService } from "../entity/entity.service";
import { EmbeddingService } from "../embedding/embedding.service";
import { buildExtractionGraph } from "./extraction.graph";

export interface MessageStoredEvent {
  userId: string;
  content: string;
  conversationId: string;
  messageId: string;
}

@Injectable()
export class ExtractionService {
  private readonly logger = new Logger(ExtractionService.name);
  private readonly graph: ReturnType<typeof buildExtractionGraph>;

  constructor(
    private readonly config: ConfigService,
    private readonly entityService: EntityService,
    private readonly embeddingService: EmbeddingService,
  ) {
    const llm = new ChatOllama({
      baseUrl: this.config.get<string>(
        "OLLAMA_BASE_URL",
        "http://localhost:11434",
      ),
      model: this.config.get<string>("EXTRACTION_MODEL_ID", "llama3.2:3b"),
      format: "json",
    });

    this.graph = buildExtractionGraph(llm, entityService, embeddingService);
  }

  @OnEvent("message.stored")
  async handleMessageStored(event: MessageStoredEvent): Promise<void> {
    await this.runPipeline(event.userId, event.content, event.conversationId);
  }

  async runPipeline(
    userId: string,
    content: string,
    conversationId: string,
  ): Promise<string[]> {
    try {
      const result = await this.graph.invoke({
        userId,
        content,
        conversationId,
      });
      return (result as { extractedNames?: string[] }).extractedNames ?? [];
    } catch (err) {
      this.logger.error(`Extraction pipeline failed: ${String(err)}`);
      return [];
    }
  }
}
