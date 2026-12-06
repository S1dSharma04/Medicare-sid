import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth, homeFor } from '../context/AuthContext.jsx';
import Spinner from '../components/ui/Spinner.jsx';

export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor[user.role]} replace />;

  return <Outlet />;
}
