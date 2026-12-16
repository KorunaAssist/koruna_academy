import React from 'react';
import {
  SlidersHorizontal,
  X,
  LayoutDashboard,
  Award,
  Home,
  GraduationCap,
  BookOpen,
  Megaphone,
  Trophy,
  Target,
  Rocket,
  User,
  ArrowLeft,
  Route,
  PieChart,
  Sliders,
  TrendingUp
} from 'lucide-react';
import type { UserSessionData } from '../services/auth';
import { canAccessTab } from '../services/authorization';
import type { Course } from '../services/db';
import { AdminSidebar } from './admin/AdminSidebar';

export interface SidebarProps {
  isMobileSidebarOpen: boolean;
  setIsMobileSidebarOpen: (open: boolean) => void;
  userSession: UserSessionData;
  activeTab: string;
  onTabChange: (tab: any) => void;
  studyingCourse: Course | null;
  setStudyingCourse: (course: Course | null) => void;
  setActiveInnerTab?: (tab: string) => void;
  activeInnerTab?: string;
  userPerms?: {
    viewTeamReports?: boolean;
    editCourses?: boolean;
    manageUsers?: boolean;
    systemSettings?: boolean;
    [key: string]: boolean | undefined;
  };
  handleSignOutClick?: () => void;
}

interface NavParentItem {
  id: string;
  label: string;
  icon: React.ElementType;
}

const KORUNA_LIFE_NAV: NavParentItem[] = [
  { id: 'dashboard', label: 'Home', icon: Home },
  { id: 'catalog', label: 'Koruna Academy', icon: GraduationCap },
  { id: 'team_reports', label: 'Team Reports', icon: PieChart },
  { id: 'knowledge_base', label: 'Knowledge Hub', icon: BookOpen },
  { id: 'feed', label: 'Koruna Feed', icon: Megaphone },
  { id: 'rewards', label: 'Recognition & Rewards', icon: Trophy },
  { id: 'engage', label: 'Clubs & Engagement', icon: Target },
  { id: 'career', label: 'My Career', icon: Rocket },
  { id: 'my_koruna', label: 'My Koruna', icon: User }
];

const KORUNA_ACADEMY_NAV: NavParentItem[] = [
  { id: 'catalog', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'my_courses', label: 'My Courses', icon: GraduationCap },
  { id: 'catalog_courses', label: 'Course Catalogue', icon: BookOpen },
  { id: 'learning_path', label: 'Learning Path', icon: Route },
  { id: 'progress', label: 'My Progress', icon: PieChart },
  { id: 'certificates', label: 'My Certificates', icon: Award },
  { id: 'skills', label: 'Skills Dashboard', icon: Sliders },
  { id: 'career_path', label: 'Career Path', icon: TrendingUp },
  { id: 'team_reports', label: 'Team Reports', icon: PieChart }
];

