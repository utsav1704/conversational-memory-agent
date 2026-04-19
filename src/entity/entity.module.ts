import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { EntityService } from "./entity.service";

@Module({
  imports: [DatabaseModule],
  providers: [EntityService],
  exports: [EntityService],
})
export class EntityModule {}
