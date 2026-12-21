import React, { useEffect, useRef, useState } from 'react';
import { keyError,supportsPasskeys } from '../lib/adminPasskeys';
import { Fingerprint, ArrowLeft, ArrowRight, Check, MapPin, Diamond, Eye, EyeOff, KeyRound, Monitor, Moon, Sun } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { AppearanceControl } from '../components/ui/AppearanceControl';
import { useTheme } from '../contexts/ThemeContext';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Horizon } from '../components/ui/Horizon';
import { UserAvatar } from '../components/ui/UserAvatar';
import { loginProfiles } from '../lib/staffProfiles';
import { IdentityDust } from './IdentityDust';
import './login.css';

const appearanceIcons = { light: Sun, dark: Moon, luxe: Diamond, system: Monitor };

function quietLogin(){
  return document.documentElement.dataset.motion==='quiet'||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Keep one texture in place and move the light continuously across its ridges.
function LoginMotion({step,state}:{step:number;state:'typing'|'checking'|'error'|'verified'}){
  const progress=state==='typing'?step/7:1;
  return <div className="identity-stage" data-state={state} aria-hidden="true">
    <div className="identity-tile" data-state={state}>
    <div className="identity-ridges">
      <div style={{transform:'translateY('+((1-progress)*52)+'%)'}}/>
    </div>
    {state!=='typing' && <div key={state} className="identity-scan">
      <div className="identity-ridges"/>
      <div className="identity-beam"/>
    </div>}
    <IdentityDust step={step} state={state}/>
    <Check className="identity-check" strokeWidth={2.3}/>
    </div>
  </div>;
}

export const Login = () => {
  const { login,loginWithPasskey } = useAuth();
  const { theme, preference } = useTheme();
  const ThemeIcon = appearanceIcons[preference];
  const [account, setAccount] = useState<string | null>(null);
  const [codeOnly, setCodeOnly] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [verified,setVerified]=useState(false);
  const profile=loginProfiles.find(item=>item.name===account);
  const selected=account!==null||codeOnly;
  const [loading, setLoading] = useState(false);
  useEffect(()=>{
    const texture=new Image();
    texture.src='/horizon/ridges.jpg';
    void texture.decode().catch(()=>{});
  },[]);
  const passwordInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if ((account && account!=='Admin') || codeOnly) passwordInput.current?.focus({ preventScroll: true });
  }, [account, codeOnly]);

  function chooseProfile(name: string | null) {
    setAccount(name);
    setCodeOnly(name === null);
    setPasscode('');
    setVisible(false);
    setError('');
    // Start directly from the profile click, never from a render or retry loop.
    if(name==='Admin'&&supportsPasskeys())void signIn(true,name,true);
  }

  async function signIn(withKey=false,profileName=account,automatic=false){
    if(loading||verified)return;
    if(withKey ? profileName!=='Admin' : ((!account&&!codeOnly)||!passcode.trim()))return;
    setLoading(true);setVisible(false);setError('');
    const success=async()=>{
      setVerified(true);
      if(!quietLogin())await new Promise(resolve=>setTimeout(resolve,740));
    };
    try{
      const ok=withKey?await loginWithPasskey(success,automatic):await login(passcode,account??undefined,success);
      if(!ok&&!automatic)setError('Check your profile and password.');
    }catch(e){
      if(!automatic)setError(withKey?keyError(e):'Connection failed. Please try again.');
    }
    finally{setLoading(false)}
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
            <div className="identity-welcome">
              {profile&&<UserAvatar name={profile.name} selectedPortrait={profile.placeholderPortrait} imageSrc={profile.portraitSrc} size={52}/>}
              <h1 id="sign-in-title" aria-live="polite">{verified?'Verified':loading?'Verifying…':error?'Try again':account?'Hello, '+account+'.':'Team sign-in'}</h1>
              <button className="identity-back" type="button" aria-label="Change profile" disabled={loading||verified} onClick={()=>{chooseProfile(null);setCodeOnly(false)}}><ArrowLeft size={14}/>Switch</button>
            </div>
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
          {selected && <form aria-hidden={verified || undefined} onSubmit={e=>{e.preventDefault();void signIn()}} aria-busy={loading}>
            {account && <input className="sr-only" name="username" autoComplete="username" tabIndex={-1}
              aria-hidden="true" value={account} readOnly/>}
            <div className="entry-password-label">
              <label htmlFor="access-code">{account ? `Password for ${account}` : codeOnly ? 'Team access code' : 'Password'}</label>
              {account==='Admin'&&supportsPasskeys()&&<button type="button" disabled={loading||verified} className="entry-passkey" onClick={()=>void signIn(true)}>
                <Fingerprint size={16}/>Retry passkey
              </button>}
            </div>
            <div className="entry-field">
              <KeyRound size={17} aria-hidden="true" />
              <input ref={passwordInput} id="access-code" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password"
                readOnly={loading} disabled={verified} value={passcode}
                onChange={event => { setPasscode(event.target.value); setError(''); }}
                required aria-invalid={!!error} aria-describedby={error ? 'login-error' : undefined}
                placeholder={account || codeOnly ? 'Enter your password' : 'Select a profile'} />
              <button type="button" disabled={loading || verified} aria-label={visible ? 'Hide password' : 'Show password'}
                onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
            <p id="login-error" role="alert">{error}</p>
            <Button type="submit" className="entry-submit" disabled={verified || loading || !passcode.trim()} size="lg">{loading ? 'Signing in…' : 'Sign in'}<ArrowRight size={18} aria-hidden="true" /></Button>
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
