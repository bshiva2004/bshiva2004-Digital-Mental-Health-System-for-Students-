-- ============================================================
-- MANAS — PostgreSQL Schema (WITH MULTI-TENANCY FIX)
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─────────────────────────────────────────
-- COUNSELLOR SLOTS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS counsellor_slots (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id  VARCHAR(36) NOT NULL,
    counsellor_id   VARCHAR(36) NOT NULL,
    slot_date       DATE NOT NULL,
    slot_start      TIME NOT NULL,
    slot_end        TIME NOT NULL,
    mode            VARCHAR(20) NOT NULL DEFAULT 'in_person'
                        CHECK (mode IN ('in_person', 'online', 'phone')),
    is_booked       BOOLEAN NOT NULL DEFAULT FALSE,
    is_cancelled    BOOLEAN NOT NULL DEFAULT FALSE,
    cancel_reason   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT no_overlap UNIQUE (counsellor_id, slot_date, slot_start),
    CONSTRAINT valid_slot_time CHECK (slot_end > slot_start)
);

CREATE INDEX IF NOT EXISTS idx_slots_counsellor_date 
ON counsellor_slots (institution_id, counsellor_id, slot_date);

CREATE INDEX IF NOT EXISTS idx_slots_available 
ON counsellor_slots (institution_id, slot_date, is_booked, is_cancelled);

-- ─────────────────────────────────────────
-- SLOT BOOKINGS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS slot_bookings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id  VARCHAR(36) NOT NULL,
    slot_id         UUID NOT NULL REFERENCES counsellor_slots(id) ON DELETE RESTRICT,
    student_id      VARCHAR(36) NOT NULL,
    escalation_id   UUID,
    booking_type    VARCHAR(20) NOT NULL DEFAULT 'self'
                        CHECK (booking_type IN ('self', 'escalation', 'admin_assigned')),
    status          VARCHAR(20) NOT NULL DEFAULT 'confirmed'
                        CHECK (status IN ('confirmed', 'cancelled', 'completed', 'no_show')),
    student_notes   TEXT,
    counsellor_notes TEXT,
    booked_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at    TIMESTAMPTZ,
    cancel_reason   TEXT,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT one_booking_per_slot UNIQUE (slot_id)
);

CREATE INDEX IF NOT EXISTS idx_bookings_student 
ON slot_bookings (institution_id, student_id);

CREATE INDEX IF NOT EXISTS idx_bookings_status  
ON slot_bookings (institution_id, status);

