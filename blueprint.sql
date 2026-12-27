-- =============================================================================
-- CHAMBERLY DOCTOR — COMPLETE DATABASE DDL (v1 FULLY HARDENED)
-- =============================================================================
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ENUM TYPES
CREATE TYPE user_role AS ENUM ('doctor', 'assistant', 'patient', 'admin', 'support_staff');
CREATE TYPE appointment_status AS ENUM ('scheduled', 'completed', 'cancelled', 'no_show');
CREATE TYPE queue_status AS ENUM ('waiting', 'in_chamber', 'completed', 'skipped', 'cancelled');
CREATE TYPE prescription_status AS ENUM ('draft', 'completed');
CREATE TYPE subscription_status AS ENUM ('active', 'read_only');
CREATE TYPE verification_status_type AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE gender_type AS ENUM ('male', 'female', 'other');
CREATE TYPE favorite_item_type AS ENUM ('symptom', 'diagnosis', 'medicine', 'advice', 'investigation');
CREATE TYPE payment_method_type AS ENUM ('bkash', 'nagad', 'bank', 'cash');
CREATE TYPE consent_status_type AS ENUM ('pending', 'granted', 'expired', 'revoked');

-- ================== GENERIC updated_at TRIGGER ==================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- ================== 1. USERS & AUTH ==================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mobile VARCHAR(15) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE FUNCTION prevent_user_role_escalation()
RETURNS TRIGGER SECURITY DEFINER AS $$
BEGIN
  IF (OLD.role IS DISTINCT FROM NEW.role OR OLD.is_active IS DISTINCT FROM NEW.is_active) THEN
    IF NULLIF(current_setting('app.current_user_role', true), '') NOT IN ('admin', 'service_role') THEN
      RAISE EXCEPTION 'Non-admin users cannot modify role or account active status';
    END IF;
  END IF;

  IF OLD.password_hash IS DISTINCT FROM NEW.password_hash THEN
    IF NULLIF(current_setting('app.current_user_role', true), '') NOT IN ('admin', 'service_role') 
       AND current_setting('app.allow_password_change', true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'Direct update of password_hash is restricted. Use change_user_password().';
    END IF;
  END IF;

  IF OLD.mobile IS DISTINCT FROM NEW.mobile THEN
    IF NULLIF(current_setting('app.current_user_role', true), '') NOT IN ('admin', 'service_role') 
       AND current_setting('app.allow_mobile_change', true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'Direct update of mobile is restricted. Use change_user_mobile() OTP verification workflow.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_prevent_user_role_escalation
BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION prevent_user_role_escalation();

CREATE OR REPLACE FUNCTION change_user_password(
    p_user_id UUID,
    p_current_password_hash VARCHAR(255),
    p_new_password_hash VARCHAR(255)
) RETURNS VOID SECURITY DEFINER AS $$
DECLARE
  v_caller_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_existing_hash VARCHAR;
BEGIN
  IF v_caller_id IS NULL OR v_caller_id <> p_user_id THEN
    RAISE EXCEPTION 'Unauthorized to change password for this account';
  END IF;

  SELECT password_hash INTO v_existing_hash FROM public.users WHERE id = p_user_id;
  IF v_existing_hash IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  IF v_existing_hash <> p_current_password_hash THEN
    RAISE EXCEPTION 'Current password does not match';
  END IF;

  PERFORM set_config('app.allow_password_change', 'true', true);

  UPDATE public.users 
  SET password_hash = p_new_password_hash, updated_at = NOW() 
  WHERE id = p_user_id;

  UPDATE public.refresh_tokens SET is_revoked = true WHERE user_id = p_user_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION change_user_mobile(
    p_user_id UUID,
    p_new_mobile VARCHAR(20),
    p_otp_verified BOOLEAN
) RETURNS VOID SECURITY DEFINER AS $$
DECLARE
  v_caller_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_caller_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
BEGIN
  IF v_caller_role NOT IN ('admin', 'service_role') AND (v_caller_id IS NULL OR v_caller_id <> p_user_id) THEN
    RAISE EXCEPTION 'Unauthorized to change mobile for this account';
  END IF;

  IF NOT p_otp_verified THEN
    RAISE EXCEPTION 'Mobile change requires successful OTP verification';
  END IF;

  IF EXISTS (SELECT 1 FROM public.users WHERE mobile = p_new_mobile AND id <> p_user_id) THEN
    RAISE EXCEPTION 'Mobile number already registered to another user';
  END IF;

  PERFORM set_config('app.allow_mobile_change', 'true', true);

  UPDATE public.users 
  SET mobile = p_new_mobile, updated_at = NOW() 
  WHERE id = p_user_id;

  -- Revoke all active session tokens on mobile login identifier change
  UPDATE public.refresh_tokens SET is_revoked = true WHERE user_id = p_user_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    family_id UUID NOT NULL,
    is_revoked BOOLEAN NOT NULL DEFAULT false,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_refresh_tokens_updated_at BEFORE UPDATE ON refresh_tokens FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens (user_id);
CREATE INDEX idx_refresh_tokens_family ON refresh_tokens (family_id);

CREATE OR REPLACE FUNCTION create_refresh_token(
    p_user_id UUID,
    p_token_hash VARCHAR(255),
    p_family_id UUID,
    p_expires_at TIMESTAMP WITH TIME ZONE
) RETURNS UUID SECURITY DEFINER AS $$
DECLARE
  v_id UUID;
  v_curr_user UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_curr_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
BEGIN
  -- Caller authorization: authenticated users can only create tokens for themselves (unless admin/service_role)
  IF v_curr_user IS NOT NULL AND v_curr_role NOT IN ('admin', 'service_role') THEN
    IF v_curr_user <> p_user_id THEN
      RAISE EXCEPTION 'Unauthorized token creation for another user identity';
    END IF;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id AND is_active = true) THEN
    RAISE EXCEPTION 'Target user does not exist or account is inactive';
  END IF;

  INSERT INTO public.refresh_tokens (user_id, token_hash, family_id, expires_at)
  VALUES (p_user_id, p_token_hash, p_family_id, p_expires_at)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION rotate_refresh_token(
    p_old_token_hash VARCHAR(255),
    p_new_token_hash VARCHAR(255),
    p_expires_at TIMESTAMP WITH TIME ZONE
) RETURNS TABLE (new_token_id UUID, user_id UUID, family_id UUID) SECURITY DEFINER AS $$
DECLARE
  v_rec RECORD;
BEGIN
  SELECT * INTO v_rec FROM public.refresh_tokens WHERE token_hash = p_old_token_hash;
  
  IF v_rec.id IS NULL THEN
    RAISE EXCEPTION 'Refresh token not found';
  END IF;

  IF v_rec.is_revoked OR v_rec.expires_at < NOW() THEN
    UPDATE public.refresh_tokens SET is_revoked = true WHERE family_id = v_rec.family_id;
    RAISE EXCEPTION 'Compromised or expired token family reuse detected. Family revoked.';
  END IF;

  UPDATE public.refresh_tokens SET is_revoked = true WHERE id = v_rec.id;

  RETURN QUERY
  INSERT INTO public.refresh_tokens (user_id, token_hash, family_id, expires_at)
  VALUES (v_rec.user_id, p_new_token_hash, v_rec.family_id, p_expires_at)
  RETURNING id, user_id, family_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION revoke_refresh_token_family(p_family_id UUID) RETURNS VOID SECURITY DEFINER AS $$
DECLARE
  v_curr_user UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_curr_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
BEGIN
  IF v_curr_user IS NOT NULL AND v_curr_role NOT IN ('admin', 'service_role') THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.refresh_tokens 
      WHERE family_id = p_family_id AND user_id = v_curr_user
    ) THEN
      RAISE EXCEPTION 'Unauthorized: Token family does not belong to caller';
    END IF;
  END IF;

  UPDATE public.refresh_tokens SET is_revoked = true, updated_at = NOW() WHERE family_id = p_family_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN SECURITY DEFINER AS $$
BEGIN
  RETURN NULLIF(current_setting('app.current_user_role', true), '') = 'admin';
END;
$$ LANGUAGE plpgsql STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_admin_or_support()
RETURNS BOOLEAN SECURITY DEFINER AS $$
BEGIN
  RETURN NULLIF(current_setting('app.current_user_role', true), '') IN ('admin', 'support_staff');
END;
$$ LANGUAGE plpgsql STABLE SET search_path = public;

CREATE OR REPLACE VIEW support_staff_users_view
WITH (security_barrier = true) AS
SELECT id, full_name, mobile, email, role, created_at
FROM public.users
WHERE public.is_admin_or_support()
  AND role IN ('doctor', 'assistant', 'patient');


-- ================== 2. SPECIALTIES ==================
CREATE TABLE specialties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- ================== 3. DOCTOR PROFILES ==================
CREATE TABLE doctor_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
    specialty_id UUID NOT NULL REFERENCES specialties(id) ON DELETE RESTRICT,
    bmdc_reg_number VARCHAR(50) NOT NULL UNIQUE,
    degrees TEXT NOT NULL,
    bio TEXT NULL,
    verification_status verification_status_type NOT NULL DEFAULT 'pending',
    verified_at TIMESTAMP WITH TIME ZONE NULL,
    verified_by_admin_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE NULL
);
CREATE TRIGGER trg_doctor_profiles_updated_at BEFORE UPDATE ON doctor_profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- CREATE OR REPLACE FUNCTION verify_doctor_role()
-- RETURNS TRIGGER SECURITY DEFINER AS $$
-- BEGIN
--   IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = NEW.user_id AND role = 'doctor') THEN
--     RAISE EXCEPTION 'Associated user must have doctor role';
--   END IF;
--   RETURN NEW;
-- END;
-- $$ LANGUAGE plpgsql SET search_path = public;

-- CREATE TRIGGER trg_verify_doctor_role
-- BEFORE INSERT OR UPDATE ON doctor_profiles FOR EACH ROW EXECUTE FUNCTION verify_doctor_role();

CREATE OR REPLACE FUNCTION handle_doctor_bmdc_verification()
RETURNS TRIGGER SECURITY DEFINER AS $$
BEGIN
  IF OLD.verification_status = 'approved' THEN
    IF (OLD.bmdc_reg_number IS DISTINCT FROM NEW.bmdc_reg_number OR
        OLD.degrees IS DISTINCT FROM NEW.degrees OR
        OLD.specialty_id IS DISTINCT FROM NEW.specialty_id) THEN
       NEW.verification_status := 'pending';
       NEW.verified_at := NULL;
       NEW.verified_by_admin_id := NULL;
    END IF;
  END IF;

  IF (OLD.verification_status IS DISTINCT FROM NEW.verification_status OR
      OLD.verified_at IS DISTINCT FROM NEW.verified_at OR
      OLD.verified_by_admin_id IS DISTINCT FROM NEW.verified_by_admin_id) THEN
    IF NOT (NEW.verification_status = 'pending' AND 
            NEW.verified_at IS NULL AND 
            NEW.verified_by_admin_id IS NULL AND
            (OLD.bmdc_reg_number IS DISTINCT FROM NEW.bmdc_reg_number OR
             OLD.degrees IS DISTINCT FROM NEW.degrees OR
             OLD.specialty_id IS DISTINCT FROM NEW.specialty_id)) THEN
      IF NOT public.is_admin() AND NULLIF(current_setting('app.current_user_role', true), '') <> 'service_role' THEN
        RAISE EXCEPTION 'Only administrative users can update BMDC verification status';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_handle_doctor_bmdc_verification
BEFORE UPDATE ON doctor_profiles FOR EACH ROW EXECUTE FUNCTION handle_doctor_bmdc_verification();

CREATE OR REPLACE FUNCTION check_doctor_patient_appointment_access(
    p_patient_id UUID,
    p_doctor_id UUID,
    p_chamber_id UUID DEFAULT NULL
) RETURNS BOOLEAN SECURITY DEFINER AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.appointments 
    WHERE patient_id = p_patient_id 
      AND doctor_id = p_doctor_id 
      AND (p_chamber_id IS NULL OR chamber_id = p_chamber_id)
  );
END;
$$ LANGUAGE plpgsql STABLE SET search_path = public;

CREATE TABLE doctor_leaves (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id UUID NOT NULL REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason TEXT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_leave_dates CHECK (end_date >= start_date)
);

ALTER TABLE doctor_leaves ADD CONSTRAINT no_overlapping_leaves EXCLUDE USING gist (
    doctor_id WITH =,
    daterange(start_date, end_date, '[]') WITH &&
);

