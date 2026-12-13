-- DATABASE SHARED FUND / SHAREFUND

-- 1. Tabel pengguna
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabel grup tabungan
CREATE TABLE savings_groups (
    group_id SERIAL PRIMARY KEY,
    group_name VARCHAR(100) NOT NULL,
    purpose TEXT,
    target_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
    creator_id INT NOT NULL REFERENCES users(user_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CHECK (target_amount >= 0)
);

-- 3. Tabel anggota grup
CREATE TABLE group_members (
    member_id SERIAL PRIMARY KEY,
    group_id INT NOT NULL REFERENCES savings_groups(group_id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    member_role VARCHAR(20) DEFAULT 'member',
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (group_id, user_id),
    CHECK (member_role IN ('creator', 'member'))
);

-- 4. Tabel transaksi
CREATE TABLE transactions (
    transaction_id SERIAL PRIMARY KEY,
    group_id INT NOT NULL REFERENCES savings_groups(group_id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(user_id),
    transaction_type VARCHAR(20) NOT NULL,
    amount NUMERIC(15,2) NOT NULL,
    description TEXT,
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CHECK (transaction_type IN ('income', 'expense')),
    CHECK (amount > 0)
);

-- 5. View untuk menghitung saldo otomatis
CREATE VIEW group_balances AS
SELECT
    g.group_id,
    g.group_name,
    g.target_amount,
    COALESCE(
        SUM(
            CASE
                WHEN t.transaction_type = 'income' THEN t.amount
                WHEN t.transaction_type = 'expense' THEN -t.amount
                ELSE 0
            END
        ), 0
    ) AS current_balance
FROM savings_groups g
LEFT JOIN transactions t ON g.group_id = t.group_id
GROUP BY g.group_id, g.group_name, g.target_amount;
