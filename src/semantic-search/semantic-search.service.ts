import { Injectable, Logger } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";

export interface SearchResult {
  id: string;
  content: string;
  source: string;
  similarity: number;
  metadata: Record<string, unknown> | null;
}

@Injectable()
export class SemanticSearchService {
  private readonly logger = new Logger(SemanticSearchService.name);

  constructor(private readonly db: DatabaseService) {}

  async findSimilar(
    userId: string,
    queryEmbedding: number[] | null,
    topK = 5,
    sourceFilter?: "message" | "document" | "memory",
  ): Promise<SearchResult[]> {
    if (!queryEmbedding) {
      this.logger.warn("No embedding provided — skipping semantic search");
      return [];
    }

    try {
      const vectorStr = `[${queryEmbedding.join(",")}]`;
      let results = await this.db.query<SearchResult>(
        `SELECT * FROM match_embeddings($1::vector, $2::uuid, $3::int)`,
        [vectorStr, userId, topK],
      );

      if (sourceFilter) {
        results = results.filter((r) => r.source === sourceFilter);
      }

      return results;
    } catch (err) {
      this.logger.error(`Semantic search error: ${String(err)}`);
      return [];
    }
  }
}
