import { Injectable, Logger } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { ConversationService } from "../conversation/conversation.service";
import { MessageService } from "../conversation/message.service";
import { EmbeddingService } from "../embedding/embedding.service";
import { SemanticSearchService } from "../semantic-search/semantic-search.service";
import { ContextAssemblyService } from "../context/context-assembly.service";
import { StreamService } from "../stream/stream.service";
import { EntityService } from "../entity/entity.service";
import { HumanMessage } from "@langchain/core/messages";

function ms(start: number): string {
  return `${Date.now() - start}ms`;
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly conversationService: ConversationService,
    private readonly messageService: MessageService,
    private readonly embeddingService: EmbeddingService,
    private readonly semanticSearch: SemanticSearchService,
    private readonly contextAssembly: ContextAssemblyService,
    private readonly streamService: StreamService,
    private readonly entityService: EntityService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async processMessage(
    userId: string,
    conversationId: string,
    content: string,
    requestId: string,
    onChunk: (delta: string) => void,
  ): Promise<string> {
    const totalStart = Date.now();

    let t = Date.now();
    await this.conversationService.findOne(conversationId, userId);
    this.logger.log(`[PERF] findConversation: ${ms(t)}`);

    t = Date.now();
    const userMessage = await this.messageService.saveMessage(
      conversationId,
      userId,
      "user",
      content,
      { requestId },
    );
    this.logger.log(`[PERF] saveUserMessage: ${ms(t)}`);

    this.eventEmitter.emit("message.stored", {
      userId,
      content,
      conversationId,
      messageId: userMessage.id,
    });

    t = Date.now();
    const [embedding, recentMessages] = await Promise.all([
      this.embeddingService.generateEmbedding(content),
      this.messageService.getRecentMessages(conversationId, 4),
    ]);
    this.logger.log(
      `[PERF] generateEmbedding + recentMessages (parallel): ${ms(t)}`,
    );

    if (embedding) {
      this.embeddingService
        .storeEmbedding(userId, content, embedding, "message", userMessage.id)
        .catch((err: unknown) =>
          this.logger.error(
            `Failed to store message embedding: ${String(err)}`,
          ),
        );
    }

    t = Date.now();
    const semanticChunks = await this.semanticSearch.findSimilar(
      userId,
      embedding,
      5,
    );
    this.logger.log(`[PERF] semanticSearch: ${ms(t)}`);

    t = Date.now();
    const nameMatch = content.match(/\b([A-Z][a-z]+)\b/g);
    const personFacts = nameMatch
      ? await Promise.all(
          nameMatch
            .slice(0, 3)
            .map((name) => this.entityService.findByName(userId, name)),
        ).then((results) => results.filter(Boolean))
      : [];
    this.logger.log(`[PERF] personLookup: ${ms(t)}`);

    const messages =
      semanticChunks.length > 0 || personFacts.length > 0
        ? this.contextAssembly.assembleContextWithMemory(
            recentMessages,
            semanticChunks,
            personFacts.map((p) => ({
              name: p!.name,
              relationship: p!.relationship,
              facts: p!.facts,
            })),
          )
        : this.contextAssembly.assembleContext(recentMessages);

    messages.push(new HumanMessage(content));

    t = Date.now();
    const fullResponse = await this.streamService.streamResponse(
      messages,
      onChunk,
    );
    this.logger.log(`[PERF] llmStream (first token to done): ${ms(t)}`);

    t = Date.now();
    await this.messageService.saveMessage(
      conversationId,
      userId,
      "assistant",
      fullResponse,
      { requestId },
    );
    this.logger.log(`[PERF] saveAssistantMessage: ${ms(t)}`);

    this.logger.log(`[PERF] TOTAL: ${ms(totalStart)}`);

    return fullResponse;
  }
}
