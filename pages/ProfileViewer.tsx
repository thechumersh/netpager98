import React, { useState } from 'react';
import { User, Theme, Language, TicketCategory } from '../types';
import { WinWindow, WinButton, AvatarIcon, WinMenu, BORDER_INSET, WinTextArea } from '../components/Win9xControls';
import { dbService } from '../services/mockDb';
import { t } from '../services/translations';
import { ICONS } from '../utils/icons';

interface ProfileViewerProps {
  currentUser: User;
  targetId: string;
  onClose: () => void;
  theme: Theme;
  language: Language;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
}

const ProfileViewer: React.FC<ProfileViewerProps> = ({ currentUser, targetId, onClose, theme: myTheme, language, isActive, onMouseDown, style }) => {
  const user = dbService.getUserById(targetId);
  const [activeTab, setActiveTab] = React.useState('General');
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportCategory, setReportCategory] = useState<TicketCategory>('OTHER');

  if (!user) return null;

  // Use the target user's theme if available, otherwise fallback to my theme
  const displayTheme = user.preferences?.theme || myTheme;

  const submitReport = () => {
    if (!reportReason.trim()) return;
    dbService.createTicket(currentUser.id, user.id, reportCategory, reportReason);
    alert(t('profile.report_sent', language));
    setReportModalOpen(false);
    setReportReason('');
  }

  const getStatusColor = (status: string) => {
      switch(status) {
          case 'Online': return 'text-green-600';
          case 'Away': return 'text-orange-500';
          case 'DND': return 'text-red-600';
          default: return 'text-gray-600';
      }
  }

  return (
    <>
    <WinWindow 
      title={`Properties for ${user.username}`} 
      width="360px" 
      height="450px" 
      onClose={onClose} 
      theme={displayTheme}
      isActive={isActive}
      onMouseDown={onMouseDown}
      style={style}
    >
      <div className="p-3 flex flex-col gap-2 h-full bg-[#c0c0c0]" style={{ backgroundColor: displayTheme.buttonBg }}>
        
        {/* Tabs */}
        <div className="flex gap-[2px] border-b border-white -mb-[2px] relative z-10 px-1 select-none">
            <div 
                className={`px-3 py-1 border-t-2 border-l-2 border-r-2 rounded-t-sm pb-1 -mb-1 relative top-[2px] cursor-pointer text-xs font-sans
                ${activeTab === 'General' ? 'border-white border-r-black border-b-[#c0c0c0] z-20 font-bold' : 'border-white border-b-white text-gray-600'}`}
                style={{backgroundColor: displayTheme.buttonBg}}
                onClick={() => setActiveTab('General')}
            >
                General
            </div>
            <div 
                className={`px-3 py-1 border-t-2 border-l-2 border-r-2 rounded-t-sm pb-1 -mb-1 relative top-[2px] cursor-pointer text-xs font-sans
                ${activeTab === 'System' ? 'border-white border-r-black border-b-[#c0c0c0] z-20 font-bold' : 'border-white border-b-white text-gray-600'}`}
                style={{backgroundColor: displayTheme.buttonBg}}
                onClick={() => setActiveTab('System')}
            >
                System
            </div>
        </div>

        <div 
            className={`border-2 border-t-white border-l-white border-r-[#808080] border-b-[#808080] p-4 flex-1 overflow-y-auto shadow-[1px_1px_0px_0px_black]`}
            style={{ backgroundColor: displayTheme.buttonBg }}
        >
            
            {activeTab === 'General' && (
                <>
                <div className="flex gap-4 mb-4">
                    <div className={`${BORDER_INSET} p-1 bg-white w-20 h-20 flex-shrink-0`}>
                        <AvatarIcon url={user.avatar} status={user.status} size="w-full h-full"/>
                    </div>
                    <div className="flex flex-col justify-center gap-1" style={{color: displayTheme.buttonText}}>
                        <span 
                            className="font-bold text-lg"
                            style={{ color: user.nickColor || displayTheme.buttonText }}
                        >
                            {user.prefix} {user.username} {user.suffix}
                        </span>
                        <span className="text-xs">{user.email}</span>
                        <span className="text-xs opacity-70">ID: {user.id.substring(0,8)}</span>
                    </div>
                </div>

                <fieldset className="border border-gray-400 p-2 relative mt-2">
                    <legend className="text-xs px-1 absolute -top-2 left-2" style={{ backgroundColor: displayTheme.buttonBg, color: displayTheme.buttonText }}>Status</legend>
                    <div className="mt-2 text-sm font-bold flex items-center gap-2" style={{color: displayTheme.buttonText}}>
                        <div className={`w-3 h-3 rounded-full border border-black ${user.status === 'Online' ? 'bg-green-600' : 'bg-red-600'}`}></div>
                        <span className={getStatusColor(user.status)}>{user.status}</span>
                    </div>
                </fieldset>

                <fieldset className="border border-gray-400 p-2 relative mt-4 h-40">
                    <legend className="text-xs px-1 absolute -top-2 left-2" style={{ backgroundColor: displayTheme.buttonBg, color: displayTheme.buttonText }}>About Me</legend>
                    <div 
                        className={`mt-2 h-full ${BORDER_INSET} p-1 text-xs overflow-y-auto`} 
                        style={{ backgroundColor: displayTheme.contentBg, color: displayTheme.contentText }}
                    >
                        {user.aboutMe || "No information provided."}
                    </div>
                </fieldset>
                </>
            )}

            {activeTab === 'System' && (
                <div className="flex flex-col gap-4">
                    <div className="flex gap-4 items-center">
                        <img src={ICONS.MY_COMPUTER} className="w-12 h-12" />
                        <div className="flex flex-col">
                            <span className="font-bold text-sm">System Properties</span>
                            <span className="text-xs">As reported by user</span>
                        </div>
                    </div>

                    <div className="border-t border-gray-400 my-2"></div>

                    <div className="text-xs flex flex-col gap-2">
                        <div>
                            <span className="font-bold">Operating System:</span>
                            <div className="pl-2">{user.hardware?.osInfo || 'Unknown'}</div>
                        </div>
                        <div>
                            <span className="font-bold">Processor:</span>
                            <div className="pl-2">{user.hardware?.cpu || 'Unknown'}</div>
                        </div>
                        <div>
                            <span className="font-bold">Memory (RAM):</span>
                            <div className="pl-2">{user.hardware?.ram || 'Unknown'}</div>
                        </div>
                        <div>
                            <span className="font-bold">Graphics Card:</span>
                            <div className="pl-2">{user.hardware?.gpu || 'Unknown'}</div>
                        </div>
                        <div>
                            <span className="font-bold">Hard Disk:</span>
                            <div className="pl-2">{user.hardware?.hdd || 'Unknown'}</div>
                        </div>
                    </div>
                </div>
            )}

        </div>

        <div className="flex justify-between pt-1">
             {currentUser.id !== user.id && (
                 <WinButton theme={displayTheme} onClick={() => setReportModalOpen(true)} className="text-red-800">Report User</WinButton>
             )}
            <div className="flex gap-2">
                <WinButton theme={displayTheme} onClick={onClose} className="w-20">Close</WinButton>
            </div>
        </div>
      </div>
    </WinWindow>

    {/* Report User Modal Nested */}
    {reportModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50">
            <WinWindow title={t('profile.report', language)} width="300px" theme={displayTheme} onClose={() => setReportModalOpen(false)}>
                <div className="p-4 flex flex-col gap-3">
                    <label className="font-bold text-xs">{t('report.category', language)}</label>
                    <select 
                        className="p-1 border border-gray-500 text-xs"
                        style={{ color: 'black', backgroundColor: 'white' }}
                        value={reportCategory} 
                        onChange={(e) => setReportCategory(e.target.value as TicketCategory)}
                    >
                        <option value="NSFW">{t('report.cat_nsfw', language)}</option>
                        <option value="INSULT">{t('report.cat_insult', language)}</option>
                        <option value="SPAM">{t('report.cat_spam', language)}</option>
                        <option value="SCAM">{t('report.cat_scam', language)}</option>
                        <option value="OTHER">{t('report.cat_other', language)}</option>
                    </select>
                    
                    <label className="font-bold text-xs">{t('report.details', language)}</label>
                    <WinTextArea theme={displayTheme} rows={3} value={reportReason} onChange={(e) => setReportReason(e.target.value)} />
                    
                    <div className="flex justify-end gap-2 mt-2">
                         <WinButton theme={displayTheme} onClick={() => setReportModalOpen(false)}>{t('common.cancel', language)}</WinButton>
                         <WinButton theme={displayTheme} onClick={submitReport} className="font-bold text-red-800">Submit</WinButton>
                    </div>
                </div>
            </WinWindow>
        </div>
    )}
    </>
  );
};

export default ProfileViewer;
