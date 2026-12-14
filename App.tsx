import React, { useState, useEffect, useRef } from 'react';
import { User, UserStatus, Theme, DEFAULT_THEME, THEME_PRESETS, Language } from './types';
import { dbService } from './services/mockDb';
import { WinWindow, WinButton, WinMenu, WinInput, WinConnectivityIcon } from './components/Win9xControls';
import LoginScreen from './pages/Login';
import ChatApp from './pages/ChatApp';
import NetPaint from './pages/NetPaint';
import Notepad from './pages/Notepad';
import DocumentsWindow from './pages/DocumentsWindow';
import ChangelogWindow from './pages/ChangelogWindow';
import { t } from './services/translations';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [bootSequence, setBootSequence] = useState(true);
  
  // App State
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);
  const [language, setLanguage] = useState<Language>('en');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  
  // Window Manager State
  const [activeWindow, setActiveWindow] = useState<string | null>(null);
  const [openApps, setOpenApps] = useState<{id: string, type: 'CONTROLPANEL' | 'PAINT' | 'NOTEPAD' | 'DOCUMENTS' | 'CHANGELOG', zIndex: number, x?: number, y?: number}[]>([]);
  const [highestZ, setHighestZ] = useState(10);
  
  // Control Panel State
  const [cpActiveTab, setCpActiveTab] = useState<'THEMES' | 'DISPLAY' | 'LANG'>('THEMES');

  // Desktop Menu State
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{x: number, y: number} | null>(null);
  const [programsMenu, setProgramsMenu] = useState(false);

  // System State
  const [isMaintenance, setIsMaintenance] = useState(false);
  const maintenanceRef = useRef(false);

  // Persistence check on mount & Network Listener
  useEffect(() => {
    // Network Listeners
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Simulated BIOS Boot
    setTimeout(() => {
        setBootSequence(false);
        const savedId = localStorage.getItem('retrochat_session_uid');
        if (savedId) {
            const user = dbService.getUserById(savedId);
            if (user) {
                // Check ban before auto-login
                if (user.isBanned && user.banExpires && user.banExpires > Date.now()) {
                    localStorage.removeItem('retrochat_session_uid');
                } else {
                    handleLogin(user);
                }
            }
        }
    }, 2000);
    
    // Load local theme preference only if no user is logged in
    const savedTheme = localStorage.getItem('netpager_theme');
    if (savedTheme && !currentUser) setTheme(JSON.parse(savedTheme));
    
    const savedLang = localStorage.getItem('netpager_lang') as Language;
    if (savedLang) setLanguage(savedLang);

    return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
    }
  }, []);

  // Real-time user data sync & Ban Enforcement & Maintenance
  useEffect(() => {
      const syncSystem = () => {
          // Maintenance check
          const config = dbService.getConfig();
          const maintenanceActive = config.maintenanceMode && currentUser && !currentUser.isAdmin && currentUser.role !== 'admin';
          
          if (maintenanceActive !== maintenanceRef.current) {
              if (maintenanceActive) {
                  // Alert user that maintenance started
                  if ('Notification' in window && Notification.permission === 'granted') {
                      new Notification("System Alert", { body: t('app.maintenance_title', language), icon: 'https://win98icons.alexmeub.com/icons/png/msg_warning-0.png' });
                  }
              } else if (currentUser && maintenanceRef.current) {
                  // Alert user that maintenance ended
                  if ('Notification' in window && Notification.permission === 'granted') {
                      new Notification("System Alert", { body: "Maintenance Mode Ended. Systems online.", icon: 'https://win98icons.alexmeub.com/icons/png/msg_information-0.png' });
                  }
              }
              maintenanceRef.current = maintenanceActive;
              setIsMaintenance(maintenanceActive);
          }

          if (!currentUser) return;

          const freshUser = dbService.getUserById(currentUser.id);
          
          // Case: User was deleted by admin
          if (!freshUser) {
              alert(t('login.deleted', language));
              handleLogout();
              return;
          }

          if (freshUser) {
              // Case: User was banned (standard poll check)
              if (freshUser.isBanned && freshUser.banExpires && freshUser.banExpires > Date.now()) {
                  alert(t('login.banned', language));
                  handleLogout();
                  return;
              }

              // Update state if data changed
              if (JSON.stringify(freshUser) !== JSON.stringify(currentUser)) {
                  setCurrentUser(freshUser);
              }
          }
      };
      
      // IMMEDIATE ACTION LISTENER (Socket Push)
      const handleForceAction = (action: any) => {
          if (currentUser && action.targetId === currentUser.id) {
              if (action.type === 'BAN') {
                  alert(t('login.banned', language));
                  handleLogout();
              } else if (action.type === 'DELETE') {
                  alert(t('login.deleted', language));
                  handleLogout();
              } else if (action.type === 'MUTE') {
                  syncSystem();
                  alert(t('login.muted_alert', language));
                  if ('Notification' in window && Notification.permission === 'granted') {
                      new Notification("System Alert", { body: t('login.muted_alert', language) });
                  }
              }
          }
      };

      const unsubscribe = dbService.onChange(syncSystem);
      const unsubscribeForce = dbService.onForceAction(handleForceAction);

      // Initial check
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
    // Check maintenance before login
    const config = dbService.getConfig();
    if (config.maintenanceMode && !user.isAdmin && user.role !== 'admin') {
        alert(t('login.maintenance', language));
        return;
    }

    setCurrentUser(user);
    localStorage.setItem('retrochat_session_uid', user.id);
    dbService.requestNotificationPermission(); // Request permissions on login
    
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
    localStorage.removeItem('retrochat_session_uid');
    setStartMenuOpen(false);
    setOpenApps([]);
    
    const savedTheme = localStorage.getItem('netpager_theme');
    if (savedTheme) setTheme(JSON.parse(savedTheme));
    else setTheme(DEFAULT_THEME);
  };

  const handleRightClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY });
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

  const openApp = (type: 'CONTROLPANEL' | 'PAINT' | 'NOTEPAD' | 'DOCUMENTS' | 'CHANGELOG') => {
    if ((type === 'CONTROLPANEL' || type === 'DOCUMENTS' || type === 'CHANGELOG') && openApps.some(a => a.type === type)) {
        const existing = openApps.find(a => a.type === type);
        if (existing) bringToFront(existing.id);
        return;
    }

    const id = `${type}-${Date.now()}`;
    const newZ = highestZ + 1;
    setHighestZ(newZ);
    
    let initX = 50; 
    let initY = 50;
    
    if (type === 'CONTROLPANEL' || type === 'CHANGELOG') {
        initX = Math.max(0, Math.round((window.innerWidth / 2) - (400 / 2)));
        initY = Math.max(0, Math.round((window.innerHeight / 2) - (400 / 2)));
    } else if (type === 'DOCUMENTS') {
        initX = Math.max(0, Math.round((window.innerWidth / 2) - (550 / 2)));
        initY = Math.max(0, Math.round((window.innerHeight / 2) - (400 / 2)));
    } else {
        initX = 50 + (openApps.length * 20);
        initY = 50 + (openApps.length * 20);
    }

    setOpenApps([...openApps, { id, type, zIndex: newZ, x: initX, y: initY }]);
    setActiveWindow(id);
    setStartMenuOpen(false);
    setProgramsMenu(false);
  };

  const closeApp = (id: string) => {
    setOpenApps(openApps.filter(app => app.id !== id));
  };

  const bringToFront = (id: string) => {
    if (activeWindow === id) return;
    const newZ = highestZ + 1;
    setHighestZ(newZ);
    setOpenApps(openApps.map(app => app.id === id ? { ...app, zIndex: newZ } : app));
    setActiveWindow(id);
  };

  const handleIconClick = (app: 'CONTROLPANEL' | 'PAINT' | 'NOTEPAD' | 'DOCUMENTS') => {
      if (window.innerWidth < 768) {
          openApp(app);
      }
  }

  if (bootSequence) {
    return (
        <div className="h-screen w-screen bg-black text-white font-mono p-4 cursor-none flex flex-col justify-center items-start md:block">
            <div className="text-xs md:text-base">AWARD PLUG AND PLAY BIOS EXTENSION v1.0A</div>
            <div className="text-xs md:text-base">Copyright (C) 1998, Trend Chip Technologies</div>
            <br/>
            <div className="text-xs md:text-base">Detecting HDD Primary Master ... WDC AC34000L</div>
            <div className="text-xs md:text-base">Checking NVRAM..</div>
            <div className="text-xs md:text-base">524288KB OK</div>
            <br/>
            <div className="animate-pulse">_</div>
        </div>
    );
  }

  const backgroundStyle = theme.desktopType === 'image' && theme.desktopImage 
    ? { backgroundImage: `url(${theme.desktopImage})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { backgroundColor: theme.desktopColor };

  return (
    <div 
      className="h-screen w-screen relative overflow-hidden font-sans selection:bg-[#000080] selection:text-white touch-none"
      style={backgroundStyle}
      onContextMenu={handleRightClick}
      onClick={() => { setContextMenu(null); setStartMenuOpen(false); setProgramsMenu(false); }}
    >
      {/* Network Error Overlay */}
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

      {/* Maintenance Overlay */}
      {isMaintenance && (
          <div className="fixed inset-0 z-[9998] bg-[#000080] flex items-center justify-center text-white cursor-wait">
              <div className="border-4 border-white p-8 bg-blue-900 max-w-md text-center shadow-2xl">
                  <h1 className="text-3xl font-bold mb-4 blink">{t('app.maintenance_title', language)}</h1>
                  <p className="text-lg">{t('app.maintenance_desc', language)}</p>
                  <div className="mt-8 text-sm opacity-70">ERR_SYS_MAINTENANCE_MODE</div>
              </div>
          </div>
      )}

      {/* Desktop Icons Grid */}
      <div className="absolute top-4 left-4 flex flex-col gap-6 flex-wrap h-[calc(100vh-50px)] content-start">
          <div 
            className="flex flex-col items-center gap-1 group w-20 cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50" 
            onDoubleClick={() => openApp('DOCUMENTS')}
            onClick={() => handleIconClick('DOCUMENTS')}
          >
            <img src="https://win98icons.alexmeub.com/icons/png/network_internet_pcs_installer-0.png" className="w-8 h-8 pointer-events-none" alt="docs"/>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">NetDrive</span>
          </div>

          <div 
            className="flex flex-col items-center gap-1 group w-20 cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50" 
            onDoubleClick={() => openApp('PAINT')}
            onClick={() => handleIconClick('PAINT')}
          >
            <img src="https://win98icons.alexmeub.com/icons/png/paint_file-2.png" className="w-8 h-8 pointer-events-none" alt="paint"/>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">NetPaint</span>
          </div>
          
          <div 
            className="flex flex-col items-center gap-1 group w-20 cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50" 
            onDoubleClick={() => openApp('NOTEPAD')}
            onClick={() => handleIconClick('NOTEPAD')}
          >
            <img src="https://win98icons.alexmeub.com/icons/png/notepad-0.png" className="w-8 h-8 pointer-events-none" alt="notepad"/>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">Notepad</span>
          </div>

          <div className="flex flex-col items-center gap-1 group w-20 cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50">
            <img src="https://win98icons.alexmeub.com/icons/png/recycle_bin_full-0.png" className="w-8 h-8 pointer-events-none" alt="recycle"/>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">Recycle Bin</span>
          </div>

          <div 
            className="flex flex-col items-center gap-1 group w-20 cursor-pointer p-2 border border-transparent hover:border-dashed hover:border-gray-300 active:bg-[#000080]/50"
            onDoubleClick={() => openApp('CONTROLPANEL')}
            onClick={() => handleIconClick('CONTROLPANEL')}
          >
            <img src="https://win98icons.alexmeub.com/icons/png/settings_gear-0.png" className="w-8 h-8 pointer-events-none" alt="cp"/>
            <span className="text-white text-xs drop-shadow-md px-1 bg-black/20 rounded group-hover:bg-[#000080]">Control Panel</span>
          </div>
      </div>

      {/* Main App - NetPager */}
      {currentUser ? (
        <ChatApp 
            user={currentUser} 
            onLogout={handleLogout} 
            theme={theme} 
            language={language}
            onUserUpdate={(u: User) => {
                setCurrentUser(u);
                dbService.saveUser(u);
            }}
        />
      ) : (
        <LoginScreen onLogin={handleLogin} theme={theme} language={language} setLanguage={changeLanguage} />
      )}
      
      {/* Dynamic Window Layer */}
      {openApps.map(app => {
        const isActive = activeWindow === app.id;
        
        if (app.type === 'PAINT') {
          return (
            <NetPaint 
              key={app.id} 
              onClose={() => closeApp(app.id)} 
              theme={theme}
              isActive={isActive}
              onMouseDown={() => bringToFront(app.id)}
              style={{ zIndex: app.zIndex }}
            />
          );
        }

        if (app.type === 'DOCUMENTS' && currentUser) {
            return (
                <DocumentsWindow 
                    key={app.id}
                    user={currentUser}
                    onClose={() => closeApp(app.id)}
                    theme={theme}
                    isActive={isActive}
                    onMouseDown={() => bringToFront(app.id)}
                    style={{ zIndex: app.zIndex }}
                    initialX={app.x}
                    initialY={app.y}
                    language={language}
                />
            )
        }

        if (app.type === 'CHANGELOG') {
            return (
                <ChangelogWindow 
                    key={app.id}
                    onClose={() => closeApp(app.id)}
                    theme={theme}
                    language={language}
                    isActive={isActive}
                    onMouseDown={() => bringToFront(app.id)}
                    style={{ zIndex: app.zIndex }}
                />
            )
        }

        if (app.type === 'NOTEPAD') {
          return (
            <Notepad 
              key={app.id} 
              onClose={() => closeApp(app.id)} 
              theme={theme}
              isActive={isActive}
              onMouseDown={() => bringToFront(app.id)}
              style={{ zIndex: app.zIndex }}
            />
          );
        }

        if (app.type === 'CONTROLPANEL') {
          return (
            <WinWindow 
                key={app.id}
                title={t('cp.title', language)}
                onClose={() => closeApp(app.id)} 
                theme={theme} 
                width="400px"
                isActive={isActive}
                onMouseDown={() => bringToFront(app.id)}
                icon={<img src="https://win98icons.alexmeub.com/icons/png/settings_gear-0.png" className="w-4 h-4" alt="icon"/>}
                initialX={app.x}
                initialY={app.y}
                // Use a dynamic style for mobile center vs desktop position
                style={{ 
                    zIndex: app.zIndex,
                    ...(window.innerWidth < 768 ? { left: '50%', top: '50%', transform: 'translate(-50%, -50%)' } : {}) 
                }}
            >
                <div className="p-2 flex flex-col gap-4 overflow-y-auto max-h-[80vh]">
                  
                  {/* Tabs */}
                  <div className="flex gap-1 border-b border-white -mb-[2px] relative z-10 px-2 select-none flex-wrap">
                    <div 
                        className={`px-3 py-1 border-t-2 border-l-2 border-r-2 rounded-t-sm pb-1 -mb-1 relative top-[1px] cursor-pointer text-xs
                            ${cpActiveTab === 'THEMES' ? 'bg-[#c0c0c0] border-white font-bold' : 'bg-[#c0c0c0] border-white text-gray-600'}`}
                        onClick={() => setCpActiveTab('THEMES')}
                    >
                        {t('cp.themes', language)}
                    </div>
                    <div 
                        className={`px-3 py-1 border-t-2 border-l-2 border-r-2 rounded-t-sm pb-1 -mb-1 relative top-[1px] cursor-pointer text-xs
                            ${cpActiveTab === 'DISPLAY' ? 'bg-[#c0c0c0] border-white font-bold' : 'bg-[#c0c0c0] border-white text-gray-600'}`}
                        onClick={() => setCpActiveTab('DISPLAY')}
                    >
                         {t('cp.display', language)}
                    </div>
                    <div 
                        className={`px-3 py-1 border-t-2 border-l-2 border-r-2 rounded-t-sm pb-1 -mb-1 relative top-[1px] cursor-pointer text-xs
                            ${cpActiveTab === 'LANG' ? 'bg-[#c0c0c0] border-white font-bold' : 'bg-[#c0c0c0] border-white text-gray-600'}`}
                        onClick={() => setCpActiveTab('LANG')}
                    >
                         {t('cp.language', language)}
                    </div>
                  </div>

                  <div 
                    className="border-2 border-t-white border-l-white border-r-[#808080] border-b-[#808080] p-4 bg-[#c0c0c0]"
                  >
                    
                    {cpActiveTab === 'THEMES' && (
                        <div className="flex flex-col gap-3">
                            <label className="text-xs font-bold" style={{ color: theme.buttonText }}>Theme Presets:</label>
                            <select 
                                className="w-full border border-gray-500 text-sm"
                                onChange={(e) => {
                                    const preset = THEME_PRESETS.find(t => t.name === e.target.value);
                                    if(preset) updateTheme(preset);
                                }}
                                value={theme.name || 'Custom'}
                            >
                                {THEME_PRESETS.map(t => <option key={t.name} value={t.name}>{t.name}</option>)}
                                <option value="Custom">Custom...</option>
                            </select>
                        </div>
                    )}

                    {cpActiveTab === 'DISPLAY' && (
                       <div className="flex flex-col gap-3">
                           <div className="border-t border-gray-400 pt-2">
                                <label className="text-xs" style={{ color: theme.buttonText }}>{t('cp.wallpaper', language)}</label>
                                <div className="flex gap-1">
                                    <WinInput theme={theme} className="flex-1" value={theme.desktopImage || ''} onChange={(e) => updateTheme({...theme, desktopImage: e.target.value, desktopType: 'image'})} placeholder="http://..." />
                                    <WinButton theme={theme} className="text-xs" onClick={() => updateTheme({...theme, desktopType: 'color', desktopImage: ''})}>{t('cp.clear', language)}</WinButton>
                                </div>
                           </div>
                           <div className="flex gap-2">
                                <label className="text-xs flex items-center gap-1" style={{ color: theme.buttonText }}>
                                    <input type="radio" checked={theme.desktopType === 'color'} onChange={() => updateTheme({...theme, desktopType: 'color'})} /> {t('cp.solid', language)}
                                </label>
                                <label className="text-xs flex items-center gap-1" style={{ color: theme.buttonText }}>
                                    <input type="radio" checked={theme.desktopType === 'image'} onChange={() => updateTheme({...theme, desktopType: 'image'})} /> {t('cp.image', language)}
                                </label>
                           </div>
                           {theme.desktopType === 'color' && (
                                <input type="color" value={theme.desktopColor} onChange={(e) => updateTheme({...theme, desktopColor: e.target.value})} className="w-full" />
                           )}
                       </div>
                    )}

                    {cpActiveTab === 'LANG' && (
                        <div className="flex flex-col gap-3">
                            <label className="text-xs font-bold" style={{ color: theme.buttonText }}>System Language:</label>
                            <div className="flex flex-col gap-2">
                                <label className="flex items-center gap-2" style={{ color: theme.buttonText }}>
                                    <input type="radio" name="lang" checked={language === 'en'} onChange={() => changeLanguage('en')} />
                                    English (United States)
                                </label>
                                <label className="flex items-center gap-2" style={{ color: theme.buttonText }}>
                                    <input type="radio" name="lang" checked={language === 'ru'} onChange={() => changeLanguage('ru')} />
                                    Russian (Русский)
                                </label>
                            </div>
                        </div>
                    )}

                  </div>
                  <div className="flex justify-end gap-2">
                    <WinButton theme={theme} onClick={() => closeApp(app.id)} className="w-20 font-bold">{t('common.ok', language)}</WinButton>
                  </div>
                </div>
            </WinWindow>
          );
        }
        return null;
      })}

      {/* Start Bar */}
      <div className="absolute bottom-0 left-0 w-full h-[28px] bg-[#c0c0c0] border-t-2 border-white flex items-center px-[2px] gap-1 z-[100] select-none">
        <WinButton 
          className="flex items-center gap-1 font-bold italic pr-2 pl-1 h-[22px]"
          variant={startMenuOpen ? 'active' : 'normal'}
          onClick={(e) => { e.stopPropagation(); setStartMenuOpen(!startMenuOpen); }}
        >
           <img src="https://win98icons.alexmeub.com/icons/png/windows_slanted-1.png" className="w-4 h-4"/> 
           {t('app.start', language)}
        </WinButton>
        <div className="w-[2px] h-[20px] border-l border-[#808080] border-r border-white mx-1"></div>
        
        {/* Taskbar Buttons */}
        <div className="flex-1 flex gap-1 overflow-x-auto no-scrollbar">
            {openApps.map(app => (
                <div 
                    key={app.id}
                    className={`px-2 h-[22px] border-2 text-xs flex items-center gap-2 cursor-pointer min-w-[120px] max-w-[150px] truncate
                        ${activeWindow === app.id 
                            ? 'bg-[#e0e0e0] border-t-[#808080] border-l-[#808080] border-b-white border-r-white font-bold' 
                            : 'bg-[#c0c0c0] border-t-white border-l-white border-b-[#808080] border-r-[#808080]'}
                    `}
                    onClick={() => bringToFront(app.id)}
                >
                    {app.type === 'PAINT' && <img src="https://win98icons.alexmeub.com/icons/png/paint_file-2.png" className="w-3 h-3 inline mr-1" />}
                    {app.type === 'NOTEPAD' && <img src="https://win98icons.alexmeub.com/icons/png/notepad-0.png" className="w-3 h-3 inline mr-1" />}
                    {app.type === 'CONTROLPANEL' && <img src="https://win98icons.alexmeub.com/icons/png/settings_gear-0.png" className="w-3 h-3 inline mr-1" />}
                    {app.type === 'DOCUMENTS' && <img src="https://win98icons.alexmeub.com/icons/png/network_internet_pcs_installer-0.png" className="w-3 h-3 inline mr-1" />}
                    {app.type === 'CHANGELOG' && '📝 Info'}
                    
                    {app.type === 'PAINT' && 'NetPaint'}
                    {app.type === 'NOTEPAD' && 'Notepad'}
                    {app.type === 'CONTROLPANEL' && 'Control'}
                    {app.type === 'DOCUMENTS' && 'NetDrive'}
                    {app.type === 'CHANGELOG' && 'Info'}
                </div>
            ))}
        </div>

        <div className="px-2 h-[22px] border-2 border-t-[#808080] border-l-[#808080] border-b-white border-r-white bg-[#c0c0c0] text-xs flex gap-2 items-center">
          <WinConnectivityIcon online={isOnline} />
          <img src="https://img.icons8.com/color/48/speaker.png" className="w-3 h-3 opacity-70" alt="vol"/>
          {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
        </div>
      </div>

      {/* Start Menu */}
      {startMenuOpen && (
        <WinMenu 
          width="200px"
          position={{ x: 0, y: 28 }} 
          bottomAlign={true}
          onClose={() => setStartMenuOpen(false)}
          items={[
            { label: t('app.programs', language), icon: <img src="https://win98icons.alexmeub.com/icons/png/programs-0.png" className="w-6 h-6"/>, onClick: () => setProgramsMenu(true) },
            { label: t('app.documents', language), icon: <img src="https://win98icons.alexmeub.com/icons/png/network_internet_pcs_installer-0.png" className="w-6 h-6"/>, onClick: () => openApp('DOCUMENTS') },
            { label: t('app.settings', language), icon: <img src="https://win98icons.alexmeub.com/icons/png/settings_gear-0.png" className="w-6 h-6"/>, onClick: () => openApp('CONTROLPANEL') },
            { label: t('app.find', language), icon: <img src="https://win98icons.alexmeub.com/icons/png/search_file-2.png" className="w-6 h-6"/>, onClick: () => {} },
            { label: t('app.help', language), icon: <img src="https://win98icons.alexmeub.com/icons/png/help_book_big-0.png" className="w-6 h-6"/>, onClick: () => {} },
            { label: t('app.run', language), icon: <img src="https://win98icons.alexmeub.com/icons/png/application_hourglass-0.png" className="w-6 h-6"/>, separator: true, onClick: () => {} },
            { label: t('app.changelog', language), icon: '📝', onClick: () => openApp('CHANGELOG') },
            { label: currentUser ? t('app.logoff', language) : 'Log On...', icon: <img src="https://win98icons.alexmeub.com/icons/png/key_win-4.png" className="w-6 h-6"/>, onClick: handleLogout },
            { label: t('app.shutdown', language), icon: <img src="https://win98icons.alexmeub.com/icons/png/shut_down_normal-0.png" className="w-6 h-6"/>, onClick: () => window.close() },
          ]}
        />
      )}
      
      {/* Submenu for Programs (Simulated with another floating menu) */}
      {programsMenu && (
          <WinMenu
            width="180px"
            position={{ x: 200, y: 100 }} // Approximate to the right of programs
            bottomAlign={true}
            onClose={() => { setProgramsMenu(false); setStartMenuOpen(false); }}
            items={[
                { label: 'NetPaint', icon: <img src="https://win98icons.alexmeub.com/icons/png/paint_file-2.png" className="w-6 h-6"/>, onClick: () => openApp('PAINT') },
                { label: 'Notepad', icon: <img src="https://win98icons.alexmeub.com/icons/png/notepad-0.png" className="w-6 h-6"/>, onClick: () => openApp('NOTEPAD') },
                { label: 'NetPager', icon: '📟', onClick: () => {} }
            ]}
          />
      )}
    </div>
  );
};

export default App;