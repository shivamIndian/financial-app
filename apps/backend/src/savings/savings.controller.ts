import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import {
  ContributeSavingsDto,
  CreateSavingsGoalDto,
  UpdateSavingsGoalDto,
} from './dto/savings.dto';
import { SavingsService } from './savings.service';

@ApiTags('Savings Goals')
@ApiBearerAuth()
@Controller('savings')
export class SavingsController {
  constructor(private readonly savingsService: SavingsService) {}

  @Get()
  @ApiOperation({ summary: 'List savings goals with completion percentages' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.savingsService.list(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a savings goal' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSavingsGoalDto) {
    return this.savingsService.create(user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit a savings goal' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateSavingsGoalDto,
  ) {
    return this.savingsService.update(user.id, id, dto);
  }

  @Post(':id/contribute')
  @ApiOperation({ summary: 'Add progress contribution to a savings goal' })
  contribute(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ContributeSavingsDto,
  ) {
    return this.savingsService.contribute(user.id, id, dto.amount);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a savings goal' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.savingsService.remove(user.id, id);
  }
}
