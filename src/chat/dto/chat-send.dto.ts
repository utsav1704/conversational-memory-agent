import { IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";

export class ChatSendDto {
  @IsString()
  @IsNotEmpty()
  conversationId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  content!: string;

  @IsOptional()
  @IsString()
  requestId?: string;
}