-- ================== 4. CHAMBERS ==================
CREATE TABLE chambers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id UUID NOT NULL REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    name VARCHAR(100) NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(50) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    consultation_fee NUMERIC(10, 2) NOT NULL CHECK (consultation_fee >= 0.0),
    followup_fee NUMERIC(10, 2) NOT NULL CHECK (followup_fee >= 0.0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE NULL,
    CONSTRAINT uq_chamber_doctor UNIQUE (id, doctor_id)
);
CREATE TRIGGER trg_chambers_updated_at BEFORE UPDATE ON chambers FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE FUNCTION public.get_chamber_doctor_id(p_chamber_id UUID)
RETURNS UUID SECURITY DEFINER AS $$
DECLARE v_doc_id UUID;
BEGIN
  SELECT doctor_id INTO v_doc_id FROM public.chambers WHERE id = p_chamber_id AND deleted_at IS NULL;
  RETURN v_doc_id;
END;
$$ LANGUAGE plpgsql STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION enforce_subscription_chamber_limit()
RETURNS TRIGGER SECURITY DEFINER AS $$
DECLARE
  v_plan_max INT;
  v_status subscription_status;
  v_current_count INT;
BEGIN
  IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL) THEN
    SELECT s.status, sp.max_chambers INTO v_status, v_plan_max
    FROM public.subscriptions s JOIN public.subscription_plans sp ON sp.id = s.plan_id
    WHERE s.doctor_id = NEW.doctor_id FOR UPDATE OF s;

    IF v_status IS NULL THEN RAISE EXCEPTION 'Doctor % has no active subscription', NEW.doctor_id; END IF;
    IF v_status = 'read_only' THEN RAISE EXCEPTION 'Subscription read_only does not permit creating chambers'; END IF;

    SELECT COUNT(*) INTO v_current_count FROM public.chambers
    WHERE doctor_id = NEW.doctor_id AND deleted_at IS NULL AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

    IF v_current_count >= v_plan_max THEN RAISE EXCEPTION 'Chamber limit reached for plan (%)', v_plan_max; END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_enforce_chamber_limit
BEFORE INSERT OR UPDATE ON chambers FOR EACH ROW EXECUTE FUNCTION enforce_subscription_chamber_limit();

-- ================== 5. DOCTOR SCHEDULES ==================
CREATE TABLE doctor_schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chamber_id UUID NOT NULL,
    doctor_id UUID NOT NULL,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    max_patients INT NOT NULL CHECK (max_patients > 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE NULL,
    CONSTRAINT fk_schedule_chamber FOREIGN KEY (chamber_id, doctor_id) REFERENCES chambers(id, doctor_id) ON DELETE CASCADE,
    CONSTRAINT chk_schedule_times CHECK (end_time > start_time)
);
CREATE TRIGGER trg_doctor_schedules_updated_at BEFORE UPDATE ON doctor_schedules FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_schedules_doctor ON doctor_schedules (doctor_id) WHERE deleted_at IS NULL;

ALTER TABLE doctor_schedules ADD CONSTRAINT no_overlapping_schedules EXCLUDE USING gist (
    chamber_id WITH =,
    day_of_week WITH =,
    numrange(EXTRACT(EPOCH FROM start_time)::numeric, EXTRACT(EPOCH FROM end_time)::numeric) WITH &&
) WHERE (deleted_at IS NULL);

-- ================== 6. ASSISTANT PERMISSIONS ==================
CREATE TABLE assistant_permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assistant_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL,
    chamber_id UUID NOT NULL,
    can_manage_queue BOOLEAN NOT NULL DEFAULT true,
    can_manage_appointments BOOLEAN NOT NULL DEFAULT true,
    can_collect_billing BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_assistant_chamber FOREIGN KEY (chamber_id, doctor_id) REFERENCES chambers(id, doctor_id) ON DELETE CASCADE,
    CONSTRAINT uq_assistant_chamber UNIQUE (assistant_user_id, chamber_id)
);

CREATE OR REPLACE FUNCTION validate_assistant_permission_assignment()
RETURNS TRIGGER SECURITY DEFINER AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = NEW.assistant_user_id AND role = 'assistant') THEN
    RAISE EXCEPTION 'Target user % is not an assistant user', NEW.assistant_user_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.chambers WHERE id = NEW.chamber_id AND doctor_id = NEW.doctor_id AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'Chamber % does not belong to doctor %', NEW.chamber_id, NEW.doctor_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_validate_assistant_permission
BEFORE INSERT OR UPDATE ON assistant_permissions FOR EACH ROW EXECUTE FUNCTION validate_assistant_permission_assignment();

CREATE OR REPLACE FUNCTION public.validate_assistant_chamber_access(
    p_assistant_user_id UUID, p_doctor_id UUID, p_chamber_id UUID, p_required_permission VARCHAR(50) DEFAULT NULL
) RETURNS BOOLEAN SECURITY DEFINER AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.assistant_permissions
    WHERE assistant_user_id = p_assistant_user_id AND doctor_id = p_doctor_id AND chamber_id = p_chamber_id
      AND (
        p_required_permission IS NULL OR
        (p_required_permission = 'queue' AND can_manage_queue = true) OR
        (p_required_permission = 'appointment' AND can_manage_appointments = true) OR
        (p_required_permission = 'billing' AND can_collect_billing = true)
      )
  );
END;
$$ LANGUAGE plpgsql STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION enforce_subscription_assistant_limit()
RETURNS TRIGGER SECURITY DEFINER AS $$
DECLARE
  v_plan_max INT;
  v_status subscription_status;
  v_current_count INT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT s.status, sp.max_assistants INTO v_status, v_plan_max
    FROM public.subscriptions s JOIN public.subscription_plans sp ON sp.id = s.plan_id
    WHERE s.doctor_id = NEW.doctor_id FOR UPDATE OF s;

    IF v_status IS NULL THEN RAISE EXCEPTION 'Doctor % has no active subscription', NEW.doctor_id; END IF;
    IF v_status = 'read_only' THEN RAISE EXCEPTION 'Subscription read_only does not permit adding assistants'; END IF;

    SELECT COUNT(DISTINCT assistant_user_id) INTO v_current_count
    FROM public.assistant_permissions
    WHERE doctor_id = NEW.doctor_id AND assistant_user_id <> COALESCE(NEW.assistant_user_id, '00000000-0000-0000-0000-000000000000'::uuid);

    IF v_current_count >= v_plan_max THEN RAISE EXCEPTION 'Assistant limit reached for plan (%)', v_plan_max; END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_enforce_assistant_limit
BEFORE INSERT OR UPDATE ON assistant_permissions FOR EACH ROW EXECUTE FUNCTION enforce_subscription_assistant_limit();

CREATE OR REPLACE FUNCTION prevent_assistant_role_change_if_active()
RETURNS TRIGGER SECURITY DEFINER AS $$
BEGIN
  IF OLD.role = 'assistant' AND NEW.role <> 'assistant' THEN
    IF EXISTS (SELECT 1 FROM public.assistant_permissions WHERE assistant_user_id = OLD.id) THEN
      RAISE EXCEPTION 'Cannot change role: user has active assistant_permissions. Remove permissions first.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_prevent_assistant_role_change
BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION prevent_assistant_role_change_if_active();

-- ================== 7. PATIENT PROFILES & CONSENT ==================
CREATE TABLE patient_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    full_name VARCHAR(100) NOT NULL,
    mobile VARCHAR(15) NOT NULL,
    date_of_birth DATE NULL,
    age_at_registration INT NULL CHECK (age_at_registration BETWEEN 0 AND 150),
    gender gender_type NOT NULL,
    blood_group VARCHAR(5) NULL,
    address TEXT NULL,
    is_walk_in BOOLEAN NOT NULL DEFAULT false,
    created_at_chamber_id UUID NULL REFERENCES chambers(id) ON DELETE SET NULL,
    created_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_patient_profiles_updated_at BEFORE UPDATE ON patient_profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Self-service Patient Profile creation/update
CREATE OR REPLACE FUNCTION create_patient_profile(
    p_full_name VARCHAR(100),
    p_mobile VARCHAR(15),
    p_date_of_birth DATE,
    p_gender VARCHAR(10),
    p_blood_group VARCHAR(5) DEFAULT NULL,
    p_address TEXT DEFAULT NULL
) RETURNS UUID SECURITY DEFINER AS $$
DECLARE
  v_user_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
  v_patient_id UUID;
BEGIN
  IF v_role <> 'patient' OR v_user_id IS NULL THEN
    RAISE EXCEPTION 'Only patient users can create their patient profile';
  END IF;

  IF EXISTS (SELECT 1 FROM public.patient_profiles WHERE user_id = v_user_id) THEN
    RAISE EXCEPTION 'Profile already exists for this patient user';
  END IF;

  INSERT INTO public.patient_profiles (user_id, full_name, mobile, date_of_birth, gender, blood_group, address, is_walk_in, created_by_user_id)
  VALUES (v_user_id, p_full_name, p_mobile, p_date_of_birth, p_gender::gender_type, p_blood_group, p_address, false, v_user_id)
  RETURNING id INTO v_patient_id;

  RETURN v_patient_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- HARDENED PATIENT PROFILE UPDATE (PREVENTS IDOR)
CREATE OR REPLACE FUNCTION update_patient_profile(
    p_patient_id UUID,
    p_full_name VARCHAR(100),
    p_date_of_birth DATE,
    p_gender VARCHAR(10),
    p_blood_group VARCHAR(5),
    p_address TEXT
) RETURNS VOID SECURITY DEFINER AS $$
DECLARE
  v_user_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_doc_id UUID := NULLIF(current_setting('app.current_doctor_id', true), '')::uuid;
  v_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
BEGIN
  IF v_role = 'patient' THEN
    UPDATE public.patient_profiles 
    SET full_name = p_full_name, date_of_birth = p_date_of_birth, gender = p_gender::gender_type, blood_group = p_blood_group, address = p_address, updated_at = NOW()
    WHERE id = p_patient_id AND (
      user_id = v_user_id OR 
      EXISTS (SELECT 1 FROM public.patient_dependents WHERE dependent_patient_profile_id = p_patient_id AND primary_user_id = v_user_id)
    );

  ELSIF v_role = 'doctor' THEN
    -- Doctor can ONLY update patients who have appointments with this doctor OR walk-ins created by this doctor / in doctor's chamber
    IF NOT EXISTS (
      SELECT 1 FROM public.appointments a WHERE a.patient_id = p_patient_id AND a.doctor_id = v_doc_id
      UNION
      SELECT 1 FROM public.patient_profiles pp WHERE pp.id = p_patient_id AND pp.is_walk_in = true AND (
        pp.created_by_user_id = v_user_id OR
        EXISTS (SELECT 1 FROM public.chambers c WHERE c.id = pp.created_at_chamber_id AND c.doctor_id = v_doc_id)
      )
    ) THEN
      RAISE EXCEPTION 'Unauthorized doctor for this patient';
    END IF;

    UPDATE public.patient_profiles 
    SET full_name = p_full_name, date_of_birth = p_date_of_birth, gender = p_gender::gender_type, blood_group = p_blood_group, address = p_address, updated_at = NOW()
    WHERE id = p_patient_id;

  ELSIF v_role = 'assistant' THEN
    -- Assistant can ONLY update patients with appointments in their authorized chamber OR walk-ins created in their chamber
    IF NOT EXISTS (
      SELECT 1 FROM public.appointments a 
      JOIN public.assistant_permissions ap ON ap.chamber_id = a.chamber_id AND ap.doctor_id = a.doctor_id
      WHERE a.patient_id = p_patient_id AND ap.assistant_user_id = v_user_id AND ap.can_manage_appointments = true
      UNION
      SELECT 1 FROM public.patient_profiles pp
      JOIN public.assistant_permissions ap ON ap.chamber_id = pp.created_at_chamber_id
      WHERE pp.id = p_patient_id AND pp.is_walk_in = true AND ap.assistant_user_id = v_user_id AND ap.can_manage_appointments = true
    ) THEN
      RAISE EXCEPTION 'Unauthorized assistant for this patient';
    END IF;

    UPDATE public.patient_profiles 
    SET full_name = p_full_name, date_of_birth = p_date_of_birth, gender = p_gender::gender_type, blood_group = p_blood_group, address = p_address, updated_at = NOW()
    WHERE id = p_patient_id;

  ELSE
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT FOUND THEN RAISE EXCEPTION 'Patient profile not found or unauthorized'; END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Patient Consent Authorization Tables
CREATE TABLE patient_consent_grants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
    otp_code_hash VARCHAR(255) NOT NULL,
    attempt_count INT NOT NULL DEFAULT 0,
    status consent_status_type NOT NULL DEFAULT 'pending',
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    granted_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE patient_consent_authorization_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
    session_token_hash VARCHAR(255) NOT NULL UNIQUE,
    is_revoked BOOLEAN NOT NULL DEFAULT false,
    revoked_at TIMESTAMP WITH TIME ZONE NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Consent Functions (Hardened Caller Authorization, OTP Brute-Force Lockout & Revocation Engine)
