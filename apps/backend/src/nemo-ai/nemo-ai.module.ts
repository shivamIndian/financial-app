import { Module } from '@nestjs/common';
import { DashboardModule } from '../dashboard/dashboard.module';
import { AiProviderService } from './ai-provider.service';
import { NemoAiController } from './nemo-ai.controller';
import { NemoAiService } from './nemo-ai.service';

@Module({
  imports: [DashboardModule],
  controllers: [NemoAiController],
  providers: [NemoAiService, AiProviderService],
  exports: [NemoAiService, AiProviderService],
})
export class NemoAiModule {}
