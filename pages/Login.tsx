import React, { useState } from 'react';
import { ArrowRight, Compass, Eye, EyeOff, KeyRound } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { TravelObject } from '../components/ui/TravelObject';
import './login.css';

export const Login = () => {
  const { login } = useAuth();
  const [passcode, setPasscode] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (loading || !passcode.trim()) return;
    setLoading(true);
    setError('');
    try {
      if (await login(passcode)) return;
      setError('Check your access code and connection, then try again.');
    } catch {
      setError('We couldn’t connect to the CRM. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return <main className="entry-workspace">
    <div className="entry-spread" data-signing-in={loading || undefined}>
      <div className="entry-atlas" aria-hidden="true">
        <div className="entry-orbit entry-orbit-outer" />
        <div className="entry-orbit entry-orbit-inner" />
        <div className="entry-shelf" />
        <div className="entry-object entry-sun"><TravelObject kind="sun" size={104}/></div>
        <div className="entry-object entry-plane"><TravelObject kind="plane" size={140}/></div>
        <div className="entry-object entry-case"><TravelObject kind="suitcase" size={132}/></div>
        <div className="entry-object entry-guide"><TravelObject kind="guide" size={330}/></div>
      </div>
      <section className="entry-form" aria-labelledby="sign-in-title">
        <div className="entry-wordmark"><span className="entry-compass"><Compass size={22} aria-hidden="true" /></span>The Tourism Experts</div>
        <div className="entry-fields">
          <h1 id="sign-in-title">Welcome <em>back.</em></h1>
          <p>Sign in to your travel desk.</p>
          <form onSubmit={submit} aria-busy={loading}>
            <label htmlFor="access-code">Team access code</label>
            <div className="entry-field">
              <KeyRound size={17} aria-hidden="true" />
              <input id="access-code" type={visible ? 'text' : 'password'} autoComplete="current-password" value={passcode} onChange={event => { setPasscode(event.target.value); setError(''); }} required aria-invalid={!!error} aria-describedby={error ? 'login-error' : undefined} placeholder="Enter your code" />
              <button type="button" aria-label={visible ? 'Hide access code' : 'Show access code'} onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
            {error && <p id="login-error" role="alert">{error}</p>}
            <Button type="submit" className="entry-submit" disabled={loading || !passcode.trim()} size="lg">{loading ? 'Signing in…' : 'Sign in'}<ArrowRight size={18} aria-hidden="true" /></Button>
          </form>
        </div>
        <p className="entry-help">Need a code? Ask your team administrator.</p>
      </section>
    </div>
  </main>;
};
