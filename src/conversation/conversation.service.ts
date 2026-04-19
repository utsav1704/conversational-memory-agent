import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";

export interface Conversation {
  id: string;
  user_id: string;
  status: string;
  title: string | null;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class ConversationService {
  private readonly logger = new Logger(ConversationService.name);

  constructor(private readonly db: DatabaseService) {}

  async createConversation(
    userId: string,
    title?: string,
  ): Promise<Conversation> {
    try {
      const row = await this.db.queryOne<Conversation>(
        `INSERT INTO conversations (user_id, title) VALUES ($1, $2) RETURNING *`,
        [userId, title ?? null],
      );
      if (!row) throw new Error("Insert returned no row");
      return row;
    } catch (err) {
      this.logger.error(`Failed to create conversation: ${String(err)}`);
      throw new Error(String(err));
    }
  }

  async findOne(id: string, userId: string): Promise<Conversation> {
    const row = await this.db.queryOne<Conversation>(
      `SELECT * FROM conversations WHERE id = $1 AND user_id = $2`,
      [id, userId],
    );
    if (!row) throw new NotFoundException(`Conversation ${id} not found`);
    return row;
  }

  async listByUser(
    userId: string,
    opts: { status?: string; limit?: number; offset?: number } = {},
  ): Promise<{ data: Conversation[]; total: number }> {
    const limit = opts.limit ?? 20;
    const offset = opts.offset ?? 0;
    const params: unknown[] = [userId, limit, offset];

    let whereClause = "WHERE user_id = $1";
    if (opts.status) {
      params.push(opts.status);
      whereClause += ` AND status = $${params.length}`;
    }

    const [data, countRow] = await Promise.all([
      this.db.query<Conversation>(
        `SELECT * FROM conversations ${whereClause} ORDER BY updated_at DESC LIMIT $2 OFFSET $3`,
        params,
      ),
      this.db.queryOne<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM conversations ${whereClause}`,
        [userId, ...(opts.status ? [opts.status] : [])],
      ),
    ]);

    return { data, total: parseInt(countRow?.count ?? "0", 10) };
  }
}
