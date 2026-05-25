import express from 'express';
import cors from 'cors';
import http from 'http';
import dotenv from 'dotenv';
import initDb from './config/initDb.js';
import { initWebSocketServer } from './services/ws.js';
import { startPoller } from './services/poller/poller.js';

// Route imports
import authRoutes from './routes/auth.js';
import oltRoutes from './routes/olts.js';
import onusRoutes from './routes/onus.js';
import alarmRoutes from './routes/alarms.js';
import dashboardRoutes from './routes/dashboard.js';
import logsRoutes from './routes/logs.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/olts', oltRoutes);
app.use('/api/onus', onusRoutes);
app.use('/api/alarms', alarmRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/logs', logsRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date() });
});

// Create Server
const server = http.createServer(app);

// Initialize WebSockets
initWebSocketServer(server);

// Start Application
async function startApp() {
  try {
    // 1. Sync & Seed Database
    await initDb();

    // 2. Start HTTP listener
    server.listen(PORT, () => {
      console.log(`==================================================`);
      console.log(`🚀 OLT Manager Pro Backend running on port ${PORT}`);
      console.log(`📡 WebSocket server listening at ws://localhost:${PORT}/ws`);
      console.log(`==================================================`);
      
      // 3. Start Background Poller (default every 60 seconds)
      const intervalSec = parseInt(process.env.POLLING_INTERVAL) || 60;
      startPoller(intervalSec);
    });

  } catch (err) {
    console.error('❌ Failed to start OLT Manager Pro Backend:', err.message);
    process.exit(1);
  }
}

startApp();
