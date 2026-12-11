import { firebaseAdminAuth, firebaseAdminDb } from './firebase-admin';
import { getCookie, SESSION_COOKIE } from './auth-session';

export async function getSessionUser(request) {
  const sessionCookie = getCookie(request, SESSION_COOKIE);
  if (!sessionCookie) return null;

  const decoded = await firebaseAdminAuth.verifySessionCookie(sessionCookie, true);
  const account = await firebaseAdminAuth.getUser(decoded.uid);
  const userRef = firebaseAdminDb.collection('users').doc(decoded.uid);
  const snapshot = await userRef.get();

  if (!snapshot.exists) {
    const displayName = account.displayName || '';
    const [firstName = '', ...rest] = displayName.trim().split(/\s+/);
    await userRef.set({
      firstName,
      lastName: rest.join(' '),
      email: account.email || '',
      role: 'member',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  const profile = snapshot.exists ? snapshot.data() : (await userRef.get()).data();
  return {
    uid: decoded.uid,
    email: account.email || profile.email || '',
    photoURL: account.photoURL || '',
    role: profile.role === 'admin' ? 'admin' : 'member',
    firstName: profile.firstName || '',
    lastName: profile.lastName || '',
  };
}
