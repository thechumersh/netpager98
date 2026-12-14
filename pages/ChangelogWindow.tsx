import React from 'react';
import { WinWindow, BORDER_INSET, WinButton } from '../components/Win9xControls';
import { Theme, Language } from '../types';
import { t } from '../services/translations';
import { ICONS } from '../utils/icons';

interface ChangelogProps {
  onClose: () => void;
  theme: Theme;
  language: Language;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
}

const ChangelogWindow: React.FC<ChangelogProps> = ({ onClose, theme, language, isActive, onMouseDown, style }) => {
  const logs = [
    {
      version: 'v0.9.5-beta',
      date: '2023-10-27',
      changes: [
        'Added: Real-time room management (update/delete).',
        'Fixed: Control Panel positioning on mobile devices.',
        'Fixed: Cloud storage crash for new users.',
        'Added: Full English/Russian translation.',
        'Improved: Portrait mode UI responsiveness.',
        'Added: Changelog window.',
        'Security: Instant bans and mutes now kick/restrict users immediately.'
      ]
    },
    {
      version: 'v0.9.0-alpha',
      date: '2023-10-26',
      changes: [
        'Initial Release of NetPager 98.',
        'Features: Chat, Rooms, Voice Call, NetPaint, Notepad.',
        'Admin: Ban/Mute/Kick system.',
        'UI: Windows 98 aesthetic with theme support.'
      ]
    }
  ];

  return (
    <WinWindow 
      title={t('changelog.title', language)} 
      width="400px" 
      height="500px" 
      onClose={onClose} 
      theme={theme}
      isActive={isActive}
      onMouseDown={onMouseDown}
      style={style}
      icon={<img src={ICONS.APP_CHANGELOG} className="w-4 h-4"/>}
    >
      <div className="flex flex-col h-full bg-[#c0c0c0] p-2" style={{ backgroundColor: theme.buttonBg }}>
         <div className="mb-2 text-sm font-bold" style={{ color: theme.buttonText }}>
             {t('changelog.desc', language)}
         </div>
         
         <div className={`flex-1 overflow-y-auto ${BORDER_INSET} bg-white p-2`} style={{ backgroundColor: theme.contentBg, color: theme.contentText }}>
             {logs.map((log, i) => (
                 <div key={i} className="mb-4">
                     <div className="font-bold text-sm bg-gray-200 border-b border-gray-400 px-1 mb-1 flex justify-between">
                         <span>{log.version}</span>
                         <span className="font-normal text-xs text-gray-600">{log.date}</span>
                     </div>
                     <ul className="list-disc list-inside text-xs pl-1">
                         {log.changes.map((c, j) => (
                             <li key={j} className="mb-1">{c}</li>
                         ))}
                     </ul>
                 </div>
             ))}
         </div>

         <div className="flex justify-end mt-2">
             <WinButton theme={theme} onClick={onClose} className="w-20 font-bold">{t('common.ok', language)}</WinButton>
         </div>
      </div>
    </WinWindow>
  );
};

export default ChangelogWindow;