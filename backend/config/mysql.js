import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..', '..');

dotenv.config({ path: path.join(rootDir, '.env') });
dotenv.config({ path: path.join(rootDir, 'backend', '.env') });

export function getDbConfig() {
  const urlString = process.env.MYSQL_URL || process.env.DATABASE_URL || '';
  let parsed = null;
  if (urlString && urlString.startsWith('mysql')) {
    try {
      parsed = new URL(urlString);
    } catch {
      parsed = null;
    }
  }

  const useSsl = String(process.env.DB_SSL || '').toLowerCase() === 'true';

  return {
    host: process.env.DB_HOST || process.env.MYSQLHOST || parsed?.hostname || '127.0.0.1',
    port: Number(process.env.DB_PORT || process.env.MYSQLPORT || parsed?.port || 3306),
    user: process.env.DB_USER || process.env.MYSQLUSER || (parsed?.username ? decodeURIComponent(parsed.username) : 'root'),
    password:
      process.env.DB_PASSWORD ??
      process.env.MYSQLPASSWORD ??
      (parsed?.password ? decodeURIComponent(parsed.password) : ''),
    database:
      process.env.DB_NAME ||
      process.env.MYSQLDATABASE ||
      (parsed?.pathname ? parsed.pathname.replace(/^\//, '') : '') ||
      'virtual_tutor_db',
    ...(useSsl
      ? {
          ssl: {
            rejectUnauthorized: String(process.env.DB_SSL_REJECT_UNAUTHORIZED || 'true').toLowerCase() !== 'false',
          },
        }
      : {}),
  };
}

const pool = mysql.createPool({
  ...getDbConfig(),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  namedPlaceholders: true,
  timezone: 'Z',
});

export async function testDbConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    return true;
  } finally {
    conn.release();
  }
}

export default pool;
