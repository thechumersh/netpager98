
export enum UserStatus {
  ONLINE = 'Online',
  AWAY = 'Away',
  DND = 'DND',
  OFFLINE = 'Offline',
}

export type UserRole = 'admin' | 'moderator' | 'user';
export type Language = 'en' | 'ru';

export enum MessageType {
  TEXT = 'text',
  IMAGE = 'image',
  FILE = 'file',
  AUDIO = 'audio',
  SYSTEM = 'system',
}

export interface UserFile {
    id: string;
    name: string;
    type: string; // 'folder' | mime-type
    size: number; // in bytes
    data: string; // base64, null for folders
    parentId?: string | null; // ID of the parent folder, null for root
    uploadDate: number;
}

export interface UserHardware {
    cpu: string;
    ram: string;
    gpu: string;
    hdd: string;
    osInfo: string;
}

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  email: string;
  avatar?: string;
  nickColor?: string;
  prefix?: string;
  suffix?: string;
  status: UserStatus;
  role: UserRole;
  isAdmin?: boolean;
  aboutMe: string;
  joinDate: string;
  twoFactorEnabled: boolean;
  // Punishment & Social
  isBanned?: boolean; 
  banExpires?: number;
  banReason?: string; // Reason for the ban
  muteExpires?: number; 
  friends?: string[]; 
  favorites?: string[]; 
  preferences?: {
      theme?: Theme;
      language?: Language;
  };
  hardware?: UserHardware; // Custom user specs
  // Cloud Storage
  storageUsed: number; // bytes
  storedFiles: UserFile[];
}

export interface Room {
  id: string;
  name: string;
  description: string;
  createdBy: string; // Owner ID
  isPublic: boolean;
  participants: string[]; // List of user IDs in the room
  activeCallParticipants: string[]; // List of user IDs currently in a voice call
}

export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  isRoomMessage: boolean;
  content: string;
  fileName?: string;
  fileSize?: number;
  type: MessageType;
  timestamp: number;
  read: boolean;
  replyToId?: string;
  isEdited?: boolean;
  isDeleted?: boolean;
  hiddenFor?: string[]; // List of user IDs who cleared this message locally
}

export interface AppNotification {
  id: string;
  userId: string; // Recipient
  senderId?: string; // Who sent it (system or user)
  type: 'INVITE' | 'SYSTEM' | 'FRIEND_REQ' | 'SECURITY';
  title: string;
  content: string;
  roomId?: string; // If it is an invite
  timestamp: number;
  read: boolean;
}

export type TicketCategory = 'NSFW' | 'INSULT' | 'SPAM' | 'SCAM' | 'OTHER';

export interface Ticket {
  id: string;
  reporterId: string;
  targetId: string;
  category: TicketCategory;
  reason: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  timestamp: number;
  // Context details
  messageId?: string;
  messageContent?: string;
  roomId?: string;
  roomName?: string;
}

export interface SystemLog {
  id: string;
  timestamp: number;
  level: 'INFO' | 'WARN' | 'ERROR' | 'SECURITY';
  action: string;
  details: string;
}

export interface ServerConfig {
  maintenanceMode: boolean;
  motd: string;
  registrationOpen: boolean;
}

export interface SystemStats {
  usersTotal: number;
  usersOnline: number;
  messagesTotal: number;
  storageUsed: number; // Total bytes across all users
  uptime: number; // Seconds
  memoryUsage: {
      rss: number;
      heapTotal: number;
      heapUsed: number;
  };
  activeRooms: number;
  ticketsOpen: number;
}

export interface Theme {
  name: string;
  desktopColor: string;
  desktopImage?: string;
  desktopType: 'color' | 'image';
  windowTitleActive: string;
  windowTitleActiveGradient?: string; // Second color for gradient
  windowTitleInactive: string;
  contentBg: string;
  contentText: string;
  buttonBg: string;
  buttonText: string;
  // Advanced
  iconSize?: 'small' | 'large';
  cursorScheme?: 'default' | 'custom';
}

