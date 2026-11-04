import { Sequelize } from 'sequelize';

function createSequelize(dbname: string): Sequelize {
  const dbkey = dbname.toUpperCase();
  const url = process.env[`${dbkey}_DATABASE_URL`];

  if (url) {
    return new Sequelize(url, {
      dialect: 'postgres',
      logging: process.env.DB_LOGGING === 'true' ? console.log : false,
    });
  }
  return new Sequelize({
    database: process.env[`DB_NAME`] || dbname,
    username: process.env[`DB_USER`] || 'postgres',
    password: process.env[`DB_PASSWORD`] || '',
    host: process.env[`DB_HOST`] || 'localhost',
    port: parseInt(process.env[`DB_PORT`] || '5432', 10),
    dialect: 'postgres',
    logging: process.env.DB_LOGGING === 'true' ? console.log : false,
  });
}

export const ssoSequelize = createSequelize('sso');
export const baseEntitySequelize = createSequelize('base_entity');
