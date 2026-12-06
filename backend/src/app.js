import express from 'express';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/users.routes.js';
import doctorRoutes from './routes/doctors.routes.js';
import appointmentRoutes from './routes/appointments.routes.js';
import prescriptionRoutes from './routes/prescriptions.routes.js';
import medicineRoutes from './routes/medicines.routes.js';
import orderRoutes from './routes/orders.routes.js';
import labTestRoutes from './routes/lab-tests.routes.js';
import labBookingRoutes from './routes/lab-bookings.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import { notFound, errorHandler } from './middleware/error.js';

const app = express();

// Content-Disposition carries the file name of downloaded lab reports
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', exposedHeaders: ['Content-Disposition'] }));
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.get('/api', (req, res) => {
  res.json({
    name: 'MediCare API',
    health: '/health',
    docs: 'https://github.com/S1dSharma04/Medicare-sid/blob/main/docs/api.md',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/medicines', medicineRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/lab-tests', labTestRoutes);
app.use('/api/lab-bookings', labBookingRoutes);
app.use('/api/dashboard', dashboardRoutes);

// in production the API also serves the built frontend, so the site and its API share one origin
if (process.env.NODE_ENV === 'production') {
  const web = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
  app.use(express.static(web));
  // page routes (no file extension) get the app; a missing asset still gets a 404
  app.get(/^\/(?!api\/)[^.]*$/, (req, res) => res.sendFile('index.html', { root: web }));
}

app.use(notFound);
app.use(errorHandler);

export default app;
