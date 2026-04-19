import { Module } from "@nestjs/common";
import { EmbeddingModule } from "../embedding/embedding.module";
import { ExtractionModule } from "../extraction/extraction.module";
import { UploadController } from "./upload.controller";
import { UploadService } from "./upload.service";

@Module({
  imports: [EmbeddingModule, ExtractionModule],
  controllers: [UploadController],
  providers: [UploadService],
  exports: [UploadService],
})
export class UploadModule {}
