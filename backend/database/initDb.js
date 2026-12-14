import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { getDbConfig } from '../config/mysql.js';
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

async function upgradeExistingParentsTable(connection, dbName, seedDemoAccount = true) {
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

  if (!colMap.has('role')) {
    console.log('🛡️  Upgrading parents table: adding role column (parent | admin | owner)...');
    await connection.query(
      `ALTER TABLE parents ADD COLUMN role ENUM('parent', 'admin', 'owner') NOT NULL DEFAULT 'parent' AFTER pin_code`
    );
    await connection.query(
      `UPDATE parents SET role = 'owner' WHERE email = ? OR id = 1`,
      [DEMO_PARENT_EMAIL]
    );
  }

  if (!colMap.has('email_verified')) {
    console.log('✉️  Upgrading parents table: adding email_verified column...');
    await connection.query(
      `ALTER TABLE parents ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE AFTER role`
    );
    await connection.query(
      `UPDATE parents SET email_verified = TRUE WHERE email = ? OR id = 1`,
      [DEMO_PARENT_EMAIL]
    );
  }

  if (!colMap.has('coppa_consent_at')) {
    console.log('🛡️  Upgrading parents table: adding COPPA consent columns...');
    await connection.query(
      `ALTER TABLE parents
       ADD COLUMN coppa_consent_at TIMESTAMP NULL AFTER email_verified,
       ADD COLUMN coppa_consent_version VARCHAR(32) NULL AFTER coppa_consent_at,
       ADD COLUMN coppa_consent_ip VARCHAR(64) NULL AFTER coppa_consent_version`
    );
  }

  if (!colMap.has('approval_status')) {
    console.log('🛡️  Upgrading parents table: adding approval_status and last_login_at columns...');
    await connection.query(
      `ALTER TABLE parents
       ADD COLUMN approval_status ENUM('approved', 'pending', 'rejected') NOT NULL DEFAULT 'approved' AFTER role,
       ADD COLUMN approved_at TIMESTAMP NULL AFTER approval_status,
       ADD COLUMN approved_by INT UNSIGNED NULL AFTER approved_at,
       ADD COLUMN rejection_reason VARCHAR(255) NULL AFTER approved_by,
       ADD COLUMN last_login_at TIMESTAMP NULL AFTER rejection_reason`
    );
  } else if (!colMap.has('last_login_at')) {
    await connection.query(
      `ALTER TABLE parents
       ADD COLUMN last_login_at TIMESTAMP NULL AFTER rejection_reason`
    );
  }

  const pinCol = colMap.get('pin_code');
  if (pinCol && Number(pinCol.CHARACTER_MAXIMUM_LENGTH || 0) < 200) {
    console.log('🔐 Upgrading parents table: widening pin_code column for hashed PINs...');
    await connection.query(
      `ALTER TABLE parents MODIFY COLUMN pin_code VARCHAR(255) NOT NULL DEFAULT '1234'`
    );
  }

  if (seedDemoAccount) {
    // Ensure seeded demo parent has hashed password + hashed 4-digit PIN (dev/demo only)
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

  if (!existing.has('equipped_vehicle')) {
    console.log('🏎️ Upgrading students table: adding multi-slot Showroom columns...');
    await connection.query(
      `ALTER TABLE \`${dbName}\`.students ADD COLUMN equipped_vehicle VARCHAR(64) NULL DEFAULT NULL AFTER equipped_owl_item`
    );
  }
  if (!existing.has('equipped_toy')) {
    await connection.query(
      `ALTER TABLE \`${dbName}\`.students ADD COLUMN equipped_toy VARCHAR(64) NULL DEFAULT NULL AFTER equipped_vehicle`
    );
  }
  if (!existing.has('equipped_pet')) {
    await connection.query(
      `ALTER TABLE \`${dbName}\`.students ADD COLUMN equipped_pet VARCHAR(64) NULL DEFAULT NULL AFTER equipped_toy`
    );
  }
  if (!existing.has('equipped_theme')) {
    await connection.query(
      `ALTER TABLE \`${dbName}\`.students ADD COLUMN equipped_theme VARCHAR(64) NOT NULL DEFAULT 'theme_study_loft' AFTER equipped_pet`
    );
  }

  if (!existing.has('reading_check_mode')) {
    console.log('📖 Upgrading students table: adding reading_check_mode column...');
    await connection.query(
      `ALTER TABLE \`${dbName}\`.students ADD COLUMN reading_check_mode ENUM('manual', 'auto_on_stop', 'hands_free') NOT NULL DEFAULT 'auto_on_stop' AFTER equipped_theme`
    );
  }
}

async function upgradeExistingUnlockedItemsTable(connection, dbName) {
  const [cols] = await connection.query(
    `SELECT DATA_TYPE, COLUMN_TYPE
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'student_unlocked_items' AND COLUMN_NAME = 'category'`,
    [dbName]
  );
  if (cols.length === 0) return;
  const dataType = String(cols[0].DATA_TYPE || '').toLowerCase();
  if (dataType === 'enum') {
    console.log('🛍️ Upgrading student_unlocked_items.category from ENUM to VARCHAR(40)...');
    await connection.query(
      `ALTER TABLE \`${dbName}\`.student_unlocked_items MODIFY COLUMN category VARCHAR(40) NOT NULL`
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
  const rawSql = await fs.readFile(schemaPath, 'utf8');
  const dbConfig = getDbConfig();
  const dbName = dbConfig.database;

  const isProd = process.env.NODE_ENV === 'production';
  const seedDemoAccount =
    !isProd || String(process.env.SEED_DEMO_ACCOUNT || '').toLowerCase() === 'true';

  // In production, run only DDL tables (skip seeded demo parent/student credentials)
  const ddlAndOptionalSeed = seedDemoAccount
    ? rawSql
    : rawSql.split(/--\s*SEED DATA:/i)[0];

  // Strip hardcoded CREATE DATABASE / USE virtual_tutor_db so managed MySQL databases (e.g. Railway `railway`) work seamlessly
  const sql = ddlAndOptionalSeed
    .replace(/CREATE\s+DATABASE\s+IF\s+NOT\s+EXISTS\s+`?virtual_tutor_db`?[\s\S]*?;/i, '')
    .replace(/USE\s+`?virtual_tutor_db`?\s*;/i, '');

  const connection = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    ...(dbConfig.ssl ? { ssl: dbConfig.ssl } : {}),
    multipleStatements: true,
  });

  try {
    console.log(`🦉 Connecting to MySQL (${dbConfig.host}:${dbConfig.port}) and initializing database "${dbName}"...`);
    try {
      await connection.query(
        `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
    } catch (err) {
      if (err?.code !== 'ER_DBACCESS_DENIED_ERROR' && err?.code !== 'ER_ACCESS_DENIED_ERROR') {
        throw err;
      }
      console.log(`ℹ️  Skipping CREATE DATABASE (using pre-provisioned database "${dbName}")`);
    }

    await connection.query(`USE \`${dbName}\``);
    // Upgrade existing tables before running seed INSERTs in schema.sql
    await upgradeExistingStudentsTable(connection, dbName);
    await connection.query(sql);
    await connection.query(`USE \`${dbName}\``);
    await upgradeExistingParentsTable(connection, dbName, seedDemoAccount);
    await upgradeExistingStudentsTable(connection, dbName);
    await upgradeExistingUnlockedItemsTable(connection, dbName);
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
