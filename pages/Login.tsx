import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, MapPin, Diamond, Eye, EyeOff, KeyRound, Monitor, Moon, Sun } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { AppearanceControl } from '../components/ui/AppearanceControl';
import { useTheme } from '../contexts/ThemeContext';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Horizon } from '../components/ui/Horizon';
import { UserAvatar } from '../components/ui/UserAvatar';
import { loginProfiles } from '../lib/staffProfiles';
import './login.css';

const appearanceIcons = { light: Sun, dark: Moon, luxe: Diamond, system: Monitor };

function quietLogin(){
  return document.documentElement.dataset.motion==='quiet'||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Only a progress step reaches the decorative sprite. No biometric input.
function LoginMotion({step,state}:{step:number;state:'typing'|'checking'|'error'|'verified'}){
  const tile=useRef<HTMLDivElement>(null);
  const frame=useRef(4);
  useEffect(()=>{
    const target=state==='verified'?91:state==='error'?41:state==='checking'?26:4+step*3;
    let start=state==='verified'?71:state==='error'?28:frame.current>26||!step?4:frame.current;
    const paint=(i:number)=>{
      frame.current=i;
      if(tile.current)tile.current.style.backgroundPosition=(i%10*100/9)+'% '+(Math.floor(i/10)*100/9)+'%';
    };
    if(quietLogin()){paint(state==='error'?32:target);return}
    const duration=state==='verified'?610:state==='error'?700:Math.min(450,Math.abs(target-start)*50);
    if(!duration){paint(target);return}
    const began=performance.now();
    let id=0;
    const tick=(now:number)=>{
      const t=Math.min(1,Math.max(0,(now-began)/duration));
      paint(Math.round(start+(target-start)*t));
      if(t<1)id=requestAnimationFrame(tick);
    };
    tick(began);
    return ()=>cancelAnimationFrame(id);
  },[step,state]);
  return <div ref={tile} className="identity-tile" aria-hidden="true"/>;
}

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
  const [verified,setVerified]=useState(false);
  const selected=account!==null||codeOnly;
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
    if (verified || loading || (!account && !codeOnly) || !passcode.trim()) return;
    setLoading(true);
    setError('');
    try {
      if (await login(passcode, account ?? undefined, async()=>{
        setVerified(true);
        setVisible(false);
        if(!quietLogin())await new Promise(resolve=>setTimeout(resolve,790));
      })) return;
      setVisible(false);
      passwordInput.current?.select();
      setError('Check your password and profile, then try again.');
    } catch {
      setError('We couldn’t connect to the CRM. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(()=>{
    if(error) {passwordInput.current?.focus({preventScroll:true});passwordInput.current?.select();}
  },[error]);
  return <main className="entry-workspace hz-entry">
    <div className="entry-spread">
      <figure className="entry-atlas">
        <Horizon/>
        <figcaption className="entry-caption"><span><MapPin size={15}/>Kutch, Gujarat</span><strong>The White Rann</strong></figcaption>
      </figure>
      <section className="entry-form" aria-labelledby="sign-in-title">
        <div className="entry-form-heading">
          <BrandLogo tone={theme === 'light' ? 'navy' : 'ice'} alt="The Tourism Experts"/>
          <button type="button" className="entry-theme-button" aria-label="Choose appearance" aria-haspopup="dialog" aria-expanded={appearanceOpen} onClick={event => { event.currentTarget.focus(); setAppearanceOpen(true); }}><ThemeIcon size={17} aria-hidden="true"/></button>
        </div>
        <div className="entry-fields">
          {selected ? <div className="identity-panel">
            <button className="identity-back" type="button" disabled={loading||verified} onClick={()=>{chooseProfile(null);setCodeOnly(false)}}><ArrowLeft size={15}/>Change profile</button>
            <h1 id="sign-in-title" aria-live="polite">{verified?'Verified':loading?'Signing in…':error?'Sign-in failed':account?'Hello, '+account+'.':'Team sign-in'}</h1>
            <LoginMotion step={Math.min(7,passcode.length)} state={verified?'verified':error?'error':loading?'checking':'typing'}/>
          </div> : <>
          <h1 id="sign-in-title">Welcome back.</h1>
          <p>Select your profile to sign in.</p>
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
          </fieldset></>}
          {selected && !verified && <form onSubmit={submit} aria-busy={loading}>
            {account && <input className="sr-only" name="username" autoComplete="username" tabIndex={-1}
              aria-hidden="true" value={account} readOnly/>}
            <label htmlFor="access-code">{account ? `Password for ${account}` : codeOnly ? 'Team access code' : 'Password'}</label>
            <div className="entry-field">
              <KeyRound size={17} aria-hidden="true" />
              <input ref={passwordInput} id="access-code" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password"
                disabled={loading || (!account && !codeOnly)} value={passcode}
                onChange={event => { setPasscode(event.target.value); setError(''); }}
                required aria-invalid={!!error} aria-describedby={error ? 'login-error' : undefined}
                placeholder={account || codeOnly ? 'Enter your password' : 'Select a profile'} />
              <button type="button" disabled={loading || (!account && !codeOnly)} aria-label={visible ? 'Hide password' : 'Show password'}
                onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
            {error && <p id="login-error" role="alert">{error}</p>}
            <Button type="submit" className="entry-submit" disabled={loading || !passcode.trim()} size="lg">{loading ? 'Signing in…' : 'Sign in'}<ArrowRight size={18} aria-hidden="true" /></Button>
          </form>}
        </div>
        <p className="entry-help">{import.meta.env.VITE_HORIZON_TRIAL === 'true' ? 'Design preview · Changes here update live CRM records.' : 'Need help signing in? Ask your team administrator.'}</p>
      </section>
    </div>
    <Modal title="Appearance" isOpen={appearanceOpen} onClose={() => setAppearanceOpen(false)}>
      <AppearanceControl showLabel={false}/>
    </Modal>
  </main>;
};
