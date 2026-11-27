import React, { useState } from 'react';
import { Compass, ArrowRight, LockKeyhole } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import './login.css';

export const Login = () => {
  const { login } = useAuth();
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading || !passcode.trim()) return;
    setLoading(true); setError('');
    if (!await login(passcode)) {
      setLoading(false);
      setError('We couldn’t sign you in. Check your access code and connection, then try again.');
    }
  };
  return <main className="entry-workspace">
    <section className="entry-atlas" aria-label="The Tourism Experts">
      <img className="entry-landscape" src="/studio-assets/travnivo-dark-journey.webp" alt="" fetchPriority="high" />
      <div className="entry-wordmark"><span className="entry-compass"><Compass size={21}/></span>The Tourism Experts</div>
      <div className="entry-caption"><span>Team workspace</span><h2>Travel <em>desk.</em></h2></div>
    </section>
    <section className="entry-form" aria-labelledby="sign-in-title"><div>
      <h1 id="sign-in-title">Welcome back.</h1>
      <p>Sign in to your travel workspace.</p>
      <form onSubmit={submit} aria-busy={loading}>
        <label htmlFor="access-code">Your access code</label>
        <div className="entry-field"><LockKeyhole size={17} aria-hidden="true"/>
          <input id="access-code" type="password" autoComplete="current-password" value={passcode} onChange={event => { setPasscode(event.target.value); setError(''); }} required aria-invalid={!!error} aria-describedby={error ? 'login-error' : undefined} placeholder="Enter your access code"/>
        </div>
        {error && <p id="login-error" role="alert">{error}</p>}
        <Button type="submit" className="entry-submit" disabled={loading || !passcode.trim()} size="lg">{loading ? 'Signing in…' : 'Sign in'}<ArrowRight size={18}/></Button>
      </form>
      <p className="entry-help">Need an access code? Ask your team administrator.</p>
    </div></section>
  </main>;
};
