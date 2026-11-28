const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { initFirebase, getDatabaseMode } = require('./config/firebase');

const verifyRoutes = require('./routes/verify');
const workstationRoutes = require('./routes/workstations');
const ticketRoutes = require('./routes/tickets');
const notificationRoutes = require('./routes/notifications');

function createApp() {
  initFirebase();

  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false, // allow inline styles on print-sheet HTML
    })
  );
  app.use(cors());
  app.use(express.json({ limit: '5mb' })); // support optional photo attachment
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  // Rate limiting on ticket submissions to deter spam/prank reports
  const ticketSubmitLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many issue reports submitted from this device. Please wait a minute.' },
  });

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'QR Computer Lab Issue Reporting API',
      databaseMode: getDatabaseMode(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/verify', verifyRoutes);
  app.use('/api/workstations', workstationRoutes);
  app.post('/api/tickets', ticketSubmitLimiter);
  app.use('/api/tickets', ticketRoutes);
  app.use('/api/notifications', notificationRoutes);

  // Friendly fallback route for scanned QR URLs opened directly in a browser
  app.get('/r/:token', (req, res) => {
    const token = encodeURIComponent(req.params.token);
    res.redirect(`/api/verify/${token}`);
  });

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found.` });
  });

  // Global error handler
  app.use((err, req, res, _next) => {
    console.error('[API Error]', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error.',
    });
  });

  return app;
}

module.exports = { createApp };
