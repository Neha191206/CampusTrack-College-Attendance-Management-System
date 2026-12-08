'use strict';
require('dotenv').config();
const http = require('http');
const app = require('./app');
const { testConnection, pool } = require('./config/db');

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

const server = http.createServer(app);

async function startServer() {
  try {
    await testConnection();
    server.listen(PORT, () => {
      console.log(`[CampusTrack] Server running on port ${PORT} in ${NODE_ENV} mode`);
      console.log(`[CampusTrack] Health check: http://localhost:${PORT}/api/health`);
    });
  } catch (err) {
    console.error('[CampusTrack] Failed to start server:', err.message);
    process.exit(1);
  }
}

// Graceful shutdown
const shutdown = async (signal) => {
  console.log(`\n[CampusTrack] Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    console.log('[CampusTrack] HTTP server closed.');
    try {
      await pool.end();
      console.log('[CampusTrack] Database pool closed.');
    } catch (err) {
      console.error('[CampusTrack] Error closing DB pool:', err.message);
    }
    process.exit(0);
  });

  // Force shutdown after 10s
  setTimeout(() => {
    console.error('[CampusTrack] Forcing shutdown after timeout.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('uncaughtException', (err) => {
  console.error('[CampusTrack] Uncaught Exception:', err);
  shutdown('uncaughtException');
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('[CampusTrack] Unhandled Rejection at:', promise, 'reason:', reason);
  shutdown('unhandledRejection');
});

startServer();
