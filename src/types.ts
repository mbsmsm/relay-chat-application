import type { Timestamp } from 'firebase/firestore';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
}

export interface PublicProfile {
  uid: string;
  name: string;
  photoURL: string;
}

export interface Chat {
  id: string;
  name: string;
  isGroup: boolean;
  members: string[];
  createdBy: string;
  createdAt: Timestamp | null;
  lastMessage: string;
  lastMessageAt: Timestamp | null;
  lastMessageSenderId?: string;
  messageCount?: number;
  unreadCount?: Record<string, number>;
}

export interface ChatReadState {
  lastReadAt?: Timestamp | null;
  lastReadCount?: number;
  clearedAt?: Timestamp | null;
}

export interface Message {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  createdAt: Timestamp | null;
}

export interface IncomingMessageAlert {
  id: string;
  chatId: string;
  chatTitle: string;
  text: string;
}
