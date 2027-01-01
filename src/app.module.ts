import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth.module.js';
import { SpacesModule } from './modules/spaces/spaces.module.js';
import { ContactsModule } from './modules/contacts/contacts.module.js';
import { FallbackModule } from './modules/fallback/fallback.module.js';

@Module({
  imports: [AuthModule, SpacesModule, ContactsModule, FallbackModule],
})
export class AppModule {}