import { Module } from '@nestjs/common';
import { NotesService } from './notes.service.js';
import { NotesController } from './notes.controller.js';
import { V1NotesController } from './v1-notes.controller.js';
import { SpacesModule } from '../spaces/spaces.module.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, SpacesModule],
  controllers: [NotesController, V1NotesController],
  providers: [NotesService],
  exports: [NotesService],
})
export class NotesModule {}