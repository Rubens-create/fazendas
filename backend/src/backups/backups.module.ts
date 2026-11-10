import { Module } from '@nestjs/common';
import { SuperAdminGuard } from '../auth/super-admin.guard';
import { BackupsController } from './backups.controller';
import { BackupsService } from './backups.service';

@Module({
  controllers: [BackupsController],
  providers: [BackupsService, SuperAdminGuard],
})
export class BackupsModule {}
