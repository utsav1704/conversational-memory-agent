import { Module, Controller, Get } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { DatabaseModule } from "./database/database.module";
import { ConversationModule } from "./conversation/conversation.module";
import { EmbeddingModule } from "./embedding/embedding.module";
import { SemanticSearchModule } from "./semantic-search/semantic-search.module";
import { EntityModule } from "./entity/entity.module";
import { ExtractionModule } from "./extraction/extraction.module";
import { ContextModule } from "./context/context.module";
import { StreamModule } from "./stream/stream.module";
import { ChatModule } from "./chat/chat.module";
import { UploadModule } from "./upload/upload.module";

@Controller("health")
class HealthController {
  @Get()
  check() {
    return { status: "ok", timestamp: new Date().toISOString() };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    DatabaseModule,
    ConversationModule,
    EmbeddingModule,
    SemanticSearchModule,
    EntityModule,
    ExtractionModule,
    ContextModule,
    StreamModule,
    ChatModule,
    UploadModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
