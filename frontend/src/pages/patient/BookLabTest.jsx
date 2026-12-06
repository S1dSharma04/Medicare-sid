import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft, Clock } from 'lucide-react';
import useApi from '../../hooks/useApi.js';
import PageHeader from '../../components/PageHeader.jsx';
import Button, { ButtonLink } from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { Loading, ErrorState } from '../../components/States.jsx';
import LabBookingForm from '../../components/labs/LabBookingForm.jsx';
import { rupees } from '../../utils/format.js';

export default function BookLabTest() {
  const navigate = useNavigate();
  const { data: tests, loading, error, reload } = useApi('/lab-tests');
  const [picked, setPicked] = useState(null);

  return (
    <div>
      <ButtonLink to="/patient/lab-tests" variant="ghost" size="sm" className="-ml-3 mb-2">
        <ArrowLeft className="h-4 w-4" /> My lab tests
      </ButtonLink>
      <PageHeader title="Book a lab test" subtitle="Pick a test and the day you'll give the sample at the hospital lab" />

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tests.map((t) => (
            <article key={t.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="font-medium">{t.name}</h3>
              {t.description && <p className="mt-1 text-sm text-slate-500">{t.description}</p>}
              <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                <div>
                  <p className="text-lg font-semibold">{rupees(t.price)}</p>
                  <p className="flex items-center gap-1 text-xs text-slate-500"><Clock className="h-3 w-3" /> Report in about {t.turnaroundHours} h</p>
                </div>
                <Button size="sm" onClick={() => setPicked(t)}>Book</Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={Boolean(picked)} title="Book lab test" onClose={() => setPicked(null)} width="max-w-md">
        {picked && (
          <LabBookingForm
            test={picked}
            onCancel={() => setPicked(null)}
            onDone={(b) => navigate(`/patient/lab-tests?booked=${b.id}`)}
          />
        )}
      </Modal>
    </div>
  );
}
