// src/admin/AdminGate.jsx
// Only the teacher's account gets past this. Students never see it: booking a
// meeting needs no login. The Firestore rules are what really protect the
// bookings; this is just the way to sign in.
import { useEffect, useState } from 'react';
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

const AdminGate = ({ children }) => {
  const [status, setStatus] = useState('checking'); // checking | signed-out | not-admin | admin | error
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) {
      setStatus('signed-out');
      return;
    }
    try {
      const profile = await getDoc(doc(db, 'users', user.uid));
      setStatus(profile.data()?.role === 'admin' ? 'admin' : 'not-admin');
    } catch (err) {
      console.error('Error checking the account:', err);
      setStatus('error');
    }
  }), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
    } catch (err) {
      console.error('Error signing in:', err);
      setMessage(err.code === 'auth/network-request-failed' ? 'No connection. Please try again.' : 'That email and password didn’t work.');
    }
    setBusy(false);
  };

  const handleReset = async () => {
    if (!email.includes('@')) {
      setMessage('Type your email first, then click it again.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage('Check your email for a link to set a new password.');
    } catch (err) {
      console.error('Error sending the reset email:', err);
      setMessage('That email couldn’t be sent. Please check the address.');
    }
  };

  if (status === 'checking') {
    return <p className="text-center text-blue-600 py-16 font-bold animate-pulse">Loading...</p>;
  }

  if (status === 'admin') {
    return (
      <>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-right">
          <button onClick={() => signOut(auth)} className="text-sm font-bold text-slate-500 hover:text-slate-800 underline">
            Sign out
          </button>
        </div>
        {children}
      </>
    );
  }

  if (status === 'not-admin' || status === 'error') {
    return (
      <div className="max-w-md mx-auto mt-10 p-6 bg-white rounded-xl border border-slate-200 text-center">
        <p className="font-bold text-slate-700 mb-4">
          {status === 'error' ? 'Your account couldn’t be checked. Please refresh the page.' : 'This page is only for the teacher.'}
        </p>
        <button onClick={() => signOut(auth)} className="bg-blue-600 text-white font-bold px-5 py-3 rounded-lg hover:bg-blue-700">
          Use a different account
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-md mx-auto mt-10 p-6 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col gap-4">
      <div>
        <h2 className="text-2xl font-black text-slate-800">Teacher sign-in</h2>
        <p className="text-slate-500 text-sm">Use your Sitio de Español email and password.</p>
      </div>
      <label className="text-sm font-bold text-slate-700">
        Email
        <input
          type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full p-3 border border-slate-300 rounded-lg font-normal focus:outline-none focus:border-blue-600"
        />
      </label>
      <label className="text-sm font-bold text-slate-700">
        Password
        <input
          type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full p-3 border border-slate-300 rounded-lg font-normal focus:outline-none focus:border-blue-600"
        />
      </label>
      {message && <p role="status" className="text-sm font-bold text-slate-700">{message}</p>}
      <button type="submit" disabled={busy} className="bg-blue-600 text-white font-black py-3 rounded-lg hover:bg-blue-700 disabled:bg-slate-300">
        {busy ? 'Signing in...' : 'Sign in'}
      </button>
      <button type="button" onClick={handleReset} className="text-sm font-bold text-blue-600 hover:underline">
        Forgot your password?
      </button>
    </form>
  );
};

export default AdminGate;
