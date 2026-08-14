-- Simplified schema for pg-mem in-memory tests.
-- Excludes PL/pgSQL functions & triggers (handled natively by the app code).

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

CREATE TABLE users (
    id              UUID PRIMARY KEY,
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

CREATE TABLE wallets (
    id               UUID PRIMARY KEY,
    user_id          UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    balance          NUMERIC(16, 2) NOT NULL DEFAULT 0.00,
    currency         VARCHAR(3) NOT NULL DEFAULT 'USD',
    reserved_balance NUMERIC(16, 2) NOT NULL DEFAULT 0.00,
    status           account_status DEFAULT 'active',
    created_at       TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE transactions (
    id                 UUID PRIMARY KEY,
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

CREATE TABLE otp_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email       VARCHAR(255) NOT NULL,
    token_hash  VARCHAR(255) NOT NULL,
    purpose     otp_purpose NOT NULL,
    expires_at  TIMESTAMP WITH TIME ZONE NOT NULL,
    used        BOOLEAN DEFAULT FALSE,
    used_at     TIMESTAMP WITH TIME ZONE,
    ip_address  VARCHAR(45),
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE payment_methods (
    id                       UUID PRIMARY KEY,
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

-- Fraud alerts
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

CREATE TABLE fraud_rules (
    id          UUID PRIMARY KEY,
    rule_type   fraud_rule_type NOT NULL,
    name        VARCHAR(100) NOT NULL,
    description TEXT,
    is_enabled  BOOLEAN DEFAULT TRUE,
    parameters  JSONB NOT NULL,
    severity    fraud_severity DEFAULT 'medium',
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE analytics_cache (
    id           UUID PRIMARY KEY,
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    period_type  analytics_period NOT NULL,
    date_key     DATE NOT NULL,
    metric_name  VARCHAR(100) NOT NULL,
    metric_value NUMERIC(16, 2) NOT NULL,
    metadata     JSONB DEFAULT '{}',
    created_at   TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE audit_logs (
    id           BIGSERIAL PRIMARY KEY,
    user_id      UUID REFERENCES users(id),
    action       VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id  UUID,
    ip_address   VARCHAR(45),
    user_agent   TEXT,
    details      JSONB DEFAULT '{}',
    created_at   TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_transactions_wallet_id ON transactions(wallet_id);
CREATE INDEX idx_transactions_user_created ON transactions(user_id, created_at DESC);
CREATE INDEX idx_otp_user_id ON otp_tokens(user_id);
CREATE INDEX idx_otp_purpose ON otp_tokens(purpose);
CREATE INDEX idx_fraud_alerts_user_id ON fraud_alerts(user_id);
CREATE INDEX idx_fraud_alerts_status ON fraud_alerts(status);

-- Constraints
ALTER TABLE transactions ADD CONSTRAINT chk_transaction_amount_positive CHECK (amount > 0);
ALTER TABLE transactions ADD CONSTRAINT chk_transaction_fee_non_negative CHECK (fee >= 0);
ALTER TABLE wallets ADD CONSTRAINT chk_wallet_balance_non_negative CHECK (balance >= 0);
ALTER TABLE wallets ADD CONSTRAINT chk_reserved_balance_non_negative CHECK (reserved_balance >= 0);
ALTER TABLE fraud_alerts ADD CONSTRAINT chk_risk_score_range CHECK (risk_score BETWEEN 0 AND 100);

-- Seed fraud rules
INSERT INTO fraud_rules (id, rule_type, name, description, parameters, severity) VALUES
(gen_random_uuid(), 'high_amount', 'High Amount Transaction', 'Triggers when transaction exceeds threshold', '{"threshold": 1000.00, "currency": "USD"}', 'high'),
(gen_random_uuid(), 'velocity', 'Transaction Velocity', 'Too many transactions in a window', '{"max_transactions": 10, "window_minutes": 10}', 'medium'),
(gen_random_uuid(), 'night_hour', 'Night Hours Transaction', 'Flags night transactions', '{"start_hour": 2, "end_hour": 6}', 'low'),
(gen_random_uuid(), 'structuring', 'Potential Structuring', 'Multiple near-threshold transactions', '{"threshold": 1000.00, "rounding_tolerance": 50.00, "count_threshold": 3}', 'high'),
(gen_random_uuid(), 'balance_anomaly', 'Unusual Balance Change', 'Large % balance change', '{"percentage_threshold": 50.0, "min_amount": 100.00}', 'medium');
