import { Module } from '@nestjs/common';
import { ProjectsService } from './projects.service.js';
import { ProjectsController } from './projects.controller.js';
import { V1ProjectsController } from './v1-projects.controller.js';
import { SpacesModule } from '../spaces/spaces.module.js';
import { ContactsModule } from '../contacts/contacts.module.js';
import { CategoriesModule } from '../categories/categories.module.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, SpacesModule, ContactsModule, CategoriesModule],
  controllers: [ProjectsController, V1ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}