-- =============================================================================
-- P0 Post-Demo Foundation Schema Extension (Step 0 for parallel 5-member sprint).
-- Based on REVIEW_MODIFICATION_PLAN.docx & Phan_cong_5_thanh_vien_sua_SCMS.md.
-- Scope (P0 ONLY):
--   + public.facility_sports
--   + public.rooms
--   + public.room_sports
--   + public.coaches.facility_id
--   + public.sports.supports_private_class / requires_private_class
--   + public.classes.room_id / series_id / session_number / class_type
--   + public.packages.tier_rank / facility_scope / class_discount_pct
--   + public.subscriptions.quantity / change_type / previous_subscription_id / credit_applied
--   + public.invoices.invoice_type & public.invoice_items.description
-- Deferred to P1 (intentionally NOT added here):
--   - public.expenses, public.refunds, public.class_series, classes.price / class_fee
--
-- Idempotent & safe to re-run against existing Supabase 29-table schema + seed data.
-- =============================================================================
BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Facility <-> Sport catalog link (public.facility_sports)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.facility_sports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
    sport_id UUID NOT NULL REFERENCES public.sports(id) ON DELETE CASCADE,
    status BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_facility_sports_facility_sport
    ON public.facility_sports (facility_id, sport_id);

CREATE INDEX IF NOT EXISTS ix_facility_sports_sport_id
    ON public.facility_sports (sport_id);

-- -----------------------------------------------------------------------------
-- 2. Facility Rooms & Room <-> Sport mapping (public.rooms, public.room_sports)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
    sport_id UUID NULL REFERENCES public.sports(id) ON DELETE SET NULL,
    name VARCHAR(100) NOT NULL,
    max_capacity INTEGER NOT NULL,
    room_type VARCHAR(50) NOT NULL DEFAULT 'general',
    status BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_rooms_facility_lower_name
    ON public.rooms (facility_id, LOWER(name));

CREATE INDEX IF NOT EXISTS ix_rooms_facility_status
    ON public.rooms (facility_id, status);

