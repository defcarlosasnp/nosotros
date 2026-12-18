-- Recordatorio diario (21:00 en verano / 20:00 en invierno, hora de Chile).
-- Ejecutar en SQL Editor DESPUÉS de crear la función "push".
-- Reemplaza TU-PROYECTO y TU-CLAVE-PUBLISHABLE (ambos son públicos, están en .env.production).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'nosotros-recordatorio';

select cron.schedule('nosotros-recordatorio', '0 0 * * *', $$
  select net.http_post(
    url := 'https://TU-PROYECTO.supabase.co/functions/v1/push',
    headers := '{"Content-Type": "application/json", "apikey": "TU-CLAVE-PUBLISHABLE"}'::jsonb,
    body := '{"tipo": "diario"}'::jsonb
  )
$$);
