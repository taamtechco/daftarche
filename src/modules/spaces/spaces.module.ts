import { Module } from '@nestjs/common';
import { SpacesService } from './spaces.service.js';
import { TeamsService } from './teams.service.js';
import { SpacesController } from './spaces.controller.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [SpacesController],
  providers: [SpacesService, TeamsService],
  exports: [SpacesService, TeamsService],
})
export class SpacesModule {}