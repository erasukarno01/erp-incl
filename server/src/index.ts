import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import stockRoutes from './routes/stockRoutes';
import { seedAdminIfEmpty } from './controllers/authController';
import path from 'path';
import fs from 'fs';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 7272;

// Konfigurasi CORS: izinkan origin frontend lokal
app.use(
  cors({
    origin: ['http://localhost:7171', 'http://127.0.0.1:7171', 'http://localhost:5173'],
    credentials: true,
  })
);

app.use(express.json());

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'ERP Backend Service is Running',
    version: '1.1.0',
    timestamp: new Date().toISOString(),
  });
});

// Main API Routes
app.use('/api', stockRoutes);

// Static Client Serving (Production SPA Fallback)
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    const indexHtml = path.join(clientDist, 'index.html');
    if (fs.existsSync(indexHtml)) return res.sendFile(indexHtml);
    return res.status(404).send('Not found');
  });
}

// Start Server and Initial Setup
app.listen(PORT, async () => {
  console.log(`ERP Backend server running on port ${PORT}`);
  await seedAdminIfEmpty();
});
