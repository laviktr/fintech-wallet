-- ============================================================================
-- FinTech Digital Wallet & Payments System - Database Schema v1.0
-- Master Schema File
-- Run this file to set up the complete database.
-- ============================================================================

-- This file sources all schema components in dependency order.
-- Execute: psql -U username -d database -f database/schema.sql

-- ============================================================================
-- ENUM TYPES
-- ============================================================================

CREATE TYPE user_status AS ENUM ('active', 'suspended', 'closed');
CREATE TYPE account_status AS ENUM ('active', 'inactive', 'locked');
CREATE TYPE transaction_type AS ENUM ('deposit', 'withdrawal', 'transfer', 'payment', 'refund', 'fee');
CREATE TYPE transaction_status AS ENUM ('pending', 'completed', 'failed', 'cancelled', 'refunded');
CREATE TYPE fraud_alert_status AS ENUM ('open', 'reviewed', 'dismissed', 'resolved');
CREATE TYPE fraud_severity AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE fraud_rule_type AS ENUM ('high_amount', 'velocity', 'night_hour', 'structuring', 'balance_anomaly');
CREATE TYPE payment_method_type AS ENUM ('card', 'bank_account', 'wallet');
CREATE TYPE otp_purpose AS ENUM ('login', 'registration', 'password_reset', 'transfer', '2fa_enable', '2fa_disable');
CREATE TYPE analytics_period AS ENUM ('daily', 'weekly', 'monthly', 'yearly');

-- ============================================================================
-- TABLES
-- ============================================================================

-- users: Core user accounts
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) UNIQUE NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    first_name      VARCHAR(100) NOT NULL,
    last_name       VARCHAR(100) NOT NULL,
    phone_number    VARCHAR(20),
    status          user_status DEFAULT 'active',
    is_2fa_enabled  BOOLEAN DEFAULT FALSE,
    two_fa_verified BOOLEAN DEFAULT FALSE,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_login_at   TIMESTAMP WITH TIME ZONE,
    deleted_at      TIMESTAMP WITH TIME ZONE
);

