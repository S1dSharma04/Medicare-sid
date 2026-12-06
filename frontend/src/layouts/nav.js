import { LayoutDashboard, CalendarDays, Stethoscope, ClipboardList, FileText, Pill, Package, FlaskConical, Users } from 'lucide-react';

// sidebar links per role; each module adds its entries here as it lands
export const navByRole = {
  PATIENT: [
    { to: '/patient', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/patient/doctors', label: 'Find doctors', icon: Stethoscope },
    { to: '/patient/appointments', label: 'My appointments', icon: CalendarDays },
    { to: '/patient/prescriptions', label: 'Prescriptions', icon: FileText },
    { to: '/patient/lab-tests', label: 'Lab tests', icon: FlaskConical },
    { to: '/patient/pharmacy', label: 'Pharmacy', icon: Pill },
    { to: '/patient/orders', label: 'My orders', icon: Package },
  ],
  DOCTOR: [
    { to: '/doctor', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/doctor/queue', label: "Today's queue", icon: ClipboardList },
    { to: '/doctor/prescriptions', label: 'Prescriptions', icon: FileText },
    { to: '/doctor/lab-tests', label: 'Lab tests', icon: FlaskConical },
  ],
  PHARMACIST: [
    { to: '/pharmacy', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/pharmacy/orders', label: 'Orders', icon: Package },
    { to: '/pharmacy/medicines', label: 'Medicines', icon: Pill },
    { to: '/pharmacy/prescriptions', label: 'Prescriptions', icon: FileText },
  ],
  ADMIN: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/appointments', label: 'Appointments', icon: CalendarDays },
    { to: '/admin/prescriptions', label: 'Prescriptions', icon: FileText },
    { to: '/admin/lab-tests', label: 'Lab tests', icon: FlaskConical },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/medicines', label: 'Medicines', icon: Pill },
    { to: '/admin/orders', label: 'Orders', icon: Package },
  ],
};
