import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router';
import { useAuth, homeFor } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import Login from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
// every page behind the login is its own chunk, fetched the first time it is opened
const PatientDashboard = lazy(() => import('./pages/patient/PatientDashboard.jsx'));
const DoctorDashboard = lazy(() => import('./pages/doctor/DoctorDashboard.jsx'));
const PharmacyDashboard = lazy(() => import('./pages/pharmacy/PharmacyDashboard.jsx'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const BookAppointment = lazy(() => import('./pages/patient/BookAppointment.jsx'));
const FindDoctors = lazy(() => import('./pages/patient/FindDoctors.jsx'));
const DoctorProfile = lazy(() => import('./pages/patient/DoctorProfile.jsx'));
const MyAppointments = lazy(() => import('./pages/patient/MyAppointments.jsx'));
const DoctorQueue = lazy(() => import('./pages/doctor/DoctorQueue.jsx'));
const AdminAppointments = lazy(() => import('./pages/admin/AdminAppointments.jsx'));
const PrescriptionList = lazy(() => import('./pages/shared/PrescriptionList.jsx'));
const PrescriptionDetail = lazy(() => import('./pages/shared/PrescriptionDetail.jsx'));
const PrescriptionEditor = lazy(() => import('./pages/doctor/PrescriptionEditor.jsx'));
const Pharmacy = lazy(() => import('./pages/patient/Pharmacy.jsx'));
const Cart = lazy(() => import('./pages/patient/Cart.jsx'));
const MyOrders = lazy(() => import('./pages/patient/MyOrders.jsx'));
const MedicineManager = lazy(() => import('./pages/pharmacy/MedicineManager.jsx'));
const OrdersManager = lazy(() => import('./pages/pharmacy/OrdersManager.jsx'));
const LabBookings = lazy(() => import('./pages/shared/LabBookings.jsx'));
const BookLabTest = lazy(() => import('./pages/patient/BookLabTest.jsx'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers.jsx'));
const Profile = lazy(() => import('./pages/shared/Profile.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to={homeFor[user.role]} replace /> : children;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={user ? homeFor[user.role] : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/profile" element={<Profile />} />
          <Route element={<ProtectedRoute roles={['PATIENT']} />}>
            <Route element={<CartProvider />}>
              <Route path="/patient" element={<PatientDashboard />} />
              <Route path="/patient/doctors" element={<FindDoctors />} />
              <Route path="/patient/doctors/:id" element={<DoctorProfile />} />
              <Route path="/patient/appointments" element={<MyAppointments />} />
              <Route path="/patient/appointments/:appointmentId/reschedule" element={<BookAppointment />} />
              <Route path="/patient/book" element={<BookAppointment />} />
              <Route path="/patient/book/:doctorId" element={<BookAppointment />} />
              <Route path="/patient/prescriptions" element={<PrescriptionList />} />
              <Route path="/patient/prescriptions/:id" element={<PrescriptionDetail />} />
              <Route path="/patient/pharmacy" element={<Pharmacy />} />
              <Route path="/patient/cart" element={<Cart />} />
              <Route path="/patient/orders" element={<MyOrders />} />
              <Route path="/patient/lab-tests" element={<LabBookings />} />
              <Route path="/patient/lab-tests/book" element={<BookLabTest />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute roles={['DOCTOR']} />}>
            <Route path="/doctor" element={<DoctorDashboard />} />
            <Route path="/doctor/queue" element={<DoctorQueue />} />
            <Route path="/doctor/appointments/:appointmentId/prescription" element={<PrescriptionEditor />} />
            <Route path="/doctor/prescriptions" element={<PrescriptionList />} />
            <Route path="/doctor/prescriptions/:id" element={<PrescriptionDetail />} />
            <Route path="/doctor/lab-tests" element={<LabBookings />} />
          </Route>
          <Route element={<ProtectedRoute roles={['PHARMACIST']} />}>
            <Route path="/pharmacy" element={<PharmacyDashboard />} />
            <Route path="/pharmacy/orders" element={<OrdersManager />} />
            <Route path="/pharmacy/medicines" element={<MedicineManager />} />
            <Route path="/pharmacy/prescriptions" element={<PrescriptionList />} />
            <Route path="/pharmacy/prescriptions/:id" element={<PrescriptionDetail />} />
          </Route>
          <Route element={<ProtectedRoute roles={['ADMIN']} />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/appointments" element={<AdminAppointments />} />
            <Route path="/admin/prescriptions" element={<PrescriptionList />} />
            <Route path="/admin/prescriptions/:id" element={<PrescriptionDetail />} />
            <Route path="/admin/medicines" element={<MedicineManager />} />
            <Route path="/admin/orders" element={<OrdersManager />} />
            <Route path="/admin/lab-tests" element={<LabBookings />} />
            <Route path="/admin/users" element={<AdminUsers />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Suspense fallback={null}><NotFound /></Suspense>} />
    </Routes>
  );
}