CREATE OR REPLACE FUNCTION request_patient_consent(
    p_patient_id UUID,
    p_doctor_id UUID,
    p_otp_code_hash VARCHAR(255)
) RETURNS UUID SECURITY DEFINER AS $$
DECLARE
  v_user_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_doc_id UUID := NULLIF(current_setting('app.current_doctor_id', true), '')::uuid;
  v_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
  v_grant_id UUID;
BEGIN
  IF v_role = 'doctor' THEN
    IF p_doctor_id <> v_doc_id THEN RAISE EXCEPTION 'Unauthorized doctor'; END IF;
  ELSIF v_role = 'assistant' THEN
    IF NOT EXISTS (SELECT 1 FROM public.assistant_permissions WHERE assistant_user_id = v_user_id AND doctor_id = p_doctor_id AND can_manage_appointments = true) THEN
      RAISE EXCEPTION 'Unauthorized assistant';
    END IF;
  ELSIF v_role = 'patient' THEN
    IF NOT EXISTS (SELECT 1 FROM public.patient_profiles WHERE id = p_patient_id AND (user_id = v_user_id OR EXISTS(SELECT 1 FROM public.patient_dependents WHERE dependent_patient_profile_id = p_patient_id AND primary_user_id = v_user_id))) THEN
      RAISE EXCEPTION 'Unauthorized patient';
    END IF;
  ELSE
    RAISE EXCEPTION 'Unauthorized role';
  END IF;

  INSERT INTO public.patient_consent_grants (patient_id, doctor_id, otp_code_hash, status, expires_at)
  VALUES (p_patient_id, p_doctor_id, p_otp_code_hash, 'pending', NOW() + INTERVAL '15 minutes')
  RETURNING id INTO v_grant_id;

  RETURN v_grant_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION verify_patient_consent_otp(
    p_grant_id UUID,
    p_otp_code_hash VARCHAR(255),
    p_session_token_hash VARCHAR(255)
) RETURNS UUID SECURITY DEFINER AS $$
DECLARE
  v_grant RECORD;
  v_session_id UUID;
  v_doc_id UUID := NULLIF(current_setting('app.current_doctor_id', true), '')::uuid;
  v_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
BEGIN
  SELECT * INTO v_grant FROM public.patient_consent_grants WHERE id = p_grant_id AND status = 'pending';

  IF v_grant.id IS NULL OR v_grant.expires_at < NOW() THEN
    RAISE EXCEPTION 'Consent grant request expired or invalid';
  END IF;

  -- Validate caller doctor context
  IF v_role = 'doctor' AND v_grant.doctor_id <> v_doc_id THEN
    RAISE EXCEPTION 'Unauthorized: Doctor context does not match grant request';
  END IF;

  -- OTP Brute-Force Protection: Lockout after 5 failed attempts
  IF v_grant.attempt_count >= 5 THEN
    UPDATE public.patient_consent_grants SET status = 'expired' WHERE id = p_grant_id;
    RAISE EXCEPTION 'Too many failed attempts. Consent grant revoked.';
  END IF;

  IF v_grant.otp_code_hash <> p_otp_code_hash THEN
    UPDATE public.patient_consent_grants SET attempt_count = attempt_count + 1 WHERE id = p_grant_id;
    RAISE EXCEPTION 'Invalid OTP code';
  END IF;

  UPDATE public.patient_consent_grants 
  SET status = 'granted', granted_at = NOW() 
  WHERE id = p_grant_id;

  -- Create 15-minute authorization session
  INSERT INTO public.patient_consent_authorization_sessions (patient_id, doctor_id, session_token_hash, expires_at)
  VALUES (v_grant.patient_id, v_grant.doctor_id, p_session_token_hash, NOW() + INTERVAL '15 minutes')
  RETURNING id INTO v_session_id;

  RETURN v_session_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION revoke_patient_consent(
    p_patient_id UUID,
    p_doctor_id UUID
) RETURNS VOID SECURITY DEFINER AS $$
DECLARE
  v_user_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
BEGIN
  IF v_role = 'patient' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.patient_profiles 
      WHERE id = p_patient_id 
        AND (user_id = v_user_id OR EXISTS (SELECT 1 FROM public.patient_dependents WHERE dependent_patient_profile_id = p_patient_id AND primary_user_id = v_user_id))
    ) THEN
      RAISE EXCEPTION 'Unauthorized: Cannot revoke consent for another patient profile';
    END IF;
  ELSIF v_role <> 'admin' THEN
    RAISE EXCEPTION 'Unauthorized role to revoke consent';
  END IF;

  -- Revoke pending/granted consent requests
  UPDATE public.patient_consent_grants
  SET status = 'revoked'
  WHERE patient_id = p_patient_id AND doctor_id = p_doctor_id AND status IN ('pending', 'granted');

  -- Terminate all active consent sessions immediately
  UPDATE public.patient_consent_authorization_sessions
  SET is_revoked = true, revoked_at = NOW()
  WHERE patient_id = p_patient_id AND doctor_id = p_doctor_id AND is_revoked = false;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION check_active_patient_consent(
    p_patient_id UUID,
    p_doctor_id UUID
) RETURNS BOOLEAN SECURITY DEFINER AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.patient_consent_authorization_sessions
    WHERE patient_id = p_patient_id 
      AND doctor_id = p_doctor_id 
      AND expires_at > NOW() 
      AND is_revoked = false
  );
END;
$$ LANGUAGE plpgsql STABLE SET search_path = public;

-- PRIVACY-GATED GLOBAL PATIENT SEARCH (MASKS UNLINKED PATIENTS FULLY INCLUDING MOBILE)
CREATE OR REPLACE FUNCTION search_global_patients(p_mobile VARCHAR)
RETURNS TABLE (
    id UUID, 
    full_name VARCHAR, 
    mobile VARCHAR, 
    date_of_birth DATE, 
    gender VARCHAR, 
    is_existing_patient BOOLEAN,
    consent_active BOOLEAN
) SECURITY DEFINER AS $$
DECLARE
  v_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
  v_user_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_doc_id UUID := NULLIF(current_setting('app.current_doctor_id', true), '')::uuid;
BEGIN
  IF v_role = 'assistant' THEN
    IF NOT EXISTS (
        SELECT 1 FROM public.assistant_permissions 
        WHERE assistant_user_id = v_user_id 
          AND doctor_id = v_doc_id 
          AND can_manage_appointments = true
    ) THEN
      RAISE EXCEPTION 'Unauthorized assistant';
    END IF;
  ELSIF v_role <> 'doctor' THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY 
  SELECT p.id, 
         CASE 
           WHEN EXISTS (SELECT 1 FROM public.appointments a WHERE a.patient_id = p.id AND a.doctor_id = v_doc_id)
             OR public.check_active_patient_consent(p.id, v_doc_id)
           THEN p.full_name
           ELSE (SUBSTRING(p.full_name FROM 1 FOR 1) || '*** ' || COALESCE(SUBSTRING(p.full_name FROM POSITION(' ' IN p.full_name)+1 FOR 1) || '***', ''))::VARCHAR
         END AS full_name,
         CASE 
           WHEN EXISTS (SELECT 1 FROM public.appointments a WHERE a.patient_id = p.id AND a.doctor_id = v_doc_id)
             OR public.check_active_patient_consent(p.id, v_doc_id)
           THEN p.mobile
           ELSE (SUBSTRING(p.mobile FROM 1 FOR 5) || '****' || SUBSTRING(p.mobile FROM GREATEST(LENGTH(p.mobile)-1, 1) FOR 2))::VARCHAR
         END AS mobile, 
         CASE 
           WHEN EXISTS (SELECT 1 FROM public.appointments a WHERE a.patient_id = p.id AND a.doctor_id = v_doc_id)
             OR public.check_active_patient_consent(p.id, v_doc_id)
           THEN p.date_of_birth
           ELSE NULL::DATE
         END AS date_of_birth,
         CASE 
           WHEN EXISTS (SELECT 1 FROM public.appointments a WHERE a.patient_id = p.id AND a.doctor_id = v_doc_id)
             OR public.check_active_patient_consent(p.id, v_doc_id)
           THEN p.gender::VARCHAR
           ELSE 'masked'::VARCHAR
         END AS gender,
         EXISTS (SELECT 1 FROM public.appointments a WHERE a.patient_id = p.id AND a.doctor_id = v_doc_id) AS is_existing_patient,
         public.check_active_patient_consent(p.id, v_doc_id) AS consent_active
  FROM public.patient_profiles p
  WHERE p.mobile = p_mobile;
END;
$$ LANGUAGE plpgsql STABLE SET search_path = public;

-- ================== 8. PATIENT DEPENDENTS ==================
CREATE TABLE patient_dependents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    primary_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    dependent_patient_profile_id UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE RESTRICT,
    relationship VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_dependent_link UNIQUE (primary_user_id, dependent_patient_profile_id)
);
CREATE TRIGGER trg_patient_dependents_updated_at BEFORE UPDATE ON patient_dependents FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ================== 9. APPOINTMENTS & COUNTERS ==================
CREATE TABLE appointments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id UUID NOT NULL,
    chamber_id UUID NOT NULL,
    patient_id UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE RESTRICT,
    appointment_date DATE NOT NULL,
    status appointment_status NOT NULL DEFAULT 'scheduled',
    serial_number INT NOT NULL CHECK (serial_number > 0),
    booked_by_role user_role NOT NULL,
    cancelled_by_role user_role NULL,
    cancelled_by_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    cancellation_reason TEXT NULL,
    cancelled_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_appointment_chamber FOREIGN KEY (chamber_id, doctor_id) REFERENCES chambers(id, doctor_id) ON DELETE RESTRICT,
    CONSTRAINT uq_appointment_composite UNIQUE (id, doctor_id, chamber_id, patient_id),
    CONSTRAINT uq_appointment_daily_serial UNIQUE (chamber_id, appointment_date, serial_number)
);
CREATE UNIQUE INDEX uq_patient_daily_appointment ON appointments (patient_id, chamber_id, appointment_date) WHERE status = 'scheduled';
CREATE TRIGGER trg_appointments_updated_at BEFORE UPDATE ON appointments FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_appointments_doctor_date_status ON appointments (doctor_id, appointment_date, status);
CREATE INDEX idx_appointments_patient_date ON appointments (patient_id, appointment_date);
CREATE INDEX idx_appointments_chamber_date ON appointments (chamber_id, appointment_date);

CREATE TABLE appointment_counters (
    chamber_id UUID NOT NULL REFERENCES chambers(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    last_serial_number INT NOT NULL DEFAULT 0 CHECK (last_serial_number >= 0),
    PRIMARY KEY (chamber_id, date)
);

CREATE OR REPLACE FUNCTION cancel_appointment(
    p_id UUID, 
    p_reason TEXT
) RETURNS VOID SECURITY DEFINER AS $$
DECLARE
  v_user_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
  v_doc_id UUID := NULLIF(current_setting('app.current_doctor_id', true), '')::uuid;
  v_appt RECORD;
BEGIN
  SELECT * INTO v_appt FROM public.appointments WHERE id = p_id AND status = 'scheduled';
  IF v_appt.id IS NULL THEN
    RAISE EXCEPTION 'Appointment not found or not in scheduled status';
  END IF;

  IF v_role = 'doctor' THEN
    IF v_appt.doctor_id <> v_doc_id THEN RAISE EXCEPTION 'Unauthorized doctor'; END IF;
    UPDATE public.appointments SET status = 'cancelled', cancelled_by_role = 'doctor', cancelled_by_user_id = v_user_id, cancellation_reason = p_reason, cancelled_at = NOW() WHERE id = p_id;

  ELSIF v_role = 'assistant' THEN
    IF NOT public.validate_assistant_chamber_access(v_user_id, v_appt.doctor_id, v_appt.chamber_id, 'appointment') THEN
      RAISE EXCEPTION 'Unauthorized assistant';
    END IF;
    UPDATE public.appointments SET status = 'cancelled', cancelled_by_role = 'assistant', cancelled_by_user_id = v_user_id, cancellation_reason = p_reason, cancelled_at = NOW() WHERE id = p_id;

  ELSIF v_role = 'patient' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.patient_profiles pp WHERE pp.id = v_appt.patient_id AND (
        pp.user_id = v_user_id OR EXISTS(SELECT 1 FROM public.patient_dependents WHERE dependent_patient_profile_id = pp.id AND primary_user_id = v_user_id)
      )
    ) THEN
      RAISE EXCEPTION 'Unauthorized patient';
    END IF;
    UPDATE public.appointments SET status = 'cancelled', cancelled_by_role = 'patient', cancelled_by_user_id = v_user_id, cancellation_reason = p_reason, cancelled_at = NOW() WHERE id = p_id;

  ELSE 
    RAISE EXCEPTION 'Unauthorized role';
  END IF;

  UPDATE public.queue_tokens SET status = 'cancelled' WHERE appointment_id = p_id AND status IN ('waiting', 'in_chamber');
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- HARDENED SECURITY DEFINER BOOKING FUNCTION
CREATE OR REPLACE FUNCTION book_patient_appointment(
    p_patient_id UUID, p_doctor_id UUID, p_chamber_id UUID, p_appointment_date DATE
) RETURNS UUID SECURITY DEFINER AS $$
DECLARE
  v_doc_status verification_status_type;
  v_sub_status subscription_status;
  v_day_of_week INT;
  v_max_patients INT;
  v_serial INT;
  v_appointment_id UUID;
  v_caller_role VARCHAR;
  v_caller_id UUID;
  v_booked_by user_role;
