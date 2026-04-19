import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { SemanticSearchService } from "./semantic-search.service";

@Module({
  imports: [DatabaseModule],
  providers: [SemanticSearchService],
  exports: [SemanticSearchService],
})
export class SemanticSearchModule {}
