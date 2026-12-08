-- ============================================================
-- Cosmic Tools All In One — Database Schema
-- Engine: SQLite (dev) / PostgreSQL (prod) compatible
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    username        TEXT    UNIQUE NOT NULL,
    email           TEXT    UNIQUE NOT NULL,
    password_hash   TEXT    NOT NULL,
    is_admin        INTEGER NOT NULL DEFAULT 0,
    is_banned       INTEGER NOT NULL DEFAULT 0,
    coins           INTEGER NOT NULL DEFAULT 0,
    plan            TEXT    NOT NULL DEFAULT 'none', -- none | starter | professional | vip
    plan_expires_at TEXT,                            -- NULL = lifetime (vip)
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    last_login      TEXT
);

CREATE TABLE IF NOT EXISTS plans (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    slug            TEXT    UNIQUE NOT NULL,  -- starter | professional | vip
    name            TEXT    NOT NULL,
    price_coins     INTEGER NOT NULL,
    duration_days   INTEGER,                 -- NULL = lifetime
    description     TEXT,
    badge_color     TEXT    DEFAULT '#ffffff',
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tools (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    slug            TEXT    UNIQUE NOT NULL,
    name            TEXT    NOT NULL,
    description     TEXT,
    category        TEXT    NOT NULL DEFAULT 'general',
    required_plan   TEXT    NOT NULL DEFAULT 'starter', -- starter | professional | vip
    icon            TEXT    DEFAULT 'terminal',
    is_active       INTEGER NOT NULL DEFAULT 1,
    sort_order      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tool_runs (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id         INTEGER NOT NULL REFERENCES users(id),
    tool_id         INTEGER REFERENCES tools(id),
    input_data      TEXT,
    output_data     TEXT,
    status          TEXT    NOT NULL DEFAULT 'done',
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    finished_at     TEXT
);

CREATE TABLE IF NOT EXISTS coin_packages (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT    NOT NULL,
    coins           INTEGER NOT NULL,
    price_php       REAL    NOT NULL,
    is_active       INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS payment_requests (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id         INTEGER NOT NULL REFERENCES users(id),
    package_id      INTEGER REFERENCES coin_packages(id),
    coins_requested INTEGER NOT NULL,
    amount_php      REAL    NOT NULL,
    reference_code  TEXT,
    notes           TEXT,
    status          TEXT    NOT NULL DEFAULT 'pending', -- pending | approved | rejected
    admin_note      TEXT,
    screenshot_path TEXT,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    reviewed_at     TEXT,
    reviewed_by     INTEGER REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS sessions (
    id              TEXT    PRIMARY KEY,
    user_id         INTEGER NOT NULL REFERENCES users(id),
    expires_at      TEXT    NOT NULL,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS checker_jobs (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id         INTEGER NOT NULL REFERENCES users(id),
    combo_text      TEXT,
    total_lines     INTEGER NOT NULL DEFAULT 0,
    processed       INTEGER NOT NULL DEFAULT 0,
    valid_count     INTEGER NOT NULL DEFAULT 0,
    invalid_count   INTEGER NOT NULL DEFAULT 0,
    clean_count     INTEGER NOT NULL DEFAULT 0,
    status          TEXT    NOT NULL DEFAULT 'queued', -- queued | running | done | error
    result_json     TEXT,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    finished_at     TEXT
);

CREATE TABLE IF NOT EXISTS proxy_checks (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id         INTEGER NOT NULL REFERENCES users(id),
    proxy_list      TEXT,
    total           INTEGER NOT NULL DEFAULT 0,
    processed       INTEGER NOT NULL DEFAULT 0,
    alive           INTEGER NOT NULL DEFAULT 0,
    dead            INTEGER NOT NULL DEFAULT 0,
    status          TEXT    NOT NULL DEFAULT 'queued',
    result_json     TEXT,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    finished_at     TEXT
);

CREATE TABLE IF NOT EXISTS activity_log (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id         INTEGER REFERENCES users(id),
    action          TEXT    NOT NULL,
    detail          TEXT,
    ip_address      TEXT,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ── Seed data ──────────────────────────────────────────────────────────────

INSERT OR IGNORE INTO users (username, email, password_hash, is_admin, coins, plan)
VALUES ('CosmicAdmin', 'admin@cosmictools.dev',
        'pbkdf2:sha256:260000$cosmicadmin$a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3',
        1, 999999, 'vip');

INSERT OR IGNORE INTO plans (slug, name, price_coins, duration_days, description, badge_color) VALUES
    ('starter',      'Starter',          500,  30,   'Basic tools for beginners. Monthly access.',          '#a1a1aa'),
    ('professional', 'Professional',     1500, 30,   'Exclusive checker & proxy tools. Monthly access.',    '#e4e4e7'),
    ('vip',          'Development VIP',  5000, NULL, 'All tools unlocked. Lifetime access.',                '#ffffff');

INSERT OR IGNORE INTO coin_packages (name, coins, price_php) VALUES
    ('Starter Pack',       500,  150.00),
    ('Value Pack',        1500,  400.00),
    ('Pro Pack',          5000, 1200.00),
    ('Mega Pack',        10000, 2200.00);

INSERT OR IGNORE INTO tools (slug, name, description, category, required_plan, icon, sort_order) VALUES
    ('garena-checker',    'Garena Account Checker', 'Check Garena accounts for CODM, Free Fire and more. Multi-thread support.',          'checker', 'professional', 'shield-check',  1),
    ('proxy-checker',     'Proxy Checker',          'Validate HTTP/SOCKS4/SOCKS5 proxies for speed and anonymity.',                       'proxy',   'starter',      'globe',         2),
    ('combo-cleaner',     'Combo Cleaner',          'Remove duplicates, fix encoding, sort credential lists.',                             'utility', 'starter',      'filter',        3),
    ('codm-info',         'CODM Info Lookup',       'Fetch CODM account details by UID including level, server, and game stats.',          'checker', 'professional', 'gamepad-2',     4),
    ('freefire-checker',  'Free Fire Checker',      'Dedicated Free Fire account validity checker.',                                       'checker', 'professional', 'flame',         5),
    ('proxy-scraper',     'Proxy Scraper',          'Scrape fresh proxies from public sources automatically.',                             'proxy',   'professional', 'download',      6),
    ('email-validator',   'Email Validator',        'Bulk email format and MX record validation.',                                         'utility', 'starter',      'mail',          7),
    ('hash-tools',        'Hash Tools',             'MD5, SHA1, SHA256 generator and identifier.',                                         'utility', 'starter',      'hash',          8),
    ('ip-lookup',         'IP Lookup',              'Get geolocation, ISP, and threat info for any IP address.',                           'utility', 'starter',      'map-pin',       9),
    ('bulk-proxy-tester', 'Bulk Proxy Tester',      'Test thousands of proxies concurrently with speed metrics.',                          'proxy',   'vip',          'zap',           10),
    ('account-gen',       'Account Generator',      'Generate test account credential formats for development.',                           'dev',     'vip',          'cpu',           11),
    ('api-tester',        'API Tester',             'Full HTTP request builder — headers, body, auth. Dev utility.',                       'dev',     'vip',          'code',          12);
