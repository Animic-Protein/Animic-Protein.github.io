-- CONSTITUTIO DISTRIBUTA 0.2: disposable PostgreSQL 17 fixture only.
-- Never apply to Supabase, PHOENIX, HD-210, main data or production.
BEGIN;
DO $$
BEGIN
  IF current_database() <> 'constitutio_fixture' OR current_user <> 'fixture'
     OR current_setting('server_version_num')::integer NOT BETWEEN 170000 AND 179999 THEN
    RAISE EXCEPTION 'CONSTITUTIO requires the isolated PG17 fixture';
  END IF;
END $$;
CREATE ROLE constitutio_fixture_owner NOLOGIN;
CREATE ROLE constitutio_fixture_worker NOLOGIN;
CREATE ROLE constitutio_fixture_intruder NOLOGIN;
CREATE SCHEMA constitutio_fixture AUTHORIZATION constitutio_fixture_owner;
REVOKE ALL ON SCHEMA constitutio_fixture FROM PUBLIC;
GRANT USAGE ON SCHEMA constitutio_fixture TO constitutio_fixture_worker;
SET ROLE constitutio_fixture_owner;

CREATE TABLE constitutio_fixture.mandates (
  id uuid PRIMARY KEY,
  actor text NOT NULL CHECK (actor ~ '^fixture:[a-z0-9-]+$'),
  repository text NOT NULL CHECK (repository = 'Animic-Protein/Animic-Protein.github.io'),
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  max_requests integer NOT NULL CHECK (max_requests BETWEEN 1 AND 2),
  consumed integer NOT NULL DEFAULT 0 CHECK (consumed BETWEEN 0 AND max_requests),
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active','revoked')),
  revoked_at timestamptz,
  CHECK (expires_at > issued_at AND expires_at <= issued_at + interval '15 minutes'),
  CHECK ((state = 'revoked') = (revoked_at IS NOT NULL))
);
CREATE TABLE constitutio_fixture.actions (
  id uuid PRIMARY KEY,
  mandate_id uuid NOT NULL REFERENCES constitutio_fixture.mandates(id),
  operation text NOT NULL,
  resource text NOT NULL,
  digest text NOT NULL CHECK (digest ~ '^[0-9a-f]{64}$'),
  request_id uuid UNIQUE,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','reserved','dispatched','settled','uncertain','revoked')),
  reserved_at timestamptz,
  dispatched_at timestamptz,
  result_digest text CHECK (result_digest ~ '^[0-9a-f]{64}$'),
  UNIQUE (mandate_id, operation),
  CHECK ((operation = 'repository.read' AND resource = '.github/workflows/validate.yml')
    OR (operation = 'workflow.status.read' AND resource ~ '^actions/runs/[1-9][0-9]{0,15}$'
      AND (length(resource)<29 OR right(resource,16) <= '9007199254740991'))),
  CHECK ((request_id IS NULL) = (reserved_at IS NULL)),
  CHECK (state NOT IN ('reserved','dispatched','settled','uncertain') OR request_id IS NOT NULL),
  CHECK ((state IN ('dispatched','settled','uncertain')) = (dispatched_at IS NOT NULL)),
  CHECK ((state = 'settled') = (result_digest IS NOT NULL))
);
CREATE TABLE constitutio_fixture.events (
  seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  mandate_id uuid NOT NULL REFERENCES constitutio_fixture.mandates(id),
  action_id uuid REFERENCES constitutio_fixture.actions(id),
  request_id uuid,
  actor text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('reserved','dispatched','settled','uncertain','revoked')),
  at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- All transitions lock the parent mandate first, even for distinct actions.
