import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Diamond, Eye, EyeOff, KeyRound, Monitor, Moon, Sun } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { AppearanceControl } from '../components/ui/AppearanceControl';
import { useTheme } from '../contexts/ThemeContext';
import { BrandLogo, BrandMotif } from '../components/ui/BrandLogo';
import { AtlasArt } from '../components/ui/AtlasArt';
import { UserAvatar } from '../components/ui/UserAvatar';
import { loginProfiles } from '../lib/staffProfiles';
import './login.css';

const appearanceIcons = { light: Sun, dark: Moon, luxe: Diamond, system: Monitor };

export const Login = () => {
  const { login } = useAuth();
  const { theme, preference } = useTheme();
  const ThemeIcon = appearanceIcons[preference];
  const [account, setAccount] = useState<string | null>(null);
  const [codeOnly, setCodeOnly] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const passwordInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (account || codeOnly) passwordInput.current?.focus({ preventScroll: true });
  }, [account, codeOnly]);

  function chooseProfile(name: string | null) {
    setAccount(name);
    setCodeOnly(name === null);
    setPasscode('');
    setVisible(false);
    setError('');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (loading || (!account && !codeOnly) || !passcode.trim()) return;
    setLoading(true);
    setError('');
    try {
      if (await login(passcode, account ?? undefined)) return;
      setError('Check your password and profile, then try again.');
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
          <button type="button" className="entry-theme-button" aria-label="Choose appearance" aria-haspopup="dialog" aria-expanded={appearanceOpen} onClick={event => { event.currentTarget.focus(); setAppearanceOpen(true); }}><ThemeIcon size={17} aria-hidden="true"/></button>
        </div>
        <div className="entry-fields">
          <h1 id="sign-in-title">Welcome back.</h1>
          <p>Choose your profile to sign in.</p>
          <fieldset className="entry-team" disabled={loading}>
            <legend className="sr-only">Team profiles</legend>
            <div className="entry-team-grid">
              {loginProfiles.map(profile => (
                <button key={profile.name} type="button" className="entry-profile"
                  aria-pressed={account === profile.name} onClick={() => {
                    if (account === profile.name) passwordInput.current?.focus({ preventScroll: true });
                    else chooseProfile(profile.name);
                  }}>
                  <span className="entry-profile-portrait">
                    <UserAvatar name={profile.name} selectedPortrait={profile.placeholderPortrait}
                      imageSrc={profile.portraitSrc} size={52}/>
                    {account === profile.name && <span className="entry-profile-check"><Check size={11} aria-hidden="true"/></span>}
                  </span>
                  <span>{profile.name}</span>
                  <span className="entry-profile-popover" aria-hidden="true">
                    <UserAvatar name={profile.name} selectedPortrait={profile.placeholderPortrait}
                      imageSrc={profile.portraitSrc} size={96}/>
                  </span>
                </button>
              ))}
            </div>
            <button type="button" className="entry-other-profile" aria-pressed={codeOnly}
              onClick={() => {
                if (codeOnly) passwordInput.current?.focus({ preventScroll: true });
                else chooseProfile(null);
              }}>Use access code instead</button>
          </fieldset>
          <form onSubmit={submit} aria-busy={loading}>
            {account && <input className="sr-only" name="username" autoComplete="username" tabIndex={-1}
              aria-hidden="true" value={account} readOnly/>}
            <label htmlFor="access-code">{account ? `Password for ${account}` : codeOnly ? 'Team access code' : 'Password'}</label>
            <div className="entry-field">
              <KeyRound size={17} aria-hidden="true" />
              <input ref={passwordInput} id="access-code" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password"
                disabled={loading || (!account && !codeOnly)} value={passcode}
                onChange={event => { setPasscode(event.target.value); setError(''); }}
                required aria-invalid={!!error} aria-describedby={error ? 'login-error' : undefined}
                placeholder={account || codeOnly ? 'Enter your password' : 'Choose your profile first'} />
              <button type="button" disabled={loading || (!account && !codeOnly)} aria-label={visible ? 'Hide password' : 'Show password'}
                onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
            {error && <p id="login-error" role="alert">{error}</p>}
            <Button type="submit" className="entry-submit" disabled={loading || !passcode.trim()} size="lg">{loading ? 'Signing in…' : 'Sign in'}<ArrowRight size={18} aria-hidden="true" /></Button>
          </form>
        </div>
        <p className="entry-help">Need help signing in? Ask your team administrator.</p>
      </section>
    </div>
    <Modal title="Appearance" isOpen={appearanceOpen} onClose={() => setAppearanceOpen(false)}>
      <AppearanceControl showLabel={false}/>
    </Modal>
  </main>;
};
