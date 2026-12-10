-- La tarea 5 es radar-cruzar-snoop, comprobada antes de aplicar este cambio.
select cron.alter_job(5, schedule := '*/15 * * * *');