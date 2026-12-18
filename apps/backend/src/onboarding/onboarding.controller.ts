import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { SaveOnboardingDto } from './dto/onboarding.dto';
import { OnboardingService } from './onboarding.service';

@ApiTags('Onboarding')
@ApiBearerAuth()
@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Get()
  @ApiOperation({ summary: 'Get saved onboarding progress for resuming' })
  getProgress(@CurrentUser() user: AuthenticatedUser) {
    return this.onboardingService.getProgress(user.id);
  }

  @Put()
  @ApiOperation({ summary: 'Save partial onboarding progress' })
  saveProgress(@CurrentUser() user: AuthenticatedUser, @Body() dto: SaveOnboardingDto) {
    return this.onboardingService.saveProgress(user.id, dto);
  }

  @Post('complete')
  @ApiOperation({ summary: 'Finalize onboarding and update financial profile' })
  completeOnboarding(
    @CurrentUser() user: AuthenticatedUser,
    @Body() payload: Record<string, unknown>,
  ) {
    return this.onboardingService.completeOnboarding(user.id, payload);
  }
}
