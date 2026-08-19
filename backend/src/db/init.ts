import fs from 'fs';
import path from 'path';
import pool from '../config/db';

async function initializeDatabase() {
  try {
    console.log('Initializing PostgreSQL database tables...');
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    // Run the entire schema SQL script
    await pool.query(schemaSql);

    console.log('Database tables initialized successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Failed to initialize database tables:', error);
    process.exit(1);
  }
}

initializeDatabase();
