import React, { useState, useEffect } from 'react';
import { WinWindow, WinButton, WinInput } from '../components/Win9xControls';
import { Theme, User, UserHardware } from '../types';
import { dbService } from '../services/mockDb';
import { ICONS } from '../utils/icons';

interface SystemPropertiesProps {
  onClose: () => void;
  onMinimize?: () => void;
  theme: Theme;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
  currentUser: User;
}

const SystemProperties: React.FC<SystemPropertiesProps> = ({ onClose, onMinimize, theme, isActive, onMouseDown, style, currentUser }) => {
  const [activeTab, setActiveTab] = useState<'GENERAL' | 'HARDWARE'>('GENERAL');
  
  // Specs State
  const [specs, setSpecs] = useState<UserHardware>({
      cpu: 'Pentium II',
      ram: '64 MB',
      gpu: 'S3 Virge',
      hdd: '4 GB',
      osInfo: 'NetPager 98'
  });

  useEffect(() => {
      if (currentUser.hardware) {
          setSpecs(currentUser.hardware);
      }
  }, [currentUser]);

  const handleSave = () => {
      const updatedUser = { ...currentUser, hardware: specs };
      dbService.saveUser(updatedUser);
      onClose();
  };

  return (
    <WinWindow 
        title="System Properties"
        onClose={onClose}
        onMinimize={onMinimize}
        theme={theme} 
        width="400px" 
        height="450px"
        isActive={isActive}
        onMouseDown={onMouseDown}
        icon={<img src={ICONS.MY_COMPUTER} className="w-4 h-4" alt="icon"/>}
        style={style}
        resizable={false}
    >
        <div className="flex flex-col h-full bg-[#c0c0c0] p-2 gap-2" style={{backgroundColor: theme.buttonBg, color: theme.buttonText}}>
            
            {/* Tabs */}
            <div className="flex gap-[2px] border-b border-white -mb-[2px] relative z-10 px-1 select-none">
                {['GENERAL', 'HARDWARE'].map((tab) => (
                    <div 
                        key={tab}
                        onClick={() => setActiveTab(tab as any)}
                        className={`px-3 py-1 border-t-2 border-l-2 border-r-2 rounded-t-sm pb-1 -mb-1 relative top-[2px] cursor-pointer text-xs font-sans
                        ${activeTab === tab 
                            ? 'border-white border-r-black border-b-[#c0c0c0] bg-[#c0c0c0] z-20 font-bold' 
                            : 'border-white border-b-white bg-[#c0c0c0] text-gray-600'}`}
                        style={{backgroundColor: theme.buttonBg}}
                    >
                        {tab === 'GENERAL' ? 'General' : 'Hardware'}
                    </div>
                ))}
            </div>

            <div 
                className={`border-2 border-t-white border-l-white border-r-[#808080] border-b-[#808080] p-4 flex-1 overflow-y-auto bg-[#c0c0c0] shadow-[1px_1px_0px_0px_black]`}
                style={{backgroundColor: theme.buttonBg}}
            >
                {activeTab === 'GENERAL' && (
                    <div className="flex flex-col gap-4">
                        <div className="flex gap-4">
                            <img src={ICONS.MY_COMPUTER} className="w-12 h-12" />
                            <div className="flex flex-col text-xs">
                                <span className="font-bold mb-2">System:</span>
                                <span>Microsoft Windows 98</span>
                                <span>Second Edition</span>
                                <span>4.10.2222 A</span>
                                
                                <span className="font-bold mt-4 mb-2">Registered to:</span>
                                <span>{currentUser.username}</span>
                                <span>{currentUser.id}</span>
                            </div>
                        </div>
                        <div className="text-xs mt-4 pt-4 border-t border-gray-400">
                            Manufactured and supported by:
                            <br/>
                            <span className="font-bold mt-1 block">NetPager Systems</span>
                        </div>
                    </div>
                )}

                {activeTab === 'HARDWARE' && (
                    <div className="flex flex-col gap-4">
                        <div className="text-xs mb-2">
                            Enter the hardware specifications for this computer. These details will be visible to other users on the network.
                        </div>
                        
                        <fieldset className="border border-gray-400 p-2 relative mt-2">
                            <legend className="text-xs px-1 absolute -top-2 left-2" style={{backgroundColor: theme.buttonBg}}>Processor</legend>
                            <div className="flex flex-col gap-1 mt-2">
                                <label className="text-xs">CPU Model:</label>
                                <WinInput theme={theme} value={specs.cpu} onChange={(e) => setSpecs({...specs, cpu: e.target.value})} />
                            </div>
                        </fieldset>

                        <fieldset className="border border-gray-400 p-2 relative mt-2">
                            <legend className="text-xs px-1 absolute -top-2 left-2" style={{backgroundColor: theme.buttonBg}}>Memory</legend>
                            <div className="flex flex-col gap-1 mt-2">
                                <label className="text-xs">RAM Amount:</label>
                                <WinInput theme={theme} value={specs.ram} onChange={(e) => setSpecs({...specs, ram: e.target.value})} />
                            </div>
                        </fieldset>

                        <fieldset className="border border-gray-400 p-2 relative mt-2">
                            <legend className="text-xs px-1 absolute -top-2 left-2" style={{backgroundColor: theme.buttonBg}}>Graphics & Storage</legend>
                            <div className="flex flex-col gap-2 mt-2">
                                <div className="flex flex-col gap-1">
                                    <label className="text-xs">Video Adapter:</label>
                                    <WinInput theme={theme} value={specs.gpu} onChange={(e) => setSpecs({...specs, gpu: e.target.value})} />
                                </div>
                                <div className="flex flex-col gap-1">
                                    <label className="text-xs">Hard Disk:</label>
                                    <WinInput theme={theme} value={specs.hdd} onChange={(e) => setSpecs({...specs, hdd: e.target.value})} />
                                </div>
                            </div>
                        </fieldset>
                    </div>
                )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
                <WinButton theme={theme} onClick={handleSave} className="w-20 font-bold">OK</WinButton>
                <WinButton theme={theme} onClick={onClose} className="w-20">Cancel</WinButton>
            </div>
        </div>
    </WinWindow>
  );
};

export default SystemProperties;