export const THEME_PRESETS: Theme[] = [
  {
    name: 'Windows 2000 (Default)',
    desktopColor: '#3A6EA5',
    desktopType: 'color',
    windowTitleActive: '#0A246A',
    windowTitleActiveGradient: '#A6CAF0',
    windowTitleInactive: '#808080',
    contentBg: '#FFFFFF',
    contentText: '#000000',
    buttonBg: '#D4D0C8',
    buttonText: '#000000',
    iconSize: 'small',
    cursorScheme: 'default'
  },
  {
    name: 'Windows Classic',
    desktopColor: '#008080',
    desktopType: 'color',
    windowTitleActive: '#000080',
    windowTitleActiveGradient: '#1084d0',
    windowTitleInactive: '#808080',
    contentBg: '#ffffff',
    contentText: '#000000',
    buttonBg: '#c0c0c0',
    buttonText: '#000000',
    iconSize: 'small',
    cursorScheme: 'default'
  },
  {
    name: 'Brick',
    desktopColor: '#B08060',
    desktopType: 'color',
    windowTitleActive: '#804040',
    windowTitleActiveGradient: '#C08080',
    windowTitleInactive: '#A08080',
    contentBg: '#FFF0E0',
    contentText: '#000000',
    buttonBg: '#D0B090',
    buttonText: '#000000',
  },
  {
    name: 'Desert',
    desktopColor: '#804000',
    desktopType: 'color',
    windowTitleActive: '#404040',
    windowTitleActiveGradient: '#808080',
    windowTitleInactive: '#808080',
    contentBg: '#FFF0E0',
    contentText: '#000000',
    buttonBg: '#D0C0A0',
    buttonText: '#000000',
  },
  {
    name: 'Eggplant',
    desktopColor: '#400040',
    desktopType: 'color',
    windowTitleActive: '#400040',
    windowTitleActiveGradient: '#804080',
    windowTitleInactive: '#804080',
    contentBg: '#FFFFFF',
    contentText: '#000000',
    buttonBg: '#C0B0C0',
    buttonText: '#000000',
  },
  {
    name: 'Lilac',
    desktopColor: '#8080C0',
    desktopType: 'color',
    windowTitleActive: '#404080',
    windowTitleActiveGradient: '#8080C0',
    windowTitleInactive: '#8080C0',
    contentBg: '#FFFFFF',
    contentText: '#000000',
    buttonBg: '#D0D0E0',
    buttonText: '#000000',
  },
  {
    name: 'Maple',
    desktopColor: '#C08000',
    desktopType: 'color',
    windowTitleActive: '#804000',
    windowTitleActiveGradient: '#C08000',
    windowTitleInactive: '#A08040',
    contentBg: '#FFFFE0',
    contentText: '#000000',
    buttonBg: '#E0C080',
    buttonText: '#000000',
  },
  {
    name: 'Marine',
    desktopColor: '#004080',
    desktopType: 'color',
    windowTitleActive: '#000080',
    windowTitleActiveGradient: '#4080C0',
    windowTitleInactive: '#408080',
    contentBg: '#E0FFFF',
    contentText: '#000000',
    buttonBg: '#A0C0C0',
    buttonText: '#000000',
  },
  {
    name: 'Plum',
    desktopColor: '#800040',
    desktopType: 'color',
    windowTitleActive: '#400040',
    windowTitleActiveGradient: '#804060',
    windowTitleInactive: '#806060',
    contentBg: '#FFFFE0',
    contentText: '#000000',
    buttonBg: '#D0A0A0',
    buttonText: '#000000',
  },
  {
    name: 'Pumpkin',
    desktopColor: '#808000',
    desktopType: 'color',
    windowTitleActive: '#804000',
    windowTitleActiveGradient: '#C08000',
    windowTitleInactive: '#808040',
    contentBg: '#FFFFE0',
    contentText: '#000000',
    buttonBg: '#E0C080',
    buttonText: '#000000',
  },
  {
    name: 'Rainy Day',
    desktopColor: '#4A5D75',
    desktopType: 'color',
    windowTitleActive: '#3B4E6B',
    windowTitleActiveGradient: '#7080A0',
    windowTitleInactive: '#707F91',
    contentBg: '#E8EEF7',
    contentText: '#000000',
    buttonBg: '#B0C4DE',
    buttonText: '#000000',
  },
  {
    name: 'Rose',
    desktopColor: '#D08080',
    desktopType: 'color',
    windowTitleActive: '#804040',
    windowTitleActiveGradient: '#C08080',
    windowTitleInactive: '#A08080',
    contentBg: '#FFF0F0',
    contentText: '#500000',
    buttonBg: '#E6C0C0',
    buttonText: '#400000',
  },
  {
    name: 'Slate',
    desktopColor: '#408080',
    desktopType: 'color',
    windowTitleActive: '#004040',
    windowTitleActiveGradient: '#408080',
    windowTitleInactive: '#608080',
    contentBg: '#FFFFFF',
    contentText: '#000000',
    buttonBg: '#A0B0B0',
    buttonText: '#000000',
  },
  {
    name: 'Spruce',
    desktopColor: '#408040',
    desktopType: 'color',
    windowTitleActive: '#004000',
    windowTitleActiveGradient: '#408040',
    windowTitleInactive: '#406040',
    contentBg: '#E0FFE0',
    contentText: '#000000',
    buttonBg: '#A0C0A0',
    buttonText: '#000000',
  },
  {
    name: 'Storm',
    desktopColor: '#404080',
    desktopType: 'color',
    windowTitleActive: '#404080',
    windowTitleActiveGradient: '#7070A0',
    windowTitleInactive: '#808080',
    contentBg: '#E0E0FF',
    contentText: '#000000',
    buttonBg: '#B0B0C0',
    buttonText: '#000000',
  },
  {
    name: 'Teal',
    desktopColor: '#008080',
    desktopType: 'color',
    windowTitleActive: '#004040',
    windowTitleActiveGradient: '#008080',
    windowTitleInactive: '#408080',
    contentBg: '#FFFFFF',
    contentText: '#000000',
    buttonBg: '#A0C0C0',
    buttonText: '#000000',
  },
  {
    name: 'Wheat',
    desktopColor: '#C0C080',
    desktopType: 'color',
    windowTitleActive: '#808040',
    windowTitleActiveGradient: '#C0C080',
    windowTitleInactive: '#A0A080',
    contentBg: '#FFFFE0',
    contentText: '#000000',
    buttonBg: '#D0D0B0',
    buttonText: '#000000',
  },
  {
    name: 'High Contrast Black',
    desktopColor: '#000000',
    desktopType: 'color',
    windowTitleActive: '#800080',
    windowTitleActiveGradient: '#800080',
    windowTitleInactive: '#ffffff',
    contentBg: '#000000',
    contentText: '#00ff00',
    buttonBg: '#000000',
    buttonText: '#ffffff',
  }
];

export const DEFAULT_THEME: Theme = THEME_PRESETS[0];
