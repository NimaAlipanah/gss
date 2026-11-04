require('dotenv').config();

function getConfig() {
  const url = process.env.DATABASE_URL;
  if (url) {
    try {
      const u = new URL(url);
      return {
        username: decodeURIComponent(u.username || 'postgres'),
        password: decodeURIComponent(u.password || ''),
        database: u.pathname ? u.pathname.replace(/^\//, '') || 'sso' : 'sso',
        host: u.hostname || 'localhost',
        port: parseInt(u.port || '5432', 10),
        dialect: 'postgres',
        logging: process.env.DB_LOGGING === 'true' ? console.log : false,
      };
    } catch (_) {
      return { url, use_env_variable: 'DATABASE_URL', dialect: 'postgres' };
    }
  }
  return {
    username: process.env.DB_USER || 'postgres',
    password: String(process.env.DB_PASSWORD ?? ''),
    database: process.env.DB_NAME || 'sso',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    dialect: 'postgres',
    logging: process.env.DB_LOGGING === 'true' ? console.log : false,
  };
}

const config = getConfig();
module.exports = {
  development: config,
  test: config,
  production: config,
};
