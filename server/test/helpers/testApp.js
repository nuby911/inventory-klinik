const express = require('express');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../../src/middlewares/authMiddleware');
const apiRoutes = require('../../src/routes/api');

function createTestApp() {
  const app = express();
  app.use(express.json());

  // Test Harness Bridge: Convert test headers to signed JWT so production middleware is strictly JWT-only
  app.use((req, res, next) => {
    const testRole = req.headers['x-user-role'];
    const testId = req.headers['x-user-id'];
    if (testRole && !req.headers.authorization) {
      const roleStr = String(testRole).toLowerCase();
      const defaultId = roleStr === 'apoteker' ? 2 : roleStr === 'admin' ? 3 : 1;
      const token = jwt.sign(
        {
          id: testId ? Number(testId) : defaultId,
          role: roleStr,
          email: `${testRole}@almedika.com`,
          name: `Test ${testRole}`,
          tv: 1
        },
        JWT_SECRET,
        { expiresIn: '1h' }
      );
      req.headers.authorization = `Bearer ${token}`;
    }
    next();
  });

  // Mock Socket.io instance so controller events don't throw
  const mockIo = {
    emit: () => mockIo,
    to: () => mockIo
  };
  app.set('io', mockIo);

  app.use('/api', apiRoutes);
  return app;
}

function startTestServer(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => server.close(done))
      });
    });
  });
}

module.exports = {
  createTestApp,
  startTestServer
};
