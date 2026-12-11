import { firebaseAdminAuth, firebaseAdminDb } from '../../../lib/firebase-admin';
import { getSessionUser } from '../../../lib/user-session';

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', ['POST']);
    return response.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = await getSessionUser(request);
    if (!user) return response.status(401).json({ error: 'Sign in to update your profile.' });

    const firstName = String(request.body.firstName || '').trim();
    const lastName = String(request.body.lastName || '').trim();
    const email = String(request.body.email || '').trim().toLowerCase();
    if (!firstName || !lastName || !email.includes('@')) {
      return response.status(400).json({ error: 'First name, last name, and a valid email are required.' });
    }

    await firebaseAdminAuth.updateUser(user.uid, {
      email,
      displayName: `${firstName} ${lastName}`,
    });
    await firebaseAdminDb.collection('users').doc(user.uid).set({
      firstName,
      lastName,
      email,
      updatedAt: new Date(),
    }, { merge: true });

    return response.status(200).json({ ok: true });
  } catch (error) {
    return response.status(400).json({
      error: error.code === 'auth/email-already-exists'
        ? 'That email is already used by another account.'
        : 'Unable to update your profile.',
    });
  }
}
