ALTER TABLE entity.persons_contacts ADD COLUMN pr_rand_id TEXT;
ALTER TABLE entity.persons_contacts ADD COLUMN cr Timestamp with time zone NOT NULL DEFAULT now();
UPDATE entity.persons_contacts SET pr_rand_id = rand_id;
UPDATE entity.persons_contacts SET value = REGEXP_REPLACE(value, '^09', '+98-9') WHERE type = 'cellphone' AND value LIKE '09%';