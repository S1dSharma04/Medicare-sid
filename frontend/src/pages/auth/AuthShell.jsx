import { HeartPulse } from 'lucide-react';

export default function AuthShell({ aside, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="flex flex-col justify-between bg-brand-700 px-8 py-10 text-white lg:px-12">
        <div>
          <div className="flex items-center gap-2 text-lg font-semibold">
            <HeartPulse className="h-6 w-6" />
            MediCare
          </div>
          <h1 className="mt-8 text-3xl font-semibold leading-tight">
            Your health,
            <br />
            organised.
          </h1>
          <p className="mt-3 max-w-sm text-sm text-brand-100">
            Appointments, prescriptions, medicines and lab reports in one place.
          </p>
        </div>
        {aside && <div className="mt-10">{aside}</div>}
      </aside>
      <main className="flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
