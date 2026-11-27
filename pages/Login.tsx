import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, KeyRound, Moon, Sun } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { AppearanceControl } from '../components/ui/AppearanceControl';
import { useTheme } from '../contexts/ThemeContext';
import { BrandLogo, BrandMotif } from '../components/ui/BrandLogo';
import { AtlasArt } from '../components/ui/AtlasArt';
import './login.css';

export const Login = () => {
  const { login } = useAuth();
  const { theme } = useTheme();
  const [appearanceOpen, setAppearanceOpen] = useState(false);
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
    <div className="entry-spread">
      <figure className="entry-atlas">
        <img src="/quotation-assets/rann-aerial-sunset.jpg" width="900" height="600" fetchPriority="high" alt=""/>
        <BrandMotif className="entry-brand-motif"/>
        <AtlasArt object="compass" size={220} className="entry-atlas-object"/>
        <figcaption className="entry-caption"><strong>The White Rann</strong><span>Kutch, Gujarat</span></figcaption>
      </figure>
      <section className="entry-form" aria-labelledby="sign-in-title">
        <div className="entry-form-heading">
          <BrandLogo tone={theme === 'light' ? 'navy' : 'ice'} alt="The Tourism Experts"/>
          <button type="button" className="entry-theme-button" aria-label="Choose appearance" aria-haspopup="dialog" aria-expanded={appearanceOpen} onClick={event => { event.currentTarget.focus(); setAppearanceOpen(true); }}>{theme === 'light' ? <Moon size={17}/> : <Sun size={17}/>}</button>
        </div>
        <div className="entry-fields">
          <h1 id="sign-in-title">Welcome back.</h1>
          <p>Sign in to your CRM.</p>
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
    <Modal title="Appearance" isOpen={appearanceOpen} onClose={() => setAppearanceOpen(false)}>
      <AppearanceControl showLabel={false}/>
    </Modal>
  </main>;
};
