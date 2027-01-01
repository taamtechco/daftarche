import { Module } from '@nestjs/common';
import { TasksService } from './tasks.service.js';
import { TasksController } from './tasks.controller.js';
import { V1TasksController } from './v1-tasks.controller.js';
import { SpacesModule } from '../spaces/spaces.module.js';
import { ContactsModule } from '../contacts/contacts.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { CategoriesModule } from '../categories/categories.module.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, SpacesModule, ContactsModule, ProjectsModule, CategoriesModule],
  controllers: [TasksController, V1TasksController],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}