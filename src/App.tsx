import { useState, useEffect, useCallback } from 'react';
import { LoginPageView } from './components/LoginPageView';
import { SignupPageView } from './components/SignupPageView';
import { DashboardView } from './components/DashboardView';
import { SessionWarningModal } from './components/SessionWarningModal';
import { PasswordRecoveryPage } from './components/PasswordRecoveryPage';
import { useSessionTimeout } from './hooks/useSessionTimeout';
import { usePageHistory } from './hooks/usePageHistory';
import { safeTab,defaultTab } from './services/authorization';
import {
  getCurrentUserSession,
  subscribeToAuthChanges,
  type UserSessionData,
  signOutUser,
  setSessionExpiredFlag,
  getSessionExpiredFlag
} from './services/auth';

export function App() {
  type ActiveTabType =
    | 'dashboard'
    | 'home'
    | 'learn'
    | 'catalog'
    | 'my_courses'
    | 'ai_toolkit'
    | 'ai_tools'
    | 'ai_news'
    | 'knowledge_base'
    | 'feed'
    | 'rewards'
    | 'engage'
    | 'career'
    | 'my_koruna'
    | 'learning_path'
    | 'progress'
    | 'certificates'
    | 'skills'
    | 'team_reports'
    | 'admin_suite'
    | 'notifications'
    | 'settings'
    | 'profile';
  const [recoveryRoute, setRecoveryRoute] = useState(() => window.location.pathname.replace(/\/$/, '') === '/reset-password');
  const [currentView, setCurrentView] = useState<'login' | 'signup' | 'forgot-password' | 'dashboard'>('login');
  const [activeTab, setActiveTabState] = useState<ActiveTabType>(() => {
    try {
      const saved = localStorage.getItem('koruna_active_tab');
      if (saved) return saved as ActiveTabType;
    } catch (e) {
      // Ignore storage errors
    }
    return 'dashboard';
  });

  const setActiveTab = useCallback((tab: ActiveTabType) => {
    setActiveTabState(tab);
    try {
      localStorage.setItem('koruna_active_tab', tab);
    } catch (e) {
      // Ignore storage errors
    }
  }, []);

  const [userSession, setUserSession] = useState<UserSessionData | null>(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string | null>(null);
  const [hasCheckedAuthSession, setHasCheckedAuthSession] = useState(false);

  useEffect(() => {
    const isKC = userSession?.organizationCode === 'KC';
    document.title = isKC ? 'KC Academy' : 'Koruna Academy';
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (favicon) {
      favicon.type = isKC ? 'image/png' : 'image/x-icon';
      if (isKC) {
        favicon.removeAttribute('sizes');
        const logo = new Image();
        logo.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 64;
          canvas.height = 64;
          const context = canvas.getContext('2d');
          if (!context) return;
          const scale = Math.min(52 / logo.naturalWidth, 52 / logo.naturalHeight);
          const width = logo.naturalWidth * scale;
          const height = logo.naturalHeight * scale;
          context.drawImage(logo, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
          context.globalCompositeOperation = 'source-in';
          context.fillStyle = '#fff';
          context.fillRect(0, 0, canvas.width, canvas.height);
          favicon.href = canvas.toDataURL('image/png');
        };
        logo.src = '/koruna-logo.png';
        return () => { logo.onload = null; };
      }
      favicon.href = '/favicon.ico';
      favicon.setAttribute('sizes', 'any');
    }
  }, [userSession?.organizationCode]);

  const restorePage = useCallback((tab: string) => setActiveTab(tab as ActiveTabType), [setActiveTab]);
  usePageHistory(userSession, hasCheckedAuthSession && currentView === 'dashboard' && !recoveryRoute, activeTab, restorePage);

  const getDefaultTabForUser = (user: UserSessionData, savedTab: ActiveTabType | null): ActiveTabType => {
    const requestedPage = new URLSearchParams(window.location.search).get('page');
    return (requestedPage ? safeTab(user.role, requestedPage) : defaultTab(user.role,savedTab)) as ActiveTabType;
  };

  // Check for persisted expiration notice on initial load
  useEffect(() => {
    const savedNotice = getSessionExpiredFlag();
    if (savedNotice) {
      setSessionExpiredNotice(savedNotice);
    }
  }, []);

  const handleSessionExpired = useCallback(async (reason: string) => {
    try {
      localStorage.removeItem('koruna_active_tab');
      localStorage.removeItem('koruna_active_inner_tab');
      localStorage.removeItem('koruna_studying_course_id');
    } catch (e) {}
    await signOutUser();
    setUserSession(null);
    setCurrentView('login');

    if (reason === 'inactivity') {
      const noticeMsg = 'Your session has expired due to inactivity. Please log in again to continue.';
      setSessionExpiredNotice(noticeMsg);
      setSessionExpiredFlag(true, noticeMsg);
    } else {
      setSessionExpiredNotice(null);
      setSessionExpiredFlag(false);
    }
  }, []);

  const {
    showWarningModal,
    remainingSeconds,
    extendSession,
    logoutNow
  } = useSessionTimeout({
    isActive: currentView === 'dashboard' && Boolean(userSession),
    onSessionExpired: handleSessionExpired
  });

  useEffect(() => {
    if (recoveryRoute) return;
    let active = true;
    // Check if user has an active Supabase session on mount
    async function checkSession() {
      try {
        const activeUser = await getCurrentUserSession();
        if (active && activeUser) {
          setUserSession(activeUser);
          setCurrentView('dashboard');
          const savedTab = localStorage.getItem('koruna_active_tab') as ActiveTabType | null;
          setActiveTab(getDefaultTabForUser(activeUser, savedTab));
        }
      } catch {
        if (active) setUserSession(null);
      } finally {
        if (active) setHasCheckedAuthSession(true);
      }
    }
    checkSession();

    // Subscribe to auth state changes (crucial for OAuth redirects & remote signouts)
    const unsubscribe = subscribeToAuthChanges((user) => {
      if (user) {
        setUserSession(user);
        setCurrentView('dashboard');
        const savedTab = localStorage.getItem('koruna_active_tab') as ActiveTabType | null;
        setActiveTab(getDefaultTabForUser(user, savedTab));
        setSessionExpiredNotice(null);
        setSessionExpiredFlag(false);
      } else {
        setUserSession(null);
        setCurrentView((prev) => (prev === 'dashboard' ? 'login' : prev));
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [recoveryRoute]);

  const handleAuthSuccess = (user: UserSessionData) => {
    setUserSession(user);
    setCurrentView('dashboard');
    const savedTab = localStorage.getItem('koruna_active_tab') as ActiveTabType | null;
    setActiveTab(getDefaultTabForUser(user, savedTab));
    setSessionExpiredNotice(null);
    setSessionExpiredFlag(false);
  };

  const handleSignOut = async () => {
    try {
      localStorage.removeItem('koruna_active_tab');
      localStorage.removeItem('koruna_active_inner_tab');
      localStorage.removeItem('koruna_studying_course_id');
    } catch (e) {}
    await signOutUser();
    setUserSession(null);
    setCurrentView('login');
    setSessionExpiredNotice(null);
    setSessionExpiredFlag(false);
  };

  if (recoveryRoute || currentView === 'forgot-password') {
    return <PasswordRecoveryPage mode={recoveryRoute ? 'reset' : 'request'} onBack={() => {
      setRecoveryRoute(false);
      setCurrentView('login');
    }} />;
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Session Expiration Warning Modal */}
      <SessionWarningModal
        isOpen={showWarningModal}
        remainingSeconds={remainingSeconds}
        onExtendSession={extendSession}
        onLogout={logoutNow}
      />



      {/* View Router */}
      {hasCheckedAuthSession && currentView === 'login' && (
        <LoginPageView
          onNavigateForgotPassword={() => setCurrentView('forgot-password')}
          onNavigateSignup={() => setCurrentView('signup')}
          onLoginSuccess={handleAuthSuccess}
          sessionExpiredNotice={sessionExpiredNotice}
          onClearExpiredNotice={() => {
            setSessionExpiredNotice(null);
            setSessionExpiredFlag(false);
          }}
        />
      )}

      {hasCheckedAuthSession && currentView === 'signup' && (
        <SignupPageView
          onNavigateLogin={() => setCurrentView('login')}
          onSignupSuccess={handleAuthSuccess}
        />
      )}

      {hasCheckedAuthSession && currentView === 'dashboard' && userSession && (
        <DashboardView
          userSession={userSession}
          activeTab={activeTab}
          onTabChange={(tab) => setActiveTab(safeTab(userSession.role, tab) as ActiveTabType)}
          key={`${userSession.id || userSession.email}:${userSession.role}`}
          onSignOut={handleSignOut}
          onProfileUpdated={setUserSession}
        />
      )}
    </div>
  );
}

export default App;