-- wallets: One wallet per user
CREATE TABLE wallets (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    balance          NUMERIC(16, 2) NOT NULL DEFAULT 0.00,
    currency         VARCHAR(3) NOT NULL DEFAULT 'USD',
    reserved_balance NUMERIC(16, 2) NOT NULL DEFAULT 0.00,
    status           account_status DEFAULT 'active',
    created_at       TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- transactions: Audit trail of every money movement
CREATE TABLE transactions (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wallet_id          UUID NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
    user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type               transaction_type NOT NULL,
    amount             NUMERIC(16, 2) NOT NULL,
    currency           VARCHAR(3) NOT NULL DEFAULT 'USD',
    status             transaction_status DEFAULT 'pending',
    fee                NUMERIC(16, 2) NOT NULL DEFAULT 0.00,
    description        TEXT,
    reference_number   VARCHAR(100) UNIQUE,
    recipient_wallet_id UUID REFERENCES wallets(id),
    sender_wallet_id   UUID REFERENCES wallets(id),
    balance_before     NUMERIC(16, 2) NOT NULL,
    balance_after      NUMERIC(16, 2) NOT NULL,
    metadata           JSONB DEFAULT '{}',
    created_at         TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- otp_tokens: One-time passwords for 2FA, login, password reset
CREATE TABLE otp_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email       VARCHAR(255) NOT NULL,
    token_hash  VARCHAR(255) NOT NULL,
    purpose     otp_purpose NOT NULL,
    expires_at  TIMESTAMP WITH TIME ZONE NOT NULL,
    used        BOOLEAN DEFAULT FALSE,
    used_at     TIMESTAMP WITH TIME ZONE,
    ip_address  INET,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- payment_methods: Saved payment methods for top-ups
CREATE TABLE payment_methods (
    id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type                     payment_method_type NOT NULL,
    provider                 VARCHAR(50) NOT NULL DEFAULT 'stripe',
    provider_payment_method_id VARCHAR(255),
    card_brand               VARCHAR(20),
    card_last4               VARCHAR(4),
    card_exp_month           INTEGER,
    card_exp_year            INTEGER,
    bank_name                VARCHAR(100),
        is_default               BOOLEAN DEFAULT FALSE,
    status                   VARCHAR(20) DEFAULT 'active',
    created_at               TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at               TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- fraud_alerts: Alerts generated by the fraud detection engine
CREATE TABLE fraud_alerts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    transaction_id  UUID REFERENCES transactions(id),
    rule_type       fraud_rule_type NOT NULL,
    severity        fraud_severity NOT NULL,
    status          fraud_alert_status DEFAULT 'open',
    title           VARCHAR(200) NOT NULL,
    description     TEXT,
    evidence        JSONB,
    risk_score      NUMERIC(5, 2),
    is_resolved     BOOLEAN DEFAULT FALSE,
    resolved_at     TIMESTAMP WITH TIME ZONE,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- fraud_rules: Configurable fraud detection rules
CREATE TABLE fraud_rules (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_type   fraud_rule_type NOT NULL,
    name        VARCHAR(100) NOT NULL,
    description TEXT,
    is_enabled  BOOLEAN DEFAULT TRUE,
    parameters  JSONB NOT NULL,
    severity    fraud_severity DEFAULT 'medium',
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- analytics_cache: Pre-computed analytics aggregates
CREATE TABLE analytics_cache (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    period_type  analytics_period NOT NULL,
    date_key     DATE NOT NULL,
    metric_name  VARCHAR(100) NOT NULL,
    metric_value NUMERIC(16, 2) NOT NULL,
    metadata     JSONB DEFAULT '{}',
    created_at   TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- audit_logs: Security and compliance audit trail
CREATE TABLE audit_logs (
    id           BIGSERIAL PRIMARY KEY,
    user_id      UUID REFERENCES users(id),
    action       VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id  UUID,
    ip_address   INET,
    user_agent   TEXT,
    details      JSONB DEFAULT '{}',
        created_at   TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- INDEXES
-- ============================================================================

-- Users
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_status ON users(status);

-- Wallets
CREATE INDEX idx_wallets_user_id ON wallets(user_id);

-- Transactions
CREATE INDEX idx_transactions_wallet_id ON transactions(wallet_id);
CREATE INDEX idx_transactions_user_id ON transactions(user_id);
CREATE INDEX idx_transactions_type ON transactions(type);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_created_at ON transactions(created_at DESC);
CREATE INDEX idx_transactions_reference ON transactions(reference_number);
CREATE INDEX idx_transactions_recipient ON transactions(recipient_wallet_id);
CREATE INDEX idx_transactions_created_user_type ON transactions(user_id, created_at DESC, type);

-- OTP Tokens
CREATE INDEX idx_otp_user_id ON otp_tokens(user_id);
CREATE INDEX idx_otp_token_hash ON otp_tokens(token_hash);
CREATE INDEX idx_otp_email ON otp_tokens(email);
CREATE INDEX idx_otp_expires_at ON otp_tokens(expires_at);
CREATE INDEX idx_otp_purpose ON otp_tokens(purpose);

-- Payment Methods
CREATE INDEX idx_payment_methods_user_id ON payment_methods(user_id);

-- Fraud Alerts
CREATE INDEX idx_fraud_alerts_user_id ON fraud_alerts(user_id);
CREATE INDEX idx_fraud_alerts_status ON fraud_alerts(status);
CREATE INDEX idx_fraud_alerts_created_at ON fraud_alerts(created_at DESC);
CREATE INDEX idx_fraud_alerts_rule_type ON fraud_alerts(rule_type);
CREATE INDEX idx_fraud_alerts_severity ON fraud_alerts(severity);

-- Analytics
CREATE INDEX idx_analytics_user_period ON analytics_cache(user_id, period_type, date_key);
CREATE INDEX idx_analytics_metric ON analytics_cache(metric_name);

-- Audit Logs
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER trigger_users_updated_at
    BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_wallets_updated_at
    BEFORE UPDATE ON wallets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_transactions_updated_at
    BEFORE UPDATE ON transactions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_fraud_alerts_updated_at
    BEFORE UPDATE ON fraud_alerts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_fraud_rules_updated_at
    BEFORE UPDATE ON fraud_rules FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_analytics_cache_updated_at
    BEFORE UPDATE ON analytics_cache FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_payment_methods_updated_at
    BEFORE UPDATE ON payment_methods FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Generate unique reference numbers for transactions
CREATE OR REPLACE FUNCTION generate_reference_number()
RETURNS TRIGGER AS $$
BEGIN
    NEW.reference_number := UPPER(NEW.type::TEXT) || '-' ||
        TO_CHAR(NOW(), 'YYYYMMDD') || '-' ||
        SUBSTRING(NEW.id::TEXT, 1, 8);
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER trigger_generate_reference
    BEFORE INSERT ON transactions FOR EACH ROW EXECUTE FUNCTION generate_reference_number();

-- ============================================================================
-- CONSTRAINTS / CHECKS
-- ============================================================================

ALTER TABLE transactions ADD CONSTRAINT chk_transaction_amount_positive CHECK (amount > 0);
ALTER TABLE transactions ADD CONSTRAINT chk_transaction_fee_non_negative CHECK (fee >= 0);
ALTER TABLE wallets ADD CONSTRAINT chk_wallet_balance_non_negative CHECK (balance >= 0);
ALTER TABLE wallets ADD CONSTRAINT chk_reserved_balance_non_negative CHECK (reserved_balance >= 0);
ALTER TABLE otp_tokens ADD CONSTRAINT chk_otp_token_hash_not_empty CHECK (LENGTH(TRIM(token_hash)) > 0);
ALTER TABLE fraud_alerts ADD CONSTRAINT chk_risk_score_range CHECK (risk_score BETWEEN 0 AND 100);

-- ============================================================================
-- SEED DATA: Default Fraud Detection Rules
-- ============================================================================

INSERT INTO fraud_rules (rule_type, name, description, parameters, severity) VALUES
('high_amount', 'High Amount Transaction',
    'Triggers when a single transaction exceeds the configured amount threshold',
    '{"threshold": 1000.00, "currency": "USD"}', 'high'),
('velocity', 'Transaction Velocity',
    'Triggers when too many transactions occur within a short time window',
    '{"max_transactions": 10, "window_minutes": 10}', 'medium'),
('night_hour', 'Night Hours Transaction',
    'Flags transactions occurring during late night hours (2AM-6AM)',
    '{"start_hour": 2, "end_hour": 6}', 'low'),
('structuring', 'Potential Structuring',
    'Detects multiple near-threshold transactions indicating structuring',
    '{"threshold": 1000.00, "rounding_tolerance": 50.00, "count_threshold": 3}', 'high'),
('balance_anomaly', 'Unusual Balance Change',
    'Triggers when a wallet balance changes by an unusually large percentage',
    '{"percentage_threshold": 50.0, "min_amount": 100.00}', 'medium');



