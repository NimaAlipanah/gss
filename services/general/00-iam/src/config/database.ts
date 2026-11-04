import { Sequelize } from 'sequelize';

/**
 * اتصال به همان دیتابیس سرویس SSO (جداول api_access_rules، roles و غیره).
 */
function createSequelize(): Sequelize {
  const url = process.env.DATABASE_URL || process.env.SSO_DATABASE_URL;
  if (url) {
    return new Sequelize(url, {
      dialect: 'postgres',
      logging: process.env.DB_LOGGING === 'true' ? console.log : false,
    });
  }
  return new Sequelize({
    database: process.env.DB_NAME || 'sso',
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    dialect: 'postgres',
    logging: process.env.DB_LOGGING === 'true' ? console.log : false,
  });
}

export const sequelize = createSequelize();
