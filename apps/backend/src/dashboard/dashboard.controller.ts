import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  @ApiOperation({ summary: 'Get deterministic monthly financial dashboard and insights' })
  getSummary(
    @CurrentUser() user: AuthenticatedUser,
    @Query('month') month?: number,
    @Query('year') year?: number,
  ) {
    return this.dashboardService.getSummary(user.id, month, year);
  }
}
