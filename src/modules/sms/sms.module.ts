import { Module } from '@nestjs/common';
import { SmsService } from './sms.service.js';
import { SmsController } from './sms.controller.js';
import { V1SmsController } from './v1-sms.controller.js';
import { CronSmsController } from './cron-sms.controller.js';
import { SpacesModule } from '../spaces/spaces.module.js';
import { ContactsModule } from '../contacts/contacts.module.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, SpacesModule, ContactsModule],
  controllers: [SmsController, V1SmsController, CronSmsController],
  providers: [SmsService],
  exports: [SmsService],
})
export class SmsModule {}