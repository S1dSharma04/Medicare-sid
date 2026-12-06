import { readFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import prisma from '../src/lib/prisma.js';
import { todayStr, addDays, toDbDate, toDbTime, weekday } from '../src/utils/dates.js';

// Everything is dated relative to the day the seed runs, so "today's queue"
// and the 7-day chart always have data.
const today = todayStr();

const doctors = [
  {
    key: 'rao', email: 'dr.rao@medicare.in', name: 'Dr. Ananya Rao', phone: '9810011001',
    specialization: 'Cardiologist', qualifications: 'MBBS, MD (Medicine), DM (Cardiology)',
    experienceYears: 14, consultationFee: 800,
    bio: 'Interventional cardiologist with a focus on preventive heart care, hypertension and post-angioplasty follow-up.',
    timings: { days: [1, 2, 3, 4, 5, 6], start: '10:00', end: '14:00', slotMinutes: 30 },
  },
  {
    key: 'khan', email: 'dr.khan@medicare.in', name: 'Dr. Vikram Khan', phone: '9810011002',
    specialization: 'Dermatologist', qualifications: 'MBBS, MD (Dermatology)',
    experienceYears: 9, consultationFee: 600,
    bio: 'Treats acne, eczema, fungal infections and hair-fall. Also runs the minor skin procedures clinic.',
    timings: { days: [1, 2, 3, 4, 5], start: '11:00', end: '17:00', slotMinutes: 30 },
  },
  {
    key: 'iyer', email: 'dr.iyer@medicare.in', name: 'Dr. Meera Iyer', phone: '9810011003',
    specialization: 'Pediatrician', qualifications: 'MBBS, DCH, MD (Pediatrics)',
    experienceYears: 12, consultationFee: 700,
    bio: 'Child health from newborn care to adolescence: vaccinations, growth monitoring and common infections.',
    timings: { days: [1, 2, 3, 4, 5, 6], start: '09:00', end: '13:00', slotMinutes: 30 },
  },
  {
    key: 'nair', email: 'dr.nair@medicare.in', name: 'Dr. Arjun Nair', phone: '9810011004',
    specialization: 'Orthopedic', qualifications: 'MBBS, MS (Orthopaedics)',
    experienceYears: 11, consultationFee: 900,
    bio: 'Sports injuries, joint pain and spine problems. Prefers physiotherapy-first treatment plans where possible.',
    timings: { days: [0, 2, 3, 4, 5, 6], start: '10:00', end: '16:00', slotMinutes: 30 },
  },
  {
    key: 'shah', email: 'dr.shah@medicare.in', name: 'Dr. Kavya Shah', phone: '9810011005',
    specialization: 'General Physician', qualifications: 'MBBS, MD (General Medicine)',
    experienceYears: 7, consultationFee: 500,
    bio: 'First point of contact for fever, infections, diabetes and blood pressure management.',
    timings: { days: [0, 1, 2, 3, 4, 5, 6], start: '09:00', end: '17:00', slotMinutes: 30 },
  },
  {
    key: 'das', email: 'dr.das@medicare.in', name: 'Dr. Rohit Das', phone: '9810011006',
    specialization: 'Neurologist', qualifications: 'MBBS, MD (Medicine), DM (Neurology)',
    experienceYears: 15, consultationFee: 1000,
    bio: 'Headache and migraine clinic, epilepsy, nerve pain and stroke follow-up.',
    timings: { days: [1, 3, 5], start: '12:00', end: '18:00', slotMinutes: 30 },
  },
];

const patients = [
  { key: 'priya', email: 'priya@medicare.in', name: 'Priya Patel', phone: '9876500001', age: 28, gender: 'Female', bloodGroup: 'B+', address: '12 Shanti Nagar, Jaipur', allergies: 'Penicillin', emergencyContact: '9876511111' },
  { key: 'aarav', email: 'aarav.sharma@example.com', name: 'Aarav Sharma', phone: '9876500002', age: 45, gender: 'Male', bloodGroup: 'O+', address: '4 Civil Lines, Jaipur', allergies: null, emergencyContact: '9876522222' },
  { key: 'rohan', email: 'rohan.mehta@example.com', name: 'Rohan Mehta', phone: '9876500003', age: 31, gender: 'Male', bloodGroup: 'A+', address: '88 Malviya Nagar, Jaipur', allergies: null, emergencyContact: '9876533333' },
  { key: 'sneha', email: 'sneha.reddy@example.com', name: 'Sneha Reddy', phone: '9876500004', age: 24, gender: 'Female', bloodGroup: 'AB+', address: '21 Vaishali Nagar, Jaipur', allergies: 'Sulfa drugs', emergencyContact: '9876544444' },
  { key: 'karan', email: 'karan.singh@example.com', name: 'Karan Singh', phone: '9876500005', age: 52, gender: 'Male', bloodGroup: 'O-', address: '7 Raja Park, Jaipur', allergies: null, emergencyContact: '9876555555' },
  { key: 'neha', email: 'neha.gupta@example.com', name: 'Neha Gupta', phone: '9876500006', age: 35, gender: 'Female', bloodGroup: 'A-', address: '33 Mansarovar, Jaipur', allergies: 'Dust', emergencyContact: '9876566666' },
];

// stock < 10 = low stock alert; one at 0; one already expired
const medicines = [
  { key: 'paracetamol', name: 'Paracetamol 650', category: 'Analgesic', price: 32, stock: 120, months: 18, description: 'Fever and mild to moderate pain.' },
  { key: 'cetirizine', name: 'Cetirizine 10mg', category: 'Antihistamine', price: 18, stock: 8, months: 14, description: 'Allergic rhinitis, itching and hives.' },
  { key: 'azithromycin', name: 'Azithromycin 250', category: 'Antibiotic', price: 145, stock: 0, months: 20, description: 'Respiratory and skin infections.' },
  { key: 'vitc', name: 'Vitamin C 500', category: 'Supplement', price: 45, stock: 200, months: 24, description: 'Immunity support.' },
  { key: 'omeprazole', name: 'Omeprazole 20', category: 'Antacid', price: 60, stock: 90, months: 16, description: 'Acidity and GERD.' },
  { key: 'amoxicillin', name: 'Amoxicillin 500', category: 'Antibiotic', price: 110, stock: 75, months: 12, description: 'Bacterial infections.' },
  { key: 'ibuprofen', name: 'Ibuprofen 400', category: 'Analgesic', price: 40, stock: 150, months: 22, description: 'Pain and inflammation.' },
  { key: 'metformin', name: 'Metformin 500', category: 'Antidiabetic', price: 35, stock: 180, months: 24, description: 'Type 2 diabetes.' },
  { key: 'amlodipine', name: 'Amlodipine 5mg', category: 'Antihypertensive', price: 55, stock: 100, months: 20, description: 'High blood pressure.' },
  { key: 'atorvastatin', name: 'Atorvastatin 10', category: 'Statin', price: 95, stock: 60, months: 18, description: 'Cholesterol control.' },
  { key: 'pantoprazole', name: 'Pantoprazole 40', category: 'Antacid', price: 85, stock: 4, months: 15, description: 'Acidity and ulcers.' },
  { key: 'montelukast', name: 'Montelukast 10', category: 'Antiasthmatic', price: 120, stock: 40, months: 12, description: 'Asthma and allergic rhinitis.' },
  { key: 'calamine', name: 'Calamine Lotion 100ml', category: 'Dermatology', price: 90, stock: 30, months: 24, description: 'Soothes itching and rashes.' },
  { key: 'clotrimazole', name: 'Clotrimazole Cream 1%', category: 'Antifungal', price: 75, stock: 25, months: 20, description: 'Fungal skin infections.' },
  { key: 'ors', name: 'ORS Sachet', category: 'Rehydration', price: 20, stock: 300, months: 24, description: 'Dehydration from diarrhoea or fever.' },
  { key: 'diclofenac', name: 'Diclofenac Gel 30g', category: 'Analgesic', price: 110, stock: 6, months: 18, description: 'Joint and muscle pain.' },
  { key: 'gabapentin', name: 'Gabapentin 300', category: 'Neurology', price: 160, stock: 45, months: 14, description: 'Nerve pain and seizures.' },
  { key: 'coughsyrup', name: 'Dextromethorphan Syrup', category: 'Cough & Cold', price: 70, stock: 35, months: -1, description: 'Dry cough.' },
];

const labTests = [
  { key: 'cbc', name: 'Complete Blood Count (CBC)', price: 350, turnaroundHours: 12, description: 'Haemoglobin, RBC, WBC and platelet counts.' },
  { key: 'lipid', name: 'Lipid Profile', price: 600, turnaroundHours: 24, description: 'Total cholesterol, HDL, LDL and triglycerides. 10-12 hours fasting.' },
  { key: 'hba1c', name: 'HbA1c', price: 450, turnaroundHours: 24, description: 'Average blood sugar over the last 3 months.' },
  { key: 'lft', name: 'Liver Function Test (LFT)', price: 700, turnaroundHours: 24, description: 'Bilirubin, SGOT, SGPT, ALP and proteins.' },
  { key: 'thyroid', name: 'Thyroid Profile (T3, T4, TSH)', price: 550, turnaroundHours: 24, description: 'Screens for hypo- and hyperthyroidism.' },
  { key: 'vitd', name: 'Vitamin D (25-OH)', price: 1200, turnaroundHours: 48, description: 'Vitamin D deficiency check.' },
  { key: 'fbs', name: 'Fasting Blood Sugar', price: 120, turnaroundHours: 6, description: '8 hours fasting required.' },
];

// [patient, doctor, day offset, time, status, reason]
// Times are unique per doctor so shifting onto a working day can never collide.
const appointments = [
  ['priya', 'rao', -40, '10:00', 'COMPLETED', 'Palpitations and mild chest pain'],
  ['priya', 'shah', -15, '09:30', 'COMPLETED', 'Fever and body ache for 3 days'],
  ['priya', 'rao', -6, '10:30', 'COMPLETED', 'Follow-up, BP review'],
  ['priya', 'khan', -3, '11:00', 'CANCELLED', 'Skin rash on both arms'],
  ['priya', 'rao', 1, '11:00', 'CONFIRMED', 'Routine cardiac check-up'],
  ['priya', 'shah', 4, '10:00', 'CONFIRMED', 'Cough and cold'],
  ['aarav', 'rao', -5, '11:30', 'COMPLETED', 'Blood pressure review'],
  ['aarav', 'shah', 0, '10:30', 'CONFIRMED', 'Fever since yesterday'],
  ['aarav', 'das', 2, '13:00', 'CONFIRMED', 'Numbness in fingers'],
  ['rohan', 'nair', -2, '10:00', 'COMPLETED', 'Knee pain after running'],
  ['rohan', 'rao', 0, '12:00', 'CONFIRMED', 'Breathlessness on exertion'],
  ['rohan', 'khan', -10, '12:00', 'COMPLETED', 'Dandruff and itchy scalp'],
  ['sneha', 'khan', -1, '11:30', 'COMPLETED', 'Acne flare-up'],
  ['sneha', 'das', -4, '12:00', 'NO_SHOW', 'Recurring headaches'],
  ['sneha', 'rao', 3, '12:30', 'CONFIRMED', 'ECG report discussion'],
  ['karan', 'das', -7, '12:30', 'COMPLETED', 'Migraine follow-up'],
  ['karan', 'nair', 0, '11:00', 'CONFIRMED', 'Lower back pain'],
  ['karan', 'shah', -6, '12:00', 'COMPLETED', 'Viral fever'],
  ['neha', 'iyer', -3, '09:00', 'COMPLETED', 'Fever in 4-year-old son'],
  ['neha', 'shah', -1, '11:00', 'COMPLETED', 'Stomach ache and acidity'],
  ['neha', 'iyer', 0, '10:00', 'CONFIRMED', 'Vaccination schedule for son'],
];

// keyed by appointment index above
const prescriptions = {
  0: { notes: 'ECG normal. Avoid heavy meals late at night. Review after one month.', items: [['amlodipine', '1 tab', 'Once daily', '30 days', 30], ['atorvastatin', '1 tab', 'Once at night', '30 days', 30]] },
  1: { notes: 'Drink warm fluids. Review after 3 days if fever persists.', items: [['paracetamol', '1 tab', 'Thrice daily', '3 days', 9], ['cetirizine', '1 tab', 'Once at night', '5 days', 5], ['vitc', '1 tab', 'Once daily', '10 days', 10]] },
  2: { notes: 'BP well controlled. Continue medicines, reduce salt intake.', items: [['amlodipine', '1 tab', 'Once daily', '30 days', 30], ['atorvastatin', '1 tab', 'Once at night', '30 days', 30], ['omeprazole', '1 cap', 'Before breakfast', '14 days', 14]] },
  6: { notes: 'Home BP log twice a day for two weeks.', items: [['amlodipine', '1 tab', 'Once daily', '30 days', 30], ['omeprazole', '1 cap', 'Before breakfast', '7 days', 7]] },
  9: { notes: 'Ice pack 15 min twice daily. No running for 2 weeks. Vitamin D test advised.', items: [['ibuprofen', '1 tab', 'Twice daily after food', '5 days', 10], ['diclofenac', 'Apply locally', 'Thrice daily', '7 days', 1]] },
  12: { notes: 'Wash face twice daily with a mild cleanser. Avoid oily food.', items: [['clotrimazole', 'Apply thin layer', 'Twice daily', '14 days', 1], ['cetirizine', '1 tab', 'Once at night', '7 days', 7]] },
  15: { notes: 'Keep a headache diary. Regular sleep schedule.', items: [['gabapentin', '1 cap', 'Once at night', '30 days', 30], ['paracetamol', '1 tab', 'SOS for pain', '10 days', 10]] },
};

const reviews = {
  0: [5, 'Very patient, explained the ECG findings clearly.'],
  1: [4, 'Quick diagnosis, fever settled in two days.'],
  2: [5, 'Always on time and never rushes the consultation.'],
  6: [4, 'Good doctor, slight wait at the clinic.'],
  9: [5, 'Knee is much better. Practical advice on exercises.'],
  11: [4, 'Shampoo and cream worked well.'],
  12: [4, 'Helpful, but follow-up slots are hard to get.'],
  15: [5, 'Finally understood what triggers my migraines.'],
  17: [4, 'Friendly and thorough.'],
  18: [5, 'Very good with kids, my son was not scared at all.'],
  19: [4, 'Explained the diet changes properly.'],
};

function onWorkingDay(dateStr, timings, direction) {
  let d = dateStr;
  while (!timings.days.includes(weekday(d))) d = addDays(d, direction);
  return d;
}

function daysAgo(n, hour = 10) {
  const d = toDbDate(addDays(today, -n));
  d.setUTCHours(hour - 6, 30); // IST is UTC+5:30
  return d;
}

async function reset() {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE reviews, lab_bookings, lab_tests, order_items, orders,
      prescription_items, prescriptions, appointments, medicines, patients, doctors, users
    RESTART IDENTITY CASCADE
  `);
}

async function main() {
  await reset();

  const hash = (pw) => bcrypt.hash(pw, 10);
  const [adminPw, doctorPw, patientPw, pharmaPw] = await Promise.all(
    ['admin123', 'doctor123', 'patient123', 'pharma123'].map(hash),
  );

  await prisma.user.create({
    data: { name: 'Rakesh Verma', email: 'admin@medicare.in', passwordHash: adminPw, phone: '9810000001', role: 'ADMIN', createdAt: daysAgo(90) },
  });
  await prisma.user.create({
    data: { name: 'Sunil Joshi', email: 'pharma@medicare.in', passwordHash: pharmaPw, phone: '9810000002', role: 'PHARMACIST', createdAt: daysAgo(85) },
  });

  const doctorId = {};
  for (const [i, d] of doctors.entries()) {
    const user = await prisma.user.create({
      data: {
        name: d.name, email: d.email, passwordHash: doctorPw, phone: d.phone, role: 'DOCTOR', createdAt: daysAgo(80 - i),
        doctor: {
          create: {
            specialization: d.specialization, qualifications: d.qualifications, experienceYears: d.experienceYears,
            consultationFee: d.consultationFee, bio: d.bio, timings: d.timings,
          },
        },
      },
      include: { doctor: true },
    });
    doctorId[d.key] = user.doctor.id;
  }

  const patientId = {};
  for (const [i, p] of patients.entries()) {
    const { key, email, name, phone, ...profile } = p;
    const user = await prisma.user.create({
      data: {
        name, email, phone, passwordHash: patientPw, role: 'PATIENT', createdAt: daysAgo(60 - i * 9),
        patient: { create: profile },
      },
      include: { patient: true },
    });
    patientId[key] = user.patient.id;
  }

  const medicineId = {};
  const medicinePrice = {};
  for (const m of medicines) {
    const expiry = new Date(toDbDate(today));
    if (m.months < 0) expiry.setUTCDate(expiry.getUTCDate() - 20);
    else expiry.setUTCMonth(expiry.getUTCMonth() + m.months);
    const row = await prisma.medicine.create({
      data: { name: m.name, category: m.category, description: m.description, price: m.price, stock: m.stock, expiryDate: expiry },
    });
    medicineId[m.key] = row.id;
    medicinePrice[m.key] = m.price;
  }

  const labTestId = {};
  for (const t of labTests) {
    const { key, ...data } = t;
    labTestId[key] = (await prisma.labTest.create({ data })).id;
  }

  const timingsOf = Object.fromEntries(doctors.map((d) => [d.key, d.timings]));
  const appt = [];
  for (const [i, [p, d, offset, time, status, reason]] of appointments.entries()) {
    const date = onWorkingDay(addDays(today, offset), timingsOf[d], offset < 0 ? -1 : 1);
    // past visits were booked 3 days ahead; upcoming ones over the last few days (never in the future)
    const createdAt = offset < 0 ? toDbDate(addDays(date, -3)) : daysAgo(1 + (i % 3), 9 + (i % 9));
    appt.push(await prisma.appointment.create({
      data: {
        patientId: patientId[p], doctorId: doctorId[d], appointmentDate: toDbDate(date), slotTime: toDbTime(time),
        reason, status, createdAt,
      },
    }));
  }

  const rxByAppt = {};
  for (const [idx, rx] of Object.entries(prescriptions)) {
    const a = appt[idx];
    const created = new Date(a.appointmentDate);
    created.setUTCHours(8);
    rxByAppt[idx] = await prisma.prescription.create({
      data: {
        appointmentId: a.id, doctorId: a.doctorId, patientId: a.patientId, notes: rx.notes, createdAt: created,
        items: {
          create: rx.items.map(([med, dose, frequency, duration, quantity]) => ({ medicineId: medicineId[med], dose, frequency, duration, quantity })),
        },
      },
    });
  }

  for (const [idx, [rating, comment]] of Object.entries(reviews)) {
    const a = appt[idx];
    // written the evening after the visit
    const createdAt = new Date(a.appointmentDate);
    createdAt.setUTCDate(createdAt.getUTCDate() + 1);
    createdAt.setUTCHours(14);
    await prisma.review.create({ data: { doctorId: a.doctorId, patientId: a.patientId, appointmentId: a.id, rating, comment, createdAt } });
  }
  for (const id of Object.values(doctorId)) {
    const { _avg } = await prisma.review.aggregate({ where: { doctorId: id }, _avg: { rating: true } });
    await prisma.doctor.update({ where: { id }, data: { rating: (_avg.rating ?? 0).toFixed(1) } });
  }

  const orders = [
    { patient: 'priya', rx: 1, status: 'DELIVERED', ago: 12, items: [['paracetamol', 9], ['cetirizine', 5], ['vitc', 10]] },
    { patient: 'priya', rx: 2, status: 'PENDING', ago: 1, items: [['amlodipine', 30], ['omeprazole', 14]] },
    { patient: 'rohan', rx: 9, status: 'DELIVERED', ago: 1, items: [['ibuprofen', 10], ['diclofenac', 1]] },
    { patient: 'aarav', rx: null, status: 'CANCELLED', ago: 4, items: [['ors', 6]] },
    { patient: 'karan', rx: 15, status: 'DELIVERED', ago: 6, items: [['gabapentin', 30]] },
  ];
  for (const o of orders) {
    const items = o.items.map(([med, quantity]) => ({ medicineId: medicineId[med], quantity, price: medicinePrice[med] }));
    const total = items.reduce((sum, i) => sum + i.quantity * i.price, 0);
    await prisma.order.create({
      data: {
        patientId: patientId[o.patient], prescriptionId: o.rx === null ? null : rxByAppt[o.rx].id,
        totalAmount: total, status: o.status, items: { create: items },
        // updatedAt doubles as the delivery/cancel time, so pin it instead of letting it default to now
        createdAt: daysAgo(o.ago, 15), updatedAt: daysAgo(o.ago, o.status === 'PENDING' ? 15 : 18),
      },
    });
  }

  const bookings = [
    { patient: 'priya', test: 'lipid', ago: 5, status: 'REPORT_READY', doctor: 'rao', rx: 2, report: 'lipid-profile.pdf' },
    { patient: 'priya', test: 'hba1c', ago: 1, status: 'SAMPLE_COLLECTED' },
    { patient: 'aarav', test: 'cbc', ago: 0, status: 'BOOKED' },
    { patient: 'rohan', test: 'vitd', ago: 2, status: 'REPORT_READY', doctor: 'nair', rx: 9, report: 'vitamin-d.pdf' },
    { patient: 'karan', test: 'thyroid', ago: 3, status: 'SAMPLE_COLLECTED' },
  ];
  for (const b of bookings) {
    const row = await prisma.labBooking.create({
      data: {
        patientId: patientId[b.patient], labTestId: labTestId[b.test], bookingDate: toDbDate(addDays(today, -b.ago)),
        status: b.status, doctorId: b.doctor ? doctorId[b.doctor] : null, prescriptionId: b.rx === undefined ? null : rxByAppt[b.rx].id,
        createdAt: daysAgo(b.ago + 1, 18),
        updatedAt: b.status === 'BOOKED' ? daysAgo(b.ago + 1, 18) : daysAgo(b.ago, 10),
      },
    });
    if (b.report) {
      await prisma.labBooking.update({
        where: { id: row.id },
        data: {
          reportUrl: `/api/lab-bookings/${row.id}/report`,
          updatedAt: daysAgo(b.ago - 1, 17),
          reportFile: readFileSync(new URL(`./sample-reports/${b.report}`, import.meta.url)),
        },
      });
    }
  }

  const counts = await Promise.all([
    prisma.user.count(), prisma.doctor.count(), prisma.medicine.count(), prisma.appointment.count(),
    prisma.prescription.count(), prisma.labTest.count(), prisma.order.count(),
  ]);
  console.log(`seeded for ${today}: users=${counts[0]} doctors=${counts[1]} medicines=${counts[2]} appointments=${counts[3]} prescriptions=${counts[4]} labTests=${counts[5]} orders=${counts[6]}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
