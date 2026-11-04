/**
 * نسخهٔ سه‌آرگومانی rand_id (شناسهٔ پایدار بر اساس کد ملی / کد اتباع).
 * مرجع: databases/base_entity-2026-03-12-schema.sql
 */

exports.shorthands = undefined;

exports.up = (pgm) => {
  pgm.sql(`
    CREATE OR REPLACE FUNCTION public.rand_id(seperator character DEFAULT '.'::bpchar, randlength integer DEFAULT 3, bais bigint DEFAULT 0)
    RETURNS text
    LANGUAGE plpgsql
    AS $$
    DECLARE
        num bigint := FLOOR(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'))*100000) + bais;
        base36 text := '0123456789abcdefghijklmnopqrstuvwxyz';
        random_part TEXT := substr(md5(random()::text || clock_timestamp()::text), 1, randlength);
        result text := '';
        quotient integer;
    BEGIN
    WHILE num > 0 LOOP
        quotient := num % 36;
        result := substr(base36, quotient + 1, 1) || result;
        num := num / 36;
    END LOOP;
    RETURN lower(result || seperator || random_part);
    END;
    $$;
  `);
};

exports.down = (pgm) => {
  pgm.sql('DROP FUNCTION IF EXISTS public.rand_id(character, integer, bigint) CASCADE;');
};