BEGIN
  v_caller_role := NULLIF(current_setting('app.current_user_role', true), '');
  v_caller_id := NULLIF(current_setting('app.current_user_id', true), '')::uuid;

  IF p_appointment_date < (NOW() AT TIME ZONE 'Asia/Dhaka')::DATE THEN
    RAISE EXCEPTION 'Appointment date cannot be in the past';
  END IF;

  IF v_caller_role = 'patient' THEN
    IF NOT EXISTS (SELECT 1 FROM public.patient_profiles WHERE id = p_patient_id AND (user_id = v_caller_id OR EXISTS(SELECT 1 FROM public.patient_dependents WHERE dependent_patient_profile_id = p_patient_id AND primary_user_id = v_caller_id))) THEN
       RAISE EXCEPTION 'Unauthorized to book appointment for this patient.';
    END IF;
    v_booked_by := 'patient';
  ELSIF v_caller_role = 'assistant' THEN
    IF NOT public.validate_assistant_chamber_access(v_caller_id, p_doctor_id, p_chamber_id, 'appointment') THEN
       RAISE EXCEPTION 'Unauthorized assistant for this chamber.';
    END IF;
    v_booked_by := 'assistant';
  ELSIF v_caller_role = 'doctor' THEN
    IF p_doctor_id <> NULLIF(current_setting('app.current_doctor_id', true), '')::uuid THEN
       RAISE EXCEPTION 'Unauthorized doctor ID.';
    END IF;
    v_booked_by := 'doctor';
  ELSE
    RAISE EXCEPTION 'Unauthorized role for booking appointments.';
  END IF;

  SELECT verification_status INTO v_doc_status FROM public.doctor_profiles WHERE id = p_doctor_id AND deleted_at IS NULL;
  IF v_doc_status IS NULL OR v_doc_status <> 'approved' THEN RAISE EXCEPTION 'Doctor is not verified'; END IF;

  SELECT status INTO v_sub_status FROM public.subscriptions WHERE doctor_id = p_doctor_id;
  IF v_sub_status IS NULL OR v_sub_status = 'read_only' THEN RAISE EXCEPTION 'Subscription is inactive (read_only)'; END IF;

  IF EXISTS (SELECT 1 FROM public.doctor_leaves WHERE doctor_id = p_doctor_id AND p_appointment_date BETWEEN start_date AND end_date) THEN
    RAISE EXCEPTION 'Doctor is on leave for this date';
  END IF;

  v_day_of_week := EXTRACT(DOW FROM p_appointment_date);

  SELECT COALESCE(SUM(max_patients), 0) INTO v_max_patients FROM public.doctor_schedules
  WHERE chamber_id = p_chamber_id AND doctor_id = p_doctor_id AND day_of_week = v_day_of_week AND deleted_at IS NULL;

  IF v_max_patients = 0 THEN RAISE EXCEPTION 'No schedule configured for day of week %', v_day_of_week; END IF;

  INSERT INTO public.appointment_counters (chamber_id, date, last_serial_number)
  VALUES (p_chamber_id, p_appointment_date, 1)
  ON CONFLICT (chamber_id, date) DO UPDATE SET last_serial_number = appointment_counters.last_serial_number + 1
  RETURNING last_serial_number INTO v_serial;

  IF v_serial > v_max_patients THEN RAISE EXCEPTION 'Capacity reached for date %', p_appointment_date; END IF;

  INSERT INTO public.appointments (doctor_id, chamber_id, patient_id, appointment_date, status, serial_number, booked_by_role)
  VALUES (p_doctor_id, p_chamber_id, p_patient_id, p_appointment_date, 'scheduled', v_serial, v_booked_by)
  RETURNING id INTO v_appointment_id;

  RETURN v_appointment_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- ================== 10. QUEUE ENGINE & RENORMALIZATION ==================
CREATE TABLE token_counters (
    chamber_id UUID NOT NULL REFERENCES chambers(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    last_token_number INT NOT NULL DEFAULT 0 CHECK (last_token_number >= 0),
    PRIMARY KEY (chamber_id, date)
);

CREATE OR REPLACE FUNCTION create_walkin_patient(
    p_chamber_id UUID,
    p_name VARCHAR(100),
    p_mobile VARCHAR(20),
    p_date_of_birth DATE,
    p_gender VARCHAR(10)
) RETURNS UUID SECURITY DEFINER AS $$
DECLARE
  v_patient_id UUID;
  v_assistant_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_doc_id UUID := NULLIF(current_setting('app.current_doctor_id', true), '')::uuid;
  v_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
BEGIN
  IF v_role = 'assistant' THEN
    IF NOT EXISTS (SELECT 1 FROM public.assistant_permissions WHERE assistant_user_id = v_assistant_id AND chamber_id = p_chamber_id AND can_manage_appointments = true) THEN
      RAISE EXCEPTION 'Not authorized to create walk-in patients for this chamber';
    END IF;
  ELSIF v_role = 'doctor' THEN
    IF NOT EXISTS (SELECT 1 FROM public.chambers WHERE id = p_chamber_id AND doctor_id = v_doc_id) THEN
      RAISE EXCEPTION 'Not authorized for this chamber';
    END IF;
  ELSE
    RAISE EXCEPTION 'Unauthorized role';
  END IF;
  
  INSERT INTO public.patient_profiles (is_walk_in, full_name, mobile, date_of_birth, gender, created_by_user_id, created_at_chamber_id)
  VALUES (true, p_name, p_mobile, p_date_of_birth, p_gender::gender_type, COALESCE(v_assistant_id, v_doc_id), p_chamber_id)
  RETURNING id INTO v_patient_id;
  
  RETURN v_patient_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TABLE queue_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id UUID NOT NULL,
    chamber_id UUID NOT NULL,
    appointment_id UUID NOT NULL UNIQUE,
    patient_id UUID NOT NULL,
    token_number INT NOT NULL CHECK (token_number > 0),
    queue_sequence DOUBLE PRECISION NOT NULL CHECK (
      queue_sequence >= 0 AND
      queue_sequence != 'Infinity'::float8 AND
      queue_sequence != '-Infinity'::float8 AND
      queue_sequence = queue_sequence
    ),
    status queue_status NOT NULL DEFAULT 'waiting',
    date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_queue_appointment FOREIGN KEY (appointment_id, doctor_id, chamber_id, patient_id) REFERENCES appointments(id, doctor_id, chamber_id, patient_id) ON DELETE RESTRICT,
    CONSTRAINT uq_queue_appointment_prisma UNIQUE (appointment_id, doctor_id, chamber_id, patient_id),
    CONSTRAINT uq_queue_token_daily UNIQUE (chamber_id, date, token_number)
);
CREATE TRIGGER trg_queue_tokens_updated_at BEFORE UPDATE ON queue_tokens FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_queue_chamber_date_status ON queue_tokens (chamber_id, date, status, queue_sequence);

CREATE OR REPLACE FUNCTION enforce_queue_state_transition()
RETURNS TRIGGER SECURITY DEFINER AS $$
BEGIN
  IF OLD.status = NEW.status THEN RETURN NEW; END IF;

  IF NOT (
    (OLD.status = 'waiting'    AND NEW.status IN ('in_chamber', 'skipped', 'cancelled')) OR
    (OLD.status = 'in_chamber' AND NEW.status IN ('completed', 'skipped')) OR
    (OLD.status = 'skipped'    AND NEW.status = 'waiting')
  ) THEN
    RAISE EXCEPTION 'Invalid queue status transition: % → %', OLD.status, NEW.status;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION update_queue_status(
    p_id UUID, 
    p_status queue_status
) RETURNS VOID SECURITY DEFINER AS $$
DECLARE
  v_doc_id UUID := NULLIF(current_setting('app.current_doctor_id', true), '')::uuid;
  v_user_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
BEGIN
  IF v_role = 'doctor' THEN
    UPDATE public.queue_tokens SET status = p_status WHERE id = p_id AND doctor_id = v_doc_id;
  ELSIF v_role = 'assistant' THEN
    UPDATE public.queue_tokens q
    SET status = p_status
    FROM public.assistant_permissions ap
    WHERE q.id = p_id 
      AND ap.assistant_user_id = v_user_id 
      AND ap.chamber_id = q.chamber_id 
      AND ap.doctor_id = q.doctor_id
      AND ap.can_manage_queue = true;
  ELSE
    RAISE EXCEPTION 'Unauthorized role';
  END IF;

  IF NOT FOUND THEN RAISE EXCEPTION 'Queue token not found or unauthorized'; END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_queue_state_machine
BEFORE UPDATE ON queue_tokens FOR EACH ROW EXECUTE FUNCTION enforce_queue_state_transition();

CREATE OR REPLACE FUNCTION sync_queue_to_appointment()
RETURNS TRIGGER SECURITY DEFINER AS $$
DECLARE
  v_actor_role user_role;
BEGIN
  IF OLD.status <> NEW.status THEN
    v_actor_role := NULLIF(current_setting('app.current_user_role', true), '')::user_role;

    IF NEW.status = 'completed' THEN
      UPDATE public.appointments SET status = 'completed', updated_at = NOW() WHERE id = NEW.appointment_id;
    ELSIF NEW.status = 'skipped' THEN
      UPDATE public.appointments SET status = 'no_show', updated_at = NOW() WHERE id = NEW.appointment_id;
    ELSIF NEW.status = 'cancelled' THEN
      UPDATE public.appointments
      SET status = 'cancelled',
          cancelled_by_role = v_actor_role,
          cancelled_by_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid,
          cancellation_reason = 'Cancelled via queue token',
          cancelled_at = NOW(),
          updated_at = NOW()
      WHERE id = NEW.appointment_id AND status = 'scheduled';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_sync_queue_to_appointment
AFTER UPDATE ON queue_tokens FOR EACH ROW EXECUTE FUNCTION sync_queue_to_appointment();

-- HARDENED SECURITY DEFINER QUEUE TOKEN GENERATION
CREATE OR REPLACE FUNCTION generate_daily_queue_token(
    p_doctor_id UUID, p_chamber_id UUID, p_appointment_id UUID, p_patient_id UUID
) RETURNS INT SECURITY DEFINER AS $$
DECLARE
  v_date DATE;
  v_token_number INT;
  v_appt_record RECORD;
  v_caller_role VARCHAR;
  v_caller_id UUID;
