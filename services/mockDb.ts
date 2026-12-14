import { User, Message, UserStatus, Room, UserRole, SystemLog, ServerConfig, Ticket, AppNotification, MessageType, TicketCategory, UserFile, SystemStats } from '../types';
import { io, Socket } from 'socket.io-client';

const protocol = window.location.protocol;
const hostname = window.location.hostname;
const port = '3001';
const socketUrl = `${protocol}//${hostname}:${port}`;

const socket: Socket = io(socketUrl, {
  transports: ['websocket'],
  autoConnect: true,
  reconnection: true,
} as any);

class MockDB {
  private socket: Socket;
  private listeners: (() => void)[] = [];
  private forceActionListeners: ((action: any) => void)[] = [];
  private statsListeners: ((stats: SystemStats) => void)[] = [];
  private currentUserId: string | null = null;
  
  private state = {
    users: [] as User[],
    messages: [] as Message[],
    rooms: [] as Room[],
    notifications: [] as AppNotification[],
    tickets: [] as Ticket[],
    logs: [] as SystemLog[],
    config: { maintenanceMode: false, motd: '', registrationOpen: true } as ServerConfig
  };

  constructor() {
    this.socket = socket;
    
    this.socket.on('connect', () => {
        console.log("Connected to NetPager Server at", socketUrl);
    });

    this.socket.on('connect_error', (err) => {
        console.error("Socket Connection Error:", err.message);
    });

    // Initial Full Sync
    this.socket.on('SYNC_DATA', (serverData) => {
        this.state = serverData;
        this.notifyListeners();
    });

    // Granular Updates
    this.socket.on('USER_UPDATED', (user: User) => {
        const idx = this.state.users.findIndex(u => u.id === user.id);
        if (idx !== -1) {
            this.state.users[idx] = user;
        } else {
            this.state.users.push(user);
        }
        this.notifyListeners();
    });

    this.socket.on('USER_DELETED', (userId: string) => {
        this.state.users = this.state.users.filter(u => u.id !== userId);
        this.notifyListeners();
    });

    this.socket.on('ROOM_ADDED', (room: Room) => {
        // Prevent duplicate addition if local callback already added it
        const exists = this.state.rooms.find(r => r.id === room.id);
        if (!exists) {
            this.state.rooms.push(room);
            this.notifyListeners();
        }
    });

    this.socket.on('ROOM_UPDATED', (room: Room) => {
        const idx = this.state.rooms.findIndex(r => r.id === room.id);
        if (idx !== -1) this.state.rooms[idx] = room;
        this.notifyListeners();
    });

    this.socket.on('ROOM_DELETED', (roomId: string) => {
        this.state.rooms = this.state.rooms.filter(r => r.id !== roomId);
        this.notifyListeners();
    });

    this.socket.on('ADD_MESSAGE', (msg: Message) => {
        this.state.messages.push(msg);
        this.notifyListeners();

        if (!this.currentUserId) return;
        if (msg.senderId === this.currentUserId) return;
        if (!msg.isRoomMessage && msg.receiverId === this.currentUserId) {
             const sender = this.getUserById(msg.senderId);
             this.triggerBrowserNotification(`New Message from ${sender?.username || 'Unknown'}`, msg.content.substring(0, 50));
        }
    });

    this.socket.on('MESSAGE_UPDATED', (msg: Message) => {
        const idx = this.state.messages.findIndex(m => m.id === msg.id);
        if (idx !== -1) this.state.messages[idx] = msg;
        this.notifyListeners();
    });

    this.socket.on('CHAT_CLEARED', ({ targetId, isRoom, isGlobal, userId }) => {
        if (isGlobal) {
            if (isRoom) {
                this.state.messages = this.state.messages.filter(m => !(m.isRoomMessage && m.receiverId === targetId));
            }
        } else if (this.currentUserId === userId || !userId) {
             // Local clear logic update
             this.state.messages.forEach(m => {
                 const matchRoom = isRoom && m.isRoomMessage && m.receiverId === targetId;
                 const matchDirect = !isRoom && !m.isRoomMessage && ((m.senderId === this.currentUserId && m.receiverId === targetId) || (m.senderId === targetId && m.receiverId === this.currentUserId));
                 
                 if (matchRoom || matchDirect) {
                     if (!m.hiddenFor) m.hiddenFor = [];
                     if (this.currentUserId && !m.hiddenFor.includes(this.currentUserId)) m.hiddenFor.push(this.currentUserId);
                 }
            });
        }
        this.notifyListeners();
    });

    this.socket.on('NOTIFICATION_ADDED', (notif: AppNotification) => {
        this.state.notifications.push(notif);
        if (this.currentUserId && notif.userId === this.currentUserId) {
             this.triggerBrowserNotification(notif.title, notif.content);
        }
        this.notifyListeners();
    });

    this.socket.on('NOTIFICATION_DELETED', (id: string) => {
        this.state.notifications = this.state.notifications.filter(n => n.id !== id);
        this.notifyListeners();
    });

    this.socket.on('TICKET_ADDED', (ticket: Ticket) => {
        this.state.tickets.push(ticket);
        this.notifyListeners();
    });

    this.socket.on('TICKET_UPDATED', (ticket: Ticket) => {
        const idx = this.state.tickets.findIndex(t => t.id === ticket.id);
        if (idx !== -1) this.state.tickets[idx] = ticket;
        this.notifyListeners();
    });
    
    this.socket.on('LOG_ADDED', (log: SystemLog) => {
        this.state.logs.push(log);
        if (this.state.logs.length > 500) this.state.logs.shift();
        this.notifyListeners();
    });

    this.socket.on('CONFIG_UPDATED', (config: ServerConfig) => {
        this.state.config = config;
        this.notifyListeners();
    });

    this.socket.on('ACTION_FAILED', (data: any) => {
        alert(`[ERROR: ${data.reason}]\n\n${data.message}`);
    });

    this.socket.on('SYSTEM_ALERT', (msg: any) => {
        alert(`[SYSTEM BROADCAST]\n\n${msg}`);
        this.triggerBrowserNotification('System Broadcast', msg);
    });
    
    this.socket.on('FORCE_ACTION', (action: any) => {
        this.forceActionListeners.forEach(cb => cb(action));
        if (this.currentUserId && action.targetId === this.currentUserId) {
             const title = action.type === 'BAN' ? 'Account Banned' : (action.type === 'MUTE' ? 'Account Muted' : 'Account Action');
             this.triggerBrowserNotification(title, 'An administrator has taken action against your account.');
        }
    });

    this.socket.on('ADMIN_STATS_RESPONSE', (stats: SystemStats) => {
        this.statsListeners.forEach(cb => cb(stats));
    });
  }

