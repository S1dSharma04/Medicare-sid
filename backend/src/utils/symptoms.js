// Rough symptom -> specialization lookup so a patient can type "fever" or "knee pain"
// and still find the right doctor.
const symptomMap = {
  'General Physician': ['fever', 'cold', 'cough', 'flu', 'infection', 'body ache', 'weakness', 'vomit', 'diarrh', 'acidity', 'stomach', 'diabetes', 'sugar', 'thyroid'],
  Cardiologist: ['chest', 'heart', 'palpitation', 'blood pressure', 'bp', 'breathless', 'cholesterol'],
  Dermatologist: ['skin', 'rash', 'acne', 'pimple', 'itch', 'eczema', 'hair', 'dandruff', 'allergy'],
  Pediatrician: ['child', 'baby', 'infant', 'kid', 'vaccin', 'newborn'],
  Orthopedic: ['bone', 'joint', 'knee', 'back pain', 'fracture', 'sprain', 'shoulder', 'neck pain', 'spine', 'arthritis'],
  Neurologist: ['headache', 'migraine', 'seizure', 'fits', 'numb', 'dizz', 'stroke', 'nerve', 'memory'],
};

export function specializationsForSymptom(text) {
  const q = text.toLowerCase();
  return Object.entries(symptomMap)
    .filter(([, words]) => words.some((w) => (w.length <= 3 ? q.split(/\W+/).includes(w) : q.includes(w))))
    .map(([spec]) => spec);
}
