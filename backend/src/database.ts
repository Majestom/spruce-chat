import { Pool } from "pg";

const pool = new Pool({
  host: "database",
  port: 5432,
  database: "chatapp",
  user: "chatuser",
  password: "chatpass",
});

export const db = {
  query: (text: string, params?: any[]) => pool.query(text, params),
};

export const initializeDatabase = async () => {
  const maxRetries = 10;
  const retryDelay = 2000;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await db.query("SELECT 1");

      await db.query(`
        CREATE TABLE IF NOT EXISTS users (
          id VARCHAR(50) PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      await db.query(`
        CREATE TABLE IF NOT EXISTS groups (
          id VARCHAR(50) PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      await db.query(`
        CREATE TABLE IF NOT EXISTS messages (
          id VARCHAR(50) PRIMARY KEY,
          group_id VARCHAR(50) REFERENCES groups(id),
          user_id VARCHAR(50) REFERENCES users(id),
          content TEXT NOT NULL,
          client_timestamp TIMESTAMP,
          server_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          sync_status VARCHAR(20) DEFAULT 'synced',
          local_sequence INTEGER,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      await db.query(`
        CREATE TABLE IF NOT EXISTS user_groups (
          user_id VARCHAR(50) REFERENCES users(id),
          group_id VARCHAR(50) REFERENCES groups(id),
          joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (user_id, group_id)
        )
      `);

      await db.query(`
        CREATE TABLE IF NOT EXISTS event_log (
          id VARCHAR(50) PRIMARY KEY,
          user_id VARCHAR(50) REFERENCES users(id),
          event_type VARCHAR(50) NOT NULL,
          event_data JSONB NOT NULL,
          client_timestamp TIMESTAMP,
          server_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          sync_status VARCHAR(20) DEFAULT 'pending',
          retry_count INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      await db.query(`
        CREATE TABLE IF NOT EXISTS sync_state (
          user_id VARCHAR(50) REFERENCES users(id),
          group_id VARCHAR(50) REFERENCES groups(id),
          last_sync_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          last_message_sequence INTEGER DEFAULT 0,
          PRIMARY KEY (user_id, group_id)
        )
      `);

      await db.query(`
        INSERT INTO users (id, name) VALUES 
          ('1', 'Alice'),
          ('2', 'Bob'),
          ('3', 'Charlie')
        ON CONFLICT (id) DO NOTHING
      `);

      console.log("Database initialized successfully");
      return;
    } catch (error) {
      console.log(
        `Database connection attempt ${attempt}/${maxRetries} failed. Retrying in ${
          retryDelay / 1000
        }s...`
      );

      if (attempt === maxRetries) {
        console.error(
          "Database initialization failed after all retries:",
          error
        );
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, retryDelay));
    }
  }
};
