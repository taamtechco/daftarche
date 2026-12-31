-- Method used to send each SMS: 'panel' (server SMS panel) or 'phone' (the user's own Android phone SIM).
ALTER TABLE "sms_messages" ADD COLUMN "sender" TEXT NOT NULL DEFAULT 'panel';
