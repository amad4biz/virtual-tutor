import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { hashSecret, isHashedSecret } from '../utils/password.js';
import { seedK6Content } from './seedContent.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..', '..');

// Load .env from monorepo root (or fallback to backend/.env)
dotenv.config({ path: path.join(rootDir, '.env') });
dotenv.config({ path: path.join(rootDir, 'backend', '.env') });

const DEMO_PARENT_EMAIL = 'jordan.rivera@professorowl.app';
const DEMO_PARENT_PASSWORD = process.env.DEMO_PARENT_PASSWORD || 'OwlTutor123!';
const DEMO_PARENT_PIN = '1234';

async function upgradeExistingParentsTable(connection, dbName) {
  const [cols] = await connection.query(
    `SELECT COLUMN_NAME, CHARACTER_MAXIMUM_LENGTH
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'parents'`,
    [dbName]
  );

  const colMap = new Map(cols.map((c) => [c.COLUMN_NAME, c]));

  if (!colMap.has('password_hash')) {
    console.log('🔐 Upgrading parents table: adding password_hash column...');
    await connection.query(
      `ALTER TABLE parents ADD COLUMN password_hash VARCHAR(255) NOT NULL DEFAULT '' AFTER name`
    );
  }

  if (!colMap.has('updated_at')) {
    await connection.query(
      `ALTER TABLE parents ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at`
    );
  }

  const pinCol = colMap.get('pin_code');
  if (pinCol && Number(pinCol.CHARACTER_MAXIMUM_LENGTH || 0) < 200) {
    console.log('🔐 Upgrading parents table: widening pin_code column for hashed PINs...');
    await connection.query(
      `ALTER TABLE parents MODIFY COLUMN pin_code VARCHAR(255) NOT NULL DEFAULT '1234'`
    );
  }

  // Ensure seeded demo parent has hashed password + hashed 4-digit PIN
  const [parents] = await connection.query(
    'SELECT id, email, password_hash, pin_code FROM parents WHERE email = ? LIMIT 1',
    [DEMO_PARENT_EMAIL]
  );

  if (parents.length > 0) {
    const demo = parents[0];
    const nextPasswordHash = demo.password_hash ? demo.password_hash : hashSecret(DEMO_PARENT_PASSWORD);
    const nextPinHash = isHashedSecret(demo.pin_code)
      ? demo.pin_code
      : hashSecret(demo.pin_code || DEMO_PARENT_PIN);

    if (nextPasswordHash !== demo.password_hash || nextPinHash !== demo.pin_code) {
      await connection.query(
        'UPDATE parents SET password_hash = ?, pin_code = ? WHERE id = ?',
        [nextPasswordHash, nextPinHash, demo.id]
      );
      console.log(`🔑 Seeded demo parent credentials ready (${DEMO_PARENT_EMAIL} / ${DEMO_PARENT_PASSWORD}, PIN: ${DEMO_PARENT_PIN})`);
    }
  }
}

async function upgradeExistingStudentsTable(connection, dbName) {
  const [cols] = await connection.query(
    `SELECT COLUMN_NAME
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'students'`,
    [dbName]
  );

  // Table doesn't exist yet on a brand-new install
  if (cols.length === 0) return;

  const existing = new Set(cols.map((c) => c.COLUMN_NAME));

  if (!existing.has('stars_balance')) {
    console.log('⭐ Upgrading students table: adding stars_balance column...');
    await connection.query(
      `ALTER TABLE \`${dbName}\`.students ADD COLUMN stars_balance INT UNSIGNED NOT NULL DEFAULT 0 AFTER stars_total`
    );
    await connection.query(`UPDATE \`${dbName}\`.students SET stars_balance = stars_total`);
  }

  if (!existing.has('equipped_owl_item')) {
    console.log('🦉 Upgrading students table: adding equipped_owl_item column...');
    await connection.query(
      `ALTER TABLE \`${dbName}\`.students ADD COLUMN equipped_owl_item VARCHAR(64) NOT NULL DEFAULT 'classic_cap' AFTER stars_balance`
    );
  }
}

async function upgradeExistingChallengesTable(connection, dbName) {
  const [cols] = await connection.query(
    `SELECT COLUMN_TYPE
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'family_challenges' AND COLUMN_NAME = 'goal_type'`,
    [dbName]
  );

  if (cols.length === 0) return;
  const colType = String(cols[0].COLUMN_TYPE || '');
  if (!colType.includes('finance_lessons')) {
    console.log('💰 Upgrading family_challenges table: adding finance_lessons goal_type...');
    await connection.query(
      `ALTER TABLE \`${dbName}\`.family_challenges
       MODIFY COLUMN goal_type ENUM('stars_target', 'reading_streak_accuracy', 'math_sessions', 'quests_completed', 'finance_lessons') NOT NULL`
    );
  }
}

async function initDatabase() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf8');
  const dbName = process.env.DB_NAME || 'virtual_tutor_db';

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  try {
    console.log('🦉 Connecting to MySQL and initializing virtual_tutor_db...');
    // Upgrade existing tables before running seed INSERTs in schema.sql
    await upgradeExistingStudentsTable(connection, dbName);
    await connection.query(sql);
    await connection.query(`USE \`${dbName}\``);
    await upgradeExistingParentsTable(connection, dbName);
    await upgradeExistingStudentsTable(connection, dbName);
    await upgradeExistingChallengesTable(connection, dbName);
    await seedK6Content(connection);
    console.log('✅ Database schema, auth columns, rewards/quests tables, and K–6 library initialized successfully!');
  } finally {
    await connection.end();
  }
}

initDatabase().catch((err) => {
  console.error('❌ Failed to initialize database:', err.message);
  console.error('   Make sure MySQL 8+ is running and DB_* credentials in .env are valid.');
  process.exit(1);
});
