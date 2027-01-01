import { Module } from '@nestjs/common';
import { SpacesService } from './spaces.service.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  providers: [SpacesService],
  exports: [SpacesService],
})
export class SpacesModule {}