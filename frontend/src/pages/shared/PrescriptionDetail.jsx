import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, FlaskConical, Pencil, Printer, ShoppingCart } from 'lucide-react';
import useApi from '../../hooks/useApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import Button, { ButtonLink } from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import LabBookingForm from '../../components/labs/LabBookingForm.jsx';
import { Loading, ErrorState } from '../../components/States.jsx';
import PrescriptionSheet from '../../components/prescriptions/PrescriptionSheet.jsx';
import { rxCode } from '../../utils/format.js';

const listPath = {
  PATIENT: '/patient/prescriptions',
  DOCTOR: '/doctor/prescriptions',
  PHARMACIST: '/pharmacy/prescriptions',
  ADMIN: '/admin/prescriptions',
};

// patient only: only patient routes sit inside the CartProvider
function OrderFromRx({ rx }) {
  const cart = useCart();
  const navigate = useNavigate();
  const buyable = rx.items.filter((i) => cart.canBuy(i.medicine));

  const order = () => {
    if (cart.items.length && cart.prescriptionId !== rx.id && !window.confirm('This replaces what is in your cart. Continue?')) return;
    const skipped = cart.fillFromPrescription(rx);
    navigate('/patient/cart', { state: { skipped } });
  };

  return (
    <Button variant="outline" onClick={order} disabled={buyable.length === 0} title={buyable.length ? undefined : 'None of these medicines are available right now'}>
      <ShoppingCart className="h-4 w-4" /> Order medicines
    </Button>
  );
}

function OrderLabTest({ rx, onOrdered }) {
  const [open, setOpen] = useState(false);
  const tests = useApi(open ? '/lab-tests' : null);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <FlaskConical className="h-4 w-4" /> Order lab test
      </Button>
      <Modal open={open} title={`Order a lab test for ${rx.patient.name}`} onClose={() => setOpen(false)} width="max-w-md">
        {tests.loading ? (
          <Loading />
        ) : (
          <LabBookingForm
            tests={tests.data ?? []}
            prescriptionId={rx.id}
            onCancel={() => setOpen(false)}
            onDone={() => { setOpen(false); onOrdered(); }}
          />
        )}
      </Modal>
    </>
  );
}

export default function PrescriptionDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: rx, loading, error, reload } = useApi(`/prescriptions/${id}`);

  // the browser uses the document title as the default PDF file name
  const print = () => {
    const previous = document.title;
    document.title = `${rxCode(rx.id)} ${rx.patient.name}`;
    window.print();
    document.title = previous;
  };

  const back = (
    <ButtonLink to={listPath[user.role]} variant="ghost" size="sm" className="-ml-3">
      <ArrowLeft className="h-4 w-4" /> All prescriptions
    </ButtonLink>
  );

  if (loading && !rx) return <Loading />;
  if (error) return <div>{back}<ErrorState message={error} onRetry={reload} /></div>;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        {back}
        <div className="flex gap-2">
          {user.role === 'DOCTOR' && <OrderLabTest rx={rx} onOrdered={reload} />}
          {user.role === 'DOCTOR' && (
            <ButtonLink to={`/doctor/appointments/${rx.appointment.id}/prescription`} variant="outline">
              <Pencil className="h-4 w-4" /> Edit
            </ButtonLink>
          )}
          {user.role === 'PATIENT' && <OrderFromRx rx={rx} />}
          <Button onClick={print}>
            <Printer className="h-4 w-4" /> Download / print
          </Button>
        </div>
      </div>
      <PrescriptionSheet rx={rx} />
    </div>
  );
}
