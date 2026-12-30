-- Keep the original field logs when a supervisor leaves. Other audit FKs stay SET NULL.
BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE "LeaderDailyLog"
  DROP CONSTRAINT "LeaderDailyLog_supervisorId_fkey",
  ADD CONSTRAINT "LeaderDailyLog_supervisorId_fkey"
    FOREIGN KEY ("supervisorId") REFERENCES "User"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
COMMIT;
