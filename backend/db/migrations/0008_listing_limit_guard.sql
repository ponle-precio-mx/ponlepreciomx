CREATE FUNCTION enforce_active_listing_limit() RETURNS trigger
LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  category_name text;
  category_limit integer;
  category_limited boolean;
  active_count bigint;
BEGIN
  IF NEW.status <> 'active' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'active' AND OLD.user_id = NEW.user_id AND OLD.category_id = NEW.category_id THEN
      RETURN NEW;
    END IF;
  END IF;

  SELECT name, has_limit, free_limit INTO category_name, category_limited, category_limit
    FROM categories WHERE id = NEW.category_id;
  IF NOT COALESCE(category_limited, false) OR category_limit IS NULL THEN
    RETURN NEW;
  END IF;

  -- Serialize slot acquisition across API processes. NO KEY UPDATE allows FK
  -- key-share checks. The following query gets a fresh READ COMMITTED snapshot.
  PERFORM id FROM users WHERE id = NEW.user_id FOR NO KEY UPDATE;
  SELECT count(*) INTO active_count FROM items
    WHERE user_id = NEW.user_id AND category_id = NEW.category_id
      AND status = 'active' AND id <> NEW.id;
  IF active_count >= category_limit THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      CONSTRAINT = 'items_active_category_limit',
      MESSAGE = 'Free listing limit reached for ' || category_name || '.';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER items_active_category_limit_guard
BEFORE INSERT OR UPDATE OF status, category_id, user_id ON items
FOR EACH ROW EXECUTE FUNCTION enforce_active_listing_limit();
