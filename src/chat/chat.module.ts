import { Module } from "@nestjs/common";
import { ConversationModule } from "../conversation/conversation.module";
import { EmbeddingModule } from "../embedding/embedding.module";
import { SemanticSearchModule } from "../semantic-search/semantic-search.module";
import { ContextModule } from "../context/context.module";
import { StreamModule } from "../stream/stream.module";
import { EntityModule } from "../entity/entity.module";
import { ExtractionModule } from "../extraction/extraction.module";
import { UploadModule } from "../upload/upload.module";
import { ChatGateway } from "./chat.gateway";
import { ChatService } from "./chat.service";

@Module({
  imports: [
    ConversationModule,
    EmbeddingModule,
    SemanticSearchModule,
    ContextModule,
    StreamModule,
    EntityModule,
    ExtractionModule,
    UploadModule,
  ],
  providers: [ChatGateway, ChatService],
})
export class ChatModule {}
