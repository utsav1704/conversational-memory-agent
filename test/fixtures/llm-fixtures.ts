/** Mock LLM responses for use in specs. Never call real LLM APIs in tests. */

export const FIXTURE_EXTRACTION_RESPONSE = JSON.stringify({
  people: [
    {
      name: "Lily",
      relationship: "sister",
      facts: { location: "Vancouver", profession: "designer" },
    },
  ],
  memories: [
    {
      content: "User has a sister named Lily who lives in Vancouver",
      category: "relationship",
    },
    { content: "Lily is a designer", category: "fact" },
  ],
  emotionalTone: "neutral",
  topics: ["family", "siblings"],
});

export const FIXTURE_EXTRACTION_MARCUS = JSON.stringify({
  people: [
    {
      name: "Marcus",
      relationship: "tech lead",
      facts: { role: "coworker", arc: "antagonist to mentor" },
    },
  ],
  memories: [
    { content: "Marcus is the tech lead at work", category: "relationship" },
    {
      content: "Marcus was initially difficult but became a mentor",
      category: "fact",
    },
  ],
  emotionalTone: "reflective",
  topics: ["work", "mentorship"],
});

export const FIXTURE_EXTRACTION_EMPTY = JSON.stringify({
  people: [],
  memories: [],
  emotionalTone: "neutral",
  topics: [],
});

export const FIXTURE_CHAT_RESPONSE =
  "I remember you mentioned your sister Lily lives in Vancouver. How is she doing?";

export const FIXTURE_DOCUMENT_SUMMARY =
  "I've read your document. I noticed mentions of Lily, Marcus, Jake, Sophie. What would you like to discuss about it?";
