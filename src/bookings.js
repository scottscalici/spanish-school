// src/bookings.js
// A booking is saved as two records with the same id, in one save:
//   bookings       who it is: name, email, notes. Only the teacher can read it.
//   booking_slots  only the time that's taken, which is public so the booking
//                  page can hide it.
// The Firestore rules (firestore.rules in the sitiodeespanol repo) check that
// the two match, and let only the teacher change or delete either one.
import { collection, doc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase';

export const BUFFER_MINS = 5;

export const TIME_TAKEN = 'time-taken';

export const overlapsWithBuffer = (a, b) =>
  a.startMins < b.endMins + BUFFER_MINS && a.endMins + BUFFER_MINS > b.startMins;

export const fetchTakenSlots = async (date) => {
  const snap = await getDocs(query(collection(db, 'booking_slots'), where('date', '==', date)));
  return snap.docs.map((d) => d.data());
};

const slotFor = ({ date, startMins, endMins, meetingType }) => ({ date, startMins, endMins, meetingType });

export const saveBooking = async (booking) => {
  // Somebody may have taken this time while the form was open.
  const taken = await fetchTakenSlots(booking.date);
  if (taken.some((slot) => overlapsWithBuffer(slot, booking))) throw new Error(TIME_TAKEN);

  const id = `${booking.date}_${booking.startMins}`;
  const batch = writeBatch(db);
  batch.set(doc(db, 'bookings', id), booking);
  batch.set(doc(db, 'booking_slots', id), slotFor(booking));
  await batch.commit();
};

export const cancelBooking = async (id) => {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'bookings', id));
  batch.delete(doc(db, 'booking_slots', id));
  await batch.commit();
};

// Meetings booked before booking_slots existed have no public record, so their
// times would look free. Adds the missing ones; does nothing once they're there.
export const addMissingSlots = async (bookings) => {
  if (bookings.length === 0) return;
  const snap = await getDocs(collection(db, 'booking_slots'));
  const have = new Set(snap.docs.map((d) => d.id));
  const missing = bookings.filter((b) => !have.has(b.id));
  if (missing.length === 0) return;
  const batch = writeBatch(db);
  missing.forEach((b) => batch.set(doc(db, 'booking_slots', b.id), slotFor(b)));
  await batch.commit();
};
