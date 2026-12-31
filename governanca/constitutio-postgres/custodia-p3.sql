-- CUSTODIA PERSISTENS P3.1. Disposable PG17 fixture, never a production migration.
BEGIN;
DO $$
BEGIN
  IF current_database() <> 'custodia_p3_fixture' OR current_user <> 'fixture'
     OR current_setting('server_version_num')::integer NOT BETWEEN 170000 AND 179999 THEN
    RAISE EXCEPTION 'P3.1 needs its isolated PG17 fixture';
  END IF;
END $$;
CREATE ROLE custodia_p3_owner NOLOGIN;
CREATE ROLE custodia_p3_ingest NOLOGIN;
CREATE ROLE custodia_p3_reader NOLOGIN;
CREATE SCHEMA custodia_p3 AUTHORIZATION custodia_p3_owner;
REVOKE ALL ON SCHEMA custodia_p3 FROM PUBLIC;
GRANT USAGE ON SCHEMA custodia_p3 TO custodia_p3_ingest,custodia_p3_reader;
SET ROLE custodia_p3_owner;

CREATE TABLE custodia_p3.candidates (
  candidate_id text PRIMARY KEY CHECK (candidate_id ~ '^integratio:[0-9a-f]{64}$'),
  receipt_digest text NOT NULL CHECK (receipt_digest ~ '^[0-9a-f]{64}$'),
  mandate_digest text NOT NULL CHECK (mandate_digest ~ '^[0-9a-f]{64}$'),
  assessment text NOT NULL CHECK (assessment IN ('QUIES','CORROBORATED_FIXTURE_ONLY')),
  source text NOT NULL DEFAULT 'synthetic-fixture-only' CHECK (source='synthetic-fixture-only'),
  authority text NOT NULL DEFAULT 'none' CHECK (authority='none'),
  execution text NOT NULL DEFAULT 'not-executed' CHECK (execution='not-executed'),
  promotion text NOT NULL DEFAULT 'pending-human-review' CHECK (promotion='pending-human-review'),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
-- Exact row cap enforced transactionally; all columns bounded, no arbitrary payloads.
CREATE TABLE custodia_p3.quota (
  singleton boolean PRIMARY KEY CHECK (singleton),
  used integer NOT NULL CHECK (used BETWEEN 0 AND 100)
);
INSERT INTO custodia_p3.quota VALUES (true,0);

CREATE FUNCTION custodia_p3.append_fixture(
  p_id text, p_receipt text, p_mandate text, p_assessment text
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE old custodia_p3.candidates%ROWTYPE;
BEGIN
  IF current_database() <> 'custodia_p3_fixture'
    OR current_setting('server_version_num')::integer NOT BETWEEN 170000 AND 179999 THEN
    RAISE EXCEPTION 'P3.1 requires its isolated PG17 fixture';
  END IF;
  IF p_id IS NULL OR p_id !~ '^integratio:[0-9a-f]{64}$'
    OR p_receipt IS NULL OR p_receipt !~ '^[0-9a-f]{64}$'
    OR p_mandate IS NULL OR p_mandate !~ '^[0-9a-f]{64}$'
    OR p_assessment IS NULL OR p_assessment NOT IN ('QUIES','CORROBORATED_FIXTURE_ONLY') THEN
    RAISE EXCEPTION 'invalid fixture projection';
  END IF;
  -- Serialize all writers on the single quota row.
  PERFORM 1 FROM custodia_p3.quota WHERE singleton FOR UPDATE;
  SELECT * INTO old FROM custodia_p3.candidates WHERE candidate_id=p_id;
  IF FOUND THEN
    IF (old.receipt_digest,old.mandate_digest,old.assessment)
       IS DISTINCT FROM (p_receipt,p_mandate,p_assessment) THEN
      RAISE EXCEPTION 'candidate conflict';
    END IF;
    RETURN 'already-present';
  END IF;
  UPDATE custodia_p3.quota SET used=used+1 WHERE singleton AND used<100;
  IF NOT FOUND THEN RAISE EXCEPTION 'fixture quota reached'; END IF;
  INSERT INTO custodia_p3.candidates(candidate_id,receipt_digest,mandate_digest,assessment)
  VALUES (p_id,p_receipt,p_mandate,p_assessment);
  RETURN 'stored-fixture';
END $$;
CREATE VIEW custodia_p3.evidence AS SELECT * FROM custodia_p3.candidates;
REVOKE ALL ON ALL TABLES IN SCHEMA custodia_p3 FROM PUBLIC,custodia_p3_ingest,custodia_p3_reader;
REVOKE ALL ON FUNCTION custodia_p3.append_fixture(text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION custodia_p3.append_fixture(text,text,text,text) TO custodia_p3_ingest;
GRANT SELECT ON custodia_p3.evidence TO custodia_p3_reader;
RESET ROLE;
COMMIT;
