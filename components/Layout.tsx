import {QuickDesk} from './QuickDesk';
import {motion} from 'framer-motion';
import '../styles/travel-workspace.css';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, ClipboardCheck, Users, CalendarCheck, CalendarRange, Diamond, Monitor, Moon, Sun, BookUser, Handshake, CreditCard, LogOut, ShieldCheck, Map, Building2, Search, ChevronLeft, ChevronRight, GraduationCap, Plus, Menu, Bell, ArrowUpRight } from 'lucide-react';
import { canIssue, listReceipts } from '../lib/receipts';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { useLeads } from '../contexts/LeadContext';
import { useTasks } from '../contexts/TaskContext';
import { cn } from '../utils/helpers';
import { localStore } from '../lib/browserStorage';
import { PageLoader, NavigationBar } from './ui/PageLoader';

const AddLeadModal = React.lazy(() => import('./AddLeadModal').then(module => ({ default: module.AddLeadModal })));
import { GlobalSearch } from './GlobalSearch';
import { BrandLogo } from './ui/BrandLogo';
import { StaffAvatar } from './ui/UserAvatar';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { AppearanceControl } from './ui/AppearanceControl';
import { useReminderNotifications } from '../hooks/useReminderNotifications';

const navigation = [
  { path: '/', label: 'Overview', icon: LayoutDashboard, group: 'Workspace' },
  { path: '/leads', label: 'Leads', icon: Users, group: 'Workspace' },
  { path: '/reminders', label: 'Tasks & follow-ups', icon: CalendarCheck, group: 'Workspace' },
  { path: '/customers', label: 'Customers', icon: BookUser, group: 'Workspace' },
  { path: '/builder', label: 'Itinerary hub', icon: Map, group: 'Sales tools' },
  { path: '/availability', label: 'Availability', icon: CalendarRange, group: 'Sales tools' },
  { path: '/blocked-rates', label: 'Blocked rates', icon: Building2, group: 'Sales tools' },
  { path: '/payments', label: 'Payments', icon: CreditCard, group: 'Operations' },
  { path: '/approvals', label: 'Approvals', icon: ClipboardCheck, group: 'Operations' },
  { path: '/suppliers', label: 'Suppliers', icon: Handshake, group: 'Operations' },
  { path: '/attendance', label: 'Attendance', icon: CalendarCheck, group: 'Operations' },
  { path: '/quote-trainer', label: 'Quote trainer', icon: GraduationCap, group: 'Operations' },
  { path: '/team-settings', label: 'Team settings', icon: ShieldCheck, group: 'Operations', admin: true },
];
const appearanceIcons = {light: Sun, dark: Moon, luxe: Diamond, system: Monitor};

