-- =============================================================================
-- Proposed Flow 3 schema extension for Payment, Invoice, and Subscription Activation.
-- Review against the target database schema and existing rows before applying.
-- This file is not executed against Supabase as part of the code integration.
-- =============================================================================
BEGIN;

-- 1. Ensure base tables exist (no-op on existing Supabase 29-table schema)
CREATE TABLE IF NOT EXISTS public.invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    payment_method VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    payment_status VARCHAR(50) NOT NULL DEFAULT 'pending',
    facility_id UUID REFERENCES public.facilities(id) ON DELETE SET NULL,
    paid_at TIMESTAMPTZ,
    fulfillment_method VARCHAR(50),
    fulfillment_status VARCHAR(50),
    delivery_location TEXT,
    assigned_to UUID REFERENCES public.users(id) ON DELETE SET NULL,
    fulfilled_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0
);

-- 2. Add Flow 3 columns onto existing public.invoices without dropping data
ALTER TABLE public.invoices
    ADD COLUMN IF NOT EXISTS subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS collected_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS gateway_transaction_reference VARCHAR(150),
    ADD COLUMN IF NOT EXISTS note VARCHAR(500);

-- 3. Normalize legacy seed status ('paid' -> 'completed') so Flow 1, 2, 3 match 100%
UPDATE public.invoices
SET payment_status = 'completed'
WHERE LOWER(COALESCE(payment_status, '')) = 'paid';

UPDATE public.subscriptions
SET payment_status = 'completed'
WHERE LOWER(COALESCE(payment_status, '')) = 'paid';

UPDATE public.invoices
SET payment_status = 'pending'
WHERE payment_status IS NULL;

-- 4. Add data-integrity CHECK constraints idempotently.
-- This migration deliberately does not assign existing invoices to seed subscriptions.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_invoices_total_amount_non_negative'
          AND conrelid = 'public.invoices'::regclass
    ) THEN
        ALTER TABLE public.invoices
            ADD CONSTRAINT ck_invoices_total_amount_non_negative CHECK (total_amount >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_invoices_status'
          AND conrelid = 'public.invoices'::regclass
    ) THEN
        ALTER TABLE public.invoices
            ADD CONSTRAINT ck_invoices_status
            CHECK (payment_status IN ('pending', 'completed', 'cancelled', 'failed'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_invoices_method'
          AND conrelid = 'public.invoices'::regclass
    ) THEN
        ALTER TABLE public.invoices
            ADD CONSTRAINT ck_invoices_method
            CHECK (payment_method IS NULL OR payment_method IN ('cash', 'bank_transfer'));
    END IF;
END $$;

-- 5. Partial unique indexes & reporting indexes
-- At most one active (pending/completed) invoice per subscription; allows re-invoicing if cancelled/failed.
CREATE UNIQUE INDEX IF NOT EXISTS ux_invoices_active_subscription_id
    ON public.invoices(subscription_id)
    WHERE subscription_id IS NOT NULL AND payment_status IN ('pending', 'completed');

CREATE UNIQUE INDEX IF NOT EXISTS ux_invoices_gateway_reference
    ON public.invoices(gateway_transaction_reference)
    WHERE gateway_transaction_reference IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_invoices_status_paid_at
    ON public.invoices(payment_status, paid_at);

CREATE INDEX IF NOT EXISTS ix_invoices_user_created_at
    ON public.invoices(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_invoice_items_invoice_id
    ON public.invoice_items(invoice_id);

COMMIT;
