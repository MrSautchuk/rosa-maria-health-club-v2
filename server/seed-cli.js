// Restaura a demonstração: npm run seed
import { openDb } from './db.js';
import { seedDemo } from './seed.js';
import { config } from './config.js';

const db = openDb(config.dbFile);
seedDemo(db, config.uploadsDir);
console.log(`Dados de demonstração restaurados em ${config.dbFile}`);