-- Clock time is rechecked after waiting for the lock, not at transaction start.
CREATE FUNCTION constitutio_fixture.reserve(
  p_mandate uuid,p_action uuid,p_request uuid,p_actor text,p_operation text,p_resource text,p_digest text
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE m constitutio_fixture.mandates%ROWTYPE; a constitutio_fixture.actions%ROWTYPE;
BEGIN
  -- Historical snapshots restored to quarantine convey evidence, never authority.
  IF current_database() <> 'constitutio_fixture' THEN RETURN false; END IF;
  IF p_request IS NULL THEN RETURN false; END IF;
  SELECT * INTO m FROM constitutio_fixture.mandates WHERE id=p_mandate FOR UPDATE;
  IF NOT FOUND OR m.actor IS DISTINCT FROM p_actor OR m.state <> 'active'
     OR clock_timestamp() < m.issued_at OR clock_timestamp() >= m.expires_at OR m.consumed >= m.max_requests THEN RETURN false; END IF;
  SELECT * INTO a FROM constitutio_fixture.actions WHERE id=p_action AND mandate_id=p_mandate FOR UPDATE;
  IF NOT FOUND OR clock_timestamp() >= m.expires_at OR a.state <> 'pending' OR a.operation IS DISTINCT FROM p_operation
     OR a.resource IS DISTINCT FROM p_resource OR a.digest IS DISTINCT FROM p_digest THEN RETURN false; END IF;
  UPDATE constitutio_fixture.actions SET state='reserved',request_id=p_request,reserved_at=clock_timestamp() WHERE id=p_action;
  UPDATE constitutio_fixture.mandates SET consumed=consumed+1 WHERE id=p_mandate;
  INSERT INTO constitutio_fixture.events(mandate_id,action_id,request_id,actor,kind)
    VALUES(p_mandate,p_action,p_request,p_actor,'reserved');
  RETURN true;
EXCEPTION WHEN unique_violation THEN RETURN false;
END $$;

CREATE FUNCTION constitutio_fixture.dispatch(
  p_mandate uuid,p_action uuid,p_request uuid,p_actor text,p_digest text
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE m constitutio_fixture.mandates%ROWTYPE; a constitutio_fixture.actions%ROWTYPE;
BEGIN
  -- Historical snapshots restored to quarantine convey evidence, never authority.
  IF current_database() <> 'constitutio_fixture' THEN RETURN false; END IF;
  IF p_request IS NULL THEN RETURN false; END IF;
  SELECT * INTO m FROM constitutio_fixture.mandates WHERE id=p_mandate FOR UPDATE;
  IF NOT FOUND OR m.actor IS DISTINCT FROM p_actor OR m.state <> 'active'
     OR clock_timestamp() < m.issued_at OR clock_timestamp() >= m.expires_at THEN RETURN false; END IF;
  SELECT * INTO a FROM constitutio_fixture.actions WHERE id=p_action AND mandate_id=p_mandate FOR UPDATE;
  IF NOT FOUND OR clock_timestamp() >= m.expires_at OR a.state <> 'reserved' OR a.request_id IS DISTINCT FROM p_request
     OR a.digest IS DISTINCT FROM p_digest THEN RETURN false; END IF;
  UPDATE constitutio_fixture.actions SET state='dispatched',dispatched_at=clock_timestamp() WHERE id=p_action;
  INSERT INTO constitutio_fixture.events(mandate_id,action_id,request_id,actor,kind)
    VALUES(p_mandate,p_action,p_request,p_actor,'dispatched');
  RETURN true;
END $$;

CREATE FUNCTION constitutio_fixture.revoke(p_mandate uuid,p_actor text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE m constitutio_fixture.mandates%ROWTYPE; a constitutio_fixture.actions%ROWTYPE;
BEGIN
  -- Historical snapshots restored to quarantine convey evidence, never authority.
  IF current_database() <> 'constitutio_fixture' THEN RETURN false; END IF;
  SELECT * INTO m FROM constitutio_fixture.mandates WHERE id=p_mandate FOR UPDATE;
  IF NOT FOUND OR m.actor IS DISTINCT FROM p_actor OR m.state <> 'active' THEN RETURN false; END IF;
  UPDATE constitutio_fixture.mandates SET state='revoked',revoked_at=clock_timestamp() WHERE id=p_mandate;
  INSERT INTO constitutio_fixture.events(mandate_id,actor,kind) VALUES(p_mandate,p_actor,'revoked');
  FOR a IN UPDATE constitutio_fixture.actions SET state='revoked'
    WHERE mandate_id=p_mandate AND state IN ('pending','reserved') RETURNING * LOOP
    INSERT INTO constitutio_fixture.events(mandate_id,action_id,request_id,actor,kind)
      VALUES(p_mandate,a.id,a.request_id,p_actor,'revoked');
  END LOOP;
  RETURN true;
END $$;

-- Reconciliation records an already-dispatched synthetic action, even after
-- revocation/expiry. No transition reopens a dispatched or terminal action.
CREATE FUNCTION constitutio_fixture.settle(
  p_mandate uuid,p_action uuid,p_request uuid,p_actor text,p_digest text,p_outcome text,p_result_digest text
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE m constitutio_fixture.mandates%ROWTYPE; a constitutio_fixture.actions%ROWTYPE;
BEGIN
  -- Historical snapshots restored to quarantine convey evidence, never authority.
  IF current_database() <> 'constitutio_fixture' THEN RETURN false; END IF;
  IF p_request IS NULL OR p_outcome IS NULL OR p_outcome NOT IN ('settled','uncertain')
     OR (p_outcome='settled' AND (p_result_digest IS NULL OR p_result_digest !~ '^[0-9a-f]{64}$'))
     OR (p_outcome='uncertain' AND p_result_digest IS NOT NULL) THEN RETURN false; END IF;
  SELECT * INTO m FROM constitutio_fixture.mandates WHERE id=p_mandate FOR UPDATE;
  IF NOT FOUND OR m.actor IS DISTINCT FROM p_actor THEN RETURN false; END IF;
  SELECT * INTO a FROM constitutio_fixture.actions WHERE id=p_action AND mandate_id=p_mandate FOR UPDATE;
  IF NOT FOUND OR a.state <> 'dispatched' OR a.request_id IS DISTINCT FROM p_request
     OR a.digest IS DISTINCT FROM p_digest THEN RETURN false; END IF;
  UPDATE constitutio_fixture.actions SET state=p_outcome,result_digest=p_result_digest WHERE id=p_action;
  INSERT INTO constitutio_fixture.events(mandate_id,action_id,request_id,actor,kind)
    VALUES(p_mandate,p_action,p_request,p_actor,p_outcome);
  RETURN true;
END $$;

REVOKE ALL ON ALL TABLES IN SCHEMA constitutio_fixture FROM PUBLIC,constitutio_fixture_worker;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA constitutio_fixture FROM PUBLIC,constitutio_fixture_worker;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA constitutio_fixture FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA constitutio_fixture TO constitutio_fixture_worker;
RESET ROLE;
COMMIT;
