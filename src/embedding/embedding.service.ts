import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { OllamaEmbeddings } from "@langchain/ollama";
import { DatabaseService } from "../database/database.service";

export interface StoredEmbedding {
  id: string;
  user_id: string;
  content: string;
  source: string;
  created_at: string;
}

@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);
  private readonly embeddings: OllamaEmbeddings;

  constructor(
    private readonly config: ConfigService,
    private readonly db: DatabaseService,
  ) {
    this.embeddings = new OllamaEmbeddings({
      baseUrl: this.config.get<string>(
        "OLLAMA_BASE_URL",
        "http://localhost:11434",
      ),
      model: this.config.get<string>("EMBEDDING_MODEL_ID", "nomic-embed-text"),
    });
  }

  async generateEmbedding(text: string): Promise<number[] | null> {
    try {
      const [vector] = await this.embeddings.embedDocuments([text]);
      return vector ?? null;
    } catch (err) {
      this.logger.error(`Embedding generation failed: ${String(err)}`);
      return null;
    }
  }

  async storeEmbedding(
    userId: string,
    content: string,
    embedding: number[],
    source: "message" | "document" | "memory",
    messageId?: string,
    metadata?: Record<string, unknown>,
  ): Promise<StoredEmbedding | null> {
    try {
      const vectorStr = `[${embedding.join(",")}]`;
      const row = await this.db.queryOne<StoredEmbedding>(
        `INSERT INTO message_embeddings (user_id, content, embedding, source, message_id, metadata)
         VALUES ($1, $2, $3::vector, $4, $5, $6) RETURNING id, user_id, content, source, created_at`,
        [
          userId,
          content,
          vectorStr,
          source,
          messageId ?? null,
          metadata ? JSON.stringify(metadata) : null,
        ],
      );
      return row;
    } catch (err) {
      this.logger.error(`Store embedding error: ${String(err)}`);
      return null;
    }
  }
}
