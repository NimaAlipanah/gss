/**
 * توابع موردنیاز اسکیمای entity در اسکیمای public.
 * مرجع: base_entity-entity-schema.sql (وابستگی به rand_id و update_up_time).
 */

exports.shorthands = undefined;

exports.up = (pgm) => {
  // شناسهٔ یکتای متنی — برای rand_id در جداول entity
  pgm.sql(`
    CREATE OR REPLACE FUNCTION public.rand_id()
    RETURNS text
    LANGUAGE sql
    AS $$
      SELECT replace(replace(encode(gen_random_bytes(12), 'base64'), '+', ''), '/', '')
    $$;
  `);

  // تریگر به‌روزرسانی ستون up قبل از UPDATE
  pgm.sql(`
    CREATE OR REPLACE FUNCTION public.update_up_time()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $$
    BEGIN
      NEW.up := now();
      RETURN NEW;
    END;
    $$;
  `);
};

exports.down = (pgm) => {
  pgm.sql('DROP FUNCTION IF EXISTS public.update_up_time() CASCADE;');
  pgm.sql('DROP FUNCTION IF EXISTS public.rand_id() CASCADE;');
};
