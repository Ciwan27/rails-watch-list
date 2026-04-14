require('dotenv').config();
const db = require('./index');

const migrations = `
  CREATE TABLE IF NOT EXISTS documents (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(255) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    path        VARCHAR(512) NOT NULL,
    mime_type   VARCHAR(100),
    size        BIGINT,
    category    VARCHAR(100) NOT NULL DEFAULT 'Administratif',
    notes       TEXT,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(category);
  CREATE INDEX IF NOT EXISTS idx_documents_created_at ON documents(created_at);

  CREATE TABLE IF NOT EXISTS finance_entries (
    id          SERIAL PRIMARY KEY,
    entity      VARCHAR(50) NOT NULL CHECK (entity IN ('Perso', 'Ali Baba Kebab')),
    type        VARCHAR(10) NOT NULL CHECK (type IN ('in', 'out')),
    amount      NUMERIC(12, 2) NOT NULL,
    label       VARCHAR(255) NOT NULL,
    date        DATE NOT NULL,
    month       SMALLINT NOT NULL,
    year        SMALLINT NOT NULL,
    document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_finance_entity ON finance_entries(entity);
  CREATE INDEX IF NOT EXISTS idx_finance_year_month ON finance_entries(year, month);
`;

async function migrate() {
  try {
    console.log('Running migrations...');
    await db.query(migrations);
    console.log('Migrations complete.');
  } catch (err) {
    console.error('Migration error:', err);
    process.exit(1);
  } finally {
    db.pool.end();
  }
}

migrate();
