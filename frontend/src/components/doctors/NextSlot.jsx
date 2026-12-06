import { CalendarClock } from 'lucide-react';
import { relativeDay, formatTime } from '../../utils/format.js';

export default function NextSlot({ slot }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <CalendarClock className="h-4 w-4 text-slate-400" />
      {slot ? (
        <span>
          Next slot: <span className="font-medium text-brand-700">{relativeDay(slot.date)} {formatTime(slot.time)}</span>
        </span>
      ) : (
        <span className="text-slate-500">No open slots in the next 2 weeks</span>
      )}
    </span>
  );
}
