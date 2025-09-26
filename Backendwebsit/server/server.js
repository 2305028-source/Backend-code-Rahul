import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mysql from 'mysql2/promise';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const BASE_PORT = Number(process.env.PORT) || 3001;

app.use(cors({ origin: true }));
app.use(express.json());

// MySQL pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'portfolio',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Health check
app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 as ok');
    res.json({ ok: true, db: rows[0].ok === 1 });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'DB not reachable' });
  }
});

// Serve frontend static files (index.html, styles, script, assets)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '..'); // project root with index.html
app.use(express.static(publicDir));

// Fallback to index.html for root
app.get('/', (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

// Contact endpoint
app.post('/api/contact', async (req, res) => {
  const { name, email, message } = req.body || {};

  if (!name || !email || !message) {
    return res.status(400).json({ ok: false, error: 'Missing fields' });
  }

  try {
    const sql = 'INSERT INTO contacts (name, email, message) VALUES (?, ?, ?)';
    await pool.execute(sql, [name, email, message]);
    res.json({ ok: true });
  } catch (err) {
    console.error('Insert error', err);
    res.status(500).json({ ok: false, error: 'Failed to save message' });
  }
});

function startServer(port) {
  const server = app
    .listen(port, () => {
      console.log(`Server running on http://localhost:${port}`);
    })
    .on('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        const nextPort = port + 1;
        if (nextPort <= BASE_PORT + 10) {
          console.warn(`Port ${port} in use. Trying ${nextPort}...`);
          startServer(nextPort);
        } else {
          console.error('No available port found in range. Set PORT in .env');
          process.exit(1);
        }
      } else {
        throw err;
      }
    });
  return server;
}

startServer(BASE_PORT);


