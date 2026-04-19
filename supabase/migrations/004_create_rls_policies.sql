ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE people ENABLE ROW LEVEL SECURITY;
ALTER TABLE memory_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY conversations_user_policy ON conversations
  USING (user_id = current_setting('app.user_id', true)::uuid);

CREATE POLICY conversation_messages_user_policy ON conversation_messages
  USING (user_id = current_setting('app.user_id', true)::uuid);

CREATE POLICY message_embeddings_user_policy ON message_embeddings
  USING (user_id = current_setting('app.user_id', true)::uuid);

CREATE POLICY people_user_policy ON people
  USING (user_id = current_setting('app.user_id', true)::uuid);

CREATE POLICY memory_entries_user_policy ON memory_entries
  USING (user_id = current_setting('app.user_id', true)::uuid);
