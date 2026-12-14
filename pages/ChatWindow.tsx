import React, { useState, useEffect, useRef } from 'react';
import { User, Message, MessageType, Theme, Language, Room, TicketCategory, UserFile } from '../types';
import { dbService } from '../services/mockDb';
import { WinWindow, WinButton, WinTextArea, BORDER_INSET, WinSoundWave, WinMenu, WinInput, AvatarIcon, BORDER_OUTSET } from '../components/Win9xControls';
import ProfileViewer from './ProfileViewer';
import { t } from '../services/translations';

interface ChatWindowProps {
  currentUser: User;
  targetId: string;
  title: string;
  isRoom: boolean;
  onClose: () => void;
  onMinimize?: () => void;
  onMaximize?: () => void;
  isMaximized?: boolean;
  theme: Theme;
  language: Language;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
}

// --- Sub-components ---

const FormattedText: React.FC<{ text: string }> = ({ text }) => {
    const parts = text.split(/(<\/?(?:b|i|u)>)/g);
    let isBold = false, isItalic = false, isUnderline = false;

    return (
        <span className="whitespace-pre-wrap break-words">
            {parts.map((part, i) => {
                if (part === '<b>') { isBold = true; return null; }
                if (part === '</b>') { isBold = false; return null; }
                if (part === '<i>') { isItalic = true; return null; }
                if (part === '</i>') { isItalic = false; return null; }
                if (part === '<u>') { isUnderline = true; return null; }
                if (part === '</u>') { isUnderline = false; return null; }
                if (!part) return null;
                return (
                    <span key={i} className={`${isBold ? 'font-bold' : ''} ${isItalic ? 'italic' : ''} ${isUnderline ? 'underline' : ''}`}>
                        {part}
                    </span>
                );
            })}
        </span>
    )
}

