import { useParams } from 'react-router';
import { ArrowLeft, BadgeCheck, Clock, GraduationCap, Briefcase } from 'lucide-react';
import useApi from '../../hooks/useApi.js';
import Card from '../../components/ui/Card.jsx';
import { ButtonLink } from '../../components/ui/Button.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import DoctorAvatar from '../../components/doctors/DoctorAvatar.jsx';
import Rating from '../../components/doctors/Rating.jsx';
import NextSlot from '../../components/doctors/NextSlot.jsx';
import { formatTime, rupees, istDate, longDate } from '../../utils/format.js';

const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// show the week starting Monday
const weekOrder = [1, 2, 3, 4, 5, 6, 0];

function Timings({ timings }) {
  return (
    <div className="space-y-3 text-sm">
      <p className="flex items-center gap-2">
        <Clock className="h-4 w-4 text-slate-400" />
        {formatTime(timings.start)} – {formatTime(timings.end)}
        <span className="text-slate-400">· {timings.slotMinutes} min slots</span>
      </p>
      <div className="flex flex-wrap gap-1.5">
        {weekOrder.map((d) => {
          const on = timings.days.includes(d);
          return (
            <span
              key={d}
              className={`rounded-md px-2 py-1 text-xs font-medium ${on ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-400 line-through'}`}
            >
              {dayNames[d]}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Stars({ value }) {
  return (
    <span className="text-amber-400" aria-label={`${value} out of 5`}>
      {'★'.repeat(value)}
      <span className="text-slate-200">{'★'.repeat(5 - value)}</span>
    </span>
  );
}

export default function DoctorProfile() {
  const { id } = useParams();
  const { data: d, loading, error, reload } = useApi(`/doctors/${id}`);

  if (loading) return <Loading label="Loading profile…" />;
  if (error) {
    return (
      <div>
        <ButtonLink to="/patient/doctors" variant="ghost" size="sm" className="mb-4">
          <ArrowLeft className="h-4 w-4" /> All doctors
        </ButtonLink>
        <ErrorState message={error} onRetry={reload} />
      </div>
    );
  }

  return (
    <div>
      <ButtonLink to="/patient/doctors" variant="ghost" size="sm" className="mb-4 -ml-3">
        <ArrowLeft className="h-4 w-4" /> All doctors
      </ButtonLink>

      <section className="flex flex-wrap items-start gap-5 rounded-xl border border-slate-200 bg-white p-6">
        <DoctorAvatar id={d.id} name={d.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            {d.name}
            <BadgeCheck className="h-5 w-5 text-brand-600" aria-label="Verified doctor" />
          </h1>
          <p className="font-medium text-brand-600">{d.specialization}</p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
            <span className="flex items-center gap-1.5"><GraduationCap className="h-4 w-4 text-slate-400" />{d.qualifications}</span>
            <span className="flex items-center gap-1.5"><Briefcase className="h-4 w-4 text-slate-400" />{d.experienceYears} years experience</span>
            <Rating value={d.rating} count={d.reviewCount} />
          </div>
        </div>
        <div className="w-full space-y-3 rounded-lg bg-slate-50 p-4 sm:w-auto sm:min-w-60">
          <p className="text-sm text-slate-500">
            Consultation fee
            <span className="block text-2xl font-semibold text-ink">{rupees(d.consultationFee)}</span>
          </p>
          <NextSlot slot={d.nextSlot} />
          <ButtonLink to={`/patient/book/${d.id}`} className="w-full">Book appointment</ButtonLink>
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title="About">
            <p className="text-sm leading-relaxed text-slate-600">{d.bio || 'No description added yet.'}</p>
          </Card>

          <Card title={`Patient reviews (${d.reviewCount})`}>
            {d.reviews.length === 0 ? (
              <EmptyState title="No reviews yet" message="Reviews appear here after patients complete a visit." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {d.reviews.map((r) => (
                  <li key={r.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium">{r.patientName}</span>
                      <span className="text-xs text-slate-400">{longDate(istDate(r.createdAt))}</span>
                    </div>
                    <Stars value={r.rating} />
                    {r.comment && <p className="mt-1 text-sm text-slate-600">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card title="Consultation timings" className="self-start">
          <Timings timings={d.timings} />
        </Card>
      </div>
    </div>
  );
}
