import React from 'react';
import { WinWindow, WinMenu } from '../components/Win9xControls';
import { Theme } from '../types';
import { ICONS } from '../utils/icons';

interface ControlPanelProps {
  onClose: () => void;
  onMinimize?: () => void;
  onMaximize?: () => void;
  isMaximized?: boolean;
  theme: Theme;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
  onOpenApp: (app: 'DISPLAY' | 'NETPAGER' | 'DOCUMENTS' | 'SYSTEM' | 'DATETIME' | 'MOUSE') => void;
}

const ControlPanel: React.FC<ControlPanelProps> = ({ onClose, onMinimize, onMaximize, isMaximized, theme, isActive, onMouseDown, style, onOpenApp }) => {
  const icons = [
      { id: 'system', label: 'System', icon: ICONS.MY_COMPUTER, onClick: () => onOpenApp('SYSTEM') },
      { id: 'display', label: 'Display', icon: ICONS.APP_DISPLAY, onClick: () => onOpenApp('DISPLAY') },
      { id: 'network', label: 'NetDrive', icon: ICONS.NETWORK, onClick: () => onOpenApp('DOCUMENTS') },
      // Mouse opens Mouse settings which is now inside Display Properties (logic handled in App.tsx)
      { id: 'mouse', label: 'Mouse', icon: ICONS.MOUSE, onClick: () => onOpenApp('MOUSE') },
      { id: 'users', label: 'Users', icon: ICONS.USERS, onClick: () => onOpenApp('NETPAGER') },
      { id: 'time', label: 'Date/Time', icon: ICONS.DATE || ICONS.CHART, onClick: () => onOpenApp('DATETIME') },
      { id: 'addrem', label: 'Add/Remove', icon: ICONS.PROGRAMS, onClick: () => alert("No other programs can be installed.") },
  ];

  return (
    <WinWindow 
        title="Control Panel"
        onClose={onClose}
        onMinimize={onMinimize}
        onMaximize={onMaximize}
        isMaximized={isMaximized}
        theme={theme} 
        width="500px" 
        height="400px"
        isActive={isActive}
        onMouseDown={onMouseDown}
        icon={<img src={ICONS.SETTINGS} className="w-4 h-4" alt="icon"/>}
        style={style}
    >
        <div className="flex flex-col h-full bg-white" style={{backgroundColor: theme.contentBg, color: theme.contentText}}>
            
            {/* Toolbar mockup */}
            <div className="flex items-center gap-2 p-1 border-b border-gray-400 bg-[#D4D0C8]" style={{backgroundColor: theme.buttonBg, color: theme.buttonText}}>
                <span className="text-xs px-2">File</span>
                <span className="text-xs px-2">Edit</span>
                <span className="text-xs px-2">View</span>
                <span className="text-xs px-2">Go</span>
                <span className="text-xs px-2">Favorites</span>
                <span className="text-xs px-2">Help</span>
            </div>

            <div className="flex-1 flex overflow-hidden">
                {/* Sidebar */}
                <div className="w-40 bg-[#D4D0C8] p-2 flex flex-col gap-4 border-r-2 border-white shadow-[2px_0px_0px_0px_#808080]" style={{background: 'linear-gradient(to bottom, #0A246A 0%, #A6CAF0 100%)'}}>
                    <div className="font-bold text-white text-lg">Control Panel</div>
                    <div className="text-white text-xs">Use the settings in Control Panel to personalize your computer.</div>
                    <div className="text-white text-xs mt-4">Select an item to view its description.</div>
                </div>

                {/* Icons Grid */}
                <div className="flex-1 p-4 flex flex-wrap content-start gap-6 overflow-y-auto">
                    {icons.map(icon => (
                        <div 
                            key={icon.id}
                            className="flex flex-col items-center w-16 gap-1 cursor-pointer group"
                            onDoubleClick={icon.onClick}
                        >
                            <img src={icon.icon} className="w-8 h-8 pointer-events-none"/>
                            <span className="text-xs text-center group-hover:underline">{icon.label}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    </WinWindow>
  );
};

export default ControlPanel;