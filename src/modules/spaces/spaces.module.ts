import { Module } from '@nestjs/common';
import { SpacesService } from './spaces.service.js';
import { TeamsService } from './teams.service.js';
import { SpacesController } from './spaces.controller.js';
import { V1MeController } from './v1-me.controller.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [SpacesController, V1MeController],
  providers: [SpacesService, TeamsService],
  exports: [SpacesService, TeamsService],
})
export class SpacesModule {}