import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { Server } from "socket.io";
import { EmbeddingService } from "../embedding/embedding.service";
import { ExtractionService } from "../extraction/extraction.service";

const MAX_FILE_SIZE = 50_000;
const CHUNK_SIZE = 500;
const CHUNK_OVERLAP = 50;

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);
  private wsServer?: Server;

  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly extractionService: ExtractionService,
  ) {}

  setWsServer(server: Server): void {
    this.wsServer = server;
  }

  processDocument(
    userId: string,
    conversationId: string,
    filename: string,
    buffer: Buffer,
    requestId: string,
  ): { chunkCount: number } {
    if (buffer.length > MAX_FILE_SIZE) {
      throw new BadRequestException(`File exceeds 50KB limit`);
    }

    const ext = filename.split(".").pop()?.toLowerCase();
    if (!ext || !["txt", "md"].includes(ext)) {
      throw new BadRequestException(
        `Unsupported file type. Only .txt and .md allowed`,
      );
    }

    const text = buffer.toString("utf-8");
    const chunks = this.chunkDocument(text);

    this.logger.log(`Processing ${chunks.length} chunks from ${filename}`);

    setImmediate(() => {
      void this.processChunks(
        userId,
        conversationId,
        filename,
        requestId,
        chunks,
      );
    });

    return { chunkCount: chunks.length };
  }

  private async processChunks(
    userId: string,
    conversationId: string,
    filename: string,
    requestId: string,
    chunks: string[],
  ): Promise<void> {
    const allNames: string[] = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      if (!chunk) continue;

      this.logger.log(`[${i + 1}/${chunks.length}] Embedding chunk...`);
      try {
        const embedding = await this.embeddingService.generateEmbedding(chunk);
        if (embedding) {
          await this.embeddingService.storeEmbedding(
            userId,
            chunk,
            embedding,
            "document",
            undefined,
            {
              filename,
              chunk_index: i,
              conversation_id: conversationId,
            },
          );
        }

        this.logger.log(`[${i + 1}/${chunks.length}] Extracting entities...`);
        const names = await this.extractionService.runPipeline(
          userId,
          chunk,
          conversationId,
        );
        if (names.length > 0) {
          this.logger.log(
            `[${i + 1}/${chunks.length}] Found: ${names.join(", ")}`,
          );
        }
        allNames.push(...names);
      } catch (err) {
        this.logger.error(`[${i + 1}/${chunks.length}] Failed: ${String(err)}`);
      }
    }

    const uniqueNames = [...new Set(allNames)].slice(0, 10);
    const nameStr =
      uniqueNames.length > 0 ? uniqueNames.join(", ") : "no specific people";

    this.logger.log(
      `Finished processing ${filename}: ${chunks.length} chunks, people found: ${nameStr}`,
    );

    if (this.wsServer) {
      this.wsServer.to(`user:${userId}`).emit("chat:complete", {
        requestId,
        content: `I've read your document. I noticed mentions of ${nameStr}. What would you like to discuss about it?`,
        conversationId,
      });
    }
  }

  private chunkDocument(text: string): string[] {
    const paragraphs = text.split(/\n\n+/).filter((p) => p.trim().length >= 50);
    const chunks: string[] = [];

    for (const paragraph of paragraphs) {
      if (paragraph.length <= CHUNK_SIZE) {
        chunks.push(paragraph.trim());
      } else {
        let start = 0;
        while (start < paragraph.length) {
          const end = Math.min(start + CHUNK_SIZE, paragraph.length);
          const chunk = paragraph.slice(start, end).trim();
          if (chunk.length >= 50) {
            chunks.push(chunk);
          }
          start += CHUNK_SIZE - CHUNK_OVERLAP;
        }
      }
    }

    return chunks;
  }
}