BEGIN
  v_caller_role := NULLIF(current_setting('app.current_user_role', true), '');
  v_caller_id := NULLIF(current_setting('app.current_user_id', true), '')::uuid;

  IF v_caller_role = 'patient' THEN
     IF NOT EXISTS (SELECT 1 FROM public.patient_profiles WHERE id = p_patient_id AND (user_id = v_caller_id OR EXISTS(SELECT 1 FROM public.patient_dependents WHERE dependent_patient_profile_id = p_patient_id AND primary_user_id = v_caller_id))) THEN
        RAISE EXCEPTION 'Unauthorized to generate queue token';
     END IF;
  ELSIF v_caller_role = 'assistant' THEN
     IF NOT public.validate_assistant_chamber_access(v_caller_id, p_doctor_id, p_chamber_id, 'queue') THEN
        RAISE EXCEPTION 'Unauthorized assistant';
     END IF;
  ELSIF v_caller_role = 'doctor' THEN
     IF p_doctor_id <> NULLIF(current_setting('app.current_doctor_id', true), '')::uuid THEN
        RAISE EXCEPTION 'Unauthorized doctor';
     END IF;
  ELSE
     RAISE EXCEPTION 'Unauthorized role';
  END IF;

  v_date := (NOW() AT TIME ZONE 'Asia/Dhaka')::DATE;

  -- PREVENT COUNTER GAP ON RETRY: Check if token already exists for this appointment
  SELECT token_number INTO v_token_number FROM public.queue_tokens WHERE appointment_id = p_appointment_id;
  IF v_token_number IS NOT NULL THEN
    RETURN v_token_number;
  END IF;

  SELECT * INTO v_appt_record FROM public.appointments
  WHERE id = p_appointment_id AND doctor_id = p_doctor_id AND chamber_id = p_chamber_id AND patient_id = p_patient_id AND status = 'scheduled' AND appointment_date = v_date;

  IF v_appt_record.id IS NULL THEN RAISE EXCEPTION 'Invalid or date-mismatched appointment'; END IF;

  INSERT INTO public.token_counters (chamber_id, date, last_token_number)
  VALUES (p_chamber_id, v_date, 1)
  ON CONFLICT (chamber_id, date) DO UPDATE SET last_token_number = token_counters.last_token_number + 1
  RETURNING last_token_number INTO v_token_number;

  INSERT INTO public.queue_tokens (doctor_id, chamber_id, appointment_id, patient_id, token_number, queue_sequence, status, date)
  VALUES (p_doctor_id, p_chamber_id, p_appointment_id, p_patient_id, v_token_number, v_token_number * 1.0, 'waiting', v_date);

  RETURN v_token_number;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- HARDENED QUEUE REORDERING ENGINE (AUTHORIZATION + ROW LOCKING + COMPLETE ARRAY VALIDATION)
CREATE OR REPLACE FUNCTION reorder_queue_tokens(
    p_chamber_id UUID,
    p_date DATE,
    p_ordered_token_ids UUID[]
) RETURNS VOID SECURITY DEFINER AS $$
DECLARE
  v_user_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_doc_id UUID := NULLIF(current_setting('app.current_doctor_id', true), '')::uuid;
  v_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
  v_i INT;
  v_len INT := array_length(p_ordered_token_ids, 1);
  v_actual_count INT;
BEGIN
  IF v_len IS NULL OR v_len = 0 THEN RETURN; END IF;

  -- Caller Authorization
  IF v_role = 'doctor' THEN
    IF NOT EXISTS (SELECT 1 FROM public.chambers WHERE id = p_chamber_id AND doctor_id = v_doc_id) THEN
      RAISE EXCEPTION 'Unauthorized doctor for this chamber';
    END IF;
  ELSIF v_role = 'assistant' THEN
    IF NOT public.validate_assistant_chamber_access(v_user_id, v_doc_id, p_chamber_id, 'queue') THEN
      RAISE EXCEPTION 'Unauthorized assistant for queue reorder';
    END IF;
  ELSE
    RAISE EXCEPTION 'Unauthorized role';
  END IF;

  -- Validate array elements belong strictly to chamber and date
  SELECT COUNT(*) INTO v_actual_count FROM public.queue_tokens 
  WHERE id = ANY(p_ordered_token_ids) AND chamber_id = p_chamber_id AND date = p_date;

  IF v_actual_count <> v_len THEN
    RAISE EXCEPTION 'Invalid token IDs supplied: some tokens do not belong to chamber % on date %', p_chamber_id, p_date;
  END IF;

  -- Transactional Row Locking
  PERFORM 1 FROM public.queue_tokens WHERE chamber_id = p_chamber_id AND date = p_date FOR UPDATE;

  -- Sequential reorder
  FOR v_i IN 1..v_len LOOP
    UPDATE public.queue_tokens 
    SET queue_sequence = v_i * 1.0, updated_at = NOW() 
    WHERE id = p_ordered_token_ids[v_i] AND chamber_id = p_chamber_id AND date = p_date;
  END LOOP;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION renormalize_queue_sequence(
    p_chamber_id UUID,
    p_date DATE
) RETURNS VOID SECURITY DEFINER AS $$
DECLARE
  v_user_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_doc_id UUID := NULLIF(current_setting('app.current_doctor_id', true), '')::uuid;
  v_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
BEGIN
  IF v_role = 'doctor' THEN
    IF NOT EXISTS (SELECT 1 FROM public.chambers WHERE id = p_chamber_id AND doctor_id = v_doc_id) THEN
      RAISE EXCEPTION 'Unauthorized doctor for this chamber';
    END IF;
  ELSIF v_role = 'assistant' THEN
    IF NOT public.validate_assistant_chamber_access(v_user_id, v_doc_id, p_chamber_id, 'queue') THEN
      RAISE EXCEPTION 'Unauthorized assistant for queue renormalize';
    END IF;
  ELSE
    RAISE EXCEPTION 'Unauthorized role';
  END IF;

  PERFORM 1 FROM public.queue_tokens WHERE chamber_id = p_chamber_id AND date = p_date FOR UPDATE;

  WITH ranked AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY queue_sequence ASC, created_at ASC) as new_seq
    FROM public.queue_tokens
    WHERE chamber_id = p_chamber_id AND date = p_date
  )
  UPDATE public.queue_tokens q
  SET queue_sequence = r.new_seq * 1.0, updated_at = NOW()
  FROM ranked r WHERE q.id = r.id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- ================== 11. PRESCRIPTIONS ==================
CREATE TABLE prescriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    prescription_schema_version INT NOT NULL DEFAULT 1,
    doctor_id UUID NOT NULL,
    chamber_id UUID NOT NULL,
    appointment_id UUID NOT NULL UNIQUE,
    patient_id UUID NOT NULL,
    symptoms JSONB NOT NULL DEFAULT '[]'::jsonb,
    diagnosis JSONB NOT NULL DEFAULT '[]'::jsonb,
    medicines JSONB NOT NULL DEFAULT '[]'::jsonb,
    investigations JSONB NOT NULL DEFAULT '[]'::jsonb,
    advice JSONB NOT NULL DEFAULT '[]'::jsonb,
    follow_up_date DATE NULL,
    status prescription_status NOT NULL DEFAULT 'draft',
    pdf_r2_key VARCHAR(255) NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_prescription_appointment FOREIGN KEY (appointment_id, doctor_id, chamber_id, patient_id) REFERENCES appointments(id, doctor_id, chamber_id, patient_id) ON DELETE RESTRICT,
    CONSTRAINT uq_prescription_appointment_prisma UNIQUE (appointment_id, doctor_id, chamber_id, patient_id)
);
CREATE TRIGGER trg_prescriptions_updated_at BEFORE UPDATE ON prescriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_prescriptions_doctor_patient ON prescriptions (doctor_id, patient_id, created_at DESC);
CREATE INDEX idx_prescriptions_patient ON prescriptions (patient_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_completed_prescription_update()
RETURNS TRIGGER SECURITY DEFINER AS $$
BEGIN
  IF OLD.status = 'completed' THEN
    IF (OLD.pdf_r2_key IS NULL AND NEW.pdf_r2_key IS NOT NULL) THEN
      IF NEW.symptoms                    IS DISTINCT FROM OLD.symptoms OR
         NEW.diagnosis                   IS DISTINCT FROM OLD.diagnosis OR
         NEW.medicines                   IS DISTINCT FROM OLD.medicines OR
         NEW.investigations              IS DISTINCT FROM OLD.investigations OR
         NEW.advice                      IS DISTINCT FROM OLD.advice OR
         NEW.follow_up_date              IS DISTINCT FROM OLD.follow_up_date OR
         NEW.appointment_id              IS DISTINCT FROM OLD.appointment_id OR
         NEW.doctor_id                   IS DISTINCT FROM OLD.doctor_id OR
         NEW.chamber_id                  IS DISTINCT FROM OLD.chamber_id OR
         NEW.patient_id                  IS DISTINCT FROM OLD.patient_id OR
         NEW.prescription_schema_version IS DISTINCT FROM OLD.prescription_schema_version OR
         NEW.status                      IS DISTINCT FROM OLD.status THEN
        RAISE EXCEPTION 'Completed prescription: only pdf_r2_key (first-time set) may be updated.';
      END IF;
    ELSE
      RAISE EXCEPTION 'Completed prescription is fully immutable and cannot be updated.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_prevent_completed_prescription_update
BEFORE UPDATE ON prescriptions FOR EACH ROW EXECUTE FUNCTION prevent_completed_prescription_update();

CREATE TABLE appointment_reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    appointment_id UUID NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
    rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    feedback TEXT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION validate_appointment_review()
RETURNS TRIGGER SECURITY DEFINER AS $$
DECLARE
  v_doc UUID;
  v_pat UUID;
BEGIN
  SELECT doctor_id, patient_id INTO v_doc, v_pat FROM public.appointments WHERE id = NEW.appointment_id AND status = 'completed';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Review can only be submitted for completed appointments';
  END IF;
  
  IF v_doc <> NEW.doctor_id OR v_pat <> NEW.patient_id THEN
    RAISE EXCEPTION 'Review identities do not match appointment identities';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_validate_appointment_review
BEFORE INSERT ON appointment_reviews FOR EACH ROW EXECUTE FUNCTION validate_appointment_review();

-- Public Aggregated Rating View & RPC Function (Preserves Privacy of Text Reviews while Exposing Ratings)
CREATE OR REPLACE VIEW vw_public_doctor_ratings AS
SELECT 
    doctor_id,
    COUNT(id) AS total_reviews,
    ROUND(AVG(rating), 1) AS average_rating,
    COUNT(CASE WHEN rating = 5 THEN 1 END) AS count_5_star,
    COUNT(CASE WHEN rating = 4 THEN 1 END) AS count_4_star,
    COUNT(CASE WHEN rating = 3 THEN 1 END) AS count_3_star,
    COUNT(CASE WHEN rating = 2 THEN 1 END) AS count_2_star,
    COUNT(CASE WHEN rating = 1 THEN 1 END) AS count_1_star
FROM public.appointment_reviews
GROUP BY doctor_id;

CREATE OR REPLACE FUNCTION get_public_doctor_ratings(p_doctor_id UUID)
RETURNS TABLE (
    doctor_id UUID,
    total_reviews BIGINT,
    average_rating NUMERIC(3, 1),
    count_5_star BIGINT,
    count_4_star BIGINT,
    count_3_star BIGINT,
    count_2_star BIGINT,
    count_1_star BIGINT
) SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  SELECT 
    r.doctor_id,
    r.total_reviews,
    r.average_rating,
    r.count_5_star,
    r.count_4_star,
    r.count_3_star,
    r.count_2_star,
    r.count_1_star
  FROM public.vw_public_doctor_ratings r
  WHERE r.doctor_id = p_doctor_id;
END;
$$ LANGUAGE plpgsql STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION create_prescription(p_appointment_id UUID) RETURNS UUID SECURITY DEFINER AS $$
DECLARE
  v_presc_id UUID;
  v_doc_id UUID := NULLIF(current_setting('app.current_doctor_id', true), '')::uuid;
BEGIN
  IF NULLIF(current_setting('app.current_user_role', true), '') <> 'doctor' THEN
    RAISE EXCEPTION 'Only doctors can create prescriptions';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.appointments WHERE id = p_appointment_id AND doctor_id = v_doc_id AND status IN ('scheduled', 'completed')) THEN
    RAISE EXCEPTION 'Unauthorized or invalid appointment status';
  END IF;

  IF EXISTS (SELECT 1 FROM public.prescriptions WHERE appointment_id = p_appointment_id) THEN
    SELECT id INTO v_presc_id FROM public.prescriptions WHERE appointment_id = p_appointment_id;
    RETURN v_presc_id;
  END IF;

  INSERT INTO public.prescriptions (appointment_id, doctor_id, patient_id, chamber_id)
  SELECT id, doctor_id, patient_id, chamber_id FROM public.appointments WHERE id = p_appointment_id
  RETURNING id INTO v_presc_id;
  RETURN v_presc_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION update_draft_prescription(
    p_id UUID, 
    p_symptoms JSONB,
    p_diagnosis JSONB,
    p_medicines JSONB,
    p_investigations JSONB,
    p_advice JSONB,
    p_follow_up_date DATE
) RETURNS VOID SECURITY DEFINER AS $$
BEGIN
  IF NULLIF(current_setting('app.current_user_role', true), '') <> 'doctor' THEN
    RAISE EXCEPTION 'Only doctors can update prescriptions';
  END IF;

  UPDATE public.prescriptions 
  SET symptoms = p_symptoms, 
      diagnosis = p_diagnosis,
      medicines = p_medicines,
      investigations = p_investigations,
      advice = p_advice,
      follow_up_date = p_follow_up_date,
      updated_at = NOW() 
  WHERE id = p_id AND doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid AND status = 'draft';
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION complete_prescription(p_id UUID) RETURNS VOID SECURITY DEFINER AS $$
BEGIN
  IF NULLIF(current_setting('app.current_user_role', true), '') <> 'doctor' THEN
    RAISE EXCEPTION 'Only doctors can complete prescriptions';
  END IF;

  UPDATE public.prescriptions SET status = 'completed', updated_at = NOW() 
  WHERE id = p_id AND doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid AND status = 'draft';
