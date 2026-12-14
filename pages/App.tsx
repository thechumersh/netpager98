import React, { useState, useEffect, useRef } from 'react';
import { User, UserStatus, Theme, DEFAULT_THEME, THEME_PRESETS, Language, UserFile } from '../types';
import { dbService } from '../services/mockDb';
import { WinWindow, WinButton, WinMenu, WinConnectivityIcon } from '../components/Win9xControls';
import LoginScreen from './Login';
import ChatApp from './ChatApp';
import NetPaint from './NetPaint';
import Notepad from './Notepad';
import Mp3Player from './Mp3Player';
import VideoPlayer from './VideoPlayer';
import DocumentsWindow from './DocumentsWindow';
import ChangelogWindow from './ChangelogWindow';
import ControlPanel from './ControlPanel';
import DisplayProperties from './DisplayProperties';
import SystemProperties from './SystemProperties';
import DateTimeProperties from './DateTimeProperties';
// MouseProperties is now integrated into DisplayProperties
import ImageViewer from './ImageViewer';
import { t } from '../services/translations';
import { ICONS } from '../utils/icons';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  
  // Boot Sequence State
  const [bootStage, setBootStage] = useState<'BIOS' | 'LOADER' | 'DESKTOP'>('BIOS');
  
  // App State
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);
  const [language, setLanguage] = useState<Language>('en');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  
  // Window Manager State
  const [activeWindow, setActiveWindow] = useState<string | null>(null);
  const [openApps, setOpenApps] = useState<{
      id: string, 
      type: 'CONTROLPANEL' | 'PAINT' | 'NOTEPAD' | 'DOCUMENTS' | 'CHANGELOG' | 'MP3' | 'VIDEO' | 'DISPLAY' | 'IMAGEVIEWER' | 'SYSTEM' | 'DATETIME', 
      zIndex: number, 
      x?: number, 
      y?: number,
      initialFile?: UserFile 
  }[]>([]);
  const [highestZ, setHighestZ] = useState(10);
  const [maximizedApps, setMaximizedApps] = useState<Set<string>>(new Set());
  const [minimizedApps, setMinimizedApps] = useState<Set<string>>(new Set());
  
  // Specific Window Visibility (NetPager App)
  const [isContactListOpen, setIsContactListOpen] = useState(true);
  const [isContactListMinimized, setIsContactListMinimized] = useState(false);
  
  // Desktop Menu State
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{x: number, y: number} | null>(null);
  const [programsMenu, setProgramsMenu] = useState(false);

  // System State
  const [isMaintenance, setIsMaintenance] = useState(false);
  const maintenanceRef = useRef(false);

  // Apply Cursor Styles GLOBALLY
  useEffect(() => {
      const styleId = 'custom-cursor-global-style';
      let styleTag = document.getElementById(styleId);
      
      if (!styleTag) {
          styleTag = document.createElement('style');
          styleTag.id = styleId;
          document.head.appendChild(styleTag);
      }

      if (theme.cursorScheme === 'custom') {
          // Robust CSS injection to override browser defaults on all elements
          styleTag.innerHTML = `
              * { 
                  cursor: url('${ICONS.CURSOR_ARROW}'), auto !important; 
              }
              button, a, .cursor-pointer, select, option, label, input[type="checkbox"], input[type="radio"] { 
                  cursor: url('${ICONS.CURSOR_POINTER}'), pointer !important; 
              }
              input[type="text"], input[type="password"], textarea, .text-cursor { 
                  cursor: text !important; 
              }
              .cursor-wait, .cursor-progress { 
                  cursor: url('${ICONS.CURSOR_WAIT}'), wait !important; 
              }
              .resize-handle {
                  cursor: se-resize !important;
              }
          `;
      } else {
          styleTag.innerHTML = ''; // Revert to default
      }
  }, [theme.cursorScheme]);

  // Boot & Persistence
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Boot Sequence Logic
    const biosTimer = setTimeout(() => {
        setBootStage('LOADER');
    }, 4500); // 4.5s BIOS

    const loaderTimer = setTimeout(() => {
        setBootStage('DESKTOP');
        // Auto-login check after boot
        const savedId = localStorage.getItem('retrochat_session_uid');
        if (savedId) {
            dbService.verifySession(savedId)
                .then(user => handleLogin(user))
                .catch(err => {
                    if (err.error === 'BANNED') {
                        alert(t('login.banned', language) + ' ' + err.details);
                    }
                    localStorage.removeItem('retrochat_session_uid');
                });
        }
    }, 9500); // 5s Loader

    const savedTheme = localStorage.getItem('netpager_theme');
    if (savedTheme && !currentUser) setTheme(JSON.parse(savedTheme));
    
    const savedLang = localStorage.getItem('netpager_lang') as Language;
    if (savedLang) setLanguage(savedLang);

    return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
        clearTimeout(biosTimer);
        clearTimeout(loaderTimer);
    }
  }, []);

  // Visibility / Auto-Away Logic
  useEffect(() => {
      const handleVisibility = () => {
          if (!currentUser) return;
          
          if (document.hidden) {
              if (currentUser.status === UserStatus.ONLINE) {
                  const updated = { ...currentUser, status: UserStatus.AWAY };
                  setCurrentUser(updated);
                  dbService.saveUser(updated);
              }
          } else {
              if (currentUser.status === UserStatus.AWAY) {
                  const updated = { ...currentUser, status: UserStatus.ONLINE };
                  setCurrentUser(updated);
                  dbService.saveUser(updated);
              }
          }
      };

      document.addEventListener('visibilitychange', handleVisibility);
      return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [currentUser]);

  // Real-time user data sync & Ban Enforcement & Maintenance
  useEffect(() => {
      const syncSystem = () => {
          const config = dbService.getConfig();
          const maintenanceActive = config.maintenanceMode && currentUser && !currentUser.isAdmin && currentUser.role !== 'admin';
          
          if (maintenanceActive !== maintenanceRef.current) {
              maintenanceRef.current = maintenanceActive;
              setIsMaintenance(maintenanceActive);
          }

          if (!currentUser) return;

          const freshUser = dbService.getUserById(currentUser.id);
          
          if (!freshUser) {
              alert(t('login.deleted', language));
              handleLogout();
              return;
          }

          if (freshUser) {
              if (freshUser.isBanned && freshUser.banExpires && freshUser.banExpires > Date.now()) {
                  const dateStr = new Date(freshUser.banExpires).toLocaleString();
                  alert(`${t('login.banned', language)} ${freshUser.banReason || ''}. Until: ${dateStr}`);
                  handleLogout();
                  return;
              }

              if (JSON.stringify(freshUser) !== JSON.stringify(currentUser)) {
                  setCurrentUser(freshUser);
              }
          }
      };
      
      const handleForceAction = (action: any) => {
          if (currentUser && action.targetId === currentUser.id) {
              if (action.type === 'BAN') {
                  const dateStr = new Date(action.details).toLocaleString();
                  alert(`${t('login.banned', language)} Until: ${dateStr}`);
                  handleLogout();
              } else if (action.type === 'DELETE') {
                  alert(t('login.deleted', language));
                  handleLogout();
              } else if (action.type === 'MUTE') {
                  syncSystem();
                  alert(t('login.muted_alert', language));
              }
          }
      };

      const unsubscribe = dbService.onChange(syncSystem);
      const unsubscribeForce = dbService.onForceAction(handleForceAction);
      syncSystem();

      return () => {
          unsubscribe();
          unsubscribeForce();
      }
  }, [currentUser, language]);

  const changeLanguage = (lang: Language) => {
      setLanguage(lang);
      localStorage.setItem('netpager_lang', lang);
  };

  const handleLogin = (user: User) => {
    const config = dbService.getConfig();
    if (config.maintenanceMode && !user.isAdmin && user.role !== 'admin') {
        alert(t('login.maintenance', language));
        return;
    }

    setCurrentUser(user);
    setIsContactListOpen(true);
    localStorage.setItem('retrochat_session_uid', user.id);
    dbService.requestNotificationPermission();
    
    if (user.preferences?.theme) {
        setTheme(user.preferences.theme);
    } else {
        const savedTheme = localStorage.getItem('netpager_theme');
        if (savedTheme) setTheme(JSON.parse(savedTheme));
    }
  };

  const handleLogout = () => {
    if (currentUser && !currentUser.isBanned) {
       const updated = { ...currentUser, status: UserStatus.OFFLINE };
       dbService.saveUser(updated);
    }
    setCurrentUser(null);
    setIsContactListOpen(false);
    localStorage.removeItem('retrochat_session_uid');
    setStartMenuOpen(false);
    setOpenApps([]);
    setMaximizedApps(new Set());
    setMinimizedApps(new Set());
    
    const savedTheme = localStorage.getItem('netpager_theme');
    if (savedTheme) setTheme(JSON.parse(savedTheme));
    else setTheme(DEFAULT_THEME);
  };

  const handleDesktopContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (e.target === e.currentTarget) {
        setContextMenu({ x: e.clientX, y: e.clientY });
    }
  };

  const updateTheme = (newTheme: Theme) => {
    setTheme(newTheme);
    localStorage.setItem('netpager_theme', JSON.stringify(newTheme));
    
    if (currentUser) {
        const updated = { 
            ...currentUser, 
            preferences: { ...currentUser.preferences, theme: newTheme } 
        };
        dbService.saveUser(updated);
        setCurrentUser(updated);
    }
  };

  const openApp = (type: 'CONTROLPANEL' | 'PAINT' | 'NOTEPAD' | 'DOCUMENTS' | 'CHANGELOG' | 'MP3' | 'VIDEO' | 'DISPLAY' | 'IMAGEVIEWER' | 'SYSTEM' | 'DATETIME', initialFile?: UserFile) => {
    // Single instance apps
    if ((type === 'CONTROLPANEL' || type === 'DOCUMENTS' || type === 'CHANGELOG' || type === 'DISPLAY' || type === 'SYSTEM' || type === 'DATETIME') && openApps.some(a => a.type === type)) {
        const existing = openApps.find(a => a.type === type);
        if (existing) {
            restoreApp(existing.id);
            bringToFront(existing.id);
        }
        return;
    }

    const id = `${type}-${Date.now()}`;
    const newZ = highestZ + 1;
    setHighestZ(newZ);
    
    let initX = 50; 
    let initY = 50;
    
    if (type === 'CONTROLPANEL' || type === 'CHANGELOG' || type === 'DISPLAY' || type === 'SYSTEM' || type === 'DATETIME') {
        initX = Math.max(0, Math.round((window.innerWidth / 2) - (450 / 2)));
        initY = Math.max(0, Math.round((window.innerHeight / 2) - (400 / 2)));
    } else if (type === 'DOCUMENTS' || type === 'IMAGEVIEWER') {
        initX = Math.max(0, Math.round((window.innerWidth / 2) - (600 / 2)));
        initY = Math.max(0, Math.round((window.innerHeight / 2) - (500 / 2)));
    } else {
        initX = 50 + (openApps.length * 20);
        initY = 50 + (openApps.length * 20);
    }

    setOpenApps([...openApps, { id, type, zIndex: newZ, x: initX, y: initY, initialFile }]);
    setActiveWindow(id);
    setStartMenuOpen(false);
    setProgramsMenu(false);
  };

  const closeApp = (id: string) => {
    setOpenApps(openApps.filter(app => app.id !== id));
    setMaximizedApps(prev => { const next = new Set(prev); next.delete(id); return next; });
    setMinimizedApps(prev => { const next = new Set(prev); next.delete(id); return next; });
    if (activeWindow === id) setActiveWindow(null);
  };

  const minimizeApp = (id: string) => {
      setMinimizedApps(prev => new Set(prev).add(id));
      if (activeWindow === id) setActiveWindow(null);
  }

  const restoreApp = (id: string) => {
      setMinimizedApps(prev => {
          const next = new Set(prev);
          next.delete(id);
          return next;
      });
  }

  const bringToFront = (id: string) => {
    if (activeWindow === id && !minimizedApps.has(id)) return;
    const newZ = highestZ + 1;
    setHighestZ(newZ);
    setOpenApps(openApps.map(app => app.id === id ? { ...app, zIndex: newZ } : app));
    setActiveWindow(id);
    restoreApp(id);
  };
  
  const toggleMaximize = (id: string) => {
      setMaximizedApps(prev => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
      });
      bringToFront(id);
  }

  // Handle Taskbar Click Logic
  const handleTaskbarClick = (id: string) => {
      if (activeWindow === id && !minimizedApps.has(id)) {
          // If active and visible -> Minimize
          minimizeApp(id);
      } else if (minimizedApps.has(id)) {
          // If minimized -> Restore & Front
          restoreApp(id);
          bringToFront(id);
      } else {
          // If visible but background -> Front
          bringToFront(id);
      }
  }

  // Specific for NetPager main window
  const handleNetPagerTaskbar = () => {
      if (isContactListOpen && !isContactListMinimized && activeWindow === 'NETPAGER') {
          setIsContactListMinimized(true);
          setActiveWindow(null);
      } else {
          setIsContactListOpen(true);
          setIsContactListMinimized(false);
          setActiveWindow('NETPAGER');
      }
  }
  
  const handleOpenWithApp = (file: UserFile, appType?: 'PAINT' | 'NOTEPAD' | 'IMAGEVIEWER' | 'MP3' | 'VIDEO') => {
      if (appType) {
          openApp(appType, file);
          return;
      }
      if (file.type.startsWith('audio/')) {
          openApp('MP3', file);
      } else if (file.type.startsWith('video/')) {
          openApp('VIDEO', file);
      } else if (file.type.startsWith('image/')) {
          openApp('PAINT', file);
      } else if (file.type.includes('text') || file.type.includes('json') || file.type.includes('javascript')) {
          openApp('NOTEPAD', file);
      } else {
          alert("No installed application can open this file type.");
      }
  };

  const handleIconClick = (app: 'CONTROLPANEL' | 'PAINT' | 'NOTEPAD' | 'DOCUMENTS' | 'NETPAGER') => {
      if (app === 'NETPAGER') {
          handleNetPagerTaskbar();
          return;
      }
      if (window.innerWidth < 768) {
          openApp(app);
      }
  }

  // --- Render Boot Sequences ---

  if (bootStage === 'BIOS') {
    return (
        <div className="h-screen w-screen bg-black text-white font-mono p-4 cursor-none flex flex-col justify-start items-start md:block overflow-hidden">
            <div className="text-base font-bold text-[#ffff00]">Award Modular BIOS v4.51PG, An Energy Star Ally</div>
            <div className="text-sm">Copyright (C) 1984-98, Award Software, Inc.</div>
            <br/>
            <div className="text-sm">PENTIUM II - MMX CPU at 266MHz</div>
            <div className="text-sm flex gap-2">
                Memory Test: <span className="animate-pulse">65536K OK</span>
            </div>
            <br/>
            <div className="text-sm">Award Plug and Play BIOS Extension v1.0A</div>
            <div className="text-sm">Detecting HDD Primary Master ... QUANTUM FIREBALL</div>
            <div className="text-sm">Detecting HDD Primary Slave  ... None</div>
            <br/>
            <div className="mt-8 animate-pulse">_</div>
            <div className="fixed bottom-2 left-2 text-xs text-gray-500">Press DEL to enter SETUP</div>
        </div>
    );
  }

  if (bootStage === 'LOADER') {
      return (
          <div className="h-screen w-screen bg-white flex flex-col items-center justify-center cursor-wait select-none">
              <div className="flex flex-col items-center gap-4">
                  <div className="text-3xl font-bold font-sans italic tracking-tighter flex gap-2">
                      <span className="text-[#F65314]">Net</span>
                      <span className="text-[#7CBB00]">Pager</span>
                      <span className="text-black not-italic">98</span>
                  </div>
                  <div className="text-xl font-sans text-gray-600">Professional</div>
                  <div className="text-xs font-sans text-gray-400 mt-2">Built on React (TypeScript)</div>
                  
                  {/* Progress Bar */}
                  <div className="w-64 h-4 border-2 border-gray-400 p-[1px] mt-8 bg-white relative overflow-hidden">
                      <div className="h-full bg-blue-700 animate-[width_3s_ease-in-out_infinite] w-1/3 absolute top-0 left-0" 
                           style={{ animation: 'loadingMove 2s linear infinite' }}>
                           <style>{`
                             @keyframes loadingMove {
                               0% { left: -30%; width: 30%; }
                               50% { width: 30%; }
                               100% { left: 100%; width: 30%; }
                             }
                           `}</style>
                      </div>
                      {/* Blocks simulation */}
                      <div className="absolute inset-0 flex gap-[2px]">
                          {[...Array(15)].map((_, i) => (
                              <div key={i} className="h-full w-4 bg-blue-800 opacity-0 animate-pulse" style={{ animationDelay: `${i * 0.1}s`, animationDuration: '1.5s' }}></div>
                          ))}
                      </div>
                  </div>
              </div>
              <div className="fixed bottom-4 text-xs font-sans text-gray-500">
                  Copyright © 2026 NetPager98
              </div>
          </div>
      )
  }

  const backgroundStyle = theme.desktopType === 'image' && theme.desktopImage 
    ? { backgroundImage: `url(${theme.desktopImage})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { backgroundColor: theme.desktopColor };

  return (
    <div 
      className="h-screen w-screen relative overflow-hidden font-sans selection:bg-[#000080] selection:text-white touch-none"
      style={backgroundStyle}
      onContextMenu={handleDesktopContextMenu}
      onClick={() => { setContextMenu(null); setStartMenuOpen(false); setProgramsMenu(false); }}
    >
      {!isOnline && (
         <div className="fixed inset-0 z-[9999] bg-black/50 flex items-center justify-center">
             <WinWindow title={t('app.offline_title', language)} width="350px" theme={theme}>
                 <div className="p-4 flex items-center gap-4">
                     <span className="text-4xl">🔌</span>
                     <div className="flex flex-col">
                         <span className="font-bold text-red-600">TCP/IP ERROR</span>
                         <span className="text-sm">{t('app.offline_msg', language)}</span>
                     </div>
                 </div>
             </WinWindow>
         </div>
      )}

      {isMaintenance && (
          <div className="fixed inset-0 z-[9998] bg-[#000080] flex items-center justify-center text-white cursor-wait">
              <div className="border-4 border-white p-8 bg-blue-900 max-w-md text-center shadow-2xl">
                  <h1 className="text-3xl font-bold mb-4 blink">{t('app.maintenance_title', language)}</h1>
                  <p className="text-lg">{t('app.maintenance_desc', language)}</p>
                  <div className="mt-8 text-sm opacity-70">ERR_SYS_MAINTENANCE_MODE</div>
              </div>
          </div>
      )}

      {/* Desktop Icons */}
      <div className="absolute top-4 left-4 flex flex-col gap-6 flex-wrap h-[calc(100vh-50px)] content-start">
          <div 
            className={`flex flex-col items-center gap-1 group cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50 ${theme.iconSize === 'large' ? 'w-24' : 'w-20'}`} 
            onDoubleClick={() => handleIconClick('NETPAGER')}
            onClick={() => handleIconClick('NETPAGER')}
          >
            <div className={`${theme.iconSize === 'large' ? 'text-5xl' : 'text-3xl'} filter drop-shadow-md`}>📟</div>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">NetPager</span>
          </div>

          <div 
            className={`flex flex-col items-center gap-1 group cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50 ${theme.iconSize === 'large' ? 'w-24' : 'w-20'}`}
            onDoubleClick={() => openApp('DOCUMENTS')}
            onClick={() => handleIconClick('DOCUMENTS')}
          >
            <img src={ICONS.NETWORK} className={`${theme.iconSize === 'large' ? 'w-12 h-12' : 'w-8 h-8'} pointer-events-none`} alt="docs"/>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">NetDrive</span>
          </div>

          <div 
            className={`flex flex-col items-center gap-1 group cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50 ${theme.iconSize === 'large' ? 'w-24' : 'w-20'}`} 
            onDoubleClick={() => openApp('PAINT')}
            onClick={() => handleIconClick('PAINT')}
          >
            <img src={ICONS.APP_PAINT} className={`${theme.iconSize === 'large' ? 'w-12 h-12' : 'w-8 h-8'} pointer-events-none`} alt="paint"/>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">NetPaint</span>
          </div>
          
          <div 
            className={`flex flex-col items-center gap-1 group cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50 ${theme.iconSize === 'large' ? 'w-24' : 'w-20'}`} 
            onDoubleClick={() => openApp('NOTEPAD')}
            onClick={() => handleIconClick('NOTEPAD')}
          >
            <img src={ICONS.APP_NOTEPAD} className={`${theme.iconSize === 'large' ? 'w-12 h-12' : 'w-8 h-8'} pointer-events-none`} alt="notepad"/>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">Notepad</span>
          </div>

          <div 
            className={`flex flex-col items-center gap-1 group cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50 ${theme.iconSize === 'large' ? 'w-24' : 'w-20'}`} 
            onDoubleClick={() => openApp('MP3')}
          >
            <img src={ICONS.APP_MEDIA} className={`${theme.iconSize === 'large' ? 'w-12 h-12' : 'w-8 h-8'} pointer-events-none`} alt="mp3"/>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">Mp3 Player</span>
          </div>
          
          <div 
            className={`flex flex-col items-center gap-1 group cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50 ${theme.iconSize === 'large' ? 'w-24' : 'w-20'}`} 
            onDoubleClick={() => openApp('VIDEO')}
          >
            <img src={ICONS.APP_MEDIA} className={`${theme.iconSize === 'large' ? 'w-12 h-12' : 'w-8 h-8'} pointer-events-none`} alt="video"/>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">Video Player</span>
          </div>

          <div 
            className={`flex flex-col items-center gap-1 group cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50 ${theme.iconSize === 'large' ? 'w-24' : 'w-20'}`}
            onDoubleClick={() => openApp('CONTROLPANEL')}
            onClick={() => handleIconClick('CONTROLPANEL')}
          >
            <img src={ICONS.SETTINGS} className={`${theme.iconSize === 'large' ? 'w-12 h-12' : 'w-8 h-8'} pointer-events-none`} alt="cp"/>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">Control Panel</span>
          </div>
          
          <div className={`flex flex-col items-center gap-1 group cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50 ${theme.iconSize === 'large' ? 'w-24' : 'w-20'}`}>
            <img src={ICONS.RECYCLE_FULL} className={`${theme.iconSize === 'large' ? 'w-12 h-12' : 'w-8 h-8'} pointer-events-none`} alt="recycle"/>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">Recycle Bin</span>
          </div>
      </div>

      {currentUser && isContactListOpen && !isContactListMinimized ? (
        <ChatApp 
            user={currentUser} 
            onLogout={() => setIsContactListOpen(false)}
            theme={theme} 
            language={language}
            onUserUpdate={(u: User) => {
                setCurrentUser(u);
                dbService.saveUser(u);
            }}
        />
      ) : (
        !currentUser && <LoginScreen onLogin={handleLogin} theme={theme} language={language} setLanguage={changeLanguage} />
      )}
      
      {openApps.map(app => {
        if (minimizedApps.has(app.id)) return null;

        const isActive = activeWindow === app.id;
        const isMaximized = maximizedApps.has(app.id);
        const commonProps = {
            key: app.id,
            onClose: () => closeApp(app.id),
            onMinimize: () => minimizeApp(app.id),
            onMaximize: () => toggleMaximize(app.id),
            isMaximized: isMaximized,
            theme: theme,
            isActive: isActive,
            onMouseDown: () => bringToFront(app.id),
            style: { zIndex: app.zIndex },
            initialFile: app.initialFile
        };
        
        if (app.type === 'PAINT') {
          return <NetPaint {...commonProps} />;
        }

        if (app.type === 'MP3') {
            return <Mp3Player {...commonProps} />;
        }

        if (app.type === 'VIDEO') {
            return <VideoPlayer {...commonProps} />;
        }

        if (app.type === 'DOCUMENTS' && currentUser) {
            return (
                <DocumentsWindow 
                    {...commonProps}
                    user={currentUser}
                    initialX={app.x}
                    initialY={app.y}
                    language={language}
                    onOpenWithApp={handleOpenWithApp}
                />
            )
        }

        if (app.type === 'CHANGELOG') {
            return (
                <ChangelogWindow 
                    {...commonProps}
                    language={language}
                />
            )
        }

        if (app.type === 'NOTEPAD') {
          return (
            <Notepad 
              {...commonProps}
              currentUser={currentUser}
            />
          );
        }

        if (app.type === 'CONTROLPANEL') {
          return (
            <ControlPanel
                {...commonProps}
                onOpenApp={(target) => {
                    if (target === 'NETPAGER') {
                        setIsContactListOpen(true);
                        setIsContactListMinimized(false);
                        setActiveWindow('NETPAGER');
                    } else {
                        openApp(target);
                    }
                }}
            />
          );
        }

        if (app.type === 'DISPLAY') {
            return (
                <DisplayProperties 
                    {...commonProps}
                    language={language}
                    setTheme={updateTheme}
                    setLanguage={changeLanguage}
                />
            )
        }

        if (app.type === 'SYSTEM' && currentUser) {
            return (
                <SystemProperties 
                    {...commonProps}
                    currentUser={currentUser}
                />
            )
        }

        if (app.type === 'DATETIME') {
            return <DateTimeProperties {...commonProps} />
        }

        if (app.type === 'IMAGEVIEWER') {
            return <ImageViewer {...commonProps} />
        }

        return null;
      })}

      <div 
        className="absolute bottom-0 left-0 w-full h-[28px] border-t-2 border-white flex items-center px-[2px] gap-1 z-[2000] select-none shadow-[0_-1px_2px_rgba(0,0,0,0.3)]"
        style={{ backgroundColor: theme.buttonBg, color: theme.buttonText }}
      >
        <WinButton 
          className="flex items-center gap-1 font-bold italic pl-1 pr-2 h-[22px] min-w-[65px]"
          variant={startMenuOpen ? 'active' : 'normal'}
          onClick={(e) => { e.stopPropagation(); setStartMenuOpen(!startMenuOpen); }}
        >
           <img src={ICONS.START} className="w-4 h-4"/> 
           <span>{t('app.start', language)}</span>
        </WinButton>
        <div className="w-[2px] h-[20px] border-l border-[#808080] border-r border-white mx-1"></div>
        
        <div className="flex-1 flex gap-1 overflow-x-auto no-scrollbar">
            {isContactListOpen && (
                <div 
                    className={`px-2 h-[22px] border-2 text-xs flex items-center gap-2 cursor-pointer min-w-[120px] max-w-[150px] truncate
                        ${activeWindow === 'NETPAGER' && !isContactListMinimized
                            ? 'bg-[#e0e0e0] border-t-[#808080] border-l-[#808080] border-b-white border-r-white font-bold bg-gray-300 pattern-checkers' 
                            : 'bg-[#c0c0c0] border-t-white border-l-white border-b-[#808080] border-r-[#808080]'}
                    `}
                    style={{ backgroundColor: activeWindow === 'NETPAGER' && !isContactListMinimized ? theme.buttonBg : theme.buttonBg, color: theme.buttonText }}
                    onClick={handleNetPagerTaskbar}
                >
                    <span className="text-lg">📟</span> NetPager
                </div>
            )}
            
            {openApps.map(app => (
                <div 
                    key={app.id}
                    className={`px-2 h-[22px] border-2 text-xs flex items-center gap-2 cursor-pointer min-w-[120px] max-w-[150px] truncate
                        ${activeWindow === app.id && !minimizedApps.has(app.id)
                            ? 'bg-[#e0e0e0] border-t-[#808080] border-l-[#808080] border-b-white border-r-white font-bold bg-gray-300 pattern-checkers' 
                            : 'bg-[#c0c0c0] border-t-white border-l-white border-b-[#808080] border-r-[#808080]'}
                    `}
                    style={{ backgroundColor: activeWindow === app.id && !minimizedApps.has(app.id) ? theme.buttonBg : theme.buttonBg, color: theme.buttonText }}
                    onClick={() => handleTaskbarClick(app.id)}
                >
                    {app.type === 'MP3' && <><img src={ICONS.APP_MEDIA} className="w-3 h-3 mr-1 inline"/> WinAmp</>}
                    {app.type === 'VIDEO' && <><img src={ICONS.APP_MEDIA} className="w-3 h-3 mr-1 inline"/> NetMedia</>}
                    {app.type === 'PAINT' && <><img src={ICONS.APP_PAINT} className="w-3 h-3 mr-1 inline"/> NetPaint</>}
                    {app.type === 'NOTEPAD' && <><img src={ICONS.APP_NOTEPAD} className="w-3 h-3 mr-1 inline"/> Notepad</>}
                    {app.type === 'CONTROLPANEL' && <><img src={ICONS.SETTINGS} className="w-3 h-3 mr-1 inline"/> Control Panel</>}
                    {app.type === 'DOCUMENTS' && <><img src={ICONS.NETWORK} className="w-3 h-3 mr-1 inline"/> NetDrive</>}
                    {app.type === 'CHANGELOG' && <><img src={ICONS.APP_CHANGELOG} className="w-3 h-3 mr-1 inline"/> Info</>}
                    {app.type === 'DISPLAY' && <><img src={ICONS.APP_DISPLAY} className="w-3 h-3 mr-1 inline"/> Properties</>}
                    {app.type === 'SYSTEM' && <><img src={ICONS.MY_COMPUTER} className="w-3 h-3 mr-1 inline"/> System</>}
                    {app.type === 'DATETIME' && <><img src={ICONS.DATE} className="w-3 h-3 mr-1 inline"/> Date/Time</>}
                    {app.type === 'IMAGEVIEWER' && <><img src={ICONS.FILE_IMAGE} className="w-3 h-3 mr-1 inline"/> {app.initialFile?.name || 'Image'}</>}
                </div>
            ))}
        </div>

        <div 
            className="px-2 h-[22px] border-2 border-t-[#808080] border-l-[#808080] border-b-white border-r-white text-xs flex gap-2 items-center"
            style={{ backgroundColor: theme.buttonBg, color: theme.buttonText }}
        >
          <WinConnectivityIcon online={isOnline} />
          <img src={ICONS.SPEAKER_TRAY} className="w-3 h-3 opacity-70" alt="vol"/>
          {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
        </div>
      </div>

      {startMenuOpen && (
        <WinMenu 
          width="200px"
          position={{ x: 0, y: 28 }} 
          bottomAlign={true}
          onClose={() => setStartMenuOpen(false)}
          items={[
            { label: t('app.programs', language), icon: <img src={ICONS.PROGRAMS} className="w-6 h-6"/>, onClick: () => setProgramsMenu(true) },
            { label: t('app.documents', language), icon: <img src={ICONS.NETWORK} className="w-6 h-6"/>, onClick: () => openApp('DOCUMENTS') },
            { label: t('app.settings', language), icon: <img src={ICONS.SETTINGS} className="w-6 h-6"/>, onClick: () => openApp('CONTROLPANEL') },
            { label: t('app.find', language), icon: <img src={ICONS.FIND} className="w-6 h-6"/>, onClick: () => {} },
            { label: t('app.help', language), icon: <img src={ICONS.HELP} className="w-6 h-6"/>, onClick: () => {} },
            { label: t('app.run', language), icon: <img src={ICONS.RUN} className="w-6 h-6"/>, separator: true, onClick: () => {} },
            { label: t('app.changelog', language), icon: <img src={ICONS.APP_CHANGELOG} className="w-6 h-6"/>, onClick: () => openApp('CHANGELOG') },
            { label: currentUser ? t('app.logoff', language) : 'Log On...', icon: <img src={ICONS.KEY} className="w-6 h-6"/>, onClick: handleLogout },
            { label: t('app.shutdown', language), icon: <img src={ICONS.SHUTDOWN} className="w-6 h-6"/>, onClick: () => window.close() },
          ]}
        />
      )}
      
      {programsMenu && (
          <WinMenu
            width="180px"
            position={{ x: 200, y: 100 }} 
            bottomAlign={true}
            onClose={() => { setProgramsMenu(false); setStartMenuOpen(false); }}
            items={[
                { label: 'Mp3 Player', icon: <img src={ICONS.APP_MEDIA} className="w-6 h-6"/>, onClick: () => openApp('MP3') },
                { label: 'Video Player', icon: <img src={ICONS.APP_MEDIA} className="w-6 h-6"/>, onClick: () => openApp('VIDEO') },
                { label: 'NetPaint', icon: <img src={ICONS.APP_PAINT} className="w-6 h-6"/>, onClick: () => openApp('PAINT') },
                { label: 'Notepad', icon: <img src={ICONS.APP_NOTEPAD} className="w-6 h-6"/>, onClick: () => openApp('NOTEPAD') },
                { label: 'NetPager', icon: '📟', onClick: () => setIsContactListOpen(true) }
            ]}
          />
      )}

      {contextMenu && (
          <WinMenu 
            position={{ x: contextMenu.x, y: contextMenu.y }}
            onClose={() => setContextMenu(null)}
            items={[
                { label: 'Refresh', onClick: () => window.location.reload() },
                { separator: true, label: '', onClick: ()=>{} },
                { label: 'New Folder', onClick: () => openApp('DOCUMENTS') }, // Simplified behavior
                { label: 'New Text Document', onClick: () => openApp('NOTEPAD') },
                { separator: true, label: '', onClick: ()=>{} },
                { label: 'Properties', onClick: () => openApp('DISPLAY') }
            ]}
          />
      )}
    </div>
  );
};

export default App;