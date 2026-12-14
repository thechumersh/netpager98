import React, { useState, useEffect } from 'react';
import { User, UserStatus, Room, Theme, Language, AppNotification } from '../types';
import { dbService } from '../services/mockDb';
import { WinWindow, WinButton, WinMenu, WinInput, AvatarIcon, StatusBar, BORDER_INSET } from '../components/Win9xControls';
import { t } from '../services/translations';
import ChatWindow from './ChatWindow';
import SettingsWindow from './SettingsWindow';
import AdminWindow from './AdminWindow';
import { ICONS } from '../utils/icons';

interface ChatAppProps {
  user: User;
  onLogout: () => void;
  theme: Theme;
  language: Language;
  onUserUpdate: (u: User) => void;
}

const ChatApp: React.FC<ChatAppProps> = ({ user, onLogout, theme, language, onUserUpdate }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [openChats, setOpenChats] = useState<{id: string, isRoom: boolean, zIndex: number}[]>([]); 
  const [highestZ, setHighestZ] = useState(20);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  
  const [activeStatus, setActiveStatus] = useState<UserStatus>(user.status);
  const [activeTab, setActiveTab] = useState<'CONTACTS' | 'DIRECTORY' | 'ROOMS'>('CONTACTS');
  const [contextMenu, setContextMenu] = useState<{x: number, y: number, targetId: string} | null>(null);
  
  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const [newRoomData, setNewRoomData] = useState({ name: '', desc: '', isPublic: true });
  const [addFriendName, setAddFriendName] = useState('');

  const refreshData = () => {
    // Refresh local user data to ensure friends list is up to date
    setUsers([...dbService.getUsers().filter(u => u.id !== user.id)]);
    // Critical: Create new array reference for rooms to force React re-render of filtered lists
    setRooms([...dbService.getRooms()]);
    setNotifications([...dbService.getNotifications(user.id)]);
  };

  useEffect(() => {
    refreshData();
    const unsubscribe = dbService.onChange(refreshData);
    const interval = setInterval(refreshData, 5000);
    return () => {
        unsubscribe();
        clearInterval(interval);
    };
  }, [user.id]);

  const bringToFront = (id: string) => {
    if (activeChatId === id) return;
    const newZ = highestZ + 1;
    setHighestZ(newZ);
    setOpenChats(chats => chats.map(c => c.id === id ? { ...c, zIndex: newZ } : c));
    setActiveChatId(id);
  };

  const handleOpenChat = (id: string, isRoom: boolean) => {
    // For public rooms, auto-join. For private rooms, we are already in participants list if visible.
    // If it's a new join to a public room, the server handles adding us.
    if (isRoom) {
        const room = rooms.find(r => r.id === id);
        // Important: Call joinRoom if not already a participant
        if (room && !room.participants.includes(user.id)) {
            dbService.joinRoom(id, user.id);
            // Wait slightly for local state update to prevent flashing access denied
            setTimeout(() => {
                openChatWindow(id, isRoom);
            }, 100);
            return;
        }
    }
    openChatWindow(id, isRoom);
  };

  const openChatWindow = (id: string, isRoom: boolean) => {
      if (!openChats.some(c => c.id === id)) {
        const newZ = highestZ + 1;
        setHighestZ(newZ);
        setOpenChats(prev => [...prev, { id, isRoom, zIndex: newZ }]);
        setActiveChatId(id);
      } else {
        bringToFront(id);
      }
  }

  const handleCloseChat = (id: string, isRoom: boolean) => {
    // FIX: Do NOT leave the room on window close. 
    // Users must explicitly click "Leave Room" in options to remove themselves from participants.
    setOpenChats(openChats.filter(c => c.id !== id));
  };

  const handleStatusChange = (status: UserStatus) => {
    setActiveStatus(status);
    const updatedUser = { ...user, status };
    onUserUpdate(updatedUser);
  };

  const handleCreateRoom = async () => {
    if(!newRoomData.name.trim()) return;
    try {
        // Await the room creation to get the valid ID and ensure state sync
        const room = await dbService.createRoom(newRoomData.name, newRoomData.desc, user.id, newRoomData.isPublic);
        setNewRoomData({ name: '', desc: '', isPublic: true });
        setShowCreateRoom(false);
        // Open the chat immediately with the correct ID
        handleOpenChat(room.id, true);
    } catch (e) {
        console.error("Error creating room:", e);
    }
  };
  
  const handleAcceptInvite = (roomId: string, notifId: string, inviterId?: string) => {
      // Pass inviterId so server can generate system message
      dbService.joinRoom(roomId, user.id, inviterId);
      dbService.deleteNotification(notifId);
      
      // Force refresh data immediately so the room appears in the filtered list
      refreshData();

      // Open the chat window
      setTimeout(() => {
          openChatWindow(roomId, true);
      }, 50);
  }
  
  const handleDeclineInvite = (notifId: string) => {
      dbService.deleteNotification(notifId);
      setNotifications(dbService.getNotifications(user.id));
  }

  const handleFriendRequest = (senderId: string, notifId: string, accept: boolean) => {
      if (accept) {
          dbService.acceptFriend(user.id, senderId);
      }
      dbService.deleteNotification(notifId);
      setNotifications(dbService.getNotifications(user.id));
  };

  const handleSendFriendRequest = () => {
      try {
          dbService.addFriend(user.id, addFriendName);
          alert(t('notif.req_sent', language));
          setAddFriendName('');
      } catch (e: any) {
          alert(e.message);
      }
  };

  const handleUserContextMenu = (e: React.MouseEvent, targetId: string) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, targetId });
  };

  const handleToggleFavorite = (targetId: string) => {
      dbService.toggleFavorite(user.id, targetId);
      setContextMenu(null);
  }

  const handleRemoveFriend = (targetId: string) => {
      dbService.removeFriend(user.id, targetId);
      setContextMenu(null);
  }

  const handleDeleteHistory = (targetId: string) => {
      if(confirm(t('chat.clear_confirm_local', language))) {
          dbService.clearChat(user.id, targetId, false, false);
      }
      setContextMenu(null);
  }

  const handleClearNotifications = () => {
      dbService.clearNotifications(user.id);
      setNotifications([]);
  }

  const canAccessAdmin = user.role === 'admin' || user.role === 'moderator';
  const unreadNotifs = notifications.filter(n => !n.read).length;
  
  // --- Filtering Logic ---
  const friendsList = user.friends || [];
  const myFriends = users.filter(u => friendsList.includes(u.id));
  
  const directoryUsers = users.filter(u => u.username.toLowerCase().includes(searchQuery.toLowerCase()));

  // Rooms: Show Public rooms OR Private rooms I am already in
  const filteredRooms = rooms.filter(r => 
      (r.isPublic || r.participants.includes(user.id)) && r.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      {/* Contact List (Main Window) */}
      <WinWindow 
        title={`NetPager - ${user.username}`} 
        width="260px" 
        height="500px" 
        onClose={onLogout} 
        icon={<img src={ICONS.APP_NETPAGER} className="w-4 h-4"/>}
        theme={theme}
        initialX={window.innerWidth > 768 ? window.innerWidth - 280 : 0}
        initialY={20}
        disableMobileFullScreen={true}
        style={{ zIndex: 10 }}
      >
        {/* Toolbar */}
        <div className="p-1 flex items-center gap-1 border-b border-gray-400" style={{ backgroundColor: theme.buttonBg }}>
           <WinButton theme={theme} className="text-xs px-1" onClick={() => setShowSettings(true)}>My Info</WinButton>
           <div className="flex-1"></div>
           <div className="relative cursor-pointer hover:opacity-80 active:translate-y-px" onClick={() => setShowNotifications(true)}>
               <span className="text-lg">📧</span>
               {unreadNotifs > 0 && (
                   <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[9px] px-1 rounded-full">{unreadNotifs}</span>
               )}
           </div>
           {canAccessAdmin && (
             <WinButton theme={theme} className="text-xs px-1 text-red-800 font-bold ml-1" onClick={() => setShowAdmin(true)}>SysOp</WinButton>
           )}
           <WinButton theme={theme} className="text-xs px-1 ml-1" onClick={onLogout}>Exit</WinButton>
        </div>

        {/* Status Selector */}
        <div className="p-2 border-b border-white" style={{ backgroundColor: theme.buttonBg }}>
           <div className="flex gap-2 items-center mb-2">
                <AvatarIcon url={user.avatar} status={activeStatus} />
                <div className="flex flex-col overflow-hidden">
                    <span 
                        className="font-bold truncate text-sm"
                        style={{ color: user.nickColor || 'black' }}
                    >
                        {user.prefix} {user.username} {user.suffix}
                    </span>
                    <span className="text-[10px] text-gray-600 truncate">{activeStatus}</span>
                </div>
           </div>
          <select 
            className="w-full text-xs p-1 border border-gray-500"
            style={{ backgroundColor: theme.contentBg, color: theme.contentText }}
            value={activeStatus}
            onChange={(e) => handleStatusChange(e.target.value as UserStatus)}
          >
            {Object.values(UserStatus).map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        {/* Tabs */}
        <div className="flex px-1 pt-1 gap-1 border-b border-white select-none" style={{ backgroundColor: theme.buttonBg }}>
          <div 
            className={`flex-1 text-center text-[10px] border-t-2 border-l-2 border-r-2 p-1 cursor-pointer 
                ${activeTab === 'CONTACTS' ? 'border-b-white relative top-[1px] z-10 font-bold' : 'border-gray-600'}`}
            style={{ 
                backgroundColor: activeTab === 'CONTACTS' ? theme.contentBg : theme.buttonBg,
                color: theme.contentText
            }}
            onClick={() => setActiveTab('CONTACTS')}
          >
            Contacts
          </div>
          <div 
            className={`flex-1 text-center text-[10px] border-t-2 border-l-2 border-r-2 p-1 cursor-pointer 
                ${activeTab === 'DIRECTORY' ? 'border-b-white relative top-[1px] z-10 font-bold' : 'border-gray-600'}`}
            style={{ 
                backgroundColor: activeTab === 'DIRECTORY' ? theme.contentBg : theme.buttonBg,
                color: theme.contentText
            }}
            onClick={() => setActiveTab('DIRECTORY')}
          >
            Directory
          </div>
          <div 
            className={`flex-1 text-center text-[10px] border-t-2 border-l-2 border-r-2 p-1 cursor-pointer 
                ${activeTab === 'ROOMS' ? 'border-b-white relative top-[1px] z-10 font-bold' : 'border-gray-600'}`}
            style={{ 
                backgroundColor: activeTab === 'ROOMS' ? theme.contentBg : theme.buttonBg,
                color: theme.contentText
            }}
            onClick={() => setActiveTab('ROOMS')}
          >
            Rooms
          </div>
        </div>

        {/* List Content */}
        <div 
            className={`flex-1 overflow-y-auto p-1 ${BORDER_INSET}`}
            style={{ backgroundColor: theme.contentBg, color: theme.contentText }}
        >
          
          {activeTab === 'CONTACTS' && (
            <>
            {myFriends.length === 0 && <div className="text-center text-xs text-gray-500 mt-4">No friends added yet. Check Directory.</div>}
            
            {/* Friends List */}
            <div className="pl-1">
                {myFriends.map(u => (
                  <div 
                    key={u.id}
                    className="flex items-center gap-2 p-1 hover:bg-[#000080] hover:text-white cursor-pointer group"
                    onDoubleClick={() => handleOpenChat(u.id, false)}
                    onContextMenu={(e) => handleUserContextMenu(e, u.id)}
                  >
                    <AvatarIcon url={u.avatar} status={u.status} size="w-6 h-6"/>
                    <div className="flex flex-col">
                        <span 
                            className="text-sm font-bold truncate leading-none"
                            style={{ color: u.nickColor || 'black' }}
                        >
                            {u.prefix ? <span className="text-[10px] opacity-75 mr-1">{u.prefix}</span> : null}
                            {u.username}
                            {u.suffix ? <span className="text-[10px] opacity-75 ml-1">{u.suffix}</span> : null}
                        </span>
                        <span className="text-[9px] text-gray-500 group-hover:text-gray-300">
                            {u.status}
                        </span>
                    </div>
                  </div>
                ))}
            </div>
            </>
          )}

          {activeTab === 'DIRECTORY' && (
             <div className="flex flex-col gap-2 p-1">
                <WinInput 
                    theme={theme}
                    placeholder="Search User..."
                    className="w-full text-xs" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                 />
                 <div className="border-t border-gray-200 mt-1 pt-1">
                    {directoryUsers.length === 0 && <div className="text-center text-gray-500 text-xs">No users found.</div>}
                    {directoryUsers.map(u => (
                        <div 
                            key={u.id}
                            className="flex items-center gap-2 p-1 hover:bg-[#000080] hover:text-white cursor-pointer group border-b border-dotted border-gray-300"
                            onDoubleClick={() => handleOpenChat(u.id, false)}
                            onContextMenu={(e) => handleUserContextMenu(e, u.id)}
                        >
                            <span 
                                className="text-xs font-bold"
                                style={{ color: u.nickColor || 'black' }}
                            >
                                {u.prefix} {u.username} {u.suffix}
                            </span>
                            <div className="flex-1"></div>
                            {friendsList.includes(u.id) ? (
                                <span className="text-[9px] text-green-600 bg-green-100 px-1 border border-green-600">FRIEND</span>
                            ) : (
                                <button 
                                    className="text-[9px] border border-gray-500 px-1 bg-gray-200 text-black hover:bg-white"
                                    onClick={(e) => { e.stopPropagation(); try{dbService.addFriend(user.id, u.username); alert('Request Sent');}catch(err:any){alert(err.message)} }}
                                >
                                    ADD
                                </button>
                            )}
                        </div>
                    ))}
                 </div>
             </div>
          )}

          {activeTab === 'ROOMS' && (
            <div className="flex flex-col gap-2 p-1">
              <div className="flex gap-1 mb-2">
                 <WinInput 
                    theme={theme}
                    placeholder={t('chat.search', language)}
                    className="w-full text-xs" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                 />
                 <WinButton theme={theme} className="text-xs font-bold px-2" onClick={() => setShowCreateRoom(true)}>+</WinButton>
              </div>
              {filteredRooms.map(r => (
                <div 
                  key={r.id}
                  className="flex items-center gap-2 p-1 border border-gray-200 hover:bg-[#000080] hover:text-white cursor-pointer group"
                  onDoubleClick={() => handleOpenChat(r.id, true)}
                >
                  <span className={`${r.isPublic ? 'text-yellow-600' : 'text-red-600'} group-hover:text-white font-bold`}>
                      {r.isPublic ? '#' : '🔒'}
                  </span>
                  <div className="flex flex-col overflow-hidden w-full">
                     <div className="flex justify-between items-center w-full">
                         <span className="text-sm font-bold truncate group-hover:text-white">{r.name}</span>
                         <span className="text-[9px] bg-gray-200 text-black px-1 rounded-sm">{r.participants.length}</span>
                     </div>
                     <span className="text-[10px] text-gray-500 group-hover:text-gray-200 truncate">{r.description}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

        </div>

        <StatusBar text={unreadNotifs > 0 ? `✉️ You have ${unreadNotifs} new message(s)` : "NetPager Online"} theme={theme} />
      </WinWindow>
      
      {/* Context Menu for Users */}
      {contextMenu && (
          <WinMenu 
            position={{ x: contextMenu.x, y: contextMenu.y }}
            onClose={() => setContextMenu(null)}
            items={[
                { 
                    label: user.friends?.includes(contextMenu.targetId) ? t('chat.rem_friend', language) : 'Add Friend', 
                    onClick: () => user.friends?.includes(contextMenu.targetId) ? handleRemoveFriend(contextMenu.targetId) : dbService.addFriend(user.id, dbService.getUserById(contextMenu.targetId)?.username || ''),
                    icon: user.friends?.includes(contextMenu.targetId) ? '❌' : '➕'
                },
                { 
                    label: t('chat.del_history', language), 
                    onClick: () => handleDeleteHistory(contextMenu.targetId),
                    separator: true 
                }
            ]}
          />
      )}

      {/* Notifications Window (Mailbox) */}
      {showNotifications && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50">
              <WinWindow title={t('notif.title', language)} width="350px" height="400px" theme={theme} onClose={() => setShowNotifications(false)}>
                  <div className="flex flex-col h-full p-2 gap-2">
                       {/* Add Friend Section */}
                       <div className="border border-gray-400 p-2 bg-[#dcdcdc] flex flex-col gap-1">
                           <label className="text-xs font-bold">{t('notif.add_friend_title', language)}</label>
                           <div className="flex gap-1">
                               <WinInput theme={theme} className="flex-1" value={addFriendName} onChange={(e) => setAddFriendName(e.target.value)} />
                               <WinButton theme={theme} onClick={handleSendFriendRequest} className="text-xs">+</WinButton>
                           </div>
                       </div>

                       <div className="flex justify-between mb-1 mt-1">
                           <span className="font-bold text-sm">Inbox ({notifications.length})</span>
                           <WinButton theme={theme} className="text-xs" onClick={handleClearNotifications}>{t('notif.clear', language)}</WinButton>
                       </div>
                       <div 
                           className={`flex-1 overflow-y-auto ${BORDER_INSET} bg-white p-2`}
                           style={{backgroundColor: theme.contentBg, color: theme.contentText}}
                       >
                           {notifications.length === 0 && <div className="text-center italic text-gray-500">{t('notif.empty', language)}</div>}
                           {notifications.map(n => (
                               <div key={n.id} className="border-b border-gray-300 pb-2 mb-2">
                                   <div className="flex justify-between items-center">
                                       <span className="font-bold text-sm">{n.title}</span>
                                       <button onClick={() => dbService.deleteNotification(n.id)} className="text-red-600 font-bold px-1">x</button>
                                   </div>
                                   <div className="text-xs text-gray-500 mb-1">From: {n.senderId ? dbService.getUserById(n.senderId)?.username : 'System'}</div>
                                   <div className="text-sm mb-2">{n.content}</div>
                                   
                                   {/* FIX: Explicit button rendering for INVITE type */}
                                   {n.type === 'INVITE' && (
                                       <div className="flex gap-2">
                                           <WinButton theme={theme} className="text-xs flex-1 font-bold" onClick={() => handleAcceptInvite(n.roomId!, n.id, n.senderId)}>
                                               {t('notif.accept', language)}
                                           </WinButton>
                                           <WinButton theme={theme} className="text-xs flex-1" onClick={() => handleDeclineInvite(n.id)}>
                                               {t('notif.decline', language)}
                                           </WinButton>
                                       </div>
                                   )}

                                   {n.type === 'FRIEND_REQ' && n.senderId && (
                                       <div className="flex gap-2">
                                            <WinButton theme={theme} className="text-xs flex-1 font-bold" onClick={() => handleFriendRequest(n.senderId!, n.id, true)}>
                                                {t('notif.accept', language)}
                                            </WinButton>
                                            <WinButton theme={theme} className="text-xs flex-1" onClick={() => handleFriendRequest(n.senderId!, n.id, false)}>
                                                {t('notif.decline', language)}
                                            </WinButton>
                                       </div>
                                   )}
                               </div>
                           ))}
                       </div>
                  </div>
              </WinWindow>
          </div>
      )}

      {/* Create Room Modal */}
      {showCreateRoom && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50">
              <WinWindow title={t('room.create_title', language)} width="300px" theme={theme} onClose={() => setShowCreateRoom(false)}>
                  <div className="p-4 flex flex-col gap-3">
                      <div className="flex flex-col gap-1">
                          <label className="text-xs">{t('room.name', language)}</label>
                          <WinInput theme={theme} value={newRoomData.name} onChange={(e) => setNewRoomData({...newRoomData, name: e.target.value})} />
                      </div>
                      <div className="flex flex-col gap-1">
                          <label className="text-xs">{t('room.desc', language)}</label>
                          <WinInput theme={theme} value={newRoomData.desc} onChange={(e) => setNewRoomData({...newRoomData, desc: e.target.value})} />
                      </div>
                      <div className="flex items-center gap-2">
                          <input type="checkbox" checked={!newRoomData.isPublic} onChange={(e) => setNewRoomData({...newRoomData, isPublic: !e.target.checked})} />
                          <label className="text-xs">{t('room.private', language)}</label>
                      </div>
                      <div className="flex justify-end gap-2 mt-2">
                          <WinButton theme={theme} onClick={() => setShowCreateRoom(false)}>{t('common.cancel', language)}</WinButton>
                          <WinButton theme={theme} className="font-bold" onClick={handleCreateRoom}>OK</WinButton>
                      </div>
                  </div>
              </WinWindow>
          </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
          <SettingsWindow 
            user={user} 
            theme={theme}
            onClose={() => setShowSettings(false)} 
            onSave={(u) => {
              onUserUpdate(u);
              setShowSettings(false);
            }} 
          />
      )}

      {/* Admin Modal */}
      {showAdmin && (
          <AdminWindow onClose={() => setShowAdmin(false)} user={user} theme={theme} language={language} />
      )}

      {/* Chat Windows Layer */}
      {openChats.map((chat) => {
          let title = "Unknown";
          if (chat.isRoom) {
            const r = rooms.find(rm => rm.id === chat.id);
            if (r) title = `# ${r.name}`;
          } else {
            const u = users.find(usr => usr.id === chat.id);
            if (u) title = `${u.username}`;
          }

          return (
            <ChatWindow 
                key={chat.id}
                currentUser={user}
                targetId={chat.id}
                title={title}
                isRoom={chat.isRoom}
                onClose={() => handleCloseChat(chat.id, chat.isRoom)}
                theme={theme}
                language={language}
                isActive={activeChatId === chat.id}
                onMouseDown={() => bringToFront(chat.id)}
                style={{ zIndex: chat.zIndex }}
            />
          );
      })}
    </>
  );
};

export default ChatApp;