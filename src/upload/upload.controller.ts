import {
  Controller,
  Headers,
  HttpCode,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { UploadService } from "./upload.service";

@Controller("conversations")
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post(":conversationId/upload")
  @HttpCode(202)
  @UseInterceptors(FileInterceptor("file"))
  uploadDocument(
    @Headers("x-user-id") userId: string,
    @Param("conversationId") conversationId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Headers("x-request-id") requestId?: string,
  ) {
    if (!file) {
      throw new BadRequestException("No file uploaded");
    }

    const result = this.uploadService.processDocument(
      userId,
      conversationId,
      file.originalname,
      file.buffer,
      requestId ?? `upload-${Date.now()}`,
    );

    return {
      message: "Document received and processing started",
      filename: file.originalname,
      chunkCount: result.chunkCount,
    };
  }
}
