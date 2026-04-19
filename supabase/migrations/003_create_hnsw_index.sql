CREATE INDEX IF NOT EXISTS idx_message_embeddings_hnsw
  ON message_embeddings
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

CREATE OR REPLACE FUNCTION match_embeddings(
  query_embedding vector(768),
  match_user_id uuid,
  match_count int DEFAULT 5
)
RETURNS TABLE (
  id uuid,
  content text,
  source text,
  similarity float,
  metadata jsonb
)
LANGUAGE sql STABLE
AS $$
  SELECT
    me.id,
    me.content,
    me.source,
    1 - (me.embedding <=> query_embedding) AS similarity,
    me.metadata
  FROM message_embeddings me
  WHERE me.user_id = match_user_id
  ORDER BY me.embedding <=> query_embedding
  LIMIT match_count;
$$;
