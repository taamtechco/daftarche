import { Module } from '@nestjs/common';
import { ContactsService } from './contacts.service.js';
import { ContactsController } from './contacts.controller.js';
import { V1ContactsController } from './v1-contacts.controller.js';
import { SpacesModule } from '../spaces/spaces.module.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, SpacesModule],
  controllers: [ContactsController, V1ContactsController],
  providers: [ContactsService],
  exports: [ContactsService],
})
export class ContactsModule {}