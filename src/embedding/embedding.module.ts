import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { EmbeddingService } from "./embedding.service";

@Module({
  imports: [DatabaseModule],
  providers: [EmbeddingService],
  exports: [EmbeddingService],
})
export class EmbeddingModule {}
