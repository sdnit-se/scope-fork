-- Kleer: what each customer was invoiced by month, and who works where.
SELECT pg_temp.choices('_kleerMonth_area_enum', 'BOATS REPAIRS'), pg_temp.choices('_kleerAssignment_state_enum', 'ONGOING MAY_HAVE_ENDED ENDED');
SELECT pg_temp.records('_kleerMonth', $$name text, month date, area "_kleerMonth_area_enum", "amountAmountMicros" numeric, "amountCurrencyCode" text, recent boolean NOT NULL DEFAULT false, "companyId" uuid REFERENCES company ON DELETE CASCADE$$);
SELECT pg_temp.records('_kleerAssignment', $$name text, "assignmentRole" text, area "_kleerMonth_area_enum", via text, since date, "lastInvoicedMonth" date, state "_kleerAssignment_state_enum", "kleerKey" text UNIQUE, "companyId" uuid REFERENCES company ON DELETE CASCADE$$);
INSERT INTO core."objectMetadata" (id, "nameSingular", "labelPlural", "isSystem") VALUES (n(76), 'kleerMonth', 'Invoiced', false), (n(77), 'kleerAssignment', 'Assignments', false);
