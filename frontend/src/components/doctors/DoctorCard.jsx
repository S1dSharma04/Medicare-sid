import { ButtonLink } from '../ui/Button.jsx';
import DoctorAvatar from './DoctorAvatar.jsx';
import Rating from './Rating.jsx';
import NextSlot from './NextSlot.jsx';
import { rupees } from '../../utils/format.js';

export default function DoctorCard({ doctor }) {
  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-sm">
      <div className="flex gap-4">
        <DoctorAvatar id={doctor.id} name={doctor.name} />
        <div className="min-w-0">
          <h3 className="truncate font-semibold">{doctor.name}</h3>
          <p className="text-sm font-medium text-brand-600">{doctor.specialization}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-slate-500">
            <span>{doctor.experienceYears} yrs exp</span>
            <span aria-hidden>·</span>
            <Rating value={doctor.rating} count={doctor.reviewCount} />
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-sm">
        <p>
          Consultation: <span className="font-semibold">{rupees(doctor.consultationFee)}</span>
        </p>
        <NextSlot slot={doctor.nextSlot} />
      </div>

      <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
        <ButtonLink to={`/patient/book/${doctor.id}`}>Book now</ButtonLink>
        <ButtonLink to={`/patient/doctors/${doctor.id}`} variant="outline">View profile</ButtonLink>
      </div>
    </article>
  );
}