END;
$$ LANGUAGE plpgsql SET search_path = public;


-- ================== 12. MASTER DATA TABLES ==================
CREATE TABLE prescription_favorites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id UUID NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
    item_type favorite_item_type NOT NULL,
    content JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE drug_database (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    brand_name VARCHAR(150) NOT NULL,
    generic_name VARCHAR(150) NOT NULL,
    form VARCHAR(50) NOT NULL,
    strength VARCHAR(50) NOT NULL,
    manufacturer VARCHAR(150) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    CONSTRAINT uq_drug_brand_strength UNIQUE (brand_name, strength, form)
);

CREATE TABLE diagnoses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    icd10_code VARCHAR(20) UNIQUE,
    name VARCHAR(200) NOT NULL UNIQUE
);

CREATE TABLE investigations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL UNIQUE
);

CREATE TABLE symptoms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL UNIQUE
);

CREATE INDEX idx_diagnoses_name_trgm ON diagnoses USING gin (name gin_trgm_ops);
CREATE INDEX idx_symptoms_name_trgm ON symptoms USING gin (name gin_trgm_ops);
CREATE INDEX idx_drug_brand_trgm ON drug_database USING gin (brand_name gin_trgm_ops);
CREATE INDEX idx_drug_generic_trgm ON drug_database USING gin (generic_name gin_trgm_ops);
CREATE INDEX idx_investigations_name_trgm ON investigations USING gin (name gin_trgm_ops);

-- ================== 13. SUBSCRIPTIONS & PLATFORM BILLING ==================
CREATE TABLE subscription_plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    monthly_price NUMERIC(10, 2) NOT NULL CHECK (monthly_price > 0),
    max_chambers INT NOT NULL CHECK (max_chambers > 0),
    max_assistants INT NOT NULL CHECK (max_assistants >= 0)
);

CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id UUID NOT NULL UNIQUE REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    plan_id UUID NOT NULL REFERENCES subscription_plans(id) ON DELETE RESTRICT,
    status subscription_status NOT NULL DEFAULT 'read_only',
    current_period_start TIMESTAMP WITH TIME ZONE NOT NULL,
    current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    cancelled_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_sub_period CHECK (current_period_end > current_period_start),
    CONSTRAINT uq_subscriptions_doc UNIQUE (id, doctor_id)
);
CREATE TRIGGER trg_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE subscription_payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    subscription_id UUID NOT NULL,
    doctor_id UUID NOT NULL,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
    expected_amount NUMERIC(10, 2) NOT NULL,
    payment_method payment_method_type NOT NULL,
    transaction_id VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
    payment_period_start DATE NOT NULL,
    payment_period_end DATE NOT NULL,
    CONSTRAINT chk_payment_period CHECK (payment_period_end > payment_period_start),
    verified_by_admin_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    verified_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_sub_pay_subscription FOREIGN KEY (subscription_id, doctor_id) REFERENCES subscriptions(id, doctor_id) ON DELETE RESTRICT,
    CONSTRAINT uq_subscription_period UNIQUE (subscription_id, payment_period_start)
);

CREATE UNIQUE INDEX uq_subscription_payment_trx_normalized
ON subscription_payments (payment_method, UPPER(BTRIM(transaction_id)));

CREATE INDEX idx_sub_payments_sub ON subscription_payments (subscription_id, created_at DESC);

CREATE OR REPLACE FUNCTION validate_payment_verification()
RETURNS TRIGGER SECURITY DEFINER AS $$
BEGIN
  IF NEW.status = 'verified' THEN
    IF NEW.verified_by_admin_id IS NULL OR NEW.verified_at IS NULL THEN
      RAISE EXCEPTION 'A verified payment must have verified_by_admin_id and verified_at set';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = NEW.verified_by_admin_id AND role = 'admin') THEN
      RAISE EXCEPTION 'verified_by_admin_id must reference an admin user';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_validate_payment_verification
BEFORE INSERT OR UPDATE ON subscription_payments
FOR EACH ROW EXECUTE FUNCTION validate_payment_verification();

CREATE OR REPLACE FUNCTION activate_subscription_on_payment()
RETURNS TRIGGER SECURITY DEFINER AS $$
BEGIN
  IF (TG_OP = 'UPDATE' AND OLD.status <> 'verified' AND NEW.status = 'verified') OR
     (TG_OP = 'INSERT' AND NEW.status = 'verified') THEN

    IF NEW.payment_period_end <= NEW.payment_period_start THEN
      RAISE EXCEPTION 'Invalid payment period';
    END IF;
    
    IF NEW.amount <> NEW.expected_amount THEN
      RAISE EXCEPTION 'Payment amount (%) must exactly match expected amount (%)', NEW.amount, NEW.expected_amount;
    END IF;

    UPDATE public.subscriptions
    SET status = 'active',
        current_period_start = NEW.payment_period_start,
        current_period_end   = NEW.payment_period_end,
        updated_at = NOW()
    WHERE id = NEW.subscription_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION enforce_payment_state_transition() RETURNS TRIGGER SECURITY DEFINER AS $$
BEGIN
  IF OLD.status = 'pending' AND NEW.status NOT IN ('verified', 'rejected') THEN
    RAISE EXCEPTION 'Pending payment can only transition to verified or rejected';
  ELSIF OLD.status IN ('verified', 'rejected') AND OLD.status <> NEW.status THEN
    RAISE EXCEPTION 'Cannot transition from a terminal state (%)', OLD.status;
  END IF;

  IF OLD.status IN ('verified', 'rejected') THEN
    IF NEW.amount IS DISTINCT FROM OLD.amount OR
       NEW.expected_amount IS DISTINCT FROM OLD.expected_amount OR
       NEW.transaction_id IS DISTINCT FROM OLD.transaction_id OR
       NEW.payment_method IS DISTINCT FROM OLD.payment_method OR
       NEW.payment_period_start IS DISTINCT FROM OLD.payment_period_start OR
       NEW.payment_period_end IS DISTINCT FROM OLD.payment_period_end OR
       NEW.doctor_id IS DISTINCT FROM OLD.doctor_id OR
       NEW.subscription_id IS DISTINCT FROM OLD.subscription_id OR
       NEW.verified_by_admin_id IS DISTINCT FROM OLD.verified_by_admin_id OR
       NEW.verified_at IS DISTINCT FROM OLD.verified_at OR
       NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Terminal payment (%) is immutable — financial fields cannot be modified', OLD.status;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_payment_state_transition
BEFORE UPDATE ON public.subscription_payments FOR EACH ROW EXECUTE FUNCTION enforce_payment_state_transition();

CREATE OR REPLACE FUNCTION snapshot_payment_expected_amount()
RETURNS TRIGGER SECURITY DEFINER AS $$
DECLARE
  v_plan_price NUMERIC(10, 2);
BEGIN
  SELECT sp.monthly_price INTO v_plan_price
  FROM public.subscriptions s
  JOIN public.subscription_plans sp ON sp.id = s.plan_id
  WHERE s.id = NEW.subscription_id;

  IF v_plan_price IS NULL THEN
    RAISE EXCEPTION 'Subscription or plan not found for payment snapshot';
  END IF;

  NEW.expected_amount := v_plan_price;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_snapshot_payment_amount
BEFORE INSERT ON public.subscription_payments FOR EACH ROW EXECUTE FUNCTION snapshot_payment_expected_amount();

CREATE TRIGGER trg_activate_subscription_on_payment
AFTER INSERT OR UPDATE ON public.subscription_payments FOR EACH ROW EXECUTE FUNCTION activate_subscription_on_payment();

CREATE OR REPLACE FUNCTION process_subscription_expiry()
RETURNS VOID SECURITY DEFINER AS $$
BEGIN
  UPDATE public.subscriptions
  SET status = 'read_only', updated_at = NOW()
  WHERE status = 'active'
    AND current_period_end < NOW();
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- ================== 13.1 PATIENT CONSULTATION BILLING LEDGER ==================
CREATE TABLE consultation_billings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id UUID NOT NULL REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    chamber_id UUID NOT NULL REFERENCES chambers(id) ON DELETE RESTRICT,
    appointment_id UUID NOT NULL UNIQUE,
    patient_id UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE RESTRICT,
    consultation_fee NUMERIC(10, 2) NOT NULL CHECK (consultation_fee >= 0.0),
    discount NUMERIC(10, 2) NOT NULL DEFAULT 0.0 CHECK (discount >= 0.0),
    net_amount NUMERIC(10, 2) NOT NULL CHECK (net_amount >= 0.0),
    payment_method payment_method_type NOT NULL DEFAULT 'cash',
    payment_status VARCHAR(20) NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'refunded', 'voided')),
    collected_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    collected_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    voided_at TIMESTAMP WITH TIME ZONE NULL,
    voided_by_user_id UUID NULL REFERENCES users(id) ON DELETE RESTRICT,
    refund_reason TEXT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    -- Composite FK guarantees doctor, chamber, patient match appointment
    CONSTRAINT fk_billing_appointment FOREIGN KEY (appointment_id, doctor_id, chamber_id, patient_id) REFERENCES appointments(id, doctor_id, chamber_id, patient_id) ON DELETE RESTRICT,
    CONSTRAINT uq_billing_appointment_prisma UNIQUE (appointment_id, doctor_id, chamber_id, patient_id)
);

CREATE OR REPLACE FUNCTION collect_patient_consultation_fee(
    p_appointment_id UUID,
    p_payment_method payment_method_type,
    p_discount NUMERIC(10, 2) DEFAULT 0.0
) RETURNS UUID SECURITY DEFINER AS $$
DECLARE
  v_appt RECORD;
  v_fee NUMERIC(10, 2);
  v_net NUMERIC(10, 2);
  v_billing_id UUID;
  v_caller_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_caller_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
BEGIN
  SELECT * INTO v_appt FROM public.appointments WHERE id = p_appointment_id;
  IF v_appt.id IS NULL THEN RAISE EXCEPTION 'Appointment not found'; END IF;

  -- Validate Appointment Status: Fee can only be collected for scheduled/in-consultation or completed appointments
  IF v_appt.status NOT IN ('scheduled', 'completed') THEN
    RAISE EXCEPTION 'Cannot collect fee for appointment with status: %', v_appt.status;
  END IF;

  IF v_caller_role = 'assistant' THEN
    IF NOT public.validate_assistant_chamber_access(v_caller_id, v_appt.doctor_id, v_appt.chamber_id, 'billing') THEN
      RAISE EXCEPTION 'Unauthorized assistant for billing';
    END IF;
  ELSIF v_caller_role = 'doctor' THEN
    IF v_appt.doctor_id <> NULLIF(current_setting('app.current_doctor_id', true), '')::uuid THEN
      RAISE EXCEPTION 'Unauthorized doctor';
    END IF;
  ELSE
    RAISE EXCEPTION 'Unauthorized role';
  END IF;

  SELECT consultation_fee INTO v_fee FROM public.chambers WHERE id = v_appt.chamber_id;
  v_net := v_fee - COALESCE(p_discount, 0.0);
  IF v_net < 0 THEN RAISE EXCEPTION 'Discount cannot exceed consultation fee'; END IF;

  INSERT INTO public.consultation_billings (doctor_id, chamber_id, appointment_id, patient_id, consultation_fee, discount, net_amount, payment_method, payment_status, collected_by_user_id)
  VALUES (v_appt.doctor_id, v_appt.chamber_id, v_appt.id, v_appt.patient_id, v_fee, COALESCE(p_discount, 0.0), v_net, p_payment_method, 'paid', v_caller_id)
  RETURNING id INTO v_billing_id;

  RETURN v_billing_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION void_consultation_billing(
    p_billing_id UUID,
    p_reason TEXT
) RETURNS VOID SECURITY DEFINER AS $$
DECLARE
  v_billing RECORD;
  v_caller_id UUID := NULLIF(current_setting('app.current_user_id', true), '')::uuid;
  v_caller_role VARCHAR := NULLIF(current_setting('app.current_user_role', true), '');
