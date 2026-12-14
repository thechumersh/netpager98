import React, { useState, useRef } from 'react';
import { User, Theme } from '../types';
import { WinWindow, WinButton, WinInput, WinTextArea, AvatarIcon, BORDER_INSET } from '../components/Win9xControls';
import { dbService } from '../services/mockDb';

interface SettingsWindowProps {
  user: User;
  theme?: Theme;
  onClose: () => void;
  onSave: (user: User) => void;
}

const SettingsWindow: React.FC<SettingsWindowProps> = ({ user, theme, onClose, onSave }) => {
  const [formData, setFormData] = useState<User>(user);
  const [activeTab, setActiveTab] = useState<'GENERAL' | 'PROFILE' | 'SECURITY'>('GENERAL');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Password Change State
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const url = await dbService.uploadFile(file, user.id);
      setFormData(prev => ({ ...prev, avatar: url }));
    } catch (err: any) {
      alert("Avatar upload failed: " + err.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleChangePassword = async () => {
      if (newPass !== confirmPass) {
          alert("New passwords do not match!");
          return;
      }
      if (!oldPass || !newPass) {
          alert("Please fill out all password fields.");
          return;
      }

      try {
          await dbService.changePassword(user.id, oldPass, newPass);
          alert("Password changed successfully!");
          setOldPass('');
          setNewPass('');
          setConfirmPass('');
      } catch (err: any) {
          alert("Failed to change password: " + err);
      }
  };

  const handleForgotOldPassword = async () => {
      if(confirm(`Forgot your old password? We can send a reset code to ${user.email}. Do you want to proceed?`)) {
          try {
              const msg = await dbService.resetPasswordRequest(user.email);
              alert(msg + "\n\nPlease logout and use the 'Forgot Password' link on the login screen to complete the reset.");
              onClose();
          } catch (e: any) {
              alert(e);
          }
      }
  }

  const handleSave = () => {
      onSave(formData);
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-2">
      <WinWindow title="Properties for User" width="400px" height="480px" onClose={onClose} theme={theme} disableMobileFullScreen={true}>
        <div className="p-3 flex flex-col gap-2 h-full bg-[#c0c0c0]">
          
          {/* Tabs */}
          <div className="flex gap-[2px] border-b border-white -mb-[2px] relative z-10 px-1 select-none">
            {['GENERAL', 'PROFILE', 'SECURITY'].map((tab) => (
                <div 
                    key={tab}
                    onClick={() => setActiveTab(tab as any)}
                    className={`px-3 py-1 border-t-2 border-l-2 border-r-2 rounded-t-sm pb-1 -mb-1 relative top-[2px] cursor-pointer text-xs font-sans
                    ${activeTab === tab ? 'border-white border-r-black border-b-[#c0c0c0] bg-[#c0c0c0] z-20' : 'border-white border-b-white bg-[#c0c0c0] text-gray-600'}`}
                >
                    {tab.charAt(0) + tab.slice(1).toLowerCase()}
                </div>
            ))}
          </div>

          <div 
            className={`border-2 border-t-white border-l-white border-r-[#808080] border-b-[#808080] p-4 flex-1 overflow-y-auto bg-[#c0c0c0] shadow-[1px_1px_0px_0px_black]`}
          >
              {activeTab === 'GENERAL' && (
                  <div className="flex flex-col gap-3">
                    <fieldset className="border border-gray-400 p-2 relative mt-2">
                        <legend className="text-xs px-1 absolute -top-2 left-2 bg-[#c0c0c0]">Identification</legend>
                        <div className="flex flex-col gap-2 mt-1">
                            <div className="flex flex-col gap-1">
                                <label className="text-xs">Nickname:</label>
                                <WinInput theme={theme} name="username" value={formData.username} onChange={handleChange} />
                            </div>
                            <div className="flex flex-col gap-1">
                                <label className="text-xs">Email:</label>
                                <WinInput theme={theme} name="email" value={formData.email} onChange={handleChange} />
                            </div>
                        </div>
                    </fieldset>

                    <fieldset className="border border-gray-400 p-2 relative mt-2">
                        <legend className="text-xs px-1 absolute -top-2 left-2 bg-[#c0c0c0]">Appearance</legend>
                        <div className="flex flex-col gap-2 mt-1">
                            <label className="text-xs">Nick Color:</label>
                            <div className="flex gap-2 items-center">
                                <input 
                                    type="color" 
                                    className="w-6 h-6 p-0 border-0"
                                    value={formData.nickColor || '#000000'}
                                    onChange={(e) => setFormData({...formData, nickColor: e.target.value})}
                                />
                                <span className="font-bold text-sm" style={{color: formData.nickColor || 'black'}}>
                                    Preview Text
                                </span>
                            </div>
                        </div>
                        
                        {/* Prefix / Suffix Inputs */}
                        <div className="flex gap-2 mt-2">
                             <div className="flex flex-col gap-1 flex-1">
                                <label className="text-xs">Prefix (Tag):</label>
                                <WinInput theme={theme} name="prefix" value={formData.prefix || ''} onChange={handleChange} placeholder="[TAG]" />
                             </div>
                             <div className="flex flex-col gap-1 flex-1">
                                <label className="text-xs">Suffix:</label>
                                <WinInput theme={theme} name="suffix" value={formData.suffix || ''} onChange={handleChange} placeholder="..." />
                             </div>
                        </div>
                    </fieldset>
                  </div>
              )}

              {activeTab === 'PROFILE' && (
                  <div className="flex flex-col gap-4 h-full">
                       <div className="flex items-start gap-4">
                           <div className="flex flex-col items-center gap-2">
                               <div className={`${BORDER_INSET} p-1 bg-white`}>
                                   <AvatarIcon url={formData.avatar} status="Online" size="w-16 h-16" />
                               </div>
                               <input type="file" ref={fileInputRef} className="hidden" onChange={handleAvatarUpload} accept="image/*" />
                               <WinButton theme={theme} className="text-[10px] w-full" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
                                   {isUploading ? '...' : 'Change...'}
                               </WinButton>
                           </div>
                           <div className="flex-1 flex flex-col gap-1">
                               <div className="text-xs">
                                   To change your avatar, click the button. Images are saved to your profile. Supported formats: BMP, JPG, GIF.
                               </div>
                           </div>
                       </div>

                       <div className="flex flex-col gap-1 flex-1">
                            <label className="text-xs">Personal Statement (About Me):</label>
                            <WinTextArea 
                                theme={theme} 
                                name="aboutMe" 
                                value={formData.aboutMe || ''} 
                                onChange={handleChange} 
                                className="h-full min-h-[100px]"
                            />
                        </div>
                  </div>
              )}

              {activeTab === 'SECURITY' && (
                  <div className="flex flex-col gap-4">
                      <fieldset className="border border-gray-400 p-2 relative mt-2">
                           <legend className="text-xs px-1 absolute -top-2 left-2 bg-[#c0c0c0]">Authentication</legend>
                           <div className="flex flex-col gap-2 mt-2">
                                <div className="flex items-center gap-2">
                                    <input 
                                    type="checkbox" 
                                    checked={formData.twoFactorEnabled}
                                    onChange={(e) => setFormData({...formData, twoFactorEnabled: e.target.checked})} 
                                    />
                                    <span className="text-xs font-bold">Enable 2FA (Email)</span>
                                </div>
                                <p className="text-[10px] text-gray-600 pl-5 mb-2">
                                    Requires a verification code sent to your email upon login.
                                </p>
                           </div>
                      </fieldset>

                      <fieldset className="border border-gray-400 p-2 relative mt-2">
                           <legend className="text-xs px-1 absolute -top-2 left-2 bg-[#c0c0c0]">Change Password</legend>
                           <div className="flex flex-col gap-2 mt-2">
                               <div className="flex flex-col gap-1">
                                    <label className="text-xs">Old Password:</label>
                                    <WinInput theme={theme} type="password" value={oldPass} onChange={(e) => setOldPass(e.target.value)} />
                               </div>
                               <div className="flex flex-col gap-1">
                                    <label className="text-xs">New Password:</label>
                                    <WinInput theme={theme} type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
                               </div>
                               <div className="flex flex-col gap-1">
                                    <label className="text-xs">Confirm New:</label>
                                    <WinInput theme={theme} type="password" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} />
                               </div>
                               <div className="flex gap-2 mt-1">
                                   <WinButton theme={theme} className="w-full" onClick={handleChangePassword}>Update Password</WinButton>
                               </div>
                               <div className="text-right">
                                   <span className="text-[10px] text-blue-800 underline cursor-pointer" onClick={handleForgotOldPassword}>
                                       Forgot Old Password?
                                   </span>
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
    </div>
  );
};

export default SettingsWindow;