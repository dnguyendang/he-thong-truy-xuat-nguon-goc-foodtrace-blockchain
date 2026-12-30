-- FOODTRACE: lược đồ cơ sở dữ liệu PostgreSQL

CREATE TABLE IF NOT EXISTS enterprises (
    id              SERIAL PRIMARY KEY,
    code            VARCHAR(20)  NOT NULL UNIQUE,
    name            VARCHAR(200) NOT NULL,
    tax_code        VARCHAR(20)  NOT NULL UNIQUE,
    type            VARCHAR(20)  NOT NULL CHECK (type IN ('FARM', 'SUPPLIER', 'PROCESSOR', 'SCHOOL')),
    address         VARCHAR(300) NOT NULL,
    province        VARCHAR(100) NOT NULL DEFAULT '',
    latitude        DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude       DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    phone           VARCHAR(30)  NOT NULL DEFAULT '',
    description     TEXT         NOT NULL DEFAULT '',
    can_produce     BOOLEAN      NOT NULL DEFAULT FALSE,
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    wallet_index    INTEGER      NOT NULL UNIQUE,
    wallet_address  VARCHAR(42)  NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id              SERIAL PRIMARY KEY,
    username        VARCHAR(50)  NOT NULL UNIQUE,
    password_hash   VARCHAR(100) NOT NULL,
    full_name       VARCHAR(150) NOT NULL DEFAULT '',
    role            VARCHAR(20)  NOT NULL CHECK (role IN ('ADMIN', 'ENTERPRISE')),
    enterprise_id   INTEGER REFERENCES enterprises(id),
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CHECK ((role = 'ADMIN' AND enterprise_id IS NULL) OR (role = 'ENTERPRISE' AND enterprise_id IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS products (
    id              SERIAL PRIMARY KEY,
    code            VARCHAR(20)  NOT NULL UNIQUE,
    name            VARCHAR(150) NOT NULL,
    category        VARCHAR(50)  NOT NULL,
    unit            VARCHAR(20)  NOT NULL,
    description     TEXT         NOT NULL DEFAULT '',
    image_url       VARCHAR(300) NOT NULL DEFAULT '',
    shelf_life_days INTEGER      NOT NULL DEFAULT 7 CHECK (shelf_life_days > 0),
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS batches (
    id              SERIAL PRIMARY KEY,
    code            VARCHAR(30)  NOT NULL UNIQUE,
    product_id      INTEGER      NOT NULL REFERENCES products(id),
    product_name    VARCHAR(150) NOT NULL,
    enterprise_id   INTEGER      NOT NULL REFERENCES enterprises(id),
    kind            VARCHAR(20)  NOT NULL CHECK (kind IN ('PRODUCTION', 'PROCESSED')),
    quantity        NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
    unit            VARCHAR(20)  NOT NULL,
    production_date DATE         NOT NULL,
    expiry_date     DATE         NOT NULL,
    location        VARCHAR(300) NOT NULL,
    note            TEXT         NOT NULL DEFAULT '',
    image_url       VARCHAR(300) NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ  NOT NULL,
    is_recalled     BOOLEAN      NOT NULL DEFAULT FALSE,
    recall_reason   TEXT         NOT NULL DEFAULT '',
    recalled_at     TIMESTAMPTZ,
    data_hash       VARCHAR(66)  NOT NULL,
    tx_hash         VARCHAR(66)  NOT NULL DEFAULT '',
    CHECK (expiry_date >= production_date)
);

-- Quan hệ nguồn gốc: output_batch được tạo từ input_batch với quantity_used
CREATE TABLE IF NOT EXISTS batch_inputs (
    id                  SERIAL PRIMARY KEY,
    output_batch_id     INTEGER NOT NULL REFERENCES batches(id),
    input_batch_id      INTEGER NOT NULL REFERENCES batches(id),
    quantity_used       NUMERIC(14,3) NOT NULL CHECK (quantity_used > 0),
    supplier_id         INTEGER NOT NULL REFERENCES enterprises(id),
    UNIQUE (output_batch_id, input_batch_id),
    CHECK (output_batch_id <> input_batch_id)
);
CREATE INDEX IF NOT EXISTS idx_batch_inputs_input ON batch_inputs(input_batch_id);

CREATE TABLE IF NOT EXISTS shipments (
    id                  SERIAL PRIMARY KEY,
    code                VARCHAR(30) NOT NULL UNIQUE,
    from_enterprise_id  INTEGER NOT NULL REFERENCES enterprises(id),
    to_enterprise_id    INTEGER NOT NULL REFERENCES enterprises(id),
    status              VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
    shipped_at          TIMESTAMPTZ NOT NULL,
    closed_at           TIMESTAMPTZ,
    vehicle             VARCHAR(150) NOT NULL DEFAULT '',
    note                TEXT NOT NULL DEFAULT '',
    receipt_note        TEXT NOT NULL DEFAULT '',
    has_discrepancy     BOOLEAN NOT NULL DEFAULT FALSE,
    data_hash           VARCHAR(66) NOT NULL,
    receipt_hash        VARCHAR(66) NOT NULL DEFAULT '',
    tx_hash             VARCHAR(66) NOT NULL DEFAULT '',
    receipt_tx_hash     VARCHAR(66) NOT NULL DEFAULT '',
    CHECK (from_enterprise_id <> to_enterprise_id)
);

CREATE TABLE IF NOT EXISTS shipment_items (
    id                  SERIAL PRIMARY KEY,
    shipment_id         INTEGER NOT NULL REFERENCES shipments(id),
    batch_id            INTEGER NOT NULL REFERENCES batches(id),
    quantity            NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
    received_quantity   NUMERIC(14,3) CHECK (received_quantity IS NULL OR (received_quantity >= 0 AND received_quantity <= quantity)),
    UNIQUE (shipment_id, batch_id)
);
CREATE INDEX IF NOT EXISTS idx_shipment_items_batch ON shipment_items(batch_id);

-- Tồn kho theo từng doanh nghiệp và từng lô
CREATE TABLE IF NOT EXISTS inventory (
    enterprise_id   INTEGER NOT NULL REFERENCES enterprises(id),
    batch_id        INTEGER NOT NULL REFERENCES batches(id),
    quantity        NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (enterprise_id, batch_id)
);

CREATE TABLE IF NOT EXISTS blockchain_transactions (
    id              SERIAL PRIMARY KEY,
    tx_hash         VARCHAR(66) NOT NULL UNIQUE,
    block_number    INTEGER NOT NULL,
    method          VARCHAR(50) NOT NULL,
    from_address    VARCHAR(42) NOT NULL,
    enterprise_id   INTEGER REFERENCES enterprises(id),
    ref_code        VARCHAR(50) NOT NULL DEFAULT '',
    data_hash       VARCHAR(66) NOT NULL DEFAULT '',
    gas_used        BIGINT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS batch_events (
    id              SERIAL PRIMARY KEY,
    event_code      VARCHAR(50) NOT NULL UNIQUE,
    batch_id        INTEGER NOT NULL REFERENCES batches(id),
    enterprise_id   INTEGER REFERENCES enterprises(id),
    shipment_id     INTEGER REFERENCES shipments(id),
    type            VARCHAR(20) NOT NULL CHECK (type IN ('PRODUCED', 'CREATED', 'SHIPPED', 'RECEIVED', 'REJECTED', 'RECALLED', 'ADJUSTED')),
    title           VARCHAR(300) NOT NULL,
    description     TEXT NOT NULL DEFAULT '',
    payload         JSONB NOT NULL DEFAULT '{}'::jsonb,
    occurred_at     TIMESTAMPTZ NOT NULL,
    data_hash       VARCHAR(66) NOT NULL,
    tx_hash         VARCHAR(66) NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_batch_events_batch ON batch_events(batch_id);

CREATE TABLE IF NOT EXISTS settings (
    key     VARCHAR(50) PRIMARY KEY,
    value   TEXT NOT NULL
);

-- Nhật ký lệnh gọi hợp đồng để khôi phục trạng thái Hardhat khi khởi động lại
CREATE TABLE IF NOT EXISTS chain_journal (
    id          SERIAL PRIMARY KEY,
    wallet_index INTEGER NOT NULL,
    method      VARCHAR(50) NOT NULL,
    args        JSONB NOT NULL,
    tx_hash     VARCHAR(66) NOT NULL
);
