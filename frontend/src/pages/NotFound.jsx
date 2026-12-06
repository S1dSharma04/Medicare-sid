import { Compass } from 'lucide-react';
import { useAuth, homeFor } from '../context/AuthContext.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';

export default function NotFound() {
  const { user } = useAuth();
  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 p-6">
      <div className="max-w-sm text-center">
        <Compass className="mx-auto h-10 w-10 text-brand-600" />
        <h1 className="mt-4 text-2xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-slate-500">The link may be old, or the page was moved. Nothing was changed.</p>
        <ButtonLink to={user ? homeFor[user.role] : '/login'} className="mt-6">
          {user ? 'Back to your dashboard' : 'Go to sign in'}
        </ButtonLink>
      </div>
    </div>
  );
}
