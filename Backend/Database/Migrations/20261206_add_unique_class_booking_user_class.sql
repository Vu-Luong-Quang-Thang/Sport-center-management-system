-- Prevent duplicate booking rows for the same member and class.
-- This migration intentionally fails if duplicate data already exists so the
-- affected rows can be reviewed instead of being deleted automatically.
CREATE UNIQUE INDEX IF NOT EXISTS ux_class_bookings_user_class
    ON public.class_bookings (user_id, class_id);
