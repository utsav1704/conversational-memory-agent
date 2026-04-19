import { Injectable, Logger } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";

export interface Message {
  id: string;
  conversation_id: string;
  user_id: string;
  role: "user" | "assistant";
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

@Injectable()
export class MessageService {
  private readonly logger = new Logger(MessageService.name);

  constructor(private readonly db: DatabaseService) {}

  async saveMessage(
    conversationId: string,
    userId: string,
    role: "user" | "assistant",
    content: string,
    metadata?: Record<string, unknown>,
  ): Promise<Message> {
    const row = await this.db.queryOne<Message>(
      `INSERT INTO conversation_messages (conversation_id, user_id, role, content, metadata)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [conversationId, userId, role, content, metadata ?? null],
    );
    if (!row) throw new Error("Failed to save message");
    return row;
  }

  async getRecentMessages(
    conversationId: string,
    limit = 10,
  ): Promise<Message[]> {
    try {
      const rows = await this.db.query<Message>(
        `SELECT * FROM conversation_messages
         WHERE conversation_id = $1
         ORDER BY created_at DESC
         LIMIT $2`,
        [conversationId, limit],
      );
      return rows.reverse();
    } catch (err) {
      this.logger.error(`Failed to get recent messages: ${String(err)}`);
      return [];
    }
  }
}
