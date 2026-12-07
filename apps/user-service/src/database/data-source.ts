import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DataSource } from 'typeorm';
import { databaseConfigFromEnv } from '../config/database.config.js';

const database = databaseConfigFromEnv();
const rootDir = dirname(fileURLToPath(import.meta.url));

export default new DataSource({
  type: 'postgres',
  host: database.host,
  port: database.port,
  username: database.user,
  password: database.password,
  database: database.name,
  migrations: [join(rootDir, 'migrations', '*.{ts,js}')],
  entities: [],
});
