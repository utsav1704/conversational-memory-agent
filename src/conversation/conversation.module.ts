import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { ConversationService } from "./conversation.service";
import { MessageService } from "./message.service";
import { ConversationController } from "./conversation.controller";

@Module({
  imports: [DatabaseModule],
  controllers: [ConversationController],
  providers: [ConversationService, MessageService],
  exports: [ConversationService, MessageService],
})
export class ConversationModule {}
