import { Injectable, Logger } from "@nestjs/common";
import {
  HumanMessage,
  SystemMessage,
  BaseMessage,
} from "@langchain/core/messages";
import { Message } from "../conversation/message.service";

export interface MemoryChunk {
  content: string;
  source: string;
}

export interface PersonFacts {
  name: string;
  relationship: string | null;
  facts: Record<string, unknown>;
}

@Injectable()
export class ContextAssemblyService {
  private readonly logger = new Logger(ContextAssemblyService.name);

  assembleContext(recentMessages: Message[]): BaseMessage[] {
    const systemPrompt = new SystemMessage(
      `You are Shirin, an empathetic AI companion who deeply understands people through conversation.
You remember everything shared with you and use that knowledge to become increasingly helpful over time.
Always be warm, thoughtful, and genuine. When you don't have information, say so honestly rather than guessing.`,
    );

    const history = recentMessages
      .slice(-3)
      .map((m) =>
        m.role === "user"
          ? new HumanMessage(m.content)
          : new SystemMessage(`[Previous assistant response]: ${m.content}`),
      );

    return [systemPrompt, ...history];
  }

  assembleContextWithMemory(
    recentMessages: Message[],
    semanticChunks: MemoryChunk[],
    personFacts?: PersonFacts[],
  ): BaseMessage[] {
    let memoryContext = "";
    if (semanticChunks.length > 0) {
      const chunks = semanticChunks.map((c) => `- ${c.content}`).join("\n");
      memoryContext = `## Relevant Memory\n${chunks}`;
    }

    let peopleContext = "";
    if (personFacts && personFacts.length > 0) {
      const people = personFacts
        .map((p) => {
          const factsStr = Object.entries(p.facts)
            .map(([k, v]) => `${k}: ${String(v)}`)
            .join(", ");
          return `- ${p.name} (${p.relationship ?? "known person"}): ${factsStr}`;
        })
        .join("\n");
      peopleContext = `## Known People\n${people}`;
    }

    const systemContent =
      `You are Shirin, an empathetic AI companion who deeply understands people through conversation.
You remember everything shared with you and use that knowledge to become increasingly helpful over time.
Always be warm, thoughtful, and genuine. When you don't have information, say so honestly.

${memoryContext}

${peopleContext}`.trim();

    const systemPrompt = new SystemMessage(systemContent);

    const recentContext = recentMessages
      .slice(-3)
      .map((m) =>
        m.role === "user"
          ? new HumanMessage(m.content)
          : new SystemMessage(`[Previous response]: ${m.content}`),
      );

    return [systemPrompt, ...recentContext];
  }
}
