-- ============================================================
-- PARATUS LOANS
-- Migration: 0003_hardening.sql
-- Database security, financial permissions and audit logging
-- ============================================================

BEGIN;

-- ============================================================
-- 1. FACILITY SECURITY
-- Prevent direct modification of used_amount.
-- Facility utilization must be updated through secured
-- financial workflows.
-- ============================================================

REVOKE INSERT, UPDATE
ON public.facilities
FROM authenticated;

GRANT INSERT (
    name,
    limit_amount,
    active
)
ON public.facilities
TO authenticated;

GRANT UPDATE (
    name,
    limit_amount,
    active
)
ON public.facilities
TO authenticated;


-- ============================================================
-- 2. SUPPORT TICKET SECURITY
-- Customers can read their own tickets.
-- Only authorized support and administrative staff can
-- read customer support tickets.
-- ============================================================

DROP POLICY IF EXISTS owner_read ON public.tickets;
DROP POLICY IF EXISTS ticket_read ON public.tickets;

CREATE POLICY ticket_read
ON public.tickets
FOR SELECT
TO authenticated
USING (
    (
        customer_id = auth.uid()
        AND public.is_customer()
    )
    OR
    public.is_staff(
        ARRAY[
            'admin',
            'support',
            'super_admin'
        ]
    )
);


-- ============================================================
-- 3. BANK ACCOUNT SECURITY
-- Restrict access to sensitive customer bank information.
-- ============================================================

DROP POLICY IF EXISTS owner_read ON public.bank_accounts;

CREATE POLICY owner_read
ON public.bank_accounts
FOR SELECT
TO authenticated
USING (
    (
        customer_id = auth.uid()
        AND public.is_customer()
    )
    OR
    public.is_staff(
        ARRAY[
            'admin',
            'finance',
            'super_admin'
        ]
    )
);


-- ============================================================
-- 4. PAYMENT SECURITY
-- Customers can only access their own payment records.
-- ============================================================

DROP POLICY IF EXISTS owner_read ON public.payments;

CREATE POLICY owner_read
ON public.payments
FOR SELECT
TO authenticated
USING (
    (
        customer_id = auth.uid()
        AND public.is_customer()
    )
    OR
    public.is_staff(
        ARRAY[
            'admin',
            'finance',
            'super_admin'
        ]
    )
);


-- ============================================================
-- 5. AUDIT LOG SECURITY
-- Prevent authenticated users from directly creating,
-- modifying or deleting audit records.
-- ============================================================

REVOKE INSERT, UPDATE, DELETE, TRUNCATE
ON public.audit_logs
FROM anon, authenticated;


-- ============================================================
-- 6. CENTRAL AUDIT TRIGGER FUNCTION
-- Records database activity without storing sensitive
-- customer information in the audit payload.
-- ============================================================

CREATE OR REPLACE FUNCTION public.audit_row_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE

    record_data jsonb;
    entity_id uuid;

BEGIN

    IF TG_OP = 'DELETE' THEN

        record_data := to_jsonb(OLD);

    ELSE

        record_data := to_jsonb(NEW);

    END IF;

    entity_id := COALESCE(
        NULLIF(record_data ->> 'id', '')::uuid,
        NULLIF(record_data ->> 'application_id', '')::uuid
    );

    INSERT INTO public.audit_logs (
        actor,
        action,
        entity
    )
    VALUES (
        auth.uid(),
        TG_TABLE_NAME || ':' || lower(TG_OP),
        entity_id
    );

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;

END;
$$;


-- Prevent direct execution of the audit trigger function.

REVOKE ALL
ON FUNCTION public.audit_row_change()
FROM PUBLIC, anon, authenticated;


-- ============================================================
-- 7. AUTOMATIC AUDIT TRIGGERS
-- Track INSERT, UPDATE and DELETE across operational tables.
-- Existing triggers are replaced safely.
-- ============================================================

DO $$
DECLARE

    table_name text;

BEGIN

    FOREACH table_name IN ARRAY ARRAY[
        'profiles',
        'products',
        'facilities',
        'agents',
        'assignments',
        'assessments',
        'collections',
        'kyc_sessions',
        'bank_accounts',
        'payments',
        'disbursements',
        'loans',
        'offers',
        'applications',
        'documents',
        'tickets'
    ]

    LOOP

        EXECUTE format(
            'DROP TRIGGER IF EXISTS audit_change ON public.%I',
            table_name
        );

        EXECUTE format(
            'CREATE TRIGGER audit_change
             AFTER INSERT OR UPDATE OR DELETE
             ON public.%I
             FOR EACH ROW
             EXECUTE FUNCTION public.audit_row_change()',
            table_name
        );

    END LOOP;

END;
$$;

-- ============================================================
-- MIGRATION COMPLETE
-- ============================================================

COMMIT;