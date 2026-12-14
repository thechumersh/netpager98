import React, { useState } from 'react';
import { WinWindow, WinButton } from '../components/Win9xControls';
import { Theme } from '../types';
import { ICONS } from '../utils/icons';

interface MousePropertiesProps {
  onClose: () => void;
  onMinimize?: () => void;
  theme: Theme;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
  setTheme: (t: Theme) => void;
}

const MouseProperties: React.FC<MousePropertiesProps> = ({ onClose, onMinimize, theme, isActive, onMouseDown, style, setTheme }) => {
  const [selectedScheme, setSelectedScheme] = useState<'default' | 'custom'>(theme.cursorScheme || 'default');

  const handleApply = () => {
      const newTheme = { ...theme, cursorScheme: selectedScheme };
      setTheme(newTheme);
  };

  const handleOK = () => {
      handleApply();
      onClose();
  };

  return (
    <WinWindow 
        title="Mouse Properties"
        onClose={onClose}
        onMinimize={onMinimize}
        theme={theme} 
        width="400px" 
        height="400px"
        isActive={isActive}
        onMouseDown={onMouseDown}
        icon={<img src={ICONS.MOUSE} className="w-4 h-4" alt="icon"/>}
        style={style}
        resizable={false}
    >
        <div className="flex flex-col h-full bg-[#c0c0c0] p-2 gap-2" style={{backgroundColor: theme.buttonBg, color: theme.buttonText}}>
            
            <div className="flex gap-[2px] border-b border-white -mb-[2px] relative z-10 px-1 select-none">
                <div className="px-3 py-1 border-t-2 border-l-2 border-r-2 rounded-t-sm pb-1 -mb-1 relative top-[2px] bg-[#c0c0c0] z-20 font-bold border-white border-r-black border-b-[#c0c0c0]">
                    Pointers
                </div>
            </div>

            <div 
                className={`border-2 border-t-white border-l-white border-r-[#808080] border-b-[#808080] p-4 flex-1 bg-[#c0c0c0] shadow-[1px_1px_0px_0px_black]`}
                style={{backgroundColor: theme.buttonBg}}
            >
                <div className="flex flex-col gap-4">
                    <fieldset className="border border-gray-400 p-2 relative mt-2">
                        <legend className="text-xs px-1 absolute -top-2 left-2" style={{backgroundColor: theme.buttonBg}}>Scheme</legend>
                        <select 
                            className="w-full mt-2 border border-gray-500 text-sm" 
                            style={{color: 'black'}}
                            value={selectedScheme}
                            onChange={(e) => setSelectedScheme(e.target.value as any)}
                        >
                            <option value="default">Windows Standard (Default)</option>
                            <option value="custom">NetPager 3D (Gold)</option>
                        </select>
                    </fieldset>

                    <div className="flex gap-4 h-40">
                        <div className="flex-1 border border-gray-400 p-2 bg-white overflow-y-auto">
                            <div className="flex items-center gap-2 mb-2">
                                <img src={selectedScheme === 'default' ? '' : ICONS.CURSOR_ARROW} className="w-4 h-4 bg-gray-200" alt=""/>
                                <span className="text-xs text-black">Normal Select</span>
                            </div>
                            <div className="flex items-center gap-2 mb-2">
                                <img src={selectedScheme === 'default' ? '' : ICONS.CURSOR_WAIT} className="w-4 h-4 bg-gray-200" alt=""/>
                                <span className="text-xs text-black">Busy</span>
                            </div>
                            <div className="flex items-center gap-2 mb-2">
                                <img src={selectedScheme === 'default' ? '' : ICONS.CURSOR_POINTER} className="w-4 h-4 bg-gray-200" alt=""/>
                                <span className="text-xs text-black">Link Select</span>
                            </div>
                        </div>
                        
                        <div className="w-24 border border-gray-400 bg-[#c0c0c0] flex flex-col items-center justify-center p-2 shadow-inner">
                            <div className="text-xs mb-2">Preview:</div>
                            <div className="w-16 h-16 bg-white border border-black flex items-center justify-center">
                                {selectedScheme === 'custom' ? (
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
            </div>

            <div className="flex justify-end gap-2 pt-1">
                <WinButton theme={theme} onClick={handleOK} className="w-20 font-bold">OK</WinButton>
                <WinButton theme={theme} onClick={onClose} className="w-20">Cancel</WinButton>
                <WinButton theme={theme} onClick={handleApply} className="w-20">Apply</WinButton>
            </div>
        </div>
    </WinWindow>
  );
};

export default MouseProperties;