  public setCurrentUser(id: string | null) {
      this.currentUserId = id;
  }

  public requestNotificationPermission() {
      if ('Notification' in window && Notification.permission !== 'granted' && Notification.permission !== 'denied') {
          Notification.requestPermission();
      }
  }

  private triggerBrowserNotification(title: string, body: string) {
      if ('Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification(title, { body, icon: 'https://win98icons.alexmeub.com/icons/png/msg_information-0.png' });
          } catch(e) {
              console.error("Notification failed", e);
          }
      }
  }

  public onChange(callback: () => void) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }
  
  public onForceAction(callback: (action: any) => void) {
      this.forceActionListeners.push(callback);
      return () => {
          this.forceActionListeners = this.forceActionListeners.filter(l => l !== callback);
      }
  }

  public onStatsUpdate(callback: (stats: SystemStats) => void) {
      this.statsListeners.push(callback);
      return () => {
          this.statsListeners = this.statsListeners.filter(l => l !== callback);
      }
  }
  
  public requestStats(adminId: string) {
      this.socket.emit('ADMIN_STATS_REQUEST', { adminId });
  }

  private notifyListeners() {
    this.listeners.forEach(cb => cb());
  }

  // Updated Login to verify ban
  async login(username: string, password: string): Promise<User> {
    return new Promise((resolve, reject) => {
        this.socket.emit('LOGIN', { username, password }, (response: any) => {
            if (response.success) {
                this.setCurrentUser(response.user.id);
                // Ensure default hardware stats if missing
                if (!response.user.hardware) {
                    response.user.hardware = { cpu: 'Pentium II', ram: '64 MB', hdd: '4 GB', gpu: 'S3 Virge', osInfo: 'NetPager 98' };
                }
                resolve(response.user);
            }
            else reject(response);
        });
    });
  }

  // Restore Session Logic
  async verifySession(userId: string): Promise<User> {
      return new Promise((resolve, reject) => {
          this.socket.emit('VERIFY_SESSION', { userId }, (response: any) => {
              if (response.success) {
                  this.setCurrentUser(response.user.id);
                  // Ensure default hardware stats if missing
                  if (!response.user.hardware) {
                      response.user.hardware = { cpu: 'Pentium II', ram: '64 MB', hdd: '4 GB', gpu: 'S3 Virge', osInfo: 'NetPager 98' };
                  }
                  resolve(response.user);
              } else {
                  reject(response);
              }
          })
      });
  }

  async changePassword(userId: string, oldPassword: string, newPassword: string): Promise<void> {
    return new Promise((resolve, reject) => {
        this.socket.emit('CHANGE_PASSWORD', { userId, oldPassword, newPassword }, (response: any) => {
            if (response.success) resolve();
            else reject(response.error);
        });
    });
  }
  
  async resetPasswordRequest(email: string): Promise<string> {
      return new Promise((resolve, reject) => {
          this.socket.emit('REQ_PASSWORD_RESET', { email }, (response: any) => {
              if (response.success) resolve(response.message + (response.debugCode ? `\n\n[DEBUG: CODE IS ${response.debugCode}]` : ''));
              else reject(response.error);
          });
      });
  }

  async confirmPasswordReset(email: string, code: string, newPassword: string): Promise<void> {
      return new Promise((resolve, reject) => {
          this.socket.emit('CONFIRM_PASSWORD_RESET', { email, code, newPassword }, (response: any) => {
              if (response.success) resolve();
              else reject(response.error);
          });
      });
  }

  async register(username: string, password: string, email: string): Promise<User> {
    return new Promise((resolve, reject) => {
        this.socket.emit('REGISTER', { username, password, email }, (response: any) => {
            if (response.success) resolve(response.user);
            else reject(response);
        });
    });
  }

  getUserById(id: string) { return this.state.users.find(u => u.id === id); }
  getUserByUsername(username: string) { return this.state.users.find(u => u.username === username); }
  getUsers() { return this.state.users; }
  getRooms() { return this.state.rooms; }
  getRoomById(id: string) { return this.state.rooms.find(r => r.id === id); }
  getNotifications(userId: string) { return this.state.notifications.filter(n => n.userId === userId); }
  getMessages(userId: string, targetId: string, isRoom: boolean) {
      if (isRoom) {
          return this.state.messages.filter(m => m.isRoomMessage && m.receiverId === targetId && !m.hiddenFor?.includes(userId));
      } else {
          return this.state.messages.filter(m => 
            !m.isRoomMessage && 
            ((m.senderId === userId && m.receiverId === targetId) || (m.senderId === targetId && m.receiverId === userId)) &&
            !m.hiddenFor?.includes(userId)
          );
      }
  }
  getLogs() { return this.state.logs; }
  getTickets() { return this.state.tickets; }
  getConfig() { return this.state.config; }

  saveUser(user: User) { this.socket.emit('UPDATE_USER', user); }
  
  async send2FACode(email: string) { 
      // Generate random 4 digit code
      return Math.floor(1000 + Math.random() * 9000).toString(); 
  } 

  sendMessage(msg: Partial<Message>) { this.socket.emit('SEND_MESSAGE', msg); }
  updateMessage(id: string, content: string) { this.socket.emit('UPDATE_MESSAGE', { id, content }); }
  deleteMessage(id: string) { this.socket.emit('DELETE_MESSAGE', id); }
  markAsRead(userId: string, targetId: string, isRoom: boolean) {}
  clearChat(userId: string, targetId: string, isRoom: boolean, isGlobal: boolean) { this.socket.emit('CLEAR_CHAT', { userId, targetId, isRoom, isGlobal }); }

  async createRoom(name: string, description: string, createdBy: string, isPublic: boolean): Promise<Room> {
      const roomPayload = { name, description, createdBy, isPublic };
      return new Promise((resolve) => {
          this.socket.emit('CREATE_ROOM', roomPayload, (createdRoom: Room) => {
              // CRITICAL FIX: Immediately add to local state to prevent race conditions in UI
              // This ensures getRoomById returns the room immediately after await createRoom()
              if (!this.state.rooms.find(r => r.id === createdRoom.id)) {
                  this.state.rooms.push(createdRoom);
                  this.notifyListeners();
              }
              resolve(createdRoom);
          });
      });
  }
  updateRoom(roomId: string, updates: any) { this.socket.emit('UPDATE_ROOM', { roomId, updates }); }
  deleteRoom(roomId: string) { this.socket.emit('DELETE_ROOM', roomId); }
  
  // Optimistically update local state to avoid race condition where ChatWindow closes
  optimisticJoinRoom(roomId: string, userId: string) {
      const room = this.state.rooms.find(r => r.id === roomId);
      if (room && !room.participants.includes(userId)) {
          room.participants.push(userId);
          this.notifyListeners();
      }
  }

  joinRoom(roomId: string, userId: string, inviterId?: string) { 
      // Call optimistic update immediately
      this.optimisticJoinRoom(roomId, userId);
      this.socket.emit('JOIN_ROOM', { roomId, userId, inviterId }); 
  }
  
  leaveRoom(roomId: string, userId: string) { this.socket.emit('LEAVE_ROOM', { roomId, userId }); }
  kickUser(roomId: string, targetId: string, adminId: string) { this.socket.emit('KICK_USER', { roomId, targetId, adminId }); }
  transferRoomOwnership(roomId: string, newOwnerId: string, adminId: string) { this.socket.emit('TRANSFER_OWNER', { roomId, newOwnerId, adminId }); }

  sendNotification(userId: string, title: string, content: string, type: string, roomId?: string, senderId?: string) {
      this.socket.emit('ADD_NOTIFICATION', { userId, title, content, type, roomId, senderId });
  }
  deleteNotification(id: string) { this.socket.emit('DELETE_NOTIFICATION', id); }
  clearNotifications(userId: string) { 
      this.state.notifications.filter(n => n.userId === userId).forEach(n => this.socket.emit('DELETE_NOTIFICATION', n.id)); 
  }

  createTicket(reporterId: string, targetId: string, category: TicketCategory, reason: string, context?: any) {
      this.socket.emit('ADD_TICKET', { reporterId, targetId, category, reason, ...context });
  }
  
  resolveTicket(id: string, status: string) { 
      this.socket.emit('RESOLVE_TICKET', { id, status });
  }

  addFriend(userId: string, username: string) {
      const target = this.getUserByUsername(username);
      if (!target) throw new Error("User not found");
      this.sendNotification(target.id, "Friend Request", `${this.getUserById(userId)?.username} wants to add you.`, 'FRIEND_REQ', undefined, userId);
  }
  acceptFriend(userId: string, friendId: string) {
      this.socket.emit('ACCEPT_FRIEND', { userId, friendId });
  }
  removeFriend(userId: string, friendId: string) {
      const user = this.getUserById(userId);
      if (user && user.friends) {
          user.friends = user.friends.filter(f => f !== friendId);
          this.saveUser(user);
      }
  }
  toggleFavorite(userId: string, targetId: string) {
      const user = this.getUserById(userId);
      if (user) {
          if (user.favorites?.includes(targetId)) {
              user.favorites = user.favorites.filter(f => f !== targetId);
          } else {
              user.favorites = [...(user.favorites || []), targetId];
          }
          this.saveUser(user);
      }
  }

  joinVoiceCall(roomId: string, userId: string) { this.socket.emit('JOIN_CALL', { roomId, userId }); }
  leaveVoiceCall(roomId: string, userId: string) { this.socket.emit('LEAVE_CALL', { roomId, userId }); }

  updateConfig(userId: string, config: ServerConfig) { this.socket.emit('ADMIN_ACTION', { type: 'CONFIG', payload: config, adminId: userId }); }
  sendBroadcast(userId: string, message: string) { this.socket.emit('ADMIN_ACTION', { type: 'BROADCAST', payload: message, adminId: userId }); }
  punishUser(adminId: string, userId: string, action: 'BAN' | 'MUTE', duration: number, reason?: string) { 
      this.socket.emit('ADMIN_ACTION', { type: 'PUNISH', payload: { userId, action, duration, reason }, adminId }); 
  }
  liftSanction(adminId: string, userId: string, type: 'BAN' | 'MUTE') {
      this.socket.emit('ADMIN_ACTION', { adminId, type: 'LIFT_SANCTION', payload: { userId, type } });
  }
  deleteUser(adminId: string, userId: string) { this.socket.emit('ADMIN_ACTION', { type: 'DELETE_USER', payload: userId, adminId }); }
  resetUserPassword(adminId: string, userId: string, newPassword: string) {
      this.socket.emit('ADMIN_ACTION', { type: 'RESET_PASSWORD', payload: { userId, newPassword }, adminId });
  }
  changeUserRole(adminId: string, userId: string, role: string) { this.socket.emit('ADMIN_ACTION', { type: 'ROLE_CHANGE', payload: { userId, role }, adminId }); }

  async uploadFile(file: File, userId: string): Promise<string> {
      return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
      });
  }

  createFolder(userId: string, name: string, parentId: string | null) {
      this.socket.emit('CREATE_FOLDER', { userId, name, parentId });
  }

  async saveDocument(userId: string, name: string, data: string, type: string, parentId?: string | null) {
      // Encode text content to Base64 Data URI if it isn't one already
      let finalData = data;
      if (type.startsWith('text/') && !data.startsWith('data:')) {
          // Convert plain text to base64
          const base64 = btoa(data);
          finalData = `data:${type};base64,${base64}`;
      }

      const size = finalData.length; // Approximate size
      this.socket.emit('UPLOAD_FILE', { 
          userId, 
          fileData: { name, type, size, data: finalData },
          parentId: parentId || null
      });
  }

  async uploadDocument(userId: string, file: File, parentId: string | null) {
      const dataUrl = await this.uploadFile(file, userId);
      this.socket.emit('UPLOAD_FILE', { 
          userId, 
          fileData: { name: file.name, type: file.type, size: file.size, data: dataUrl },
          parentId
      });
  }

  async deleteDocument(userId: string, fileId: string | string[]) {
      this.socket.emit('DELETE_FILE', { userId, fileId });
  }

  renameDocument(userId: string, fileId: string, newName: string) {
      this.socket.emit('RENAME_FILE', { userId, fileId, newName });
  }

  moveDocument(userId: string, fileIds: string[], newParentId: string | null) {
      this.socket.emit('MOVE_FILE', { userId, fileIds, newParentId });
  }

  async getFile(userId: string, fileId: string): Promise<UserFile | null> {
      return new Promise((resolve) => {
          this.socket.emit('GET_FILE', { userId, fileId }, (file: UserFile | null) => {
              resolve(file);
          });
      });
  }
}

export const dbService = new MockDB();
