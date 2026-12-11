import { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import MemberLayout from '../../components/MemberLayout';
import { getFirebaseAuth } from '../../lib/firebase-client';
import { getSessionUser } from '../../lib/user-session';

export default function SettingsPage({ user }) {
  const [form, setForm] = useState({ firstName: user.firstName, lastName: user.lastName, email: user.email });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    const response = await fetch('/api/member/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const result = await response.json();
    if (response.ok) setMessage('Your profile has been updated.');
    else setError(result.error || 'Unable to update your profile.');
    setBusy(false);
  };

  const resetPassword = async () => {
    setError('');
    setResetSent(false);
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), user.email);
      setResetSent(true);
    } catch (requestError) {
      setError(requestError.code === 'auth/too-many-requests' ? 'Please wait before requesting another email.' : 'Unable to send the password reset email.');
    }
  };

  return (
    <MemberLayout user={user} title="Settings">
      <header className="member-page-heading">
        <span className="eyebrow dark"><i /> My account</span>
        <h1>Account <em>settings.</em></h1>
        <p>Update your profile and manage the email used for your Font Showroom account.</p>
      </header>

      <form className="settings-form" onSubmit={save}>
        <div className="settings-section">
          <div><span>Profile</span><h2>Personal details</h2><p>Your name and email are only visible to you and the site administrator.</p></div>
          <div className="settings-fields">
            <div className="settings-name-row">
              <label><span>First name</span><input required value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} /></label>
              <label><span>Last name</span><input required value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} /></label>
            </div>
            <label><span>Email address</span><input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
          </div>
        </div>
        {message && <div className="settings-message success">{message}</div>}
        {error && <div className="settings-message error">{error}</div>}
        <button className="settings-save" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>

      <section className="password-settings">
        <div><span>Security</span><h2>Change your password</h2><p>We will send a secure reset link to {user.email}.</p></div>
        <button type="button" onClick={resetPassword}>Send password reset email</button>
        {resetSent && <p className="password-reset-success">Password reset instructions were sent to your email.</p>}
      </section>
    </MemberLayout>
  );
}

export async function getServerSideProps({ req }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return { redirect: { destination: '/admin/login', permanent: false } };
    return { props: { user } };
  } catch {
    return { redirect: { destination: '/admin/login', permanent: false } };
  }
}
