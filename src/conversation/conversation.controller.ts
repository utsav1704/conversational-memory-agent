import { Body, Controller, Get, Headers, Post, Query } from "@nestjs/common";
import { CreateConversationDto } from "./dto/create-conversation.dto";
import { ConversationService } from "./conversation.service";

@Controller("conversations")
export class ConversationController {
  constructor(private readonly conversationService: ConversationService) {}

  @Post()
  async create(
    @Headers("x-user-id") userId: string,
    @Body() body: CreateConversationDto,
  ) {
    return this.conversationService.createConversation(userId, body.title);
  }

  @Get()
  async list(
    @Headers("x-user-id") userId: string,
    @Query("status") status?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    return this.conversationService.listByUser(userId, {
      status,
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : undefined,
    });
  }
}
