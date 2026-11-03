UPDATE categories SET has_limit = (slug IN ('vehicles', 'real-estate')),
  free_limit = CASE WHEN slug IN ('vehicles', 'real-estate') THEN 0 ELSE NULL END;
--> statement-breakpoint
ALTER TABLE category_accesses ADD CONSTRAINT category_access_quantity_positive CHECK (quantity > 0);
--> statement-breakpoint
DROP TRIGGER items_active_category_limit_guard ON items;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_active_listing_limit() RETURNS trigger
LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  paid boolean;
  allowance category_accesses%ROWTYPE;
  active_count bigint;
BEGIN
  SELECT slug IN ('vehicles', 'real-estate') INTO paid FROM categories WHERE id = NEW.category_id;
  IF NOT COALESCE(paid, false) THEN
    NEW.publication_expires_at := NULL;
    NEW.category_access_id := NULL;
    NEW.approval_paused := false;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.category_id <> NEW.category_id OR OLD.user_id <> NEW.user_id THEN
      IF NEW.category_access_id IS NULL OR NEW.category_access_id IS NOT DISTINCT FROM OLD.category_access_id THEN
        NEW.publication_expires_at := NULL;
        NEW.category_access_id := NULL;
        NEW.approval_paused := false;
      END IF;
    ELSIF OLD.status = 'active' AND NEW.status = 'active'
      AND OLD.publication_expires_at IS NOT DISTINCT FROM NEW.publication_expires_at
      AND OLD.category_access_id IS NOT DISTINCT FROM NEW.category_access_id
      AND OLD.approval_paused = NEW.approval_paused THEN
      -- Ordinary edits do not renew access. Public reads still check expiration.
      RETURN NEW;
    END IF;
  END IF;
  IF NEW.status <> 'active' OR NEW.approval_paused THEN RETURN NEW; END IF;
  PERFORM id FROM users WHERE id = NEW.user_id AND is_active FOR NO KEY UPDATE;
  IF NOT FOUND OR NEW.publication_expires_at IS NULL OR NEW.publication_expires_at <= now() THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'items_paid_authorization',
      MESSAGE = 'A current publication authorization is required.';
  END IF;
  IF NEW.category_access_id IS NOT NULL THEN
    SELECT * INTO allowance FROM category_accesses
      WHERE id = NEW.category_access_id AND user_id = NEW.user_id AND category_id = NEW.category_id
        AND NOT paused AND expires_at > now();
    IF NOT FOUND OR NEW.publication_expires_at <> allowance.expires_at THEN
      RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'items_paid_authorization',
        MESSAGE = 'A current category authorization is required.';
    END IF;
    SELECT count(*) INTO active_count FROM items
      WHERE category_access_id = allowance.id AND status = 'active' AND id <> NEW.id;
    IF active_count >= allowance.quantity THEN
      RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'items_category_quota',
        MESSAGE = 'Category publication capacity exceeded.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER items_publication_access_guard BEFORE INSERT OR UPDATE ON items
FOR EACH ROW EXECUTE FUNCTION enforce_active_listing_limit();
--> statement-breakpoint
CREATE FUNCTION enforce_category_access_capacity() RETURNS trigger
LANGUAGE plpgsql VOLATILE AS $$
DECLARE occupied bigint;
BEGIN
  PERFORM id FROM users WHERE id = NEW.user_id FOR NO KEY UPDATE;
  SELECT count(*) INTO occupied FROM items
    WHERE category_access_id = NEW.id AND status = 'active'
      AND publication_expires_at + interval '7 days' > now();
  IF occupied > NEW.quantity THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'items_category_quota',
      MESSAGE = 'Capacity cannot be reduced below retained active publications.';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER category_access_capacity_guard BEFORE INSERT OR UPDATE ON category_accesses
FOR EACH ROW EXECUTE FUNCTION enforce_category_access_capacity();
--> statement-breakpoint
CREATE FUNCTION purge_expired_publications(target_user uuid DEFAULT NULL)
RETURNS TABLE(items_removed integer, services_removed integer)
LANGUAGE plpgsql VOLATILE AS $$
DECLARE account_id uuid; removed_count integer;
BEGIN
  items_removed := 0;
  services_removed := 0;
  FOR account_id IN SELECT u.id FROM users u
    WHERE (target_user IS NULL OR u.id = target_user) AND (
      EXISTS (SELECT 1 FROM items i WHERE i.user_id = u.id AND i.publication_expires_at + interval '7 days' <= now())
      OR EXISTS (SELECT 1 FROM service_publications p JOIN service_profiles s ON s.id = p.profile_id
        WHERE s.user_id = u.id AND p.expires_at + interval '7 days' <= now())
    ) ORDER BY u.id FOR NO KEY UPDATE
  LOOP
    WITH removed AS (
      DELETE FROM items WHERE user_id = account_id AND publication_expires_at + interval '7 days' <= now() RETURNING id
    ) INSERT INTO admin_audit_logs(target_user_id, action, details)
      SELECT account_id, 'publication.purge', jsonb_build_object('type', 'item', 'id', id) FROM removed;
    GET DIAGNOSTICS removed_count = ROW_COUNT;
    items_removed := items_removed + removed_count;
    WITH removed AS (
      DELETE FROM service_publications p USING service_profiles s WHERE s.id = p.profile_id
        AND s.user_id = account_id AND p.expires_at + interval '7 days' <= now() RETURNING p.id
    ) INSERT INTO admin_audit_logs(target_user_id, action, details)
      SELECT account_id, 'publication.purge', jsonb_build_object('type', 'service', 'id', id) FROM removed;
    GET DIAGNOSTICS removed_count = ROW_COUNT;
    services_removed := services_removed + removed_count;
  END LOOP;
  RETURN NEXT;
END;
$$;
