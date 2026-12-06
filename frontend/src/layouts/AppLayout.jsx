import { useEffect, useState, Suspense } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { HeartPulse, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { navByRole } from './nav.js';
import { Loading } from '../components/States.jsx';

const roleLabel = { PATIENT: 'Patient', DOCTOR: 'Doctor', PHARMACIST: 'Pharmacist', ADMIN: 'Admin' };

function Sidebar({ links, onNavigate }) {
  return (
    <nav className="flex flex-col gap-1 px-3">
      {links.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
              isActive ? 'bg-brand-600 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`
          }
        >
          <Icon className="h-4 w-4" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const links = navByRole[user.role];

  useEffect(() => setDrawerOpen(false), [location.pathname]);

  const brand = (
    <div className="flex items-center gap-2 px-6 py-5 text-base font-semibold text-white">
      <HeartPulse className="h-5 w-5 text-brand-100" />
      MediCare
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-60 print:pl-0">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col bg-ink lg:flex print:hidden">
        {brand}
        <Sidebar links={links} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-ink">
            <div className="flex items-center justify-between pr-3">
              {brand}
              <button aria-label="Close menu" onClick={() => setDrawerOpen(false)} className="rounded p-1 text-slate-300 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <Sidebar links={links} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-8 print:hidden">
        <button aria-label="Open menu" onClick={() => setDrawerOpen(true)} className="rounded p-1 text-slate-600 hover:bg-slate-100 lg:hidden">
          <Menu className="h-5 w-5" />
        </button>
        <div className="ml-auto flex items-center gap-3">
          <Link to="/profile" title="Your profile" className="rounded-lg px-2 py-1 text-right leading-tight hover:bg-slate-100">
            <p className="text-sm font-medium">{user.name}</p>
            <p className="text-xs text-slate-500">{roleLabel[user.role]}</p>
          </Link>
          <button onClick={logout} title="Sign out" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-ink">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8 print:max-w-none print:p-0">
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
