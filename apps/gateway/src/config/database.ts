import { Sequelize } from 'sequelize';

/**
 * اتصال Gateway به دیتابیس قوانین دسترسی (همان دیتابیس سرویس SSO).
 * از GATEWAY_DATABASE_URL یا DATABASE_URL استفاده می‌کند.
 */
function createSequelize(): Sequelize {
  const url = process.env.GATEWAY_DATABASE_URL || process.env.DATABASE_URL;
  if (url) {
    return new Sequelize(url, {
      dialect: 'postgres',
      logging: process.env.GATEWAY_DB_LOGGING === 'true' ? console.log : false,
    });
  }
  return new Sequelize({
    database: process.env.GATEWAY_DB_NAME || process.env.DB_NAME || 'sso',
    username: process.env.GATEWAY_DB_USER || process.env.DB_USER || 'postgres',
    password: process.env.GATEWAY_DB_PASSWORD ?? process.env.DB_PASSWORD ?? '',
    host: process.env.GATEWAY_DB_HOST || process.env.DB_HOST || 'localhost',
    port: parseInt(
      process.env.GATEWAY_DB_PORT || process.env.DB_PORT || '5432',
      10
    ),
    dialect: 'postgres',
    logging: process.env.GATEWAY_DB_LOGGING === 'true' ? console.log : false,
  });
}

export const sequelize = createSequelize();
