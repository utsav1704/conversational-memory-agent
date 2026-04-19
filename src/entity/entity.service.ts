import { Injectable, Logger } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";

export interface Person {
  id: string;
  user_id: string;
  name: string;
  relationship: string | null;
  facts: Record<string, unknown>;
  first_mentioned_at: string;
  last_mentioned_at: string;
}

export interface MemoryEntry {
  id: string;
  user_id: string;
  content: string;
  category: string;
  entity_id: string | null;
  embedding_id: string | null;
  created_at: string;
}

@Injectable()
export class EntityService {
  private readonly logger = new Logger(EntityService.name);

  constructor(private readonly db: DatabaseService) {}

  async upsertPerson(
    userId: string,
    name: string,
    relationship?: string,
    facts?: Record<string, unknown>,
  ): Promise<Person> {
    const normalizedName = name.trim();

    const existing = await this.db.queryOne<Person>(
      `SELECT * FROM people WHERE user_id = $1 AND lower(name) = lower($2)`,
      [userId, normalizedName],
    );

    if (existing) {
      const mergedFacts = { ...existing.facts, ...(facts ?? {}) };
      const row = await this.db.queryOne<Person>(
        `UPDATE people SET facts = $1, relationship = $2, last_mentioned_at = now()
         WHERE id = $3 RETURNING *`,
        [
          JSON.stringify(mergedFacts),
          relationship ?? existing.relationship,
          existing.id,
        ],
      );
      if (!row) throw new Error("Failed to update person");
      return row;
    }

    const row = await this.db.queryOne<Person>(
      `INSERT INTO people (user_id, name, relationship, facts)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [
        userId,
        normalizedName,
        relationship ?? null,
        JSON.stringify(facts ?? {}),
      ],
    );
    if (!row) throw new Error("Failed to create person");
    return row;
  }

  async findByName(userId: string, name: string): Promise<Person | null> {
    return this.db.queryOne<Person>(
      `SELECT * FROM people WHERE user_id = $1 AND lower(name) = lower($2)`,
      [userId, name.trim()],
    );
  }

  async createMemoryEntry(
    userId: string,
    content: string,
    category: "fact" | "preference" | "relationship" | "emotion",
    entityId?: string,
    embeddingId?: string,
  ): Promise<MemoryEntry> {
    const row = await this.db.queryOne<MemoryEntry>(
      `INSERT INTO memory_entries (user_id, content, category, entity_id, embedding_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [userId, content, category, entityId ?? null, embeddingId ?? null],
    );
    if (!row) throw new Error("Failed to create memory entry");
    return row;
  }
}
