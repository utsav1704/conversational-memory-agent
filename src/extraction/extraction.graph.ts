import { Logger } from "@nestjs/common";
import { StateGraph, END, START, Annotation } from "@langchain/langgraph";
import { ChatOllama } from "@langchain/ollama";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { EntityService } from "../entity/entity.service";
import { EmbeddingService } from "../embedding/embedding.service";

export interface ExtractedPerson {
  name: string;
  relationship?: string;
  facts?: Record<string, unknown>;
}

export interface ExtractedMemory {
  content: string;
  category: string;
}

export interface ExtractionResult {
  people: ExtractedPerson[];
  memories: ExtractedMemory[];
  emotionalTone: string;
  topics: string[];
}

const GraphState = Annotation.Root({
  userId: Annotation<string>({
    reducer: (_prev, next) => next,
    default: () => "",
  }),
  content: Annotation<string>({
    reducer: (_prev, next) => next,
    default: () => "",
  }),
  conversationId: Annotation<string>({
    reducer: (_prev, next) => next,
    default: () => "",
  }),
  extracted: Annotation<ExtractionResult | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),
  classified: Annotation<ExtractedMemory[] | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),
  extractedNames: Annotation<string[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
});

type GraphStateType = typeof GraphState.State;

const EXTRACT_PROMPT = ChatPromptTemplate.fromTemplate(`
You are an entity extraction system. Analyze the following message and extract structured information.

Message: {content}

Respond ONLY with valid JSON in this exact format:
{{
  "people": [
    {{"name": "string", "relationship": "string or null", "facts": {{"key": "value"}}}}
  ],
  "memories": [
    {{"content": "string describing a fact/preference/relationship/emotion", "category": "fact|preference|relationship|emotion"}}
  ],
  "emotionalTone": "positive|negative|neutral|mixed",
  "topics": ["topic1", "topic2"]
}}

Rules:
- Only extract people explicitly named
- Facts should be specific and concrete
- Category must be exactly one of: fact, preference, relationship, emotion
- Return empty arrays if nothing relevant found
`);

const VALID_CATEGORIES = new Set([
  "fact",
  "preference",
  "relationship",
  "emotion",
]);

function classifyMemories(memories: ExtractedMemory[]): ExtractedMemory[] {
  return memories.map((m) => ({
    ...m,
    category: VALID_CATEGORIES.has(m.category) ? m.category : "fact",
  }));
}

export function buildExtractionGraph(
  llm: ChatOllama,
  entityService: EntityService,
  embeddingService: EmbeddingService,
) {
  const logger = new Logger("ExtractionGraph");

  const graph = new StateGraph(GraphState);

  graph.addNode(
    "extract",
    async (state: GraphStateType): Promise<Partial<GraphStateType>> => {
      try {
        const prompt = await EXTRACT_PROMPT.format({ content: state.content });
        const response = await llm.invoke(prompt);
        const text =
          typeof response.content === "string" ? response.content : "";
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (!jsonMatch?.[0]) {
          logger.warn(
            `No JSON block found in LLM output: ${text.slice(0, 200)}`,
          );
          return {
            extracted: {
              people: [],
              memories: [],
              emotionalTone: "neutral",
              topics: [],
            },
          };
        }
        const sanitized = jsonMatch[0]
          .replace(/\\(?!["\\/bfnrtu])/g, "\\\\") // fix bad escape sequences only
          .replace(/,\s*([}\]])/g, "$1"); // remove trailing commas
        let parsed: ExtractionResult;
        try {
          parsed = JSON.parse(sanitized) as ExtractionResult;
        } catch {
          logger.warn(`JSON parse failed. Raw output: ${text.slice(0, 500)}`);
          return {
            extracted: {
              people: [],
              memories: [],
              emotionalTone: "neutral",
              topics: [],
            },
          };
        }
        return {
          extracted: parsed,
          extractedNames: parsed.people.map((p) => p.name),
        };
      } catch (err) {
        logger.error(`Extract node failed: ${String(err)}`);
        return {
          extracted: {
            people: [],
            memories: [],
            emotionalTone: "neutral",
            topics: [],
          },
        };
      }
    },
  );

  graph.addNode(
    "classify",
    (state: GraphStateType): Partial<GraphStateType> => {
      const memories = state.extracted?.memories ?? [];
      return { classified: classifyMemories(memories) };
    },
  );

  graph.addNode(
    "store",
    async (state: GraphStateType): Promise<Partial<GraphStateType>> => {
      const { userId, extracted, classified } = state;
      if (!extracted) return {};

      for (const person of extracted.people) {
        if (!person.name || typeof person.name !== "string") continue;
        try {
          await entityService.upsertPerson(
            userId,
            person.name,
            person.relationship,
            person.facts,
          );
        } catch (err) {
          logger.error(
            `Failed to upsert person ${person.name}: ${String(err)}`,
          );
        }
      }

      for (const memory of classified ?? []) {
        if (!memory.content || typeof memory.content !== "string") continue;
        try {
          const category = memory.category as
            | "fact"
            | "preference"
            | "relationship"
            | "emotion";
          const embedding = await embeddingService.generateEmbedding(
            memory.content,
          );
          let embeddingId: string | undefined;
          if (embedding) {
            const stored = await embeddingService.storeEmbedding(
              userId,
              memory.content,
              embedding,
              "memory",
            );
            embeddingId = stored?.id;
          }
          const linkedPerson = extracted.people.find(
            (p) =>
              p.name &&
              memory.content.toLowerCase().includes(p.name.toLowerCase()),
          );
          let entityId: string | undefined;
          if (linkedPerson) {
            const person = await entityService.findByName(
              userId,
              linkedPerson.name,
            );
            entityId = person?.id;
          }
          await entityService.createMemoryEntry(
            userId,
            memory.content,
            category,
            entityId,
            embeddingId,
          );
        } catch (err) {
          logger.error(`Failed to store memory: ${String(err)}`);
        }
      }

      return {};
    },
  );

  interface GraphEdgeAdder {
    addEdge(start: string, end: string): unknown;
  }
  const g = graph as unknown as GraphEdgeAdder;
  g.addEdge(START, "extract");
  g.addEdge("extract", "classify");
  g.addEdge("classify", "store");
  g.addEdge("store", END);

  return graph.compile();
}