CREATE INDEX IF NOT EXISTS ix_rooms_sport_id
    ON public.rooms (sport_id)
    WHERE sport_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.room_sports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    sport_id UUID NOT NULL REFERENCES public.sports(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_room_sports_room_sport
    ON public.room_sports (room_id, sport_id);

CREATE INDEX IF NOT EXISTS ix_room_sports_sport_id
    ON public.room_sports (sport_id);

-- -----------------------------------------------------------------------------
-- 3. Coach -> Facility binding (1 Coach belongs to 1 Facility)
-- -----------------------------------------------------------------------------
ALTER TABLE public.coaches
    ADD COLUMN IF NOT EXISTS facility_id UUID NULL REFERENCES public.facilities(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS ix_coaches_facility_id
    ON public.coaches (facility_id);

-- -----------------------------------------------------------------------------
-- 4. Sport private-class capability flags
-- -----------------------------------------------------------------------------
ALTER TABLE public.sports
    ADD COLUMN IF NOT EXISTS supports_private_class BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS requires_private_class BOOLEAN NOT NULL DEFAULT FALSE;

-- -----------------------------------------------------------------------------
-- 5. Classes -> Room FK, Series grouping, Session number, Class type
--    (classes.room VARCHAR(100) is preserved for backward compatibility)
-- -----------------------------------------------------------------------------
ALTER TABLE public.classes
    ADD COLUMN IF NOT EXISTS room_id UUID NULL REFERENCES public.rooms(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS series_id UUID NULL,
    ADD COLUMN IF NOT EXISTS session_number INTEGER NULL,
    ADD COLUMN IF NOT EXISTS class_type VARCHAR(20) NOT NULL DEFAULT 'group';

CREATE INDEX IF NOT EXISTS ix_classes_room_status_schedule
    ON public.classes (room_id, status, approval_status, schedule_time);

CREATE INDEX IF NOT EXISTS ix_classes_coach_status_schedule
    ON public.classes (coach_id, status, approval_status, schedule_time);

CREATE INDEX IF NOT EXISTS ix_classes_series_id
    ON public.classes (series_id)
    WHERE series_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 6. Packages -> Tier rank, Facility scope & Class discount %
-- -----------------------------------------------------------------------------
ALTER TABLE public.packages
    ADD COLUMN IF NOT EXISTS tier_rank INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS facility_scope VARCHAR(30) NOT NULL DEFAULT 'all_facilities',
    ADD COLUMN IF NOT EXISTS class_discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 0;

-- -----------------------------------------------------------------------------
-- 7. Subscriptions -> Quantity, Change type, Previous subscription & Proration credit
-- -----------------------------------------------------------------------------
ALTER TABLE public.subscriptions
    ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS change_type VARCHAR(20) NOT NULL DEFAULT 'new',
    ADD COLUMN IF NOT EXISTS previous_subscription_id UUID NULL REFERENCES public.subscriptions(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS credit_applied NUMERIC(12, 2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS ix_subscriptions_billing_status_dates
    ON public.subscriptions (billing_period, payment_status, start_date, end_date);

CREATE INDEX IF NOT EXISTS ix_subscriptions_change_type
    ON public.subscriptions (change_type);

CREATE INDEX IF NOT EXISTS ix_subscriptions_previous_id
    ON public.subscriptions (previous_subscription_id)
    WHERE previous_subscription_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 8. Invoices & Invoice Items -> Invoice type & Line description
-- -----------------------------------------------------------------------------
ALTER TABLE public.invoices
    ADD COLUMN IF NOT EXISTS invoice_type VARCHAR(30) NOT NULL DEFAULT 'membership';

ALTER TABLE public.invoice_items
    ADD COLUMN IF NOT EXISTS description VARCHAR(300) NULL;

CREATE INDEX IF NOT EXISTS ix_invoices_invoice_type
    ON public.invoices (invoice_type);

-- -----------------------------------------------------------------------------
-- 9. Idempotent CHECK constraints on new P0 columns
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_rooms_max_capacity_positive'
          AND conrelid = 'public.rooms'::regclass
    ) THEN
        ALTER TABLE public.rooms
            ADD CONSTRAINT ck_rooms_max_capacity_positive CHECK (max_capacity > 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_rooms_room_type'
          AND conrelid = 'public.rooms'::regclass
    ) THEN
        ALTER TABLE public.rooms
            ADD CONSTRAINT ck_rooms_room_type
            CHECK (room_type IN ('general', 'studio', 'pool', 'court', 'private'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_classes_class_type'
          AND conrelid = 'public.classes'::regclass
    ) THEN
        ALTER TABLE public.classes
            ADD CONSTRAINT ck_classes_class_type
            CHECK (class_type IN ('group', 'private'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_classes_session_number_positive'
          AND conrelid = 'public.classes'::regclass
    ) THEN
        ALTER TABLE public.classes
            ADD CONSTRAINT ck_classes_session_number_positive
            CHECK (session_number IS NULL OR session_number > 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_packages_tier_rank_positive'
          AND conrelid = 'public.packages'::regclass
    ) THEN
        ALTER TABLE public.packages
            ADD CONSTRAINT ck_packages_tier_rank_positive CHECK (tier_rank >= 1);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_packages_facility_scope'
          AND conrelid = 'public.packages'::regclass
    ) THEN
        ALTER TABLE public.packages
            ADD CONSTRAINT ck_packages_facility_scope
            CHECK (facility_scope IN ('single_facility', 'all_facilities'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_packages_class_discount_pct_range'
          AND conrelid = 'public.packages'::regclass
    ) THEN
        ALTER TABLE public.packages
            ADD CONSTRAINT ck_packages_class_discount_pct_range
            CHECK (class_discount_pct >= 0 AND class_discount_pct <= 100);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_subscriptions_quantity_positive'
          AND conrelid = 'public.subscriptions'::regclass
    ) THEN
        ALTER TABLE public.subscriptions
            ADD CONSTRAINT ck_subscriptions_quantity_positive CHECK (quantity > 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_subscriptions_change_type'
          AND conrelid = 'public.subscriptions'::regclass
    ) THEN
        ALTER TABLE public.subscriptions
            ADD CONSTRAINT ck_subscriptions_change_type
            CHECK (change_type IN ('new', 'renew', 'upgrade', 'downgrade'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_subscriptions_credit_applied_non_negative'
          AND conrelid = 'public.subscriptions'::regclass
    ) THEN
        ALTER TABLE public.subscriptions
            ADD CONSTRAINT ck_subscriptions_credit_applied_non_negative
            CHECK (credit_applied >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_invoices_invoice_type'
          AND conrelid = 'public.invoices'::regclass
    ) THEN
        ALTER TABLE public.invoices
            ADD CONSTRAINT ck_invoices_invoice_type
            CHECK (invoice_type IN ('membership', 'renew', 'upgrade', 'downgrade', 'single_pass'));
    END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 10. Idempotent Data Backfill & Default Seed
-- -----------------------------------------------------------------------------

-- 10a. Link existing active facilities with active sports (plus any pair already used in classes)
INSERT INTO public.facility_sports (facility_id, sport_id, status)
SELECT f.id, s.id, TRUE
FROM public.facilities f
CROSS JOIN public.sports s
WHERE f.status = TRUE
  AND s.status = TRUE
ON CONFLICT (facility_id, sport_id) DO NOTHING;

INSERT INTO public.facility_sports (facility_id, sport_id, status)
SELECT DISTINCT c.facility_id, c.sport_id, TRUE
FROM public.classes c
WHERE c.facility_id IS NOT NULL
  AND c.sport_id IS NOT NULL
ON CONFLICT (facility_id, sport_id) DO NOTHING;

-- 10b. Assign every coach without facility_id to their most-taught facility,
--      falling back to the primary active facility.
UPDATE public.coaches co
SET facility_id = COALESCE(
    (
        SELECT c.facility_id
        FROM public.classes c
        WHERE c.coach_id = co.id
          AND c.facility_id IS NOT NULL
        GROUP BY c.facility_id
        ORDER BY COUNT(*) DESC, MAX(c.schedule_time) DESC
        LIMIT 1
    ),
    (
        SELECT f.id
        FROM public.facilities f
        ORDER BY f.status DESC, f.name ASC
        LIMIT 1
    )
)
WHERE co.facility_id IS NULL;

-- 10c. Create rooms for any distinct non-empty (facility_id, classes.room) already in classes
INSERT INTO public.rooms (facility_id, name, max_capacity, room_type, status)
SELECT
    c.facility_id,
    LEFT(MIN(BTRIM(c.room)), 100) AS name,
    GREATEST(COALESCE(MAX(c.capacity), 20), 20) AS max_capacity,
    'general',
    TRUE
FROM public.classes c
WHERE c.facility_id IS NOT NULL
  AND c.room IS NOT NULL
  AND BTRIM(c.room) <> ''
GROUP BY c.facility_id, LOWER(BTRIM(c.room))
ON CONFLICT (facility_id, LOWER(name)) DO NOTHING;

-- 10d. Seed standard rooms per active facility so Scheduling & Catalog have ready rooms
INSERT INTO public.rooms (facility_id, name, max_capacity, room_type, status)
SELECT f.id, seed.room_name, seed.max_capacity, seed.room_type, TRUE
FROM public.facilities f
CROSS JOIN (
    VALUES
        ('Phòng Gym Chính', 25, 'general'),
        ('Studio Yoga & Nhóm', 15, 'studio'),
        ('Phòng Tập Riêng 1-1', 4, 'private')
) AS seed(room_name, max_capacity, room_type)
WHERE f.status = TRUE
ON CONFLICT (facility_id, LOWER(name)) DO NOTHING;

-- 10e. Backfill classes.room_id from matching (facility_id, room name)
UPDATE public.classes c
SET room_id = r.id
FROM public.rooms r
WHERE c.room_id IS NULL
  AND c.facility_id = r.facility_id
  AND c.room IS NOT NULL
  AND LOWER(BTRIM(c.room)) = LOWER(r.name);

-- 10f. Sync room_sports from rooms.sport_id and historical classes
INSERT INTO public.room_sports (room_id, sport_id)
SELECT r.id, r.sport_id
FROM public.rooms r
WHERE r.sport_id IS NOT NULL
ON CONFLICT (room_id, sport_id) DO NOTHING;

INSERT INTO public.room_sports (room_id, sport_id)
SELECT DISTINCT c.room_id, c.sport_id
FROM public.classes c
WHERE c.room_id IS NOT NULL
  AND c.sport_id IS NOT NULL
ON CONFLICT (room_id, sport_id) DO NOTHING;

-- 10g. Backfill package tier_rank, facility_scope & class_discount_pct for standard tiers
UPDATE public.packages
SET tier_rank = 1,
    facility_scope = 'single_facility',
    class_discount_pct = 0
WHERE tier_rank = 1
  AND facility_scope = 'all_facilities'
  AND class_discount_pct = 0
  AND (
      LOWER(id) LIKE '%basic%'
      OR LOWER(name) LIKE '%basic%'
      OR LOWER(name) LIKE '%cơ bản%'
  );

UPDATE public.packages
SET tier_rank = 2,
    facility_scope = 'all_facilities',
    class_discount_pct = 10
WHERE tier_rank = 1
  AND class_discount_pct = 0
  AND (
      LOWER(id) LIKE '%standard%'
      OR LOWER(name) LIKE '%standard%'
      OR LOWER(name) LIKE '%tiêu chuẩn%'
      OR LOWER(id) LIKE '%pro%'
  );

UPDATE public.packages
SET tier_rank = 3,
    facility_scope = 'all_facilities',
    class_discount_pct = 20
WHERE tier_rank = 1
  AND class_discount_pct = 0
  AND (
      LOWER(id) LIKE '%premium%'
      OR LOWER(name) LIKE '%premium%'
      OR LOWER(id) LIKE '%vip%'
      OR LOWER(name) LIKE '%vip%'
  );

-- 10h. Normalize known legacy training_goal / training_level / class level strings
--      to canonical TrainingOptions keys (non-destructive for unknown custom text).
UPDATE public.users
SET training_goal = CASE LOWER(BTRIM(training_goal))
    WHEN 'weight_loss' THEN 'weight_loss'
    WHEN 'giảm cân' THEN 'weight_loss'
    WHEN 'weight loss' THEN 'weight_loss'
    WHEN 'muscle_gain' THEN 'muscle_gain'
    WHEN 'tăng cơ' THEN 'muscle_gain'
    WHEN 'muscle gain' THEN 'muscle_gain'
    WHEN 'endurance' THEN 'endurance'
    WHEN 'tăng sức bền' THEN 'endurance'
    WHEN 'sức bền' THEN 'endurance'
    WHEN 'flexibility' THEN 'flexibility'
    WHEN 'dẻo dai & phục hồi' THEN 'flexibility'
    WHEN 'phục hồi chức năng' THEN 'flexibility'
    WHEN 'general_fitness' THEN 'general_fitness'
    WHEN 'giữ dáng' THEN 'general_fitness'
    WHEN 'giữ dáng & sức khỏe' THEN 'general_fitness'
    WHEN 'general fitness' THEN 'general_fitness'
    WHEN 'competition' THEN 'competition'
    WHEN 'thi đấu' THEN 'competition'
    ELSE training_goal
END
WHERE training_goal IS NOT NULL AND BTRIM(training_goal) <> '';

UPDATE public.users
SET training_level = CASE LOWER(BTRIM(training_level))
    WHEN 'beginner' THEN 'beginner'
    WHEN 'cơ bản' THEN 'beginner'
    WHEN 'intermediate' THEN 'intermediate'
    WHEN 'trung cấp' THEN 'intermediate'
    WHEN 'advanced' THEN 'advanced'
    WHEN 'nâng cao' THEN 'advanced'
    WHEN 'all_levels' THEN 'all_levels'
    WHEN 'all levels' THEN 'all_levels'
    WHEN 'mọi trình độ' THEN 'all_levels'
    ELSE training_level
END
WHERE training_level IS NOT NULL AND BTRIM(training_level) <> '';

UPDATE public.classes
SET level = CASE LOWER(BTRIM(level))
    WHEN 'beginner' THEN 'beginner'
    WHEN 'cơ bản' THEN 'beginner'
    WHEN 'intermediate' THEN 'intermediate'
    WHEN 'trung cấp' THEN 'intermediate'
    WHEN 'advanced' THEN 'advanced'
    WHEN 'nâng cao' THEN 'advanced'
    WHEN 'all_levels' THEN 'all_levels'
    WHEN 'all levels' THEN 'all_levels'
    WHEN 'mọi trình độ' THEN 'all_levels'
    ELSE level
END
WHERE level IS NOT NULL AND BTRIM(level) <> '';

-- -----------------------------------------------------------------------------
-- 11. Automatic backward-compatibility triggers: keep classes.room synced
--     whenever classes.room_id is inserted/updated or a room is renamed.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_sync_class_room_name()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_room_name VARCHAR(100);
BEGIN
    IF NEW.room_id IS NOT NULL THEN
        SELECT r.name INTO v_room_name
        FROM public.rooms r
        WHERE r.id = NEW.room_id;

        IF v_room_name IS NOT NULL THEN
            NEW.room := v_room_name;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_classes_sync_room_name ON public.classes;
CREATE TRIGGER trg_classes_sync_room_name
    BEFORE INSERT OR UPDATE OF room_id, room ON public.classes
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_sync_class_room_name();

CREATE OR REPLACE FUNCTION public.fn_propagate_room_rename_to_classes()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE public.classes
    SET room = NEW.name
    WHERE room_id = NEW.id
      AND room IS DISTINCT FROM NEW.name;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rooms_sync_classes_room_name ON public.rooms;
CREATE TRIGGER trg_rooms_sync_classes_room_name
    AFTER UPDATE OF name ON public.rooms
    FOR EACH ROW
    WHEN (OLD.name IS DISTINCT FROM NEW.name)
    EXECUTE FUNCTION public.fn_propagate_room_rename_to_classes();

COMMIT;
