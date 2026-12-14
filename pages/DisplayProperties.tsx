import React, { useState, useEffect } from 'react';
import { WinWindow, WinButton, WinInput } from '../components/Win9xControls';
import { Theme, Language, THEME_PRESETS } from '../types';
import { t } from '../services/translations';
import { ICONS } from '../utils/icons';

interface DisplayPropertiesProps {
  onClose: () => void;
  onMinimize?: () => void;
  theme: Theme;
  language: Language;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
  setTheme: (t: Theme) => void;
  setLanguage: (l: Language) => void;
  initialTab?: 'THEMES' | 'APPEARANCE' | 'REGIONAL' | 'POINTERS';
}

// Visual Monitor Component for Theme Preview
const MonitorPreview: React.FC<{ previewTheme: Theme }> = ({ previewTheme }) => {
    const activeGradient = `linear-gradient(90deg, ${previewTheme.windowTitleActive} 0%, ${previewTheme.windowTitleActiveGradient || '#A6CAF0'} 100%)`;

    return (
        <div className="relative w-[180px] h-[150px] mx-auto mt-2">
            {/* Monitor Bezel */}
            <div className="absolute inset-0 bg-[#c0c0c0] rounded-t-xl rounded-b-lg border-t-2 border-l-2 border-[#e0e0e0] border-b-2 border-r-2 border-[#404040] shadow-lg">
                {/* Screen Area */}
                <div className="absolute top-3 left-3 right-3 bottom-8 bg-black border-2 border-[#404040]">
                    <div 
                        className="w-full h-full relative overflow-hidden"
                        style={{ 
                            backgroundColor: previewTheme.desktopColor,
                            backgroundImage: previewTheme.desktopImage ? `url(${previewTheme.desktopImage})` : undefined,
                            backgroundSize: 'cover'
                        }}
                    >
                        {/* Active Window Preview */}
                        <div className="absolute top-3 left-3 w-28 h-20 bg-[#D4D0C8] border-t border-l border-white border-b border-r border-black flex flex-col shadow-md" style={{backgroundColor: previewTheme.buttonBg}}>
                            <div className="h-4 flex items-center px-1 justify-between" style={{background: activeGradient}}>
                                <span className="text-[6px] font-bold text-white tracking-wider">Active Window</span>
                                <div className="flex gap-[1px]">
                                    <div className="w-2 h-2 bg-[#D4D0C8] border border-black"></div>
                                    <div className="w-2 h-2 bg-[#D4D0C8] border border-black"></div>
                                </div>
                            </div>
                            <div className="flex-1 bg-white m-[2px]" style={{backgroundColor: previewTheme.contentBg}}>
                                <div className="text-[6px] p-1" style={{color: previewTheme.contentText}}>Window Text</div>
                            </div>
                        </div>

                        {/* Inactive Window Preview */}
                        <div className="absolute top-10 left-10 w-24 h-16 bg-[#D4D0C8] border-t border-l border-white border-b border-r border-black flex flex-col -z-0" style={{backgroundColor: previewTheme.buttonBg}}>
                            <div className="h-4 bg-[#808080] flex items-center px-1 justify-between" style={{backgroundColor: previewTheme.windowTitleInactive}}>
                                <span className="text-[6px] font-bold text-[#c0c0c0]">Inactive Window</span>
                            </div>
                            <div className="flex-1 bg-white m-[2px]" style={{backgroundColor: previewTheme.contentBg}}></div>
                        </div>
                        
                        {/* Dialog Box */}
                        <div className="absolute top-16 left-16 w-20 h-10 bg-[#D4D0C8] border-t border-l border-white border-b border-r border-black flex flex-col z-10 shadow-lg" style={{backgroundColor: previewTheme.buttonBg}}>
                             <div className="h-3 flex items-center px-1" style={{background: activeGradient}}></div>
                             <div className="flex-1 flex items-center justify-center">
                                 <div className="w-8 h-3 border border-black bg-[#D4D0C8] text-[5px] text-center leading-[10px]" style={{backgroundColor: previewTheme.buttonBg, color: previewTheme.buttonText}}>OK</div>
                             </div>
                        </div>
                    </div>
                </div>
                {/* Monitor Stand Base visual trick */}
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-2 h-2 bg-green-500 rounded-full shadow-[0_0_2px_#00ff00]"></div>
            </div>
            {/* Stand */}
            <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-16 h-4 bg-[#c0c0c0] border border-[#404040] perspective-origin-bottom"></div>
            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 w-24 h-2 bg-[#c0c0c0] border border-[#404040] rounded-full"></div>
        </div>
    )
}

const DisplayProperties: React.FC<DisplayPropertiesProps> = ({ onClose, onMinimize, theme, language, isActive, onMouseDown, style, setTheme, setLanguage, initialTab }) => {
  const [activeTab, setActiveTab] = useState<'THEMES' | 'APPEARANCE' | 'REGIONAL' | 'POINTERS'>(initialTab || 'THEMES');
  
  // Custom Theme State
  const [customTheme, setCustomTheme] = useState<Theme>(theme);

  // Sync state when props change (e.g. external update)
  useEffect(() => {
      setCustomTheme(theme);
  }, [theme]);

  // If initialTab changes prop changes, update active tab
  useEffect(() => {
      if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const handleCustomThemeChange = (key: keyof Theme, val: string | number) => {
      const updated = { ...customTheme, name: 'Custom', [key]: val };
      setCustomTheme(updated);
  };

  const applyTheme = () => {
      setTheme(customTheme);
  };

  return (
    <WinWindow 
        title={t('cp.title', language)}
        onClose={onClose}
        onMinimize={onMinimize} 
        theme={theme} 
        width="450px" 
        height="520px"
        isActive={isActive}
        onMouseDown={onMouseDown}
        icon={<img src={ICONS.APP_DISPLAY} className="w-4 h-4" alt="icon"/>}
        style={style}
        className="md:w-[450px] w-[95vw]"
        resizable={false}
    >
        <div className="flex flex-col h-full bg-[#c0c0c0] p-2 gap-2" style={{backgroundColor: theme.buttonBg, color: theme.buttonText}}>
            
            {/* Tabs */}
            <div className="flex gap-[2px] border-b border-white -mb-[2px] relative z-10 px-1 select-none flex-wrap">
                {['THEMES', 'APPEARANCE', 'POINTERS', 'REGIONAL'].map((tab) => (
                    <div 
                        key={tab}
                        onClick={() => setActiveTab(tab as any)}
                        className={`px-2 py-1 border-t-2 border-l-2 border-r-2 rounded-t-sm pb-1 -mb-1 relative top-[2px] cursor-pointer text-xs font-sans
                        ${activeTab === tab 
                            ? 'border-white border-r-black border-b-[#c0c0c0] bg-[#c0c0c0] z-20 font-bold' 
                            : 'border-white border-b-white bg-[#c0c0c0] text-gray-600'}`}
                        style={{backgroundColor: theme.buttonBg}}
                    >
                        {tab === 'THEMES' ? 'Themes' : tab === 'APPEARANCE' ? 'Appearance' : tab === 'POINTERS' ? 'Pointers' : 'Regional'}
                    </div>
                ))}
            </div>

            <div 
                className={`border-2 border-t-white border-l-white border-r-[#808080] border-b-[#808080] p-4 flex-1 overflow-y-auto bg-[#c0c0c0] shadow-[1px_1px_0px_0px_black]`}
                style={{backgroundColor: theme.buttonBg}}
            >
                
                {/* --- THEMES TAB --- */}
                {activeTab === 'THEMES' && (
                    <div className="flex flex-col gap-4">
                        <div className="flex flex-col gap-1">
                            <label className="text-xs">Theme:</label>
                            <select 
                                className="w-full border border-gray-500 text-sm p-1"
                                style={{color: 'black'}}
                                onChange={(e) => {
                                    const preset = THEME_PRESETS.find(t => t.name === e.target.value);
                                    if(preset) {
                                        setCustomTheme(preset);
                                    }
                                }}
                                value={THEME_PRESETS.find(t => JSON.stringify(t) === JSON.stringify(customTheme))?.name || 'Custom'}
                            >
                                {THEME_PRESETS.map(t => <option key={t.name} value={t.name}>{t.name}</option>)}
                                <option value="Custom">Current / Custom...</option>
                            </select>
                        </div>

                        <div className="flex-1 flex flex-col gap-1">
                            <label className="text-xs">Sample:</label>
                            <MonitorPreview previewTheme={customTheme} />
                        </div>

                        <div className="text-xs p-2 border border-gray-400 bg-white" style={{color: 'black'}}>
                            Save As... | Delete
                        </div>
                    </div>
                )}

                {/* --- APPEARANCE TAB --- */}
                {activeTab === 'APPEARANCE' && (
                    <div className="flex flex-col gap-4">
                        <MonitorPreview previewTheme={customTheme} />
                        
                        <fieldset className="border border-gray-400 p-2 relative mt-2">
                            <legend className="text-xs px-1 absolute -top-2 left-2" style={{backgroundColor: theme.buttonBg}}>Scheme</legend>
                            <div className="flex flex-col gap-2 mt-1">
                                <div className="flex gap-2">
                                    <div className="flex flex-col gap-1 flex-1">
                                        <label className="text-xs">Item:</label>
                                        <select className="border border-gray-500 text-xs w-full p-[1px]" disabled>
                                            <option>Active Title Bar</option>
                                        </select>
                                    </div>
                                    <div className="flex flex-col gap-1 w-16">
                                        <label className="text-xs">Size:</label>
                                        <input type="number" className="border border-gray-500 w-full text-xs p-[1px]" value="18" disabled/>
                                    </div>
                                    <div className="flex flex-col gap-1 w-16">
                                        <label className="text-xs">Color 1:</label>
                                        <input 
                                            type="color" 
                                            className="w-full h-5 p-0 border-0" 
                                            value={customTheme.windowTitleActive} 
                                            onChange={(e) => handleCustomThemeChange('windowTitleActive', e.target.value)} 
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1 w-16">
                                        <label className="text-xs">Color 2:</label>
                                        <input 
                                            type="color" 
                                            className="w-full h-5 p-0 border-0" 
                                            value={customTheme.windowTitleActiveGradient || customTheme.windowTitleActive} 
                                            onChange={(e) => handleCustomThemeChange('windowTitleActiveGradient', e.target.value)} 
                                        />
                                    </div>
                                </div>

                                {/* Advanced Controls */}
                                <div className="flex gap-2 border-t border-gray-400 pt-2">
                                     <div className="flex flex-col gap-1 flex-1">
                                        <label className="text-xs">Desktop:</label>
                                        <input 
                                            type="color" 
                                            className="w-full h-5 p-0 border-0" 
                                            value={customTheme.desktopColor} 
                                            onChange={(e) => handleCustomThemeChange('desktopColor', e.target.value)} 
                                        />
                                     </div>
                                     <div className="flex flex-col gap-1 flex-1">
                                        <label className="text-xs">Window Bg:</label>
                                        <input 
                                            type="color" 
                                            className="w-full h-5 p-0 border-0" 
                                            value={customTheme.contentBg} 
                                            onChange={(e) => handleCustomThemeChange('contentBg', e.target.value)} 
                                        />
                                     </div>
                                </div>

                                <div className="flex gap-2 border-t border-gray-400 pt-2">
                                     <div className="flex flex-col gap-1 flex-1">
                                        <label className="text-xs">Wallpaper Type:</label>
                                        <div className="flex gap-1 items-center h-5">
                                            <label className="text-[10px] flex items-center gap-1"><input type="radio" checked={customTheme.desktopType === 'color'} onChange={() => handleCustomThemeChange('desktopType', 'color')} /> None</label>
                                            <label className="text-[10px] flex items-center gap-1"><input type="radio" checked={customTheme.desktopType === 'image'} onChange={() => handleCustomThemeChange('desktopType', 'image')} /> Image</label>
                                        </div>
                                     </div>
                                     <div className="flex flex-col gap-1 flex-1">
                                         <label className="text-xs">Icon Size:</label>
                                         <select 
                                            className="border border-gray-500 text-xs w-full p-[1px]" 
                                            value={customTheme.iconSize || 'small'}
                                            onChange={(e) => handleCustomThemeChange('iconSize', e.target.value)}
                                            style={{color: 'black'}}
                                         >
                                             <option value="small">Small (32px)</option>
                                             <option value="large">Large (48px)</option>
                                         </select>
                                     </div>
                                </div>
                                {customTheme.desktopType === 'image' && (
                                    <WinInput 
                                        theme={theme} 
                                        placeholder="Image URL..." 
                                        value={customTheme.desktopImage || ''} 
                                        onChange={(e) => handleCustomThemeChange('desktopImage', e.target.value)} 
                                    />
                                )}
                            </div>
                        </fieldset>
                    </div>
                )}

                {/* --- POINTERS TAB --- */}
                {activeTab === 'POINTERS' && (
                    <div className="flex flex-col gap-4">
                        <fieldset className="border border-gray-400 p-2 relative mt-2">
                            <legend className="text-xs px-1 absolute -top-2 left-2" style={{backgroundColor: theme.buttonBg}}>Scheme</legend>
                            <select 
                                className="w-full mt-2 border border-gray-500 text-sm" 
                                style={{color: 'black'}}
                                value={customTheme.cursorScheme || 'default'}
                                onChange={(e) => handleCustomThemeChange('cursorScheme', e.target.value)}
                            >
                                <option value="default">Windows Standard (Default)</option>
                                <option value="custom">NetPager 3D (Gold)</option>
                            </select>
                        </fieldset>

                        <div className="flex gap-4 h-40">
                            <div className="flex-1 border border-gray-400 p-2 bg-white overflow-y-auto">
                                <div className="flex items-center gap-2 mb-2">
                                    <img src={customTheme.cursorScheme === 'default' ? '' : ICONS.CURSOR_ARROW} className="w-4 h-4 bg-gray-200" alt=""/>
                                    <span className="text-xs text-black">Normal Select</span>
                                </div>
                                <div className="flex items-center gap-2 mb-2">
                                    <img src={customTheme.cursorScheme === 'default' ? '' : ICONS.CURSOR_WAIT} className="w-4 h-4 bg-gray-200" alt=""/>
                                    <span className="text-xs text-black">Busy</span>
                                </div>
                                <div className="flex items-center gap-2 mb-2">
                                    <img src={customTheme.cursorScheme === 'default' ? '' : ICONS.CURSOR_POINTER} className="w-4 h-4 bg-gray-200" alt=""/>
                                    <span className="text-xs text-black">Link Select</span>
                                </div>
                            </div>
                            
                            <div className="w-24 border border-gray-400 bg-[#c0c0c0] flex flex-col items-center justify-center p-2 shadow-inner">
                                <div className="text-xs mb-2">Preview:</div>
                                <div className="w-16 h-16 bg-white border border-black flex items-center justify-center">
                                    {customTheme.cursorScheme === 'custom' ? (
                                        <img src={ICONS.CURSOR_ARROW} />
                                    ) : (
                                        <svg width="12" height="18" viewBox="0 0 12 18">
                                            <path d="M0 0L0 13L3 10L6 16L8 15L5 9L11 9L0 0Z" fill="white" stroke="black" />
                                        </svg>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* --- REGIONAL TAB --- */}
                {activeTab === 'REGIONAL' && (
                    <div className="flex flex-col gap-4">
                        <div className="flex flex-col gap-2">
                            <label className="text-xs font-bold">Language:</label>
                            <div className="bg-white p-2 border border-gray-500 border-inset flex flex-col gap-2 text-black h-40">
                                <label className="flex items-center gap-2">
                                    <input type="radio" name="lang" checked={language === 'en'} onChange={() => setLanguage('en')} />
                                    🇺🇸 English (United States)
                                </label>
                                <label className="flex items-center gap-2">
                                    <input type="radio" name="lang" checked={language === 'ru'} onChange={() => setLanguage('ru')} />
                                    🇷🇺 Russian (Русский)
                                </label>
                            </div>
                            <div className="text-xs text-gray-600">
                                Changes take effect immediately across the system.
                            </div>
                        </div>
                    </div>
                )}

            </div>

            <div className="flex justify-end gap-2 pt-1">
                <WinButton theme={theme} onClick={() => { applyTheme(); onClose(); }} className="w-20 font-bold">OK</WinButton>
                <WinButton theme={theme} onClick={onClose} className="w-20">Cancel</WinButton>
                <WinButton theme={theme} onClick={applyTheme} className="w-20" disabled={JSON.stringify(theme) === JSON.stringify(customTheme)}>Apply</WinButton>
            </div>
        </div>
    </WinWindow>
  );
};

export default DisplayProperties;