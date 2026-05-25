import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

dotenv.config();

let sequelize;

const dbHost = process.env.DB_HOST;
const dbPort = process.env.DB_PORT || 5432;
const dbUser = process.env.DB_USER;
const dbPassword = process.env.DB_PASSWORD;
const dbName = process.env.DB_NAME || 'olt_manager';

if (dbHost && dbUser && dbPassword) {
  console.log(`[Database] Attempting connection to PostgreSQL at ${dbHost}:${dbPort}...`);
  sequelize = new Sequelize(dbName, dbUser, dbPassword, {
    host: dbHost,
    port: dbPort,
    dialect: 'postgres',
    logging: false,
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000
    }
  });
} else {
  console.log('[Database] PostgreSQL credentials missing or incomplete. Falling back to local SQLite...');
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: './olt_manager.sqlite',
    logging: false
  });
}

export default sequelize;
