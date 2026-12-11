import { firebaseAdminAuth, firebaseAdminDb } from '../../../lib/firebase-admin';
import { serializeSessionCookie, SESSION_MAX_AGE } from '../../../lib/auth-session';

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', ['POST']);
    return response.status(405).json({ error: 'Method not allowed' });
  }

  const { idToken, profile = {} } = request.body || {};
  if (!idToken || typeof idToken !== 'string') {
    return response.status(400).json({ error: 'A sign-in token is required.' });
  }

  try {
    const decoded = await firebaseAdminAuth.verifyIdToken(idToken, true);
    const account = await firebaseAdminAuth.getUser(decoded.uid);
    const userRef = firebaseAdminDb.collection('users').doc(decoded.uid);
    const snapshot = await userRef.get();
    const displayName = account.displayName || '';
    const [displayFirst = '', ...displayLast] = displayName.trim().split(/\s+/);

    if (!snapshot.exists) {
      await userRef.set({
        firstName: String(profile.firstName || displayFirst || '').trim(),
        lastName: String(profile.lastName || displayLast.join(' ') || '').trim(),
        email: account.email || '',
        role: 'member',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    } else if (account.email && snapshot.data().email !== account.email) {
      await userRef.update({ email: account.email, updatedAt: new Date() });
    }

    const stored = snapshot.exists ? snapshot.data() : (await userRef.get()).data();
    const sessionCookie = await firebaseAdminAuth.createSessionCookie(idToken, {
      expiresIn: SESSION_MAX_AGE * 1000,
    });
    response.setHeader('Set-Cookie', serializeSessionCookie(sessionCookie));
    return response.status(200).json({ ok: true, role: stored.role === 'admin' ? 'admin' : 'member', user: { uid: decoded.uid } });
  } catch {
    return response.status(401).json({ error: 'The sign-in session could not be verified.' });
  }
}
