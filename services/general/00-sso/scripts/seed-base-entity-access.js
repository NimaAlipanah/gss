#!/usr/bin/env node
'use strict';

/**
 * درج قانون دسترسی Gateway برای /api/v1/base-entity در جدول api_access_rules.
 * با dotenv از .env همان پوشهٔ پروژه استفاده می‌کند.
 * اجرا: از پوشه 00-sso اجرا کنید: node -r dotenv/config scripts/seed-base-entity-access.js
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const { Client } = require('pg');

const DATABASE_URL = process.env.DATABASE_URL;
const dbConfig = DATABASE_URL
  ? { connectionString: DATABASE_URL }
  : {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME || 'sso',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
    };

async function run() {
  const client = new Client(dbConfig);
  try {
    await client.connect();
    const res = await client.query(
      `INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
       SELECT $1::text, $2::text, $3::jsonb, $4::boolean, now(), now()
       WHERE NOT EXISTS (SELECT 1 FROM api_access_rules WHERE path_prefix = $1)`,
      ['/api/v1/base-entity', '*', JSON.stringify([]), true]
    );
    if (res.rowCount > 0) {
      console.log('قانون دسترسی /api/v1/base-entity با موفقیت اضافه شد.');
    } else {
      console.log('قانون دسترسی /api/v1/base-entity از قبل وجود دارد.');
    }
  } catch (err) {
    console.error('خطا:', err.message || err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

run();