BEGIN
  SELECT * INTO v_billing FROM public.consultation_billings WHERE id = p_billing_id;
  IF v_billing.id IS NULL THEN RAISE EXCEPTION 'Billing record not found'; END IF;

  IF v_billing.payment_status <> 'paid' THEN
    RAISE EXCEPTION 'Billing record is already %', v_billing.payment_status;
  END IF;

  IF v_caller_role = 'assistant' THEN
    IF NOT public.validate_assistant_chamber_access(v_caller_id, v_billing.doctor_id, v_billing.chamber_id, 'billing') THEN
      RAISE EXCEPTION 'Unauthorized assistant';
    END IF;
  ELSIF v_caller_role = 'doctor' THEN
    IF v_billing.doctor_id <> NULLIF(current_setting('app.current_doctor_id', true), '')::uuid THEN
      RAISE EXCEPTION 'Unauthorized doctor';
    END IF;
  ELSIF v_caller_role <> 'admin' THEN
    RAISE EXCEPTION 'Unauthorized role';
  END IF;

  UPDATE public.consultation_billings
  SET payment_status = 'voided',
      voided_at = NOW(),
      voided_by_user_id = v_caller_id,
      refund_reason = p_reason
  WHERE id = p_billing_id;
END;
$$ LANGUAGE plpgsql SET search_path = public;


-- ================== 13.5 ANALYTICS & REPORTS ==================
CREATE MATERIALIZED VIEW mv_doctor_monthly_stats AS
SELECT 
    a.doctor_id,
    a.chamber_id,
    DATE_TRUNC('month', a.appointment_date) as month,
    COUNT(a.id) as total_appointments,
    COUNT(CASE WHEN a.status = 'completed' THEN 1 END) as completed_appointments,
    COUNT(CASE WHEN p.is_walk_in = true THEN 1 END) as walk_in_patients,
    COALESCE(SUM(cb.net_amount), 0.0) as net_consultation_revenue
FROM public.appointments a
JOIN public.chambers c ON a.chamber_id = c.id
JOIN public.patient_profiles p ON a.patient_id = p.id
LEFT JOIN public.consultation_billings cb ON cb.appointment_id = a.id
GROUP BY a.doctor_id, a.chamber_id, DATE_TRUNC('month', a.appointment_date);

CREATE UNIQUE INDEX idx_mv_doc_stats ON mv_doctor_monthly_stats(doctor_id, chamber_id, month);

CREATE OR REPLACE FUNCTION refresh_analytics_views()
RETURNS VOID SECURITY DEFINER AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_doctor_monthly_stats;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE FUNCTION get_doctor_monthly_stats(p_month DATE)
RETURNS TABLE (chamber_id UUID, total_appointments BIGINT, completed_appointments BIGINT, walk_in_patients BIGINT, net_revenue NUMERIC) SECURITY DEFINER AS $$
DECLARE
  v_doc_id UUID := NULLIF(current_setting('app.current_doctor_id', true), '')::uuid;
BEGIN
  IF v_doc_id IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN QUERY
  SELECT s.chamber_id, s.total_appointments, s.completed_appointments, s.walk_in_patients, s.net_consultation_revenue
  FROM public.mv_doctor_monthly_stats s
  WHERE s.doctor_id = v_doc_id AND s.month = DATE_TRUNC('month', p_month);
END;
$$ LANGUAGE plpgsql STABLE SET search_path = public;


-- ================== 14. INFRASTRUCTURE & LOGS ==================
CREATE TABLE sms_otp_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mobile VARCHAR(15) NOT NULL,
    otp_code_hash VARCHAR(255) NOT NULL,
    purpose VARCHAR(50) NOT NULL,
    attempt_count INT NOT NULL DEFAULT 0,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    is_used BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX idx_sms_otp_mobile_purpose ON sms_otp_logs (mobile, purpose, created_at DESC);
CREATE INDEX idx_sms_otp_expires ON sms_otp_logs (expires_at) WHERE is_used = false;

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    payload JSONB NULL,
    ip_address VARCHAR(45) NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE system_configs (key VARCHAR(100) PRIMARY KEY, value JSONB NOT NULL);

CREATE TABLE support_tickets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    subject VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'open'
);

-- ================== 15. COMPLETE HARDENED RLS POLICIES ==================

-- System Configs: Explicit Public Whitelist Policy (prevents key leaks)
CREATE POLICY system_configs_public_read ON system_configs FOR SELECT USING (key LIKE 'public_%');
CREATE POLICY system_configs_admin_manage ON system_configs FOR ALL USING (public.is_admin());

-- Master clinical data: Authenticated READ-ONLY
CREATE POLICY auth_specialties_read ON specialties FOR SELECT USING (NULLIF(current_setting('app.current_user_id', true), '') IS NOT NULL);
CREATE POLICY auth_drug_database_read ON drug_database FOR SELECT USING (NULLIF(current_setting('app.current_user_id', true), '') IS NOT NULL);
CREATE POLICY auth_subscription_plans_read ON subscription_plans FOR SELECT USING (NULLIF(current_setting('app.current_user_id', true), '') IS NOT NULL);
CREATE POLICY auth_diagnoses_read ON diagnoses FOR SELECT USING (NULLIF(current_setting('app.current_user_id', true), '') IS NOT NULL);
CREATE POLICY auth_investigations_read ON investigations FOR SELECT USING (NULLIF(current_setting('app.current_user_id', true), '') IS NOT NULL);
CREATE POLICY auth_symptoms_read ON symptoms FOR SELECT USING (NULLIF(current_setting('app.current_user_id', true), '') IS NOT NULL);

CREATE POLICY admin_specialties_manage ON specialties FOR ALL USING (public.is_admin());
CREATE POLICY admin_drug_database_manage ON drug_database FOR ALL USING (public.is_admin());
CREATE POLICY admin_subscription_plans_manage ON subscription_plans FOR ALL USING (public.is_admin());
CREATE POLICY admin_diagnoses_manage ON diagnoses FOR ALL USING (public.is_admin());
CREATE POLICY admin_investigations_manage ON investigations FOR ALL USING (public.is_admin());
CREATE POLICY admin_symptoms_manage ON symptoms FOR ALL USING (public.is_admin());

