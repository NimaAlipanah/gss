ALTER TABLE entity.persons_profession ADD COLUMN cr Timestamp with time zone NOT NULL DEFAULT now();
ALTER TABLE entity.persons_homo ADD COLUMN cr Timestamp with time zone NOT NULL DEFAULT now();