const MessageItem: React.FC<{ 
    msg: Message, 
    allMessages: Message[],
    currentUser: User, 
    onContextMenu: (e: React.MouseEvent, msgId: string) => void,
    onViewProfile: (uid: string) => void,
    onDownload: (url: string, name: string) => void,
    onReplyClick: (msgId: string) => void,
    language: Language 
}> = ({ msg, allMessages, currentUser, onContextMenu, onViewProfile, onDownload, onReplyClick, language }) => {
    const isMe = msg.senderId === currentUser.id;
    const sender = dbService.getUserById(msg.senderId);
    
    // Determine which user object to use for styling (Self or Sender)
    const displayUser = isMe ? currentUser : sender;
    
    const dateStr = new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});

    // Find replied message
    const replyTarget = msg.replyToId ? allMessages.find(m => m.id === msg.replyToId) : null;
    const replySender = replyTarget ? dbService.getUserById(replyTarget.senderId) : null;

    if (msg.type === MessageType.SYSTEM) {
        return (
            <div className="flex justify-center my-2 select-none">
                <span className="text-[10px] bg-gray-200 border border-gray-400 px-2 py-[1px] rounded-sm text-gray-600 italic">
                    *** {msg.content} ***
                </span>
            </div>
        );
    }

    return (
        <div 
            id={`msg-${msg.id}`}
            className={`flex gap-2 mb-3 px-2 group ${msg.isDeleted ? 'opacity-50' : ''} ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
            onContextMenu={(e) => onContextMenu(e, msg.id)}
        >
            {/* Avatar Column */}
            <div className="flex-shrink-0 w-8 flex flex-col items-center justify-end pb-1">
                <div 
                    className="cursor-pointer hover:opacity-80 drop-shadow-md"
                    onClick={() => displayUser && onViewProfile(displayUser.id)}
                >
                    <AvatarIcon url={displayUser?.avatar} status={displayUser?.status || 'Offline'} size="w-8 h-8" />
                </div>
            </div>

            {/* Message Bubble Column */}
            <div className={`flex flex-col max-w-[70%] ${isMe ? 'items-end' : 'items-start'}`}>
                
                {/* User Info Header */}
                <div className={`flex items-center gap-1 text-[10px] mb-[2px] px-1 select-none ${isMe ? 'justify-end' : 'justify-start'}`}>
                    
                    {/* Time (Always visible for me) */}
                    {isMe && <span className="text-gray-500 mr-1">{dateStr}</span>}

                    {/* Prefix/Name/Suffix Wrapper to sync colors */}
                    <span 
                        className="flex items-center gap-1 cursor-pointer hover:underline shadow-black drop-shadow-sm font-bold"
                        style={{ color: displayUser?.nickColor || (isMe ? 'black' : '#0A246A') }}
                        onClick={() => displayUser && onViewProfile(displayUser.id)}
                    >
                        {displayUser?.prefix && (
                            <span className="font-sans leading-tight">
                                {displayUser.prefix}
                            </span>
                        )}

                        <span>{displayUser ? displayUser.username : msg.senderId}</span>

                        {displayUser?.suffix && <span className="italic">{displayUser.suffix}</span>}
                    </span>

                    {/* Time (Right side for others) */}
                    {!isMe && <span className="text-gray-500 ml-1">{dateStr}</span>}
                </div>

                {/* The Bubble */}
                <div 
                    className={`
                        relative p-2 text-sm shadow-md rounded-sm border
                        ${isMe 
                            ? 'bg-[#FFFFE1] border-[#808000] rounded-tr-none'  // Post-it yellow style for self
                            : 'bg-white border-[#808080] rounded-tl-none'} // Standard white for others
                    `}
                    style={{ color: 'black' }}
                >
                    {msg.isDeleted ? (
                        <span className="text-gray-400 italic text-xs flex items-center gap-1">
                            <span className="text-red-500">x</span> {t('chat.deleted', language)}
                        </span>
                    ) : (
                        <>
                            {/* Reply Block */}
                            {replyTarget && (
                                <div 
                                    className="mb-2 bg-gray-100 border-l-2 border-[#0A246A] pl-2 pr-1 py-1 cursor-pointer hover:bg-gray-200 select-none rounded-r-sm"
                                    onClick={() => onReplyClick(replyTarget.id)}
                                >
                                    <div className="text-[10px] font-bold text-[#0A246A]">
                                        {replySender?.username || 'Unknown'}
                                    </div>
                                    <div className="text-[10px] text-gray-600 truncate max-w-[150px] italic">
                                        {replyTarget.content}
                                    </div>
                                </div>
                            )}
                            
                            {/* Main Content */}
                            <div className="leading-snug">
                                {msg.type === MessageType.TEXT && <FormattedText text={msg.content} />}
                                
                                {msg.type === MessageType.IMAGE && (
                                    <div className="mt-1">
                                        <img src={msg.content} alt="attachment" className="max-w-full max-h-[200px] border border-gray-400 bg-gray-100 rounded-sm" />
                                        <div className="text-[10px] text-blue-800 underline cursor-pointer mt-1 text-right" onClick={() => onDownload(msg.content, msg.fileName || 'image.png')}>
                                            💾 {t('app.download', language)}
                                        </div>
                                    </div>
                                )}

                                {/* Audio Preview */}
                                {msg.type === MessageType.AUDIO && (
                                    <div className="mt-1 flex flex-col gap-1 bg-gray-100 border border-gray-300 p-2 rounded-sm">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold truncate max-w-[150px]">{msg.fileName || 'Audio'}</span>
                                        </div>
                                        <audio controls src={msg.content} className="h-8 w-full max-w-[200px]" />
                                    </div>
                                )}

                                {/* Video Preview */}
                                {msg.type === MessageType.VIDEO && (
                                    <div className="mt-1 flex flex-col gap-1 bg-gray-100 border border-gray-300 p-2 rounded-sm">
                                        <video controls src={msg.content} className="max-w-full max-h-[200px] border border-gray-400" />
                                        <span className="text-xs font-bold truncate max-w-[150px]">{msg.fileName || 'Video'}</span>
                                    </div>
                                )}

                                {/* Generic File Fallback */}
                                {msg.type === MessageType.FILE && (
                                    <div className="mt-1 flex items-center gap-2 bg-gray-100 border border-gray-300 p-2 rounded-sm cursor-pointer hover:bg-white" onClick={() => onDownload(msg.content, msg.fileName || 'file')}>
                                        <img src="https://win98icons.alexmeub.com/icons/png/file_lines-0.png" className="w-6 h-6" />
                                        <div className="flex flex-col">
                                            <span className="font-bold text-xs truncate max-w-[150px] text-blue-900 underline">{msg.fileName}</span>
                                            <span className="text-[9px]">{Math.round((msg.fileSize || 0)/1024)} KB</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {msg.isEdited && <span className="text-[9px] text-gray-400 ml-1 select-none float-right mt-1" title="Edited">{t('chat.edited', language)}</span>}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

// --- Main Component ---

const ChatWindow: React.FC<ChatWindowProps> = ({ currentUser, targetId, title, isRoom, onClose, onMinimize, onMaximize, isMaximized, theme, language, isActive, onMouseDown, style }) => {
  // ... (previous state declarations - no changes needed here) ...
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentRoom, setCurrentRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [roomParticipants, setRoomParticipants] = useState<User[]>([]);

  // Interaction State
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showUserList, setShowUserList] = useState(true);
  
  // Call State
  const [callStatus, setCallStatus] = useState<'IDLE' | 'DIALING' | 'RINGING' | 'CONNECTED'>('IDLE');
  const [callDuration, setCallDuration] = useState('00:00');
  const callStartRef = useRef<number>(0);

  // Modals & Menus
  const [contextMenu, setContextMenu] = useState<{x: number, y: number, msgId: string} | null>(null);
  const [attachMenu, setAttachMenu] = useState<{x: number, y: number} | null>(null);
  const [optionsMenu, setOptionsMenu] = useState<{x: number, y: number} | null>(null);
  const [viewProfileId, setViewProfileId] = useState<string | null>(null);
  const [cloudPickerOpen, setCloudPickerOpen] = useState(false);
  const [showRoomSettings, setShowRoomSettings] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  // Reply & Edit
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Room Settings Modal State
  const [roomSettingsTab, setRoomSettingsTab] = useState<'GENERAL' | 'PARTICIPANTS'>('GENERAL');
  const [roomSettingsForm, setRoomSettingsForm] = useState({ name: '', desc: '', isPublic: true });
  const [inviteUsername, setInviteUsername] = useState('');
  const [participantMenu, setParticipantMenu] = useState<{x: number, y: number, userId: string} | null>(null);

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // ... (Effects for data syncing - no changes needed) ...
  const refreshData = () => {
      const msgs = dbService.getMessages(currentUser.id, targetId, isRoom);
      setMessages(msgs);
      dbService.markAsRead(currentUser.id, targetId, isRoom);

      if (isRoom) {
          const room = dbService.getRoomById(targetId);
          if (room) {
              setCurrentRoom(room);
              const parts = room.participants.map(pid => dbService.getUserById(pid)).filter(Boolean) as User[];
              setRoomParticipants(parts);
              
              if (room.activeCallParticipants.includes(currentUser.id)) {
                  setCallStatus('CONNECTED');
                  if (callStartRef.current === 0) callStartRef.current = Date.now();
              } else if (callStatus === 'CONNECTED') {
                  setCallStatus('IDLE');
                  callStartRef.current = 0;
              }
              setLoading(false);
          } else {
              if (!loading) {
                  setCurrentRoom(null);
              }
          }
      } else {
          setLoading(false);
      }
  };

  useEffect(() => {
      refreshData();
      const unsubscribe = dbService.onChange(() => {
          refreshData();
          if (isRoom && dbService.getRoomById(targetId)) {
              setLoading(false);
          }
      });
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'auto' }), 100);

      // Typing simulation
      const typeInterval = setInterval(() => {
          if (targetId.includes('bot') && Math.random() > 0.9) {
              setIsTyping(true);
              setTimeout(() => setIsTyping(false), 2000);
          }
      }, 3000);

      // Call Timer
      const callTimer = setInterval(() => {
          if (callStatus === 'CONNECTED' && callStartRef.current > 0) {
              const diff = Math.floor((Date.now() - callStartRef.current) / 1000);
              const m = Math.floor(diff / 60).toString().padStart(2, '0');
              const s = (diff % 60).toString().padStart(2, '0');
              setCallDuration(`${m}:${s}`);
          } else {
              setCallDuration('00:00');
          }
      }, 1000);

      return () => {
          unsubscribe();
          clearInterval(typeInterval);
          clearInterval(callTimer);
      };
  }, [targetId, isRoom]);

  useEffect(() => {
      if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }
  }, [messages.length, messages[messages.length-1]?.id]);

  // --- Handlers ---

  const handleSend = () => {
      if (!inputText.trim()) return;
      
      try {
          if (editingId) {
              dbService.updateMessage(editingId, inputText);
              setEditingId(null);
          } else {
              dbService.sendMessage({
                  senderId: currentUser.id,
                  receiverId: targetId,
                  isRoomMessage: isRoom,
                  content: inputText,
                  type: MessageType.TEXT,
                  replyToId: replyTo?.id
              });
          }
          setInputText('');
          setReplyTo(null);
      } catch(e: any) {
          alert(e.message);
      }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleSend();
      }
  };

  const handleContextMenu = (e: React.MouseEvent, msgId: string) => {
      e.preventDefault();
      setContextMenu({ x: e.clientX, y: e.clientY, msgId });
  };

  const scrollToMessage = (msgId: string) => {
      const el = document.getElementById(`msg-${msgId}`);
      if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('bg-yellow-100');
          setTimeout(() => el.classList.remove('bg-yellow-100'), 1000);
      }
  };

  const handleContextAction = (action: string) => {
      if (!contextMenu) return;
      const msg = messages.find(m => m.id === contextMenu.msgId);
      if (!msg) return;

      switch(action) {
          case 'REPLY': 
              setReplyTo(msg); 
              textAreaRef.current?.focus();
              break;
          case 'EDIT': 
              if (msg.senderId === currentUser.id && msg.type === MessageType.TEXT) {
                  setInputText(msg.content);
                  setEditingId(msg.id);
                  textAreaRef.current?.focus();
              }
              break;
          case 'DELETE': 
              if (msg.senderId === currentUser.id) dbService.deleteMessage(msg.id);
              break;
          case 'SAVE':
              if (msg.type === MessageType.FILE || msg.type === MessageType.IMAGE || msg.type === MessageType.AUDIO || msg.type === MessageType.VIDEO) {
                  // Determine type for Cloud Save
                  let mimeType = 'application/octet-stream';
                  if (msg.type === MessageType.IMAGE) mimeType = 'image/png';
                  else if (msg.type === MessageType.AUDIO) mimeType = 'audio/mp3'; // Fallback assumptions
                  else if (msg.type === MessageType.VIDEO) mimeType = 'video/mp4';

                  dbService.saveDocument(currentUser.id, msg.fileName || 'saved_file', msg.content, mimeType)
                    .then(() => alert("Saved to NetDrive."))
                    .catch(e => alert(e.message));
              }
              break;
          case 'REPORT':
              const r = prompt(t('report.reason', language));
              if(r) {
                  dbService.createTicket(currentUser.id, msg.senderId, 'OTHER', r, { messageId: msg.id, messageContent: msg.content });
                  alert(t('profile.report_sent', language));
              }
              break;
      }
      setContextMenu(null);
  };

  const joinCall = async () => {
      if (isRoom) {
          dbService.joinVoiceCall(targetId, currentUser.id);
          setCallStatus('CONNECTED');
          callStartRef.current = Date.now();
      } else {
          // Direct Call Simulation
          setCallStatus('DIALING');
          setTimeout(() => setCallStatus('RINGING'), 1000);
          setTimeout(() => {
              setCallStatus('CONNECTED');
              callStartRef.current = Date.now();
              dbService.sendMessage({
                  senderId: currentUser.id,
                  receiverId: targetId,
                  isRoomMessage: false,
                  content: t('call.connected', language),
                  type: MessageType.SYSTEM
              });
          }, 3000);
      }
  }

  const leaveCall = () => {
      if (isRoom) dbService.leaveVoiceCall(targetId, currentUser.id);
      else {
          dbService.sendMessage({
              senderId: currentUser.id,
              receiverId: targetId,
              isRoomMessage: false,
              content: `Call ended. Duration: ${callDuration}`,
              type: MessageType.SYSTEM
          });
      }
      setCallStatus('IDLE');
      callStartRef.current = 0;
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setIsUploading(true);
      setAttachMenu(null);
      try {
          const url = await dbService.uploadFile(file, currentUser.id);
          let msgType = MessageType.FILE;
          if (file.type.startsWith('image/')) msgType = MessageType.IMAGE;
          else if (file.type.startsWith('audio/')) msgType = MessageType.AUDIO;
          else if (file.type.startsWith('video/')) msgType = MessageType.VIDEO;

          dbService.sendMessage({
              senderId: currentUser.id,
              receiverId: targetId,
              isRoomMessage: isRoom,
              content: url,
              type: msgType,
              fileName: file.name,
              fileSize: file.size
          });
      } catch (err: any) {
          alert("Upload failed: " + err.message);
      } finally {
          setIsUploading(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
      }
  }

  const handleCloudFileSelect = async (fileStub: UserFile) => {
      const fullFile = await dbService.getFile(currentUser.id, fileStub.id);
      if (!fullFile || !fullFile.data) {
          alert("Error retrieving file.");
          return;
      }
      let msgType = MessageType.FILE;
      if (fullFile.type.startsWith('image/')) msgType = MessageType.IMAGE;
      else if (fullFile.type.startsWith('audio/')) msgType = MessageType.AUDIO;
      else if (fullFile.type.startsWith('video/')) msgType = MessageType.VIDEO;

      dbService.sendMessage({
          senderId: currentUser.id,
          receiverId: targetId,
          isRoomMessage: isRoom,
          content: fullFile.data,
          type: msgType,
          fileName: fullFile.name,
          fileSize: fullFile.size
      });
      setCloudPickerOpen(false);
  }
  
  // ... (Room Management handlers - no changes needed) ...
  const handleOpenRoomSettings = () => {
      if (currentRoom) {
          setRoomSettingsForm({
              name: currentRoom.name,
              desc: currentRoom.description,
              isPublic: currentRoom.isPublic
          });
          setRoomSettingsTab('GENERAL');
          setShowRoomSettings(true);
      }
  }
  
  const saveRoomSettings = () => {
      if (currentRoom && roomSettingsForm.name.trim()) {
          dbService.updateRoom(currentRoom.id, {
              name: roomSettingsForm.name,
              description: roomSettingsForm.desc,
              isPublic: roomSettingsForm.isPublic
          });
          setShowRoomSettings(false);
          refreshData();
      }
  };
  
  const handleInvite = () => {
      if (!inviteUsername.trim() || !currentRoom) return;
      try {
          const targetUser = dbService.getUserByUsername(inviteUsername);
          if(targetUser) {
              dbService.sendNotification(targetUser.id, `Invite: ${currentRoom.name}`, `${currentUser.username} invited you to join.`, 'INVITE', currentRoom.id, currentUser.id);
              alert(t('room.invite_sent', language));
              setInviteUsername('');
          } else {
              alert("User not found.");
          }
      } catch(e) { alert("Error sending invite."); }
  }

  const handleParticipantAction = (action: 'KICK' | 'TRANSFER' | 'PROFILE') => {
      if(!participantMenu || !currentRoom) return;
      const targetId = participantMenu.userId;
      
      if (action === 'PROFILE') {
          setViewProfileId(targetId);
      } else if (action === 'KICK') {
          if(confirm(t('room.confirm_kick', language))) {
              dbService.kickUser(currentRoom.id, targetId, currentUser.id);
          }
      } else if (action === 'TRANSFER') {
          if(confirm(t('room.confirm_transfer', language))) {
              dbService.transferRoomOwnership(currentRoom.id, targetId, currentUser.id);
          }
      }
      setParticipantMenu(null);
  };

  const isMember = !isRoom || (currentRoom && currentRoom.participants.includes(currentUser.id));
  const canEdit = isRoom && currentRoom && (currentRoom.createdBy === currentUser.id || currentUser.isAdmin);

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
      title={`NetPager - ${title}`} 
      width={isRoom ? "650px" : "400px"} 
      height="450px" 
      onClose={onClose}
      onMinimize={onMinimize}
      onMaximize={onMaximize}
      isMaximized={isMaximized}
      theme={theme}
      isActive={isActive}
      onMouseDown={onMouseDown}
      style={style}
    >
      <div className="flex flex-col h-full bg-[#D4D0C8]" style={{ backgroundColor: theme.buttonBg }}>
        
        {/* Top Toolbar */}
        <div className="flex gap-1 border-b border-gray-500 pb-1 mb-1 items-center px-1">
            <WinButton theme={theme} className="text-xs px-2" onClick={(e) => { e.stopPropagation(); setOptionsMenu({ x: e.clientX, y: e.clientY }); }}>
                {t('common.options', language)}
            </WinButton>
            
            <div className="w-[1px] h-4 bg-gray-500 mx-1"></div>
            
            {canEdit && (
                <WinButton theme={theme} className="text-xs px-2 flex gap-1 items-center" onClick={handleOpenRoomSettings}>
                    <span>🛠️</span> {t('room.settings', language)}
                </WinButton>
            )}

            {callStatus === 'IDLE' ? (
                <WinButton theme={theme} className="text-xs flex items-center gap-1" onClick={joinCall} disabled={!isMember}>
                    📞 Call
                </WinButton>
            ) : (
                <WinButton theme={theme} className="text-xs flex items-center gap-1 text-red-800 font-bold" onClick={leaveCall}>
                    📞 End ({callDuration})
                </WinButton>
            )}
            
            {callStatus === 'CONNECTED' && <WinSoundWave active={true} />}

            <div className="flex-1"></div>
            
            {!isRoom && (
                <WinButton theme={theme} className="text-xs px-2 flex items-center gap-1" onClick={() => setViewProfileId(targetId)}>
                    👤 Profile
                </WinButton>
            )}

            {isRoom && (
                <WinButton theme={theme} className={`text-xs px-2 ${showUserList ? 'font-bold bg-gray-300 border-inset' : ''}`} onClick={() => setShowUserList(!showUserList)}>
                    👥 Users
                </WinButton>
            )}
        </div>

        {/* Room Header (Info Bar) */}
        {isRoom && currentRoom && (
            <div className="px-2 py-1 mb-1 bg-[#808080] text-white text-xs flex justify-between items-center border border-gray-400 border-b-white border-r-white">
                <div className="flex items-center gap-2 overflow-hidden">
                    <span className="bg-blue-900 px-1 border border-gray-500 font-mono">{currentRoom.isPublic ? 'PUB' : 'PRV'}</span>
                    <span className="font-bold truncate">{currentRoom.description || 'No topic set.'}</span>
                </div>
                <div className="flex gap-2">
                    <span className="text-[10px] cursor-pointer hover:underline" onClick={() => setViewProfileId(currentRoom.createdBy)}>
                        Owner: {dbService.getUserById(currentRoom.createdBy)?.username || '?'}
                    </span>
                </div>
            </div>
        )}

        {/* Main Content Area (Split View) */}
        <div className="flex-1 flex overflow-hidden px-1 pb-1 gap-1">
            
            {/* Left: Chat History */}
            <div className="flex-1 flex flex-col relative">
                <div 
                    ref={chatContainerRef}
                    className={`absolute inset-0 bg-white ${BORDER_INSET} overflow-y-auto p-2`} 
                    style={{ backgroundColor: theme.contentBg }}
                >
                    {loading ? (
                        <div className="h-full flex items-center justify-center text-gray-500">Connecting...</div>
                    ) : (
                        <>
                            {isRoom && !currentRoom ? (
                                <div className="bg-red-100 border border-red-600 p-2 text-center text-red-800 mb-2">
                                    <div className="font-bold">⚠ Room Not Found</div>
                                    <div className="text-xs">This room may have been deleted.</div>
                                </div>
                            ) : !isMember ? (
                                <div className="bg-red-100 border border-red-600 p-2 text-center text-red-800 mb-2">
                                    <div className="font-bold">⚠ Access Restricted</div>
                                    <div className="text-xs">You are not a participant of this room.</div>
                                </div>
                            ) : null}
                            
                            {messages.length === 0 && isMember && (
                                <div className="text-center text-gray-400 italic mt-4">{t('chat.empty_buffer', language)}</div>
                            )}

                            {messages.map(msg => (
                                <MessageItem 
                                    key={msg.id}
                                    msg={msg}
                                    allMessages={messages}
                                    currentUser={currentUser}
                                    onContextMenu={handleContextMenu}
                                    onViewProfile={(uid) => setViewProfileId(uid)}
                                    onReplyClick={scrollToMessage}
                                    onDownload={(url, name) => {
                                        const a = document.createElement('a'); a.href = url; a.download = name; a.click();
                                    }}
                                    language={language}
                                />
                            ))}
                            <div ref={messagesEndRef} />
                        </>
                    )}
                </div>
            </div>

            {/* Right: User List (Rooms Only) */}
            {isRoom && showUserList && (
                <div className={`w-36 bg-white ${BORDER_INSET} flex flex-col overflow-hidden`}>
                    <div className="bg-[#D4D0C8] text-[10px] text-center border-b border-gray-400 p-[2px] font-bold" style={{backgroundColor: theme.buttonBg}}>
                        {roomParticipants.length} Participants
                    </div>
                    <div className="flex-1 overflow-y-auto p-1" style={{ backgroundColor: theme.contentBg }}>
                        {roomParticipants.map(p => (
                            <div 
                                key={p.id} 
                                className="flex items-center gap-1 mb-[1px] cursor-pointer hover:bg-[#0A246A] hover:text-white px-1 py-[2px] group"
                                onDoubleClick={() => setViewProfileId(p.id)}
                                onContextMenu={(e) => { e.preventDefault(); setParticipantMenu({ x: e.clientX, y: e.clientY, userId: p.id }); }}
                            >
                                <div className={`w-2 h-2 rounded-full ${p.status === 'Online' ? 'bg-green-500' : 'bg-red-500'} border border-black`}></div>
                                <div className="flex flex-col overflow-hidden w-full">
                                    <span 
                                        className="text-xs truncate font-sans font-bold"
                                        style={{ color: p.nickColor || 'black' }}
                                    >
                                        {p.id === currentRoom?.createdBy && <span className="text-red-600 mr-1" title="Owner">@</span>}
                                        {p.prefix} {p.username} {p.suffix}
                                    </span>
                                    <span className={`text-[9px] ${getStatusColor(p.status)}`}>{p.status}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>

        {/* Input Area */}
        <div className="flex flex-col gap-1 px-1 pb-1">
            {/* Formatting & Typing */}
            <div className="flex justify-between items-center text-[10px] px-1 h-4">
                <div className="flex gap-1 text-gray-600">
                    {isTyping && <span>{t('chat.typing', language)}</span>}
                </div>
                <div className="flex gap-2">
                    <button className="font-bold hover:text-blue-800 px-1 border border-transparent hover:border-gray-500" onClick={() => { if(textAreaRef.current) textAreaRef.current.value += '<b></b>' }}>B</button>
                    <button className="italic hover:text-blue-800 px-1 border border-transparent hover:border-gray-500" onClick={() => { if(textAreaRef.current) textAreaRef.current.value += '<i></i>' }}>I</button>
                    <button className="underline hover:text-blue-800 px-1 border border-transparent hover:border-gray-500" onClick={() => { if(textAreaRef.current) textAreaRef.current.value += '<u></u>' }}>U</button>
                </div>
            </div>

            {replyTo && (
                <div className="bg-blue-100 border-l-4 border-[#0A246A] p-1 text-xs flex justify-between items-center mb-1">
                    <span className="truncate">Replying to <span className="font-bold">{dbService.getUserById(replyTo.senderId)?.username}</span>: {replyTo.content.substring(0, 30)}...</span>
                    <button onClick={() => setReplyTo(null)} className="text-red-600 font-bold px-1 hover:bg-red-200">x</button>
                </div>
            )}

            <div className="flex gap-1">
                <WinButton theme={theme} className="px-1" onClick={(e) => { e.stopPropagation(); setAttachMenu({ x: e.clientX, y: e.clientY }); }} disabled={!isMember}>
                    📎
                </WinButton>
                <WinTextArea 
                    ref={textAreaRef}
                    theme={theme}
                    className="flex-1 h-12"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={handleKeyPress}
                    disabled={!isMember || loading}
                />
                <WinButton theme={theme} className="h-12 w-14 font-bold" onClick={handleSend} disabled={!isMember || loading || isUploading}>
                    {editingId ? 'Save' : 'Send'}
                </WinButton>
            </div>
        </div>

      </div>
    </WinWindow>

    {/* --- Auxiliary Modals (Cloud Picker, Context Menus) are the same as before --- */}
    {viewProfileId && (
        <ProfileViewer 
            currentUser={currentUser}
            targetId={viewProfileId}
            onClose={() => setViewProfileId(null)}
            theme={theme}
            language={language}
            isActive={true}
            onMouseDown={() => {}}
            style={{ zIndex: 9999, position: 'absolute', top: 50, left: 50 }}
        />
    )}

    {contextMenu && (
        <WinMenu 
            position={{x: contextMenu.x, y: contextMenu.y}}
            onClose={() => setContextMenu(null)}
            items={[
                { label: t('chat.reply', language), onClick: () => handleContextAction('REPLY'), icon: '↩️' },
                { label: t('chat.edit', language), onClick: () => handleContextAction('EDIT'), icon: '✏️' },
                { label: t('chat.delete', language), onClick: () => handleContextAction('DELETE'), icon: '🗑️' },
                { label: t('chat.report', language), onClick: () => handleContextAction('REPORT'), icon: '⚠️', separator: true },
                { label: 'Save to Cloud', onClick: () => handleContextAction('SAVE'), icon: '💾' },
            ]}
        />
    )}

    {participantMenu && (
        <WinMenu 
            position={{x: participantMenu.x, y: participantMenu.y}}
            onClose={() => setParticipantMenu(null)}
            items={[
                { label: 'View Profile', onClick: () => handleParticipantAction('PROFILE'), icon: '👤' },
                { label: 'Kick User', onClick: () => handleParticipantAction('KICK'), disabled: !canEdit || participantMenu.userId === currentUser.id, icon: '👢', separator: true },
                { label: 'Transfer Ownership', onClick: () => handleParticipantAction('TRANSFER'), disabled: !canEdit || participantMenu.userId === currentUser.id, icon: '👑' },
            ]}
        />
    )}

    {attachMenu && (
        <WinMenu 
            position={{x: attachMenu.x, y: attachMenu.y}}
            onClose={() => setAttachMenu(null)}
            items={[
                { label: "Local File...", onClick: () => fileInputRef.current?.click() },
                { label: "NetDrive File...", onClick: () => setCloudPickerOpen(true) },
            ]}
            width="120px"
        />
    )}

    <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />

    {cloudPickerOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50">
            <WinWindow title="NetDrive" width="300px" height="400px" theme={theme} onClose={() => setCloudPickerOpen(false)}>
                <div className="flex flex-col h-full p-2" style={{backgroundColor: theme.buttonBg}}>
                     <div className={`flex-1 overflow-y-auto bg-white ${BORDER_INSET}`}>
                         {currentUser.storedFiles?.map(f => (
                             <div 
                                key={f.id} 
                                className="flex items-center gap-2 p-1 hover:bg-[#0A246A] hover:text-white cursor-pointer border-b border-dotted border-gray-300"
                                onClick={() => handleCloudFileSelect(f)}
                             >
                                 <span>{f.type.includes('image') ? '🖼' : (f.type.includes('audio') ? '🔊' : (f.type.includes('video') ? '🎥' : '📄'))}</span>
                                 <span className="truncate text-xs">{f.name}</span>
                             </div>
                         ))}
                     </div>
                     <div className="flex justify-end mt-2">
                         <WinButton theme={theme} onClick={() => setCloudPickerOpen(false)}>Cancel</WinButton>
                     </div>
                </div>
            </WinWindow>
        </div>
    )}

    {optionsMenu && (
        <WinMenu 
            position={{x: optionsMenu.x, y: optionsMenu.y}}
            onClose={() => setOptionsMenu(null)}
            items={[
                { label: t('chat.clear_chat', language), onClick: () => dbService.clearChat(currentUser.id, targetId, isRoom, false) },
                { label: 'Room Settings', onClick: handleOpenRoomSettings, disabled: !canEdit, separator: true },
                { label: isRoom ? t('chat.leave_room', language) : t('common.close', language), onClick: () => isRoom ? dbService.leaveRoom(targetId, currentUser.id) : onClose() }
            ]}
        />
    )}

    {showRoomSettings && currentRoom && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50">
            <WinWindow title={t('room.settings', language)} width="350px" height="400px" theme={theme} onClose={() => setShowRoomSettings(false)}>
                <div className="p-3 flex flex-col gap-2 h-full">
                    {/* Tabs */}
                    <div className="flex gap-[2px] border-b border-white -mb-[2px] relative z-10 px-1 select-none">
                        <div 
                            className={`px-3 py-1 border-t-2 border-l-2 border-r-2 rounded-t-sm pb-1 -mb-1 relative top-[2px] cursor-pointer text-xs font-sans
                            ${roomSettingsTab === 'GENERAL' ? 'border-white border-r-black border-b-[#D4D0C8] z-20' : 'border-white border-b-white text-gray-600'}`}
                            style={{ backgroundColor: theme.buttonBg }}
                            onClick={() => setRoomSettingsTab('GENERAL')}
                        >
                            General
                        </div>
                        <div 
                            className={`px-3 py-1 border-t-2 border-l-2 border-r-2 rounded-t-sm pb-1 -mb-1 relative top-[2px] cursor-pointer text-xs font-sans
                            ${roomSettingsTab === 'PARTICIPANTS' ? 'border-white border-r-black border-b-[#D4D0C8] z-20' : 'border-white border-b-white text-gray-600'}`}
                            style={{ backgroundColor: theme.buttonBg }}
                            onClick={() => setRoomSettingsTab('PARTICIPANTS')}
                        >
                            Participants
                        </div>
                    </div>

                    {/* Tab Content */}
                    <div 
                        className={`border-2 border-t-white border-l-white border-r-[#808080] border-b-[#808080] p-3 flex-1 overflow-y-auto shadow-[1px_1px_0px_0px_black] flex flex-col`}
                        style={{ backgroundColor: theme.buttonBg }}
                    >
                        {roomSettingsTab === 'GENERAL' && (
                            <div className="flex flex-col gap-3">
                                <fieldset className="border border-gray-400 p-2 relative mt-1">
                                    <legend className="text-xs px-1 absolute -top-2 left-2 bg-[#D4D0C8]" style={{backgroundColor: theme.buttonBg}}>Info</legend>
                                    <div className="flex flex-col gap-2 mt-1">
                                        <div className="flex flex-col gap-1">
                                            <label className="text-xs font-bold">{t('room.name', language)}</label>
                                            <WinInput theme={theme} value={roomSettingsForm.name} onChange={(e) => setRoomSettingsForm({...roomSettingsForm, name: e.target.value})} />
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            <label className="text-xs font-bold">{t('room.desc', language)}</label>
                                            <WinInput theme={theme} value={roomSettingsForm.desc} onChange={(e) => setRoomSettingsForm({...roomSettingsForm, desc: e.target.value})} />
                                        </div>
                                    </div>
                                </fieldset>

                                <fieldset className="border border-gray-400 p-2 relative mt-2">
                                    <legend className="text-xs px-1 absolute -top-2 left-2 bg-[#D4D0C8]" style={{backgroundColor: theme.buttonBg}}>Access</legend>
                                    <div className="flex flex-col gap-2 mt-1">
                                        <label className="flex items-center gap-2 cursor-pointer bg-white border border-gray-500 p-1">
                                            <input 
                                                type="checkbox" 
                                                checked={!roomSettingsForm.isPublic} 
                                                onChange={(e) => setRoomSettingsForm({...roomSettingsForm, isPublic: !e.target.checked})} 
                                            />
                                            <span className="text-xs font-bold">{t('room.private', language)}</span>
                                        </label>
                                        <p className="text-[10px] text-gray-600">Private rooms require an invitation to join.</p>
                                    </div>
                                </fieldset>
                                
                                <div className="mt-auto pt-2 border-t border-gray-400 flex justify-between items-center">
                                    <button className="text-red-700 text-xs underline font-bold" onClick={() => { if(confirm("Confirm deletion?")) { dbService.deleteRoom(currentRoom.id); onClose(); }}}>
                                        {t('room.delete', language)}
                                    </button>
                                </div>
                            </div>
                        )}

                        {roomSettingsTab === 'PARTICIPANTS' && (
                            <div className="flex flex-col h-full gap-2">
                                <div className={`flex-1 bg-white ${BORDER_INSET} overflow-y-auto p-1`}>
                                    {roomParticipants.map(p => (
                                        <div key={p.id} className="flex justify-between items-center p-1 border-b border-dotted border-gray-300 hover:bg-gray-100">
                                            <div className="flex items-center gap-2">
                                                <AvatarIcon url={p.avatar} status={p.status} size="w-6 h-6"/>
                                                <div className="flex flex-col">
                                                    <span 
                                                        className="text-xs font-bold"
                                                        style={{ color: p.nickColor || 'black' }}
                                                    >
                                                        {p.prefix} {p.username} {p.suffix}
                                                    </span>
                                                    <span className="text-[9px] text-gray-500">{p.id === currentRoom.createdBy ? 'Owner' : (p.role === 'admin' ? 'SysOp' : 'User')}</span>
                                                </div>
                                            </div>
                                            <div className="flex gap-1">
                                                <button title="View Profile" onClick={() => setViewProfileId(p.id)}>👤</button>
                                                {canEdit && p.id !== currentUser.id && (
                                                    <button title="Kick" onClick={() => { if(confirm("Kick?")) dbService.kickUser(currentRoom.id, p.id, currentUser.id) }}>👢</button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                
                                <div className="border-t border-gray-400 pt-2 flex flex-col gap-1">
                                    <label className="text-xs font-bold">{t('room.invite', language)}</label>
                                    <div className="flex gap-1">
                                        <WinInput theme={theme} className="flex-1" value={inviteUsername} onChange={(e) => setInviteUsername(e.target.value)} placeholder="Username" />
                                        <WinButton theme={theme} className="text-xs" onClick={handleInvite}>Send</WinButton>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex justify-end gap-2 mt-1">
                        <WinButton theme={theme} onClick={() => setShowRoomSettings(false)}>{t('common.cancel', language)}</WinButton>
                        <WinButton theme={theme} className="font-bold" onClick={saveRoomSettings}>{t('common.save', language)}</WinButton>
                    </div>
                </div>
            </WinWindow>
        </div>
    )}

    </>
  );
};

export default ChatWindow;