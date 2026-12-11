import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { FcGoogle } from 'react-icons/fc';
import { FiArrowLeft, FiEye, FiEyeOff, FiLoader, FiMail } from 'react-icons/fi';
import { getFirebaseAuth } from '../lib/firebase-client';

const messages = {
  'auth/invalid-credential': 'The email or password is incorrect.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/email-already-in-use': 'An account already exists for this email.',
  'auth/weak-password': 'Use a password with at least 6 characters.',
  'auth/popup-closed-by-user': 'Google sign-in was cancelled.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
};

async function createSession(user, profile = {}) {
  const idToken = await user.getIdToken();
  const response = await fetch('/api/auth/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken, profile }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Unable to start a secure session.');
  return result;
}

export default function AdminAuth({ mode }) {
  const router = useRouter();
  const isRegister = mode === 'register';
  const isReset = mode === 'reset';
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const finishLogin = async (user, profile = {}) => {
    const session = await createSession(user, profile);
    router.replace(session.role === 'admin' ? '/admin' : '/member/profile');
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      if (isReset) {
        await sendPasswordResetEmail(getFirebaseAuth(), email);
        setSuccess(`Password reset instructions were sent to ${email}.`);
      } else if (isRegister) {
        const credential = await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
        const displayName = `${firstName} ${lastName}`.trim();
        if (displayName) await updateProfile(credential.user, { displayName });
        await finishLogin(credential.user, { firstName: firstName.trim(), lastName: lastName.trim() });
      } else {
        const credential = await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
        const [firstName = '', ...lastNameParts] = (credential.user.displayName || '').trim().split(/\s+/);
        await finishLogin(credential.user, { firstName, lastName: lastNameParts.join(' ') });
      }
    } catch (requestError) {
      setError(messages[requestError.code] || requestError.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const googleLogin = async () => {
    setError('');
    setBusy(true);
    try {
      const credential = await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
      await finishLogin(credential.user);
    } catch (requestError) {
      setError(messages[requestError.code] || 'Google sign-in could not be completed.');
    } finally {
      setBusy(false);
    }
  };

  const titles = {
    login: ['Welcome back', 'Sign in to manage Font Showroom.'],
    register: ['Create your account', 'Set up secure access to the Font Showroom dashboard.'],
    reset: ['Reset your password', 'We will email you a secure password reset link.'],
  };
  const [title, subtitle] = titles[mode];

  return (
    <>
      <Head>
        <title>{title} — Font Showroom Admin</title>
        <meta name="robots" content="noindex, nofollow" />
        <link rel="icon" type="image/png" href="/avatar.png" />
      </Head>
      <main className="auth-page">
        <section className="auth-brand-panel">
          <Link className="auth-logo" href="/"><img src="/font-showroom-logo.svg" alt="Font Showroom" /></Link>
          <div>
            <span className="eyebrow"><i /> Font Showroom</span>
            <h1>Manage the<br /><em>collection.</em></h1>
            <p>A focused workspace for keeping every family, style, and specimen ready to discover.</p>
          </div>
          <Link href="/" className="auth-back-link"><FiArrowLeft /> Back to the showroom</Link>
        </section>

        <section className="auth-form-panel">
          <div className="auth-card">
            <span className="auth-kicker">{isReset ? 'Account recovery' : 'Secure access'}</span>
            <h2>{title}</h2>
            <p>{subtitle}</p>

            {!isReset && (
              <>
                <button className="google-button" type="button" onClick={googleLogin} disabled={busy}>
                  <FcGoogle /> Continue with Google
                </button>
                <div className="auth-divider"><span>or continue with email</span></div>
              </>
            )}

            <form onSubmit={submit}>
              {isRegister && (
                <div className="auth-name-row">
                  <label className="auth-field">
                    <span>First name</span>
                    <input autoComplete="given-name" required value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="First name" />
                  </label>
                  <label className="auth-field">
                    <span>Last name</span>
                    <input autoComplete="family-name" required value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder="Last name" />
                  </label>
                </div>
              )}
              <label className="auth-field">
                <span>Email address</span>
                <div>
                  <FiMail />
                  <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
                </div>
              </label>
              {!isReset && (
                <label className="auth-field">
                  <span>Password</span>
                  <div>
                    <input type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 6 characters" />
                    <button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                      {showPassword ? <FiEyeOff /> : <FiEye />}
                    </button>
                  </div>
                </label>
              )}
              {!isRegister && !isReset && <Link className="forgot-link" href="/admin/forgot-password">Forgot password?</Link>}
              {error && <div className="auth-message error" role="alert">{error}</div>}
              {success && <div className="auth-message success" role="status">{success}</div>}
              <button className="auth-submit" type="submit" disabled={busy}>
                {busy ? <FiLoader className="spin" /> : null}
                {isReset ? 'Send reset link' : isRegister ? 'Create account' : 'Sign in'}
              </button>
            </form>

            <p className="auth-switch">
              {isReset ? (
                <>Remembered your password? <Link href="/admin/login">Back to sign in</Link></>
              ) : isRegister ? (
                <>Already have an account? <Link href="/admin/login">Sign in</Link></>
              ) : (
                <>New to Font Showroom? <Link href="/admin/register">Create an account</Link></>
              )}
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
