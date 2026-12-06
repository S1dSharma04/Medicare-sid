import { todayStr, nowTimeStr, addDays, weekday, toMinutes, fromMinutes } from './dates.js';

// timings: { days: [0..6], start: 'HH:MM', end: 'HH:MM', slotMinutes: 30 }
export function daySlots(timings) {
  const slots = [];
  const end = toMinutes(timings.end);
  for (let t = toMinutes(timings.start); t + timings.slotMinutes <= end; t += timings.slotMinutes) {
    slots.push(fromMinutes(t));
  }
  return slots;
}

export const worksOn = (timings, dateStr) => timings.days.includes(weekday(dateStr));

export function isValidSlot(timings, time) {
  return daySlots(timings).includes(time);
}

// bookedTimes: Set of 'HH:MM' already taken on that date
export function slotsForDate(timings, dateStr, bookedTimes) {
  if (!worksOn(timings, dateStr)) return [];
  const today = todayStr();
  const now = nowTimeStr();
  return daySlots(timings).map((time) => {
    let status = 'available';
    if (dateStr < today || (dateStr === today && time <= now)) status = 'past';
    else if (bookedTimes.has(time)) status = 'booked';
    return { time, status };
  });
}

// bookedByDate: Map<'YYYY-MM-DD', Set<'HH:MM'>>
export function nextFreeSlot(timings, bookedByDate, days = 14) {
  const today = todayStr();
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    const free = slotsForDate(timings, date, bookedByDate.get(date) ?? new Set()).find((s) => s.status === 'available');
    if (free) return { date, time: free.time };
  }
  return null;
}