export const Sidebar: React.FC<SidebarProps> = ({
  isMobileSidebarOpen,
  setIsMobileSidebarOpen,
  userSession,
  activeTab,
  onTabChange,
  studyingCourse,
  setStudyingCourse,
  setActiveInnerTab,
  activeInnerTab = 'courses',
  userPerms: _userPerms
}) => {
  const [logoFlipped, setLogoFlipped] = React.useState(false);
  React.useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setTimeout(() => setLogoFlipped(value => !value), 5000);
    return () => window.clearTimeout(timer);
  }, [logoFlipped]);
  const flipBrand = <div className="koruna-life-brand">
    <button type="button" className={`koruna-logo-flip${logoFlipped ? ' is-flipped' : ''}`} aria-label="Flip Koruna logo" aria-pressed={logoFlipped} onClick={() => setLogoFlipped(value => !value)}>
      <span className="koruna-logo-flip-inner"><img className="koruna-logo-face" src="/logo_1.png" alt=""/><img className="koruna-logo-face koruna-logo-back" src="/koruna-logo.png" alt=""/></span>
    </button>
    <img className="koruna-life-wordmark" src="/textlogo.png" alt="Koruna"/>
  </div>;
  const isAcademyMode = [
    'catalog',
    'catalog_courses',
    'my_courses',
    'ai_toolkit',
    'ai_tools',
    'ai_news',
    'learning_path',
    'progress',
    'certificates',
    'skills',
    'career_path',
    'team_reports'
  ].includes(activeTab);

  const handleItemClick = (id: string) => {
    setStudyingCourse(null);
    onTabChange(id);
    setIsMobileSidebarOpen(false);
  };

  return (
    <>
      {isMobileSidebarOpen && (
        <div className="koruna-sidebar-backdrop" onClick={() => setIsMobileSidebarOpen(false)} />
      )}
      <aside className={`koruna-sidebar ${isMobileSidebarOpen ? 'mobile-open' : ''}`}>
        <div className="koruna-sidebar-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
          {userSession.organizationCode === 'KC' && activeTab === 'admin_suite' ? (
            <img src="/koruna-logo.svg" alt="Koruna & Co logo" className="koruna-sidebar-logo-img" />
          ) : (userSession.role === 'admin' || userSession.role === 'super_admin') && activeTab === 'admin_suite' ? (
            flipBrand
          ) : userSession.role === 'trainer' && activeTab === 'admin_suite' ? (
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}
              onClick={() => {
                setStudyingCourse(null);
                onTabChange('admin_suite');
                setActiveInnerTab?.('creator');
                setIsMobileSidebarOpen(false);
              }}
            >
              <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
                Trainer Suite
              </span>
              <span style={{ fontSize: '0.55rem', fontWeight: 800, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                LMS CONTROL CENTER
              </span>
            </div>
          ) : isAcademyMode ? (
            <div
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}
              onClick={() => {
                setStudyingCourse(null);
                onTabChange('catalog');
                setIsMobileSidebarOpen(false);
              }}
            >
              <img
                src={userSession.organizationCode === 'KC' ? '/koruna-logo.svg' : '/Korunaacademy.png'}
                alt={userSession.organizationCode === 'KC' ? 'Koruna & Co logo' : 'Koruna Academy logo'}
                className="koruna-sidebar-logo-img"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.src.endsWith('/Korunaacademy.png') || img.src.endsWith('/koruna-logo.svg')) {
                    img.src = '/Wkorunalogo.png';
                  }
                }}
              />
            </div>
          ) : (
            flipBrand
          )}
          <button className="koruna-sidebar-close-btn" onClick={() => setIsMobileSidebarOpen(false)} title="Close Menu">
            <X size={20} />
          </button>
        </div>

        <nav className="koruna-sidebar-menu">
          {activeTab === 'admin_suite' ? (
            <AdminSidebar
              activeTab={activeTab}
              activeInnerTab={activeInnerTab}
              setStudyingCourse={setStudyingCourse}
              onTabChange={onTabChange}
              setActiveInnerTab={setActiveInnerTab}
              setIsMobileSidebarOpen={setIsMobileSidebarOpen}
              userRole={userSession.role}
              organizationCode={userSession.organizationCode}
            />
          ) : isAcademyMode ? (
            <>
              {/* BUTTON TO RETURN TO KORUNA LIFE HOMEPAGE */}
              <button
                className="koruna-sidebar-item"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.07)',
                  color: '#e2e8f0',
                  marginBottom: '0.75rem',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.1)'
                }}
                onClick={() => handleItemClick('dashboard')}
              >
                <ArrowLeft size={16} className="koruna-sidebar-item-icon" style={{ color: '#db2777' }} />
                <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>Return to Koruna Life</span>
              </button>

              {/* KORUNA ACADEMY SIDEBAR MENU */}
              {userSession.organizationCode === 'KC' && <>
                {[{id:'catalog',label:'Home',icon:Home},{id:'my_courses',label:'My Learning',icon:GraduationCap}].filter(item => canAccessTab(userSession.role,item.id)).map(item => {const IconComponent=item.icon;return <button type="button" key={item.id} className={`koruna-sidebar-item ${activeTab===item.id && !studyingCourse ? 'active' : ''}`} onClick={() => handleItemClick(item.id)}><IconComponent size={18} className="koruna-sidebar-item-icon"/><span>{item.label}</span></button>;})}
                <button type="button" className={`koruna-sidebar-item ${(activeTab === 'ai_toolkit' || activeTab === 'ai_tools') && !studyingCourse ? 'active' : ''}`} onClick={() => handleItemClick('ai_toolkit')}><Sliders size={18} className="koruna-sidebar-item-icon"/><span>AI Toolkit</span></button>
                {canAccessTab(userSession.role,'certificates') && <button type="button" className={`koruna-sidebar-item ${activeTab==='certificates' && !studyingCourse ? 'active' : ''}`} onClick={() => handleItemClick('certificates')}><Award size={18} className="koruna-sidebar-item-icon"/><span>Certificates</span></button>}
              </>}
              {KORUNA_ACADEMY_NAV.filter(item => canAccessTab(userSession.role, item.id) && (userSession.organizationCode !== 'KC' || !['catalog','my_courses','catalog_courses','certificates','learning_path','career_path','progress','skills'].includes(item.id))).map((item) => {
                const IconComponent = item.icon;
                const isActive = activeTab === item.id && !studyingCourse;

                return (
                  <button
                    key={item.id}
                    className={`koruna-sidebar-item ${isActive ? 'active' : ''}`}
                    onClick={() => handleItemClick(item.id)}
                  >
                    <IconComponent size={18} className="koruna-sidebar-item-icon" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </>
          ) : (
            <>
              {/* KORUNA LIFE SIDEBAR MENU */}
              {KORUNA_LIFE_NAV.filter(item => canAccessTab(userSession.role,item.id)).map((item) => {
                const IconComponent = item.icon;
                const isActive = (activeTab === item.id || (item.id === 'catalog' && (activeTab === 'learn' || studyingCourse))) && !studyingCourse;

                return (
                  <button
                    key={item.id}
                    className={`koruna-sidebar-item ${isActive ? 'active' : ''}`}
                    onClick={() => handleItemClick(item.id)}
                  >
                    <IconComponent size={18} className="koruna-sidebar-item-icon" />
                    <span>{item.id === 'catalog' && userSession.organizationCode === 'KC' ? 'KC Academy' : item.label}</span>
                  </button>
                );
              })}
            </>
          )}
        </nav>

        {/* BOTTOM SIDEBAR FOOTER: Profile & Settings */}
        <div className="koruna-sidebar-footer" style={{ padding: '0.65rem 1rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <button
            className={`koruna-sidebar-item ${(activeTab === 'settings' || activeTab === 'profile') && !studyingCourse ? 'active' : ''}`}
            onClick={() => {
              setStudyingCourse(null);
              onTabChange('profile');
              setIsMobileSidebarOpen(false);
            }}
          >
            <SlidersHorizontal size={18} className="koruna-sidebar-item-icon" style={{ strokeWidth: 1.75 }} />
            <span>Profile & Settings</span>
          </button>
        </div>
      </aside>
    </>
  );
};

