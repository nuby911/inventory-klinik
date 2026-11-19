/**
 * Shared clinical helper utilities for Doctor & Pharmacy portals.
 * Keeps allergy conflict detection aligned with backend prescriptionController.js.
 */

export function calculateAge(birthDateStr) {
  if (!birthDateStr) return null;
  const birth = new Date(birthDateStr);
  if (isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export function checkAllergyConflict(allergyStr, contraStr) {
  if (!allergyStr || !contraStr) return false;
  const allergyLower = allergyStr.toLowerCase().trim();
  if (!allergyLower || allergyLower === 'tidak ada' || allergyLower === 'none' || allergyLower === '-') {
    return false;
  }

  const clean = (str) => str.toLowerCase().replace(/[^a-z0-9\s,/]/g, ' ');
  const stopWords = new Set(['alergi', 'golongan', 'turunan', 'turunannya', 'riwayat', 'dan', 'atau', 'pada', 'berat', 'akut']);

  const tokenize = (str) => clean(str)
    .split(/[,/]/)
    .flatMap(phrase => phrase.trim().split(/\s+/))
    .map(w => w.trim())
    .filter(w => w.length > 2 && !stopWords.has(w));

  const allergyTokens = tokenize(allergyStr);
  const contraTokens = tokenize(contraStr);

  const directOverlap = allergyTokens.some(aToken =>
    contraTokens.some(cToken => cToken.includes(aToken) || aToken.includes(cToken))
  );

  if (directOverlap) return true;

  const allergyPhrases = allergyLower.split(/[,/]/).map(s => s.trim()).filter(Boolean);
  const contraPhrases = contraStr.toLowerCase().split(/[,/]/).map(s => s.trim()).filter(Boolean);
  return allergyPhrases.some(a => contraPhrases.some(c => a.includes(c) || c.includes(a)));
}
