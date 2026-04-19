import { Module } from "@nestjs/common";
import { ContextAssemblyService } from "./context-assembly.service";

@Module({
  providers: [ContextAssemblyService],
  exports: [ContextAssemblyService],
})
export class ContextModule {}
