import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { Logger } from "@nestjs/common";
import { Server, Socket } from "socket.io";
import { validate } from "class-validator";
import { plainToInstance } from "class-transformer";
import { ChatSendDto } from "./dto/chat-send.dto";
import { ChatService } from "./chat.service";
import { UploadService } from "../upload/upload.service";

@WebSocketGateway({ namespace: "chat", cors: { origin: "*" } })
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly chatService: ChatService,
    private readonly uploadService: UploadService,
  ) {}

  afterInit(server: Server): void {
    this.uploadService.setWsServer(server);
    this.logger.log("WebSocket gateway initialized");
  }

  handleConnection(client: Socket): void {
    const userId = client.handshake.query["userId"];
    if (!userId || typeof userId !== "string") {
      this.logger.warn(`Client ${client.id} connected without userId`);
      client.disconnect();
      return;
    }
    (client.data as Record<string, string>)["userId"] = userId;
    void client.join(`user:${userId}`);
    this.logger.log(`Client connected: ${client.id} userId=${userId}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage("chat:send")
  async handleChatSend(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ): Promise<void> {
    const raw =
      typeof payload === "string"
        ? (JSON.parse(payload) as Record<string, unknown>)
        : payload;
    const data = Object.assign({}, raw as object) as Record<string, unknown>;
    if (!data["requestId"]) data["requestId"] = crypto.randomUUID() as string;
    const dto = plainToInstance(ChatSendDto, data);
    const errors = await validate(dto);

    if (errors.length > 0) {
      client.emit("chat:error", {
        requestId: (payload as Record<string, unknown>)?.["requestId"] ?? "",
        message: "Invalid payload",
        code: "INVALID_PAYLOAD",
      });
      return;
    }

    const userId = (client.data as Record<string, string>)["userId"] ?? "";

    try {
      const requestId = dto.requestId ?? "";
      const fullResponse = await this.chatService.processMessage(
        userId,
        dto.conversationId,
        dto.content,
        requestId,
        (delta) => {
          client.emit("chat:chunk", { requestId, delta });
        },
      );

      client.emit("chat:complete", {
        requestId,
        content: fullResponse,
        conversationId: dto.conversationId,
      });
    } catch (err) {
      this.logger.error(`Chat processing failed: ${String(err)}`);
      const code = String(err).includes("not found")
        ? "CONVERSATION_NOT_FOUND"
        : "STREAM_ERROR";
      client.emit("chat:error", {
        requestId: dto.requestId ?? "",
        message: String(err),
        code,
      });
    }
  }
}
