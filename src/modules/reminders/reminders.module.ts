import { Module } from '@nestjs/common';
import { RemindersService } from './reminders.service.js';
import { RemindersController } from './reminders.controller.js';
import { V1RemindersController } from './v1-reminders.controller.js';
import { SpacesModule } from '../spaces/spaces.module.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, SpacesModule],
  controllers: [RemindersController, V1RemindersController],
  providers: [RemindersService],
  exports: [RemindersService],
})
export class RemindersModule {}