import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth.module.js';
import { SpacesModule } from './modules/spaces/spaces.module.js';
import { ContactsModule } from './modules/contacts/contacts.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { ProjectsModule } from './modules/projects/projects.module.js';
import { TasksModule } from './modules/tasks/tasks.module.js';
import { NotesModule } from './modules/notes/notes.module.js';
import { RemindersModule } from './modules/reminders/reminders.module.js';
import { SmsModule } from './modules/sms/sms.module.js';
import { TokensModule } from './modules/tokens/tokens.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { StaticModule } from './modules/static/static.module.js';

@Module({
  imports: [AuthModule, SpacesModule, ContactsModule, CategoriesModule, ProjectsModule, TasksModule, NotesModule, RemindersModule, SmsModule, TokensModule, HealthModule, StaticModule],
})
export class AppModule {}