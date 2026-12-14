import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Setup basic Express + Socket.io server
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, 'database.json');

const app = express();
app.use(cors());

// Serve static files (ICONS) from the public directory
app.use(express.static(path.join(__dirname, 'public')));

const httpServer = createServer(app);
const io = new Server(httpServer, {
  // Increase buffer size to allow ~20MB files
  maxHttpBufferSize: 30 * 1024 * 1024, 
  cors: {
    origin: "*", 
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Initial Data Structure
const INITIAL_DB = {
  users: [
    {
      id: 'sysop-001',
      username: 'MonAmourKa',
      passwordHash: 'Base6410',
      email: 'vladfnaf654@gmail.com',
      status: 'Online',
      role: 'admin',
      isAdmin: true,
      aboutMe: 'Root Administrator.',
      joinDate: new Date().toISOString(),
      twoFactorEnabled: true,
      isBanned: false,
      banExpires: 0,
      banReason: '',
      muteExpires: 0,
      nickColor: '#FF0000', // RED for Admin visibility
      prefix: '[ADMIN]',
      suffix: '(Root)',
      avatar: '',
      friends: [],
      favorites: [],
      storedFiles: [], // Initialize Cloud Storage
      storageUsed: 0,
      preferences: {}
    },
    {
      id: 'bot-001',
      username: 'NetBot',
      passwordHash: 'bot',
      email: 'bot@netpager.com',
      status: 'Online',
      role: 'moderator',
      isAdmin: false,
      aboutMe: 'System Bot.',
      joinDate: new Date().toISOString(),
      twoFactorEnabled: false,
      isBanned: false,
      banExpires: 0,
      banReason: '',
      muteExpires: 0,
      nickColor: '#000080',
      prefix: '<BOT>',
      suffix: '',
      avatar: '',
      friends: [],
      favorites: [],
      storedFiles: [],
      storageUsed: 0,
      preferences: {}
    }
  ],
  rooms: [
    {
      id: 'room-global',
      name: 'Global Chat',
      description: 'The main lobby',
      createdBy: 'sysop-001',
      isPublic: true,
      participants: ['sysop-001', 'bot-001'],
      activeCallParticipants: []
    }
  ],
  messages: [],
  notifications: [],
  tickets: [],
  logs: [],
  config: {
    maintenanceMode: false,
    motd: 'Welcome to NetPager 98 (Network Edition).',
    registrationOpen: true
  },
  resetCodes: {} // Temporary storage for reset codes: { email: { code, expires } }
};

// Load or Initialize DB
let db = INITIAL_DB;
if (fs.existsSync(DATA_FILE)) {
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    db = { ...INITIAL_DB, ...JSON.parse(data) }; // Merge to ensure structure
    db.users.forEach(u => {
        if (!u.storedFiles) u.storedFiles = [];
        if (!u.storageUsed) u.storageUsed = 0;
        if (!u.friends) u.friends = [];
        if (u.isBanned === undefined) u.isBanned = false;
        if (u.banExpires === undefined) u.banExpires = 0;
    });
    console.log('Database loaded from file.');
  } catch (e) {
    console.error('Failed to load DB, starting fresh.');
  }
}

let isDirty = false;

const saveDb = () => {
  try {
    // Don't save resetCodes to disk
    const { resetCodes, ...dataToSave } = db;
    fs.writeFileSync(DATA_FILE, JSON.stringify(dataToSave, null, 2));
  } catch (err) {
    console.error('Error saving DB:', err.message);
  }
};

setInterval(() => {
    if (isDirty) {
        saveDb();
        isDirty = false;
    }
}, 2000);

const addLog = (level, action, details) => {
    const logEntry = {
        id: Math.random().toString(36).substr(2, 9),
        timestamp: Date.now(),
        level,
        action,
        details
    };
    db.logs.push(logEntry);
    if (db.logs.length > 500) db.logs.shift();
    io.emit('LOG_ADDED', logEntry);
    return logEntry;
}

const addNotification = (userId, title, content, type = 'SYSTEM', senderId = undefined) => {
    const notif = {
        id: Math.random().toString(36).substr(2, 9),
        userId,
        senderId,
        type,
        title,
        content,
        timestamp: Date.now(),
        read: false
    };
    db.notifications.push(notif);
    isDirty = true;
    io.emit('NOTIFICATION_ADDED', notif);
    return notif;
};

// Helper to add system message to a room
const addSystemMessage = (roomId, content) => {
    const sysMsg = {
      id: Math.random().toString(36).substr(2, 9),
      senderId: 'system',
      receiverId: roomId,
      isRoomMessage: true,
      content,
      type: 'system',
      timestamp: Date.now(),
      read: false
    };
    db.messages.push(sysMsg);
    io.emit('ADD_MESSAGE', sysMsg);
    isDirty = true;
}

// Helper: Calculate folder size recursively
const calculateFolderSize = (files, folderId) => {
    let size = 0;
    files.forEach(f => {
        if (f.parentId === folderId) {
            if (f.type === 'folder') {
                size += calculateFolderSize(files, f.id);
            } else {
                size += (f.size || 0);
            }
        }
    });
    return size;
};

// Create a safe version of DB for broadcast
const getSafeDb = () => {
    const safeUsers = db.users.map(u => {
        // Calculate folder sizes dynamically for display
        const enrichedFiles = u.storedFiles ? u.storedFiles.map(f => {
            if (f.type === 'folder') {
                return { ...f, size: calculateFolderSize(u.storedFiles, f.id), data: null };
            }
            return { ...f, data: null };
        }) : [];

        return {
            ...u,
            storedFiles: enrichedFiles
        };
    });
    return { ...db, users: safeUsers, resetCodes: undefined };
}

// Helpers for granular updates
const emitUserUpdate = (user) => {
    const enrichedFiles = user.storedFiles ? user.storedFiles.map(f => {
        if (f.type === 'folder') {
            return { ...f, size: calculateFolderSize(user.storedFiles, f.id), data: null };
        }
        return { ...f, data: null };
    }) : [];

    const safeUser = { ...user, storedFiles: enrichedFiles };
    io.emit('USER_UPDATED', safeUser);
    isDirty = true;
};

// Track active connections
const connectedUsers = new Map(); // socketId -> userId

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  // Only send full DB to the connecting client
  socket.emit('SYNC_DATA', getSafeDb());

  socket.on('disconnect', () => {
      const userId = connectedUsers.get(socket.id);
      if (userId) {
          const user = db.users.find(u => u.id === userId);
          if (user) {
              user.status = 'Offline';
              emitUserUpdate(user);
          }
          connectedUsers.delete(socket.id);
      }
      console.log('Client disconnected:', socket.id);
  });

  socket.on('VERIFY_SESSION', ({ userId }, callback) => {
      const user = db.users.find(u => u.id === userId);
      if (user) {
          if (user.isBanned || (user.banExpires && user.banExpires > Date.now())) {
              const dateStr = new Date(user.banExpires).toLocaleString();
              callback({ error: 'BANNED', details: `${user.banReason || 'No reason specified'}. Until: ${dateStr}` });
              return;
          }
          user.status = 'Online';
          emitUserUpdate(user);
          connectedUsers.set(socket.id, user.id);
          callback({ success: true, user: { ...user, storedFiles: user.storedFiles.map(f => ({...f, data: null})) } });
      } else {
          callback({ error: 'INVALID_SESSION' });
      }
  });

  socket.on('LOGIN', ({ username, password }, callback) => {
    const user = db.users.find(u => u.username === username && u.passwordHash === password);
    if (user) {
       if (db.config.maintenanceMode && !user.isAdmin && user.role !== 'admin') {
           callback({ error: 'MAINTENANCE' });
           return;
       }
       if (user.isBanned || (user.banExpires && user.banExpires > Date.now())) {
           const isPerma = user.banExpires > 3000000000000;
           const dateStr = new Date(user.banExpires).toLocaleString();
           callback({ error: 'BANNED', details: `${user.banReason || 'Violation of TOS'}. Until: ${dateStr}` });
           return;
       }
       // If ban expired
       if (user.banExpires && user.banExpires < Date.now() && user.isBanned) {
           user.isBanned = false;
           user.banExpires = 0;
           user.banReason = '';
           emitUserUpdate(user); 
       }
       user.status = 'Online';
       emitUserUpdate(user);
       connectedUsers.set(socket.id, user.id);
       
       // --- Security Notification ---
       const ip = socket.handshake.address.replace('::ffff:', '');
       const userAgent = socket.request.headers['user-agent'] || 'Unknown Device';
       const sessionId = socket.id;
       const time = new Date().toLocaleString();

       addNotification(
           user.id,
           'Security Alert: New Login',
           `A new login was detected on your account.\n\nTime: ${time}\nIP: ${ip}\nDevice: ${userAgent}\nSession: ${sessionId}`,
           'SECURITY'
       );
       // ----------------------------

       callback({ success: true, user: { ...user, storedFiles: user.storedFiles.map(f => ({...f, data: null})) } });
    } else {
       callback({ error: 'Invalid credentials' });
    }
  });

  // --- Friend Logic ---
  socket.on('ACCEPT_FRIEND', ({ userId, friendId }) => {
      const user = db.users.find(u => u.id === userId);
      const friend = db.users.find(u => u.id === friendId);

      if (user && friend) {
          if (!user.friends.includes(friendId)) user.friends.push(friendId);
          if (!friend.friends.includes(userId)) friend.friends.push(userId);
          
          emitUserUpdate(user);
          emitUserUpdate(friend);
      }
  });

  socket.on('CHANGE_PASSWORD', ({ userId, oldPassword, newPassword }, callback) => {
      const user = db.users.find(u => u.id === userId);
      if (user) {
          if (user.passwordHash !== oldPassword) {
              callback({ success: false, error: 'Incorrect old password.' });
              return;
          }
          user.passwordHash = newPassword;
          addLog('INFO', 'PASSWORD_CHANGE', `${user.username} changed their password.`);
          addNotification(user.id, 'Password Changed', 'Your password was successfully updated.', 'SYSTEM');
          emitUserUpdate(user);
          callback({ success: true });
      } else {
          callback({ success: false, error: 'User not found.' });
      }
  });
  
  // Password Recovery Endpoints
  socket.on('REQ_PASSWORD_RESET', ({ email }, callback) => {
      const user = db.users.find(u => u.email === email);
      if (!user) {
          callback({ success: true, message: 'If this email exists, a code has been sent.' });
          return;
      }
      
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      if (!db.resetCodes) db.resetCodes = {};
      db.resetCodes[email] = { code, expires: Date.now() + 600000 }; // 10 mins
      
      console.log(`[EMAIL MOCK] Password Reset Code for ${email}: ${code}`);
      
      callback({ success: true, message: `Code sent to ${email}`, debugCode: code });
  });

  socket.on('CONFIRM_PASSWORD_RESET', ({ email, code, newPassword }, callback) => {
      if (!db.resetCodes || !db.resetCodes[email]) {
          callback({ success: false, error: 'Invalid or expired request.' });
          return;
      }
      
      const entry = db.resetCodes[email];
      if (Date.now() > entry.expires) {
          delete db.resetCodes[email];
          callback({ success: false, error: 'Code expired.' });
          return;
      }
      
      if (entry.code !== code) {
          callback({ success: false, error: 'Invalid code.' });
          return;
      }
      
      const user = db.users.find(u => u.email === email);
      if (user) {
          user.passwordHash = newPassword;
          delete db.resetCodes[email];
          addLog('SECURITY', 'PASS_RESET_RECOVERY', `Password reset via email for ${user.username}`);
          emitUserUpdate(user);
          callback({ success: true });
      } else {
          callback({ success: false, error: 'User not found.' });
      }
  });

  socket.on('REGISTER', ({ username, password, email }, callback) => {
    if (!db.config.registrationOpen) {
        callback({ error: 'Registration Closed' });
        return;
    }
    if (db.users.find(u => u.username === username)) {
      callback({ error: 'Username taken' });
      return;
    }
    // IMPORTANT: Defaults MUST be safe (not banned)
    const newUser = {
      id: Math.random().toString(36).substr(2, 9),
      username,
      passwordHash: password,
      email,
      status: 'Online',
      role: 'user',
      isAdmin: false,
      aboutMe: 'New User',
      joinDate: new Date().toISOString(),
      twoFactorEnabled: false,
      isBanned: false,
      banExpires: 0,
      banReason: '',
      muteExpires: 0,
      nickColor: '#000000',
      friends: [],
      favorites: [],
      storedFiles: [],
      storageUsed: 0,
      preferences: {}
    };
    db.users.push(newUser);
    emitUserUpdate(newUser);
    connectedUsers.set(socket.id, newUser.id);
    callback({ success: true, user: newUser });
  });

  socket.on('UPDATE_USER', (updatedUser) => {
    const idx = db.users.findIndex(u => u.id === updatedUser.id);
    if (idx !== -1) {
      const existingFiles = db.users[idx].storedFiles;
      db.users[idx] = { ...updatedUser };
      
      if (updatedUser.storedFiles) {
          db.users[idx].storedFiles = updatedUser.storedFiles.map(f => {
              if (f.data === null) {
                  const existing = existingFiles.find(ef => ef.id === f.id);
                  return existing || f;
              }
              return f;
          });
      } else {
          db.users[idx].storedFiles = existingFiles;
      }

      emitUserUpdate(db.users[idx]);
    }
  });

  // --- File Handling ---
  socket.on('UPLOAD_FILE', ({ userId, fileData, parentId }) => {
      const user = db.users.find(u => u.id === userId);
      if(user) {
          if(!user.storedFiles) user.storedFiles = [];
          
          const existingFileIndex = user.storedFiles.findIndex(f => f.name === fileData.name && (f.parentId === (parentId || null)));
          
          let sizeDiff = fileData.size;
          if (existingFileIndex !== -1) {
              sizeDiff -= user.storedFiles[existingFileIndex].size;
          }

          // QUOTA CHECK (500MB)
          if (user.storageUsed + sizeDiff > 524288000) { 
               // This shouldn't be reached if client checks, but secure it here
               return;
          }
          
          const newFile = {
              id: existingFileIndex !== -1 ? user.storedFiles[existingFileIndex].id : Math.random().toString(36).substr(2, 9),
              name: fileData.name,
              type: fileData.type,
              size: fileData.size,
              data: fileData.data,
              parentId: parentId || null,
              uploadDate: Date.now()
          };
          
          if (existingFileIndex !== -1) {
              user.storedFiles[existingFileIndex] = newFile;
          } else {
              user.storedFiles.push(newFile);
          }
          
          user.storageUsed = user.storedFiles.reduce((acc, f) => acc + (f.size || 0), 0);
          emitUserUpdate(user);
      }
  });

  socket.on('CREATE_FOLDER', ({ userId, name, parentId }) => {
      const user = db.users.find(u => u.id === userId);
      if(user) {
          if(!user.storedFiles) user.storedFiles = [];
          
          if (user.storedFiles.find(f => f.type === 'folder' && f.name === name && f.parentId === (parentId || null))) {
              return; 
          }

          const folder = {
              id: Math.random().toString(36).substr(2, 9),
              name,
              type: 'folder',
              size: 0,
              data: null,
              parentId: parentId || null,
              uploadDate: Date.now()
          };
          user.storedFiles.push(folder);
          emitUserUpdate(user);
      }
  });

  socket.on('RENAME_FILE', ({ userId, fileId, newName }) => {
      const user = db.users.find(u => u.id === userId);
      if (user && user.storedFiles) {
          const file = user.storedFiles.find(f => f.id === fileId);
          if (file) {
              file.name = newName;
              emitUserUpdate(user);
          }
      }
  });

  socket.on('MOVE_FILE', ({ userId, fileIds, newParentId }) => {
      const user = db.users.find(u => u.id === userId);
      if (user && user.storedFiles) {
          let updated = false;
          fileIds.forEach(id => {
               if (id === newParentId) return;
               const file = user.storedFiles.find(f => f.id === id);
               if (file) {
                   file.parentId = newParentId || null;
                   updated = true;
               }
          });
          if (updated) emitUserUpdate(user);
      }
  });

  socket.on('GET_FILE', ({ userId, fileId }, callback) => {
      const user = db.users.find(u => u.id === userId);
      if(user && user.storedFiles) {
          const file = user.storedFiles.find(f => f.id === fileId);
          if(file) callback(file); 
          else callback(null);
      } else callback(null);
  });

  socket.on('DELETE_FILE', ({ userId, fileId }) => {
      const user = db.users.find(u => u.id === userId);
      if(user && user.storedFiles) {
          const idsToDelete = Array.isArray(fileId) ? fileId : [fileId];

          const deleteRecursive = (idToDelete) => {
              const children = user.storedFiles.filter(f => f.parentId === idToDelete);
              children.forEach(child => deleteRecursive(child.id));
              
              const index = user.storedFiles.findIndex(f => f.id === idToDelete);
              if(index !== -1) {
                  user.storageUsed = Math.max(0, (user.storageUsed || 0) - (user.storedFiles[index].size || 0));
                  user.storedFiles.splice(index, 1);
              }
          };

          idsToDelete.forEach(id => deleteRecursive(id));
          emitUserUpdate(user);
      }
  });

  // --- Messaging ---
  socket.on('SEND_MESSAGE', (msg) => {
    const sender = db.users.find(u => u.id === msg.senderId);
    if (sender) {
        if (sender.muteExpires && sender.muteExpires > Date.now()) {
             const dateStr = new Date(sender.muteExpires).toLocaleTimeString();
             socket.emit('ACTION_FAILED', { reason: 'MUTED', message: `You are muted until ${dateStr}.` });
             return; 
        }
    }

    const newMessage = {
      ...msg,
      id: Math.random().toString(36).substr(2, 9),
      timestamp: Date.now(),
      read: false,
      isEdited: false,
      isDeleted: false,
      hiddenFor: []
    };
    db.messages.push(newMessage);
    
    io.emit('ADD_MESSAGE', newMessage);
    isDirty = true;
  });

  socket.on('UPDATE_MESSAGE', ({ id, content }) => {
    const msg = db.messages.find(m => m.id === id);
    if (msg) {
      msg.content = content;
      msg.isEdited = true;
      io.emit('MESSAGE_UPDATED', msg);
    }
  });

  socket.on('DELETE_MESSAGE', (id) => {
    const msg = db.messages.find(m => m.id === id);
    if (msg) {
      msg.isDeleted = true;
      msg.content = "";
      io.emit('MESSAGE_UPDATED', msg);
    }
  });

  socket.on('CLEAR_CHAT', ({ userId, targetId, isRoom, isGlobal }) => {
     if (isGlobal) {
        if (isRoom) {
             const initialLen = db.messages.length;
             db.messages = db.messages.filter(m => !(m.isRoomMessage && m.receiverId === targetId));
             if (db.messages.length !== initialLen) isDirty = true;
             io.emit('CHAT_CLEARED', { targetId, isRoom, isGlobal: true });
        }
     } else {
        db.messages.forEach(m => {
             const matchRoom = isRoom && m.isRoomMessage && m.receiverId === targetId;
             const matchDirect = !isRoom && !m.isRoomMessage && ((m.senderId === userId && m.receiverId === targetId) || (m.senderId === targetId && m.receiverId === userId));
             
             if (matchRoom || matchDirect) {
                 if (!m.hiddenFor) m.hiddenFor = [];
                 if (!m.hiddenFor.includes(userId)) m.hiddenFor.push(userId);
             }
        });
        isDirty = true;
        socket.emit('CHAT_CLEARED', { targetId, isRoom, isGlobal: false, userId });
     }
  });

  socket.on('CREATE_ROOM', (roomData, callback) => {
     const newRoom = {
         ...roomData,
         id: `room-${Date.now()}`,
         participants: [roomData.createdBy],
         activeCallParticipants: []
     };
     db.rooms.push(newRoom);
     io.emit('ROOM_ADDED', newRoom);
     isDirty = true;
     if (callback) callback(newRoom);
  });

  socket.on('UPDATE_ROOM', ({ roomId, updates }) => {
      const idx = db.rooms.findIndex(r => r.id === roomId);
      if (idx !== -1) {
          db.rooms[idx] = { ...db.rooms[idx], ...updates };
          io.emit('ROOM_UPDATED', db.rooms[idx]);
          isDirty = true;
      }
  });

  socket.on('DELETE_ROOM', (roomId) => {
      db.rooms = db.rooms.filter(r => r.id !== roomId);
      db.messages = db.messages.filter(m => !(m.isRoomMessage && m.receiverId === roomId));
      io.emit('ROOM_DELETED', roomId);
      isDirty = true;
  });

  socket.on('JOIN_ROOM', ({ roomId, userId, inviterId }) => {
      const room = db.rooms.find(r => r.id === roomId);
      const user = db.users.find(u => u.id === userId);
      const inviter = inviterId ? db.users.find(u => u.id === inviterId) : null;

      if (room && user && !room.participants.includes(userId)) {
          room.participants.push(userId);
          
          // System Messages
          if (inviter) {
              addSystemMessage(roomId, `Пользователь ${user.username} вступил в чат по приглашению`);
          } else {
              // Standard join if needed
          }
          
          io.emit('ROOM_UPDATED', room);
          isDirty = true;
      }
  });

  socket.on('LEAVE_ROOM', ({ roomId, userId }) => {
      const room = db.rooms.find(r => r.id === roomId);
      const user = db.users.find(u => u.id === userId);
      
      if (room && user) {
          room.participants = room.participants.filter(id => id !== userId);
          room.activeCallParticipants = room.activeCallParticipants.filter(id => id !== userId);
          addSystemMessage(roomId, `Пользователь ${user.username} покинул чат`);
          io.emit('ROOM_UPDATED', room);
          isDirty = true;
      }
  });

  socket.on('KICK_USER', ({ roomId, targetId, adminId }) => {
      const room = db.rooms.find(r => r.id === roomId);
      const admin = db.users.find(u => u.id === adminId);
      const target = db.users.find(u => u.id === targetId);

      if (room && admin && target) {
          // Verify permissions
          if (room.createdBy === adminId || admin.isAdmin) {
              room.participants = room.participants.filter(id => id !== targetId);
              room.activeCallParticipants = room.activeCallParticipants.filter(id => id !== targetId);
              
              addSystemMessage(roomId, `Пользователь ${admin.username} изгнал из чата ${target.username}`);
              io.emit('ROOM_UPDATED', room);
              isDirty = true;
          }
      }
  });

  socket.on('TRANSFER_OWNER', ({ roomId, newOwnerId, adminId }) => {
      const room = db.rooms.find(r => r.id === roomId);
      const admin = db.users.find(u => u.id === adminId);
      const newOwner = db.users.find(u => u.id === newOwnerId);

      if (room && admin && newOwner) {
          if (room.createdBy === adminId || admin.isAdmin) {
              room.createdBy = newOwnerId;
              addSystemMessage(roomId, `Пользователь ${admin.username} передал лидерство чата ${newOwner.username}`);
              io.emit('ROOM_UPDATED', room);
              isDirty = true;
          }
      }
  });

  socket.on('ADD_NOTIFICATION', (notif) => {
     addNotification(notif.userId, notif.title, notif.content, notif.type, notif.senderId);
     
     // Special handling for Invite notifications to generate system text in chat
     if (notif.type === 'INVITE' && notif.roomId && notif.senderId) {
         const inviter = db.users.find(u => u.id === notif.senderId);
         const target = db.users.find(u => u.id === notif.userId);
         const room = db.rooms.find(r => r.id === notif.roomId);
         
         if (inviter && target && room) {
             addSystemMessage(room.id, `${inviter.username} пригласил пользователя ${target.username} в ${room.name}`);
         }
     }
  });

  socket.on('DELETE_NOTIFICATION', (id) => {
      db.notifications = db.notifications.filter(n => n.id !== id);
      io.emit('NOTIFICATION_DELETED', id);
      isDirty = true;
  });

  socket.on('ADD_TICKET', (ticket) => {
      const newTicket = { ...ticket, id: Math.random().toString(36).substr(2, 9), timestamp: Date.now(), status: 'OPEN' };
      db.tickets.push(newTicket);
      io.emit('TICKET_ADDED', newTicket);
      isDirty = true;
  });

  socket.on('RESOLVE_TICKET', ({ id, status }) => {
      const idx = db.tickets.findIndex(t => t.id === id);
      if (idx !== -1) {
          db.tickets[idx].status = status;
          io.emit('TICKET_UPDATED', db.tickets[idx]);
          isDirty = true;
      }
  });

  socket.on('JOIN_CALL', ({ roomId, userId }) => {
      const user = db.users.find(u => u.id === userId);
      if (user && user.muteExpires && user.muteExpires > Date.now()) {
          const dateStr = new Date(user.muteExpires).toLocaleTimeString();
          socket.emit('ACTION_FAILED', { reason: 'MUTED', message: `Cannot join call. Muted until ${dateStr}.` });
          return; 
      }
      const room = db.rooms.find(r => r.id === roomId);
      if (room && !room.activeCallParticipants.includes(userId)) {
          const wasEmpty = room.activeCallParticipants.length === 0;
          room.activeCallParticipants.push(userId);
          
          if (wasEmpty) {
              addSystemMessage(roomId, `Пользователь ${user.username} начал звонок`);
          }
          
          io.emit('ROOM_UPDATED', room);
          isDirty = true;
      }
  });

  socket.on('LEAVE_CALL', ({ roomId, userId }) => {
      const room = db.rooms.find(r => r.id === roomId);
      if (room) {
          room.activeCallParticipants = room.activeCallParticipants.filter(id => id !== userId);
          
          if (room.activeCallParticipants.length === 0) {
              addSystemMessage(roomId, `Звонок был завершён`);
          }
          
          io.emit('ROOM_UPDATED', room);
          isDirty = true;
      }
  });

  // --- Telemetry & Admin ---
  socket.on('ADMIN_STATS_REQUEST', ({ adminId }) => {
     const admin = db.users.find(u => u.id === adminId);
     if (admin && (admin.role === 'admin' || admin.role === 'moderator')) {
         const totalStorage = db.users.reduce((acc, u) => acc + (u.storageUsed || 0), 0);
         
         const stats = {
             usersTotal: db.users.length,
             usersOnline: db.users.filter(u => u.status !== 'Offline').length,
             messagesTotal: db.messages.length,
             storageUsed: totalStorage,
             uptime: process.uptime(),
             memoryUsage: process.memoryUsage(),
             activeRooms: db.rooms.length,
             ticketsOpen: db.tickets.filter(t => t.status === 'OPEN').length
         };
         
         socket.emit('ADMIN_STATS_RESPONSE', stats);
     }
  });
  
  socket.on('ADMIN_ACTION', ({ type, payload, adminId }) => {
      const admin = db.users.find(u => u.id === adminId);
      if (!admin || (admin.role !== 'admin' && admin.role !== 'moderator')) return;

      if (type === 'DELETE_USER') {
          const target = db.users.find(u => u.id === payload);
          if (target) {
              if (target.role === 'admin' && admin.role !== 'admin') return; 
              db.users = db.users.filter(u => u.id !== payload);
              addLog('SECURITY', 'DELETE_USER', `${admin.username} deleted ${target.username}`);
              io.emit('FORCE_ACTION', { type: 'DELETE', targetId: payload });
              io.emit('USER_DELETED', payload);
              isDirty = true;
          }
      } else if (type === 'RESET_PASSWORD') {
          const target = db.users.find(u => u.id === payload.userId);
          if (target && admin.role === 'admin') {
              target.passwordHash = payload.newPassword;
              addLog('SECURITY', 'RESET_PASSWORD', `${admin.username} reset password for ${target.username}`);
              addNotification(target.id, 'Password Reset', `Your password was reset by an administrator.`, 'SYSTEM');
              emitUserUpdate(target);
          }
      } else if (type === 'CONFIG') {
          db.config = payload;
          addLog('WARN', 'CONFIG_CHANGE', `${admin.username} updated server config`);
          io.emit('CONFIG_UPDATED', db.config);
          isDirty = true;
      } else if (type === 'BROADCAST') {
          io.emit('SYSTEM_ALERT', payload);
          addLog('INFO', 'BROADCAST', `${admin.username}: ${payload}`);
      } else if (type === 'PUNISH') {
          const target = db.users.find(u => u.id === payload.userId);
          if (target) {
               if (target.role === 'admin') return; 
               if (target.role === 'moderator' && admin.role !== 'admin') return;

               if (payload.action === 'BAN') {
                   target.isBanned = true;
                   target.banExpires = Date.now() + payload.duration;
                   target.banReason = payload.reason || 'Violation of rules';
                   target.status = 'Offline'; 
                   addLog('SECURITY', 'BAN', `${admin.username} banned ${target.username}. Reason: ${target.banReason}`);
                   
                   const durationStr = payload.duration > 3000000000000 ? 'Permanently' : `${payload.duration/3600000} hours`;
                   addNotification(target.id, 'Account Suspended', `You were banned by ${admin.username}. Reason: ${target.banReason}. Duration: ${durationStr}.`, 'SYSTEM');

                   io.emit('FORCE_ACTION', { type: 'BAN', targetId: payload.userId, details: target.banExpires });
                   emitUserUpdate(target);
               }
               if (payload.action === 'MUTE') {
                   target.muteExpires = Date.now() + payload.duration;
                   addLog('SECURITY', 'MUTE', `${admin.username} muted ${target.username}`);
                   
                   const durationStr = `${payload.duration/3600000} hours`;
                   addNotification(target.id, 'Account Muted', `You were muted by ${admin.username}. Duration: ${durationStr}.`, 'SYSTEM');

                   io.emit('FORCE_ACTION', { type: 'MUTE', targetId: payload.userId });
                   emitUserUpdate(target);
               }
          }
      } else if (type === 'LIFT_SANCTION') {
          const target = db.users.find(u => u.id === payload.userId);
          if (target) {
              if (payload.type === 'BAN') {
                  target.isBanned = false;
                  target.banExpires = 0;
                  target.banReason = '';
                  addLog('SECURITY', 'UNBAN', `${admin.username} unbanned ${target.username}`);
                  addNotification(target.id, 'Ban Lifted', `Your ban was removed by ${admin.username}.`, 'SYSTEM');
                  emitUserUpdate(target);
              }
              if (payload.type === 'MUTE') {
                  target.muteExpires = 0;
                  addLog('SECURITY', 'UNMUTE', `${admin.username} unmuted ${target.username}`);
                  addNotification(target.id, 'Mute Lifted', `Your mute was removed by ${admin.username}.`, 'SYSTEM');
                  io.emit('FORCE_ACTION', { type: 'UNMUTE', targetId: payload.userId });
                  emitUserUpdate(target);
              }
          }
      } else if (type === 'ROLE_CHANGE') {
          const target = db.users.find(u => u.id === payload.userId);
          if (target && admin.role === 'admin') {
              target.role = payload.role;
              target.isAdmin = (payload.role === 'admin');
              addLog('WARN', 'ROLE_CHANGE', `${admin.username} set ${target.username} to ${payload.role}`);
              addNotification(target.id, 'Role Update', `Your role was updated to ${payload.role} by ${admin.username}.`, 'SYSTEM');
              emitUserUpdate(target);
          }
      }
  });
});

const PORT = 3001;
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`NetPager 98 Server running on port ${PORT}`);
});