-- Users
CREATE POLICY users_self_select ON users FOR SELECT USING (id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
CREATE POLICY users_self_update ON users FOR UPDATE USING (id = NULLIF(current_setting('app.current_user_id', true), '')::uuid) WITH CHECK (id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
CREATE POLICY admin_users_manage ON users FOR ALL USING (public.is_admin());
CREATE POLICY support_staff_users_select ON users FOR SELECT USING (public.is_admin_or_support() AND role IN ('doctor', 'assistant', 'patient'));

-- Refresh Tokens
-- No direct policies. Mutation ONLY via SECURITY DEFINER functions (Default-Deny).

-- Doctor Profiles
CREATE POLICY doctor_own_profile_select ON doctor_profiles FOR SELECT USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
CREATE POLICY doctor_own_profile_manage ON doctor_profiles FOR UPDATE USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
CREATE POLICY admin_doctor_profiles_manage ON doctor_profiles FOR ALL USING (public.is_admin());
CREATE POLICY support_doctor_profiles_select ON doctor_profiles FOR SELECT USING (public.is_admin_or_support());

-- Doctor Schedules & Leaves
CREATE POLICY public_schedules_select ON doctor_schedules FOR SELECT USING (deleted_at IS NULL);
CREATE POLICY doctor_own_schedules_manage ON doctor_schedules FOR ALL USING (doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid);
CREATE POLICY doctor_own_leaves_manage ON doctor_leaves FOR ALL USING (doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid);

-- SECURITY DEFINER Public RPC Functions (Zero Column Leakage: Excludes password_hash & private leave reasons)
CREATE OR REPLACE FUNCTION get_public_doctor_profiles(
    p_specialty_id UUID DEFAULT NULL,
    p_search TEXT DEFAULT NULL
) RETURNS TABLE (
    doctor_id UUID,
    full_name VARCHAR,
    specialty VARCHAR,
    degrees TEXT,
    bmdc_reg_number VARCHAR,
    bio TEXT,
    verification_status verification_status_type
) SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  SELECT d.id AS doctor_id, u.full_name, s.name AS specialty, d.degrees, d.bmdc_reg_number, d.bio, d.verification_status 
  FROM public.doctor_profiles d
  JOIN public.users u ON d.user_id = u.id
  JOIN public.specialties s ON d.specialty_id = s.id
  WHERE d.deleted_at IS NULL 
    AND d.verification_status = 'approved'
    AND u.is_active = true
    AND (p_specialty_id IS NULL OR d.specialty_id = p_specialty_id)
    AND (p_search IS NULL OR u.full_name ILIKE '%' || p_search || '%' OR s.name ILIKE '%' || p_search || '%');
END;
$$ LANGUAGE plpgsql STABLE SET search_path = public;

-- Public leave RPC function excludes private leave reason
CREATE OR REPLACE FUNCTION get_public_doctor_leaves(
    p_doctor_id UUID DEFAULT NULL
) RETURNS TABLE (
    doctor_id UUID,
    start_date DATE,
    end_date DATE
) SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  SELECT l.doctor_id, l.start_date, l.end_date
  FROM public.doctor_leaves l
  WHERE p_doctor_id IS NULL OR l.doctor_id = p_doctor_id;
END;
$$ LANGUAGE plpgsql STABLE SET search_path = public;

-- Chambers
CREATE POLICY public_chambers_select ON chambers FOR SELECT USING (deleted_at IS NULL);
CREATE POLICY doctor_own_chambers_manage ON chambers FOR ALL USING (doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid);
CREATE POLICY assistant_chambers_select ON chambers FOR SELECT USING (EXISTS (SELECT 1 FROM assistant_permissions ap WHERE ap.chamber_id = chambers.id AND ap.assistant_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid));

-- Assistant Permissions
CREATE POLICY doctor_own_assistant_manage ON assistant_permissions FOR ALL USING (doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid);
CREATE POLICY assistant_own_permissions_select ON assistant_permissions FOR SELECT USING (assistant_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- Patient Profiles (Includes dependent linking & consent authorization check)
CREATE POLICY patient_own_profile_select ON patient_profiles FOR SELECT USING (
  (user_id IS NOT NULL AND user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid) OR
  EXISTS (SELECT 1 FROM patient_dependents pd WHERE pd.dependent_patient_profile_id = patient_profiles.id AND pd.primary_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
);
CREATE POLICY doctor_appointment_patient_profiles_select ON patient_profiles FOR SELECT USING (
  public.check_doctor_patient_appointment_access(patient_profiles.id, NULLIF(current_setting('app.current_doctor_id', true), '')::uuid) OR
  public.check_active_patient_consent(patient_profiles.id, NULLIF(current_setting('app.current_doctor_id', true), '')::uuid)
);

-- Patient Dependents
CREATE POLICY patient_own_dependents_manage ON patient_dependents FOR ALL
USING (primary_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
WITH CHECK (primary_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- Appointments (Includes Dependents & Assistant Doctor Binding)
CREATE POLICY doctor_appointments_select ON appointments FOR SELECT USING (doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid);
CREATE POLICY assistant_appointments_select ON appointments FOR SELECT USING (
  EXISTS (SELECT 1 FROM assistant_permissions ap WHERE ap.assistant_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid AND ap.chamber_id = appointments.chamber_id AND ap.doctor_id = appointments.doctor_id)
);
CREATE POLICY patient_appointments_select ON appointments FOR SELECT USING (
  patient_id IN (
    SELECT id FROM patient_profiles WHERE user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    UNION
    SELECT dependent_patient_profile_id FROM patient_dependents WHERE primary_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
  )
);

-- Queue Tokens
CREATE POLICY doctor_queue_select ON queue_tokens FOR SELECT USING (doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid);
CREATE POLICY assistant_queue_select ON queue_tokens FOR SELECT USING (
  EXISTS (SELECT 1 FROM assistant_permissions ap WHERE ap.assistant_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid AND ap.chamber_id = queue_tokens.chamber_id AND ap.doctor_id = queue_tokens.doctor_id)
);
CREATE POLICY patient_queue_select ON queue_tokens FOR SELECT USING (
  patient_id IN (
    SELECT id FROM patient_profiles WHERE user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    UNION
    SELECT dependent_patient_profile_id FROM patient_dependents WHERE primary_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
  )
);

-- Prescriptions (Includes Consent Engine Integration)
CREATE POLICY doctor_prescriptions_select ON prescriptions FOR SELECT USING (
  doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid OR
  public.check_active_patient_consent(patient_id, NULLIF(current_setting('app.current_doctor_id', true), '')::uuid)
);
CREATE POLICY patient_prescriptions_select ON prescriptions FOR SELECT USING (
  patient_id IN (
    SELECT id FROM patient_profiles WHERE user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    UNION
    SELECT dependent_patient_profile_id FROM patient_dependents WHERE primary_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
  )
);

-- Prescription Favorites
CREATE POLICY doctor_own_favorites ON prescription_favorites FOR ALL USING (doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid);

-- Subscriptions & Payments
CREATE POLICY doctor_own_subscription_select ON subscriptions FOR SELECT USING (doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid);
CREATE POLICY admin_subscriptions_manage ON subscriptions FOR ALL USING (public.is_admin());

CREATE POLICY doctor_own_payment_insert ON subscription_payments FOR INSERT
WITH CHECK (
    doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid
    AND status = 'pending'
);
CREATE POLICY doctor_own_payment_select ON subscription_payments FOR SELECT USING (doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid);
CREATE POLICY admin_subscription_payments_manage ON subscription_payments FOR ALL USING (public.is_admin());

-- Consultation Fee Billing Ledger
CREATE POLICY doctor_consultation_billings_select ON consultation_billings FOR SELECT USING (doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid);
CREATE POLICY assistant_consultation_billings_select ON consultation_billings FOR SELECT USING (
  EXISTS (SELECT 1 FROM assistant_permissions ap WHERE ap.assistant_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid AND ap.chamber_id = consultation_billings.chamber_id AND ap.doctor_id = consultation_billings.doctor_id)
);

-- Audit Logs & Support
CREATE POLICY audit_logs_admin_select ON audit_logs FOR SELECT USING (public.is_admin());
CREATE POLICY service_role_audit_insert ON audit_logs FOR INSERT WITH CHECK (NULLIF(current_setting('app.current_user_role', true), '') = 'service_role');
CREATE POLICY support_admin_tickets_manage ON support_tickets FOR ALL USING (public.is_admin_or_support());
CREATE POLICY user_own_tickets_select ON support_tickets FOR SELECT USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
CREATE POLICY user_own_tickets_insert ON support_tickets FOR INSERT WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- Reviews (Private Feedback Protection & Dependents Support)
CREATE POLICY admin_appointment_reviews_manage ON appointment_reviews FOR ALL USING (public.is_admin());
CREATE POLICY doctor_own_reviews_select ON appointment_reviews FOR SELECT USING (doctor_id = NULLIF(current_setting('app.current_doctor_id', true), '')::uuid);
CREATE POLICY patient_own_reviews_select ON appointment_reviews FOR SELECT USING (
  patient_id IN (
    SELECT id FROM patient_profiles WHERE user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    UNION
    SELECT dependent_patient_profile_id FROM patient_dependents WHERE primary_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
  )
);
CREATE POLICY patient_insert_review ON appointment_reviews FOR INSERT WITH CHECK (
  patient_id IN (
    SELECT id FROM patient_profiles WHERE user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    UNION
    SELECT dependent_patient_profile_id FROM patient_dependents WHERE primary_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
  )
);

-- ================== 16. ENABLE & FORCE RLS ON ALL SENSITIVE TABLES ==================

ALTER TABLE users                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE users                  FORCE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens         ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens         FORCE ROW LEVEL SECURITY;
ALTER TABLE doctor_profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_profiles        FORCE ROW LEVEL SECURITY;
ALTER TABLE chambers               ENABLE ROW LEVEL SECURITY;
ALTER TABLE chambers               FORCE ROW LEVEL SECURITY;
ALTER TABLE doctor_schedules       ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_schedules       FORCE ROW LEVEL SECURITY;
ALTER TABLE assistant_permissions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistant_permissions  FORCE ROW LEVEL SECURITY;
ALTER TABLE patient_profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_profiles       FORCE ROW LEVEL SECURITY;
ALTER TABLE patient_consent_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_consent_grants FORCE ROW LEVEL SECURITY;
ALTER TABLE patient_consent_authorization_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_consent_authorization_sessions FORCE ROW LEVEL SECURITY;
ALTER TABLE patient_dependents     ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_dependents     FORCE ROW LEVEL SECURITY;
ALTER TABLE appointments           ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments           FORCE ROW LEVEL SECURITY;
ALTER TABLE appointment_counters   ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_counters   FORCE ROW LEVEL SECURITY;
ALTER TABLE token_counters         ENABLE ROW LEVEL SECURITY;
ALTER TABLE token_counters         FORCE ROW LEVEL SECURITY;
ALTER TABLE queue_tokens           ENABLE ROW LEVEL SECURITY;
ALTER TABLE queue_tokens           FORCE ROW LEVEL SECURITY;
ALTER TABLE prescriptions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions          FORCE ROW LEVEL SECURITY;
ALTER TABLE prescription_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescription_favorites FORCE ROW LEVEL SECURITY;
ALTER TABLE subscriptions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions          FORCE ROW LEVEL SECURITY;
ALTER TABLE subscription_payments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_payments  FORCE ROW LEVEL SECURITY;
ALTER TABLE consultation_billings  ENABLE ROW LEVEL SECURITY;
ALTER TABLE consultation_billings  FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_logs             ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs             FORCE ROW LEVEL SECURITY;
ALTER TABLE doctor_leaves          ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_leaves          FORCE ROW LEVEL SECURITY;
ALTER TABLE support_tickets        ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets        FORCE ROW LEVEL SECURITY;
ALTER TABLE appointment_reviews     ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_reviews     FORCE ROW LEVEL SECURITY;
ALTER TABLE sms_otp_logs           ENABLE ROW LEVEL SECURITY;
ALTER TABLE sms_otp_logs           FORCE ROW LEVEL SECURITY;

-- Master Data Tables
ALTER TABLE specialties             ENABLE ROW LEVEL SECURITY;
ALTER TABLE specialties             FORCE ROW LEVEL SECURITY;
ALTER TABLE drug_database           ENABLE ROW LEVEL SECURITY;
ALTER TABLE drug_database           FORCE ROW LEVEL SECURITY;
ALTER TABLE subscription_plans      ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_plans      FORCE ROW LEVEL SECURITY;
ALTER TABLE diagnoses               ENABLE ROW LEVEL SECURITY;
ALTER TABLE diagnoses               FORCE ROW LEVEL SECURITY;
ALTER TABLE investigations          ENABLE ROW LEVEL SECURITY;
ALTER TABLE investigations          FORCE ROW LEVEL SECURITY;
ALTER TABLE symptoms                ENABLE ROW LEVEL SECURITY;
ALTER TABLE symptoms                FORCE ROW LEVEL SECURITY;
ALTER TABLE system_configs          ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_configs          FORCE ROW LEVEL SECURITY;



-- ================== 19. REVOKE EXECUTE FROM PUBLIC (SECURITY HARDENING) ==================



-- ================== 18. DEPLOYMENT: DB Role Setup & Ownership ==================

-- Create func_owner and app_role (if not exists)
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'func_owner') THEN
    CREATE ROLE func_owner NOLOGIN BYPASSRLS; GRANT func_owner TO CURRENT_USER; GRANT USAGE, CREATE ON SCHEMA public TO func_owner;
  ELSE
    ALTER ROLE func_owner BYPASSRLS; GRANT func_owner TO CURRENT_USER; GRANT USAGE, CREATE ON SCHEMA public TO func_owner;
  END IF;
  
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'app_role') THEN
    CREATE ROLE app_role LOGIN PASSWORD 'chamberly_app_role_password' NOINHERIT;
  END IF;
END
$$;

ALTER FUNCTION book_patient_appointment(UUID,UUID,UUID,DATE) OWNER TO func_owner;
ALTER FUNCTION generate_daily_queue_token(UUID,UUID,UUID,UUID) OWNER TO func_owner;
ALTER FUNCTION cancel_appointment(UUID,TEXT) OWNER TO func_owner;
ALTER FUNCTION update_queue_status(UUID,queue_status) OWNER TO func_owner;
ALTER FUNCTION create_walkin_patient(UUID,VARCHAR,VARCHAR,DATE,VARCHAR) OWNER TO func_owner;
ALTER FUNCTION create_patient_profile(VARCHAR,VARCHAR,DATE,VARCHAR,VARCHAR,TEXT) OWNER TO func_owner;
ALTER FUNCTION update_patient_profile(UUID,VARCHAR,DATE,VARCHAR,VARCHAR,TEXT) OWNER TO func_owner;
ALTER FUNCTION create_prescription(UUID) OWNER TO func_owner;
ALTER FUNCTION update_draft_prescription(UUID,JSONB,JSONB,JSONB,JSONB,JSONB,DATE) OWNER TO func_owner;
ALTER FUNCTION complete_prescription(UUID) OWNER TO func_owner;
ALTER FUNCTION search_global_patients(VARCHAR) OWNER TO func_owner;
ALTER FUNCTION get_public_doctor_profiles(UUID,TEXT) OWNER TO func_owner;
ALTER FUNCTION get_public_doctor_leaves(UUID) OWNER TO func_owner;
ALTER FUNCTION change_user_password(UUID,VARCHAR,VARCHAR) OWNER TO func_owner;
ALTER FUNCTION change_user_mobile(UUID,VARCHAR,BOOLEAN) OWNER TO func_owner;
ALTER FUNCTION create_refresh_token(UUID,VARCHAR,UUID,TIMESTAMPTZ) OWNER TO func_owner;
ALTER FUNCTION rotate_refresh_token(VARCHAR,VARCHAR,TIMESTAMPTZ) OWNER TO func_owner;
ALTER FUNCTION revoke_refresh_token_family(UUID) OWNER TO func_owner;
ALTER FUNCTION request_patient_consent(UUID,UUID,VARCHAR) OWNER TO func_owner;
ALTER FUNCTION verify_patient_consent_otp(UUID,VARCHAR,VARCHAR) OWNER TO func_owner;
ALTER FUNCTION revoke_patient_consent(UUID,UUID) OWNER TO func_owner;
ALTER FUNCTION collect_patient_consultation_fee(UUID,payment_method_type,NUMERIC) OWNER TO func_owner;
ALTER FUNCTION void_consultation_billing(UUID,TEXT) OWNER TO func_owner;
ALTER FUNCTION get_public_doctor_ratings(UUID) OWNER TO func_owner;
ALTER FUNCTION reorder_queue_tokens(UUID,DATE,UUID[]) OWNER TO func_owner;
ALTER FUNCTION renormalize_queue_sequence(UUID,DATE) OWNER TO func_owner;
ALTER FUNCTION snapshot_payment_expected_amount() OWNER TO func_owner;
ALTER FUNCTION activate_subscription_on_payment() OWNER TO func_owner;
ALTER FUNCTION validate_payment_verification() OWNER TO func_owner;
ALTER FUNCTION enforce_payment_state_transition() OWNER TO func_owner;
ALTER FUNCTION enforce_subscription_chamber_limit() OWNER TO func_owner;
ALTER FUNCTION enforce_subscription_assistant_limit() OWNER TO func_owner;
ALTER FUNCTION sync_queue_to_appointment() OWNER TO func_owner;
ALTER FUNCTION enforce_queue_state_transition() OWNER TO func_owner;
ALTER FUNCTION prevent_user_role_escalation() OWNER TO func_owner;
ALTER FUNCTION prevent_assistant_role_change_if_active() OWNER TO func_owner;
ALTER FUNCTION handle_doctor_bmdc_verification() OWNER TO func_owner;
ALTER FUNCTION verify_doctor_role() OWNER TO func_owner;
ALTER FUNCTION validate_appointment_review() OWNER TO func_owner;
ALTER FUNCTION prevent_completed_prescription_update() OWNER TO func_owner;
ALTER FUNCTION process_subscription_expiry() OWNER TO func_owner;
ALTER FUNCTION refresh_analytics_views() OWNER TO func_owner;
ALTER FUNCTION get_doctor_monthly_stats(DATE) OWNER TO func_owner;
ALTER FUNCTION check_doctor_patient_appointment_access(UUID,UUID,UUID) OWNER TO func_owner;
ALTER FUNCTION check_active_patient_consent(UUID,UUID) OWNER TO func_owner;
ALTER FUNCTION public.validate_assistant_chamber_access(UUID,UUID,UUID,VARCHAR) OWNER TO func_owner;
ALTER FUNCTION public.get_chamber_doctor_id(UUID) OWNER TO func_owner;
ALTER FUNCTION public.is_admin() OWNER TO func_owner;
ALTER FUNCTION public.is_admin_or_support() OWNER TO func_owner;