export const Layout = () => {
  const { theme, preference } = useTheme();
  const { user, logout, logoutAllDevices } = useAuth();
  const { reminders, loadError: leadLoadError, supportingLoadError, retryLoad, isLoading, isAddLeadModalOpen, setAddLeadModalOpen } = useLeads();
  const loadError = leadLoadError || supportingLoadError;
  const { getPendingCount } = useTasks();
  const [leadFormVisited, setLeadFormVisited] = useState(false);
  useEffect(() => {
    if (isAddLeadModalOpen) setLeadFormVisited(true);
  }, [isAddLeadModalOpen]);
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const [notificationMessage, setNotificationMessage] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStore.getItem('tte:sidebar-collapsed') === 'true');
  useReminderNotifications();
  const [approvalCount,setApprovalCount]=useState(0);
  useEffect(()=>{
    if(!canIssue(user))return;
    let active=true;
    const refresh=()=>{
      if(!document.hidden)listReceipts().then(({documents})=>{
        if(active)setApprovalCount(documents.filter(r=>r.status==='pending').length);
      }).catch(()=>{});
    };
    refresh();
    const timer=setInterval(refresh,60000);
    window.addEventListener('focus',refresh);
    window.addEventListener('tte:receipt-change',refresh);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('tte:receipt-change',refresh);};
  },[user?.id,user?.role]);
  const navItems = navigation.filter(item => (!item.admin || user?.role === 'admin') && (item.path !== '/attendance' || user?.role !== 'finance'));
  const active = (path: string) => path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);
  const current = navItems.find(item => active(item.path));
  const pageTitle = location.pathname.startsWith('/leads/') ? 'Lead details' : current?.label || 'Quotation workspace';
  const isBoard = location.pathname === '/leads';
  const isWide = isBoard || location.pathname.startsWith('/leads/') || /builder|quote-trainer/.test(location.pathname);
  const taskCount = useMemo(() => reminders.filter(r => !r.isCompleted && new Date(r.dueDate) < new Date()).length, [reminders]) + getPendingCount(user?.name || '');
  const search = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }));
  const ThemeIcon = appearanceIcons[preference];
  const openAppearance = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.focus();
    setAppearanceOpen(true);
  };
  function openWorkspaceMenu(event: React.MouseEvent<HTMLButtonElement>) {
    event.currentTarget.focus();
    setMenuOpen(true);
  }

  useEffect(() => {
    if (!isBoard) mainRef.current?.scrollTo({ top: 0 });
    setMenuOpen(false);
    setAppearanceOpen(false);
    document.title = `${pageTitle} · TTE CRM`;
  }, [location.pathname]);

  const signOutEverywhere = () => {
    if (user && window.confirm('Sign out of every browser and device, including this one?')) logoutAllDevices(user.id);
  };
  const toggleSidebar = () => setCollapsed(previous => {
    localStore.setItem('tte:sidebar-collapsed', String(!previous));
    return !previous;
  });
  const primaryNavigation = navigation.slice(0, 4);
  const activeIndex = primaryNavigation.findIndex(item => active(item.path));
  const dockIndex = menuOpen || activeIndex < 0 ? primaryNavigation.length : activeIndex;
  const navLink = (item: typeof navigation[number], mobile = false) => (
    <Link key={item.path} to={item.path} aria-current={active(item.path) ? 'page' : undefined}
      className={cn('crm-nav-link', active(item.path) && 'is-active', collapsed && !mobile && 'is-collapsed')}
      aria-label={item.label} title={!mobile && collapsed ? item.label : undefined} onClick={() => setMenuOpen(false)}>
      {!mobile && active(item.path) && <motion.i className="voy-active" layoutId="voy-active" transition={{duration:document.documentElement.dataset.motion==='quiet'?0:0.23}}/>}
      <item.icon size={19} strokeWidth={1.8} aria-hidden="true" />
      {(mobile || !collapsed) && <span>{item.label}</span>}
      {item.path === '/approvals' && canIssue(user) && approvalCount > 0 && <span className="crm-count">{approvalCount}</span>}
      {item.path === '/reminders' && taskCount > 0 && <span className="crm-count">{taskCount > 99 ? '99+' : taskCount}</span>}
    </Link>
  );

  return (
    <div className="crm-app" data-theme={theme}>
      <a className="crm-skip-link" href="#crm-main" onClick={e => { e.preventDefault(); mainRef.current?.focus(); }}>Skip to content</a>
      {(isAddLeadModalOpen || leadFormVisited) && <React.Suspense fallback={<NavigationBar />}>
        <AddLeadModal />
      </React.Suspense>}
      <GlobalSearch /><QuickDesk/>
      <aside className={cn('crm-sidebar', collapsed && 'is-collapsed')} aria-label="Main navigation">
        <div className="travel-rail-head">
          <Link to="/" className="travel-rail-brand" aria-label="The Tourism Experts home" title="The Tourism Experts">
            <BrandLogo tone="white" iconOnly={collapsed}/>
          </Link>
          <button type="button" onClick={() => setAddLeadModalOpen(true)} className="travel-rail-create" aria-label="New lead" title="New lead"><Plus size={17}/>{!collapsed && 'New lead'}</button>
          <button type="button" onClick={search} className="travel-rail-search" aria-label="Search workspace" title="Search workspace"><Search size={17} aria-hidden="true"/>{!collapsed && <>
            <span>Search workspace</span>
            <kbd aria-hidden="true">{/Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
          </>}</button>
        </div>
        <nav className="crm-sidebar-nav">
          {['Workspace', 'Sales tools', 'Operations'].map(group => <div className="crm-nav-group" key={group}>
            {!collapsed && <p className="crm-nav-label">{group}</p>}
            {navItems.filter(item => item.group === group).map(item => navLink(item))}
          </div>)}
        </nav>
        <div className="crm-sidebar-footer">
          <button className="travel-rail-account" onClick={openWorkspaceMenu} aria-label="Open account and workspace menu" aria-haspopup="dialog" aria-expanded={menuOpen} title="Account and workspace menu">
            <StaffAvatar name={user?.name || 'Expert'} size={collapsed ? 36 : 42} className="travel-account-avatar"/>{!collapsed && <span className="travel-rail-account-copy">
              <strong>{user?.name}</strong><small>{user?.role === 'admin' ? 'Administrator' : user?.role === 'finance' ? 'Finance' : 'Travel consultant'}</small>
            </span>}
          </button>
          <button type="button" className="crm-icon-button" onClick={openAppearance} aria-label="Choose appearance" title="Choose appearance" aria-haspopup="dialog" aria-expanded={appearanceOpen}><ThemeIcon size={17} aria-hidden="true"/></button>
          <button className="crm-icon-button crm-collapse" onClick={toggleSidebar} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}>
            {collapsed ? <ChevronRight size={17}/> : <ChevronLeft size={17}/>}
          </button>
        </div>
      </aside>

      <div className="crm-workspace">
        <header className="crm-topbar">
          <Link to="/" className="crm-mobile-brand" aria-label="The Tourism Experts home">
            <BrandLogo tone={theme === 'light' ? 'navy' : 'ice'} compactOnPhone/>
          </Link>
          <div className="crm-topbar-actions">
            <button className="crm-icon-button" onClick={search} aria-label="Search workspace" title="Search workspace"><Search size={19}/></button>
            <Button onClick={() => setAddLeadModalOpen(true)} className="crm-new-lead" aria-label="New lead"><Plus size={16}/><span>New lead</span></Button>
            <button type="button" className="crm-icon-button crm-shell-theme" onClick={openAppearance} aria-label="Choose appearance" title="Choose appearance" aria-haspopup="dialog" aria-expanded={appearanceOpen}><ThemeIcon size={18} aria-hidden="true"/></button>
            <button className="crm-icon-button crm-shell-profile" onClick={openWorkspaceMenu} aria-label="Open account and workspace menu" aria-haspopup="dialog" aria-expanded={menuOpen}>
              <StaffAvatar name={user?.name || 'Expert'} size={32}/>
            </button>
          </div>
        </header>
        <main id="crm-main" ref={mainRef} tabIndex={-1} className={cn('crm-main', isBoard && 'crm-main-board')}>
          <div className={cn('crm-page', isWide && 'crm-page-wide', isBoard && 'crm-page-board')}>
            {!isBoard && (loadError || isLoading) && <div role="status" className={cn('crm-data-status', loadError && 'has-error')}>
              <span>{loadError || 'Loading your workspace…'}</span>{loadError && <button onClick={retryLoad}>Try again <ArrowUpRight size={14}/></button>}
            </div>}
            <React.Suspense fallback={<PageLoader />}><Outlet /></React.Suspense>
          </div>
        </main>
        <nav className="crm-bottom-nav" aria-label="Mobile navigation" style={{ '--dock-index': dockIndex } as React.CSSProperties}>
          <span className="crm-dock-indicator" aria-hidden="true" />
          {primaryNavigation.map(item => <NavLink key={item.path} to={item.path} end={item.path === '/'} className={({isActive}) => cn('crm-bottom-link', isActive && !menuOpen && 'is-active')}>
            <span className="relative"><item.icon size={21}/>{item.path === '/reminders' && taskCount > 0 && <i className="crm-notification-dot"/>}</span>
            <span>{item.path === '/' ? 'Overview' : item.path === '/reminders' ? 'Tasks' : item.label}</span>
          </NavLink>)}
          <button className={cn('crm-bottom-link', dockIndex === primaryNavigation.length && 'is-active')} onClick={openWorkspaceMenu} aria-haspopup="dialog" aria-expanded={menuOpen}><Menu size={21}/><span>More</span></button>
        </nav>
      </div>
      <Modal isOpen={appearanceOpen} onClose={() => setAppearanceOpen(false)} title="Appearance">
        <AppearanceControl showLabel={false}/>
      </Modal>
      <Modal isOpen={menuOpen} onClose={() => setMenuOpen(false)} title="Your workspace">
        <div className="crm-menu-account"><StaffAvatar name={user?.name || 'Expert'} size={46} className="travel-account-avatar"/><div><strong>{user?.name}</strong><p>{user?.role === 'admin' ? 'Administrator' : user?.role === 'finance' ? 'Finance' : 'Travel consultant'}</p></div></div>
        <nav className="crm-menu-sections" aria-label="All workspace sections">
          {['Workspace', 'Sales tools', 'Operations'].map(group => <section key={group}>
            <h3>{group}</h3>
            <div className="crm-menu-grid">{navItems.filter(item => item.group === group).map(item => navLink(item,true))}</div>
          </section>)}
        </nav>
        <div className="crm-menu-settings">
          <AppearanceControl/>
          {'Notification' in window && Notification.permission !== 'granted' && <button onClick={async () => {
            try { const result = await Notification.requestPermission(); setNotificationMessage(result === 'granted' ? 'Reminder alerts enabled' : 'Browser alerts are not enabled'); }
            catch { setNotificationMessage('This browser does not support reminder alerts'); }
          }}><Bell size={18}/>{notificationMessage || 'Enable reminder alerts'}</button>}
          <button onClick={logout}><LogOut size={18}/>Sign out</button>
          <button onClick={signOutEverywhere}><ShieldCheck size={18}/>Sign out of all devices</button>
        </div>
      </Modal>
    </div>
  );
};
