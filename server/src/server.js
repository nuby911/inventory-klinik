const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const express = require('express');
const http = require('http');
const fs = require('fs');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const jwt = require('jsonwebtoken');
const db = require('./config/database');
const apiRoutes = require('./routes/api');
const seedDatabase = require('./seeds/initialData');
const populateIndonesianMedicines = require('./seeds/populateIndonesianMedicines');
const { JWT_SECRET } = require('./middlewares/authMiddleware');

const app = express();
const server = http.createServer(app);

// Security Headers (Defense-in-depth)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      connectSrc: ["'self'", "ws:", "wss:"],
      imgSrc: ["'self'", "data:"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      objectSrc: ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));
app.disable('x-powered-by');

// Calibrated CORS Policy
const allowedOrigins = process.env.ALLOWED_ORIGINS 
  ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim()) 
  : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5000'];

const isDev = process.env.NODE_ENV !== 'production';

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (allowedOrigins.includes(origin) || process.env.NODE_ENV === 'test') return true;
  if (isDev) {
    try {
      const url = new URL(origin);
      const host = url.hostname;
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
        /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
        /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host)
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

const corsOptions = {
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Akses ditolak oleh kebijakan CORS Klinik Almedika untuk origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
};

const io = new Server(server, {
  cors: corsOptions
});

// Socket.io Handshake Token Authentication & Scoped Room Assignment
io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
  if (!token) {
    return next(new Error('Autentikasi WebSocket gagal: token JWT diperlukan.'));
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    // Security Hardening: verify active status in database to prevent zombie sessions
    const user = db.prepare('SELECT id, role, is_active FROM users WHERE id = ?').get(decoded.id);
    if (!user || user.is_active === 0) {
      return next(new Error('Autentikasi WebSocket ditolak: Akun pengguna tidak aktif atau dinonaktifkan.'));
    }
    socket.user = { id: user.id, role: user.role };
    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role}`);
    next();
  } catch (err) {
    next(new Error('Autentikasi WebSocket gagal: token tidak valid atau kedaluwarsa.'));
  }
});

app.use(cors(corsOptions));
app.use(express.json({ limit: '200kb' }));

// Store io instance on app for controllers to access
app.set('io', io);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'Klinik Almedika SIM Farmasi & Rawat Jalan Backend',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api', apiRoutes);

// Serve static client build if present (Unified Production Mode)
const distPath = path.join(__dirname, '../../client/dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Global Centralized JSON Error Handler (Anti-leakage)
app.use((err, req, res, next) => {
  console.error('[Klinik Almedika Server Error]', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Terjadi kesalahan sistem internal pada server klinik.'
  });
});

// Socket.io Real-Time Handler
io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id} (Role: ${socket.user?.role || 'Guest'})`);

  socket.on('disconnect', () => {
    console.log(`[Socket.io] Client disconnected: ${socket.id}`);
  });
});

if (require.main === module) {
  // Run Seed Data
  try {
    seedDatabase();
    populateIndonesianMedicines();
  } catch (err) {
    console.error('Error during database seeding:', err);
  }

  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`  Klinik Almedika Backend Running on Port ${PORT}`);
    console.log(`  REST API:   http://localhost:${PORT}/api`);
    console.log(`  Socket.io:  ws://localhost:${PORT}`);
    console.log(`====================================================`);
  });
}

module.exports = { app, server, io };