-- ─────────────────────────────────────────
-- PHQ ASSESSMENTS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS phq_assessments (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id          VARCHAR(36) NOT NULL,
    student_id              VARCHAR(36) NOT NULL,
    tool_used               VARCHAR(50) NOT NULL,
    total_score             SMALLINT NOT NULL,
    severity_level          VARCHAR(20) NOT NULL
                                CHECK (severity_level IN ('minimal', 'mild', 'moderate', 'moderately_severe', 'severe')),
    raw_responses           JSONB NOT NULL,
    domain_scores           JSONB,
    student_concern         TEXT,
    ml_risk_level           VARCHAR(20),
    ml_risk_score           NUMERIC(5,2),
    sentiment_score         NUMERIC(4,3),
    feedback                TEXT,
    recommendations         JSONB,
    triggered_by            VARCHAR(20) NOT NULL DEFAULT 'self'
                                CHECK (triggered_by IN ('self', 'chatbot', 'peer', 'admin')),
    flagged_for_escalation  BOOLEAN NOT NULL DEFAULT FALSE,
    taken_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Idempotent column & constraint migrations for existing databases
ALTER TABLE phq_assessments ADD COLUMN IF NOT EXISTS domain_scores JSONB;
ALTER TABLE phq_assessments ADD COLUMN IF NOT EXISTS student_concern TEXT;
ALTER TABLE phq_assessments ADD COLUMN IF NOT EXISTS ml_risk_level VARCHAR(20);
ALTER TABLE phq_assessments ADD COLUMN IF NOT EXISTS ml_risk_score NUMERIC(5,2);
ALTER TABLE phq_assessments ADD COLUMN IF NOT EXISTS sentiment_score NUMERIC(4,3);
ALTER TABLE phq_assessments ADD COLUMN IF NOT EXISTS feedback TEXT;
ALTER TABLE phq_assessments ADD COLUMN IF NOT EXISTS recommendations JSONB;

DO $$
BEGIN
    ALTER TABLE phq_assessments DROP CONSTRAINT IF EXISTS phq_assessments_tool_used_check;
    ALTER TABLE phq_assessments ALTER COLUMN tool_used TYPE VARCHAR(50);
EXCEPTION WHEN OTHERS THEN
    NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_phq_student      
ON phq_assessments (institution_id, student_id);

CREATE INDEX IF NOT EXISTS idx_phq_severity     
ON phq_assessments (institution_id, severity_level);

CREATE INDEX IF NOT EXISTS idx_phq_flagged      
ON phq_assessments (institution_id, flagged_for_escalation) 
WHERE flagged_for_escalation = TRUE;

CREATE INDEX IF NOT EXISTS idx_phq_taken_at     
ON phq_assessments (institution_id, taken_at DESC);

-- ─────────────────────────────────────────
-- ESCALATIONS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS escalations (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id          VARCHAR(36) NOT NULL,
    student_id              VARCHAR(36) NOT NULL,
    session_id              VARCHAR(36),
    phq_assessment_id       UUID REFERENCES phq_assessments(id) ON DELETE SET NULL,
    trigger_source          VARCHAR(20) NOT NULL
                                CHECK (trigger_source IN ('chatbot', 'peer', 'phq_auto', 'manual')),
    severity_level          SMALLINT NOT NULL CHECK (severity_level BETWEEN 1 AND 5),
    action_taken            VARCHAR(50),
    assigned_counsellor_id  VARCHAR(36),
    sms_sent                BOOLEAN NOT NULL DEFAULT FALSE,
    sms_recipients          TEXT[],
    status                  VARCHAR(20) NOT NULL DEFAULT 'open'
                                CHECK (status IN ('open', 'in_progress', 'resolved', 'false_alarm')),
    resolution_notes        TEXT,
    resolved_by             VARCHAR(36),
    escalated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at             TIMESTAMPTZ,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_esc_student   
ON escalations (institution_id, student_id);

CREATE INDEX IF NOT EXISTS idx_esc_status    
ON escalations (institution_id, status);

CREATE INDEX IF NOT EXISTS idx_esc_severity  
ON escalations (institution_id, severity_level DESC);

CREATE INDEX IF NOT EXISTS idx_esc_date      
ON escalations (institution_id, escalated_at DESC);

CREATE INDEX IF NOT EXISTS idx_esc_open      
ON escalations (institution_id, status) 
WHERE status = 'open';

-- FK AFTER TABLE CREATION
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_booking_escalation'
    ) THEN
        ALTER TABLE slot_bookings
            ADD CONSTRAINT fk_booking_escalation
            FOREIGN KEY (escalation_id) REFERENCES escalations(id) ON DELETE SET NULL;
    END IF;
END $$;

-- ─────────────────────────────────────────
-- NOTIFICATIONS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id  VARCHAR(36) NOT NULL,
    recipient_id    VARCHAR(36) NOT NULL,
    recipient_role  VARCHAR(20) NOT NULL
                        CHECK (recipient_role IN ('student', 'peer', 'counsellor', 'admin', 'parent')),
    channel         VARCHAR(20) NOT NULL
                        CHECK (channel IN ('sms', 'email', 'in_app', 'push')),
    type            VARCHAR(40) NOT NULL,
    content         TEXT NOT NULL,
    metadata        JSONB,
    is_read         BOOLEAN NOT NULL DEFAULT FALSE,
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notif_recipient 
ON notifications (institution_id, recipient_id, is_read);

CREATE INDEX IF NOT EXISTS idx_notif_sent_at   
ON notifications (institution_id, sent_at DESC);

-- ─────────────────────────────────────────
-- CASE NOTES (Counsellor CaseNotes from UML Class Diagram)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS case_notes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id  VARCHAR(36) NOT NULL,
    student_id      VARCHAR(36) NOT NULL,
    counsellor_id   VARCHAR(36) NOT NULL,
    booking_id      UUID REFERENCES slot_bookings(id) ON DELETE SET NULL,
    title           VARCHAR(150),
    content         TEXT NOT NULL,
    added_by        VARCHAR(120),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_case_notes_student
ON case_notes (institution_id, student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_case_notes_counsellor
ON case_notes (institution_id, counsellor_id, created_at DESC);

-- ─────────────────────────────────────────
-- ADMIN ANALYTICS VIEW (FIXED)
-- ─────────────────────────────────────────
CREATE OR REPLACE VIEW admin_weekly_summary AS
SELECT
    institution_id,
    DATE_TRUNC('week', taken_at)    AS week,
    severity_level,
    tool_used,
    COUNT(*)                         AS assessment_count,
    SUM(CASE WHEN flagged_for_escalation THEN 1 ELSE 0 END) AS escalation_flags,
    AVG(total_score)::NUMERIC(5,2)  AS avg_score
FROM phq_assessments
GROUP BY institution_id, week, severity_level, tool_used
ORDER BY week DESC, severity_level;