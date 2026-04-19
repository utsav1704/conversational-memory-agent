import { Module } from "@nestjs/common";
import { EntityModule } from "../entity/entity.module";
import { EmbeddingModule } from "../embedding/embedding.module";
import { ExtractionService } from "./extraction.service";

@Module({
  imports: [EntityModule, EmbeddingModule],
  providers: [ExtractionService],
  exports: [ExtractionService],
})
export class ExtractionModule {}
