import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { ChevronDown, LogOut, MessageSquare, Plus, Search } from 'lucide-react';
import type { Chat, ChatReadState, PublicProfile } from '../types';
import { Avatar } from './Avatar';

interface SidebarProps {
  user: User;
  chats: Chat[];
  chatStatesById?: Record<string, ChatReadState>;
  profilesByUid: Record<string, PublicProfile>;
  unreadCounts: Record<string, number>;
  selectedChatId: string | null;
  openChatId?: string | null;
  loading: boolean;
  error: string | null;
  onSelectChat: (chatId: string) => void;
  onOpenNewChat: () => void;
  onLogout: () => Promise<void>;
}

function formatSidebarTime(chat: Chat): string {
  const ts = chat.lastMessageAt ?? chat.createdAt;
  if (!ts) return '';
  const date = ts.toDate();
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isToday) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function Sidebar({
  user,
  chats,
  chatStatesById = {},
  profilesByUid,
  unreadCounts,
  selectedChatId,
  openChatId,
  loading,
  error,
  onSelectChat,
  onOpenNewChat,
  onLogout,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const getChatDisplay = (chat: Chat) => {
    if (chat.isGroup) {
      return {
        title: chat.name,
        photoURL: '',
      };
    }
    const otherUid = chat.members.find((uid) => uid !== user.uid);
    const otherProfile = otherUid ? profilesByUid[otherUid] : undefined;
    return {
      title: otherProfile?.name || chat.name || 'Direct Message',
      photoURL: otherProfile?.photoURL || '',
    };
  };

  const isChatCleared = (chat: Chat) => {
    const clearedAt = chatStatesById[chat.id]?.clearedAt;
    if (!clearedAt) return false;
    const msgTime = chat.lastMessageAt?.toMillis() ?? 0;
    return msgTime === 0 || msgTime <= clearedAt.toMillis();
  };

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter((chat) => {
      const display = getChatDisplay(chat);
      const previewText = isChatCleared(chat) ? '' : chat.lastMessage;
      return (
        display.title.toLowerCase().includes(q) ||
        previewText.toLowerCase().includes(q)
      );
    });
  }, [chats, chatStatesById, searchQuery, profilesByUid, user.uid]);

  const currentName = user.displayName || user.email?.split('@')[0] || 'User';
  const activeOpenId = openChatId !== undefined ? openChatId : selectedChatId;

  return (
    <aside className="w-full md:w-80 lg:w-[340px] shrink-0 h-full bg-white border-r border-slate-200 flex flex-col">
      {/* Sidebar Header */}
      <div className="px-4 h-16 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 truncate font-[family-name:var(--font-display)]">
            Relay
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenNewChat}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New Chat</span>
          </button>

          {/* Profile & Logout Dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Account menu"
              className="flex items-center gap-1 p-1 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Avatar name={currentName} photoURL={user.photoURL || ''} size="sm" />
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 bg-white shadow-md rounded-lg border border-slate-100 py-2 z-40"
              >
                <div className="px-3.5 py-2 border-b border-slate-100">
                  <p className="text-sm font-semibold text-slate-900 truncate">{currentName}</p>
                  <p className="text-xs text-slate-500 truncate">{user.email}</p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    void onLogout();
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-blue-600 flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Log Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="p-3 bg-white border-b border-slate-100 shrink-0">
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search or start new chat"
            aria-label="Search conversations"
            className="w-full min-h-[38px] pl-9 pr-3 py-2 text-sm bg-slate-100 border-0 rounded-lg text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
          />
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto bg-white">
        {error && (
          <div
            role="alert"
            className="m-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3" aria-label="Loading conversations">
            <div className="w-6 h-6 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
            <span className="text-xs text-slate-500">Loading chats...</span>
          </div>
        ) : filteredChats.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900">
              {searchQuery.trim() ? 'No matching chats' : 'No conversations yet'}
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-4 leading-relaxed">
              {searchQuery.trim()
                ? 'Try searching for another contact or message.'
                : 'Start a one-to-one chat by email or create a group.'}
            </p>
            {!searchQuery.trim() && (
              <button
                type="button"
                onClick={onOpenNewChat}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New Chat
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredChats.map((chat) => {
              const display = getChatDisplay(chat);
              const isSelected = chat.id === selectedChatId;
              const isOpen = chat.id === activeOpenId;
              const timeLabel = formatSidebarTime(chat);
              const unread = unreadCounts[chat.id] ?? 0;
              const showUnread = unread > 0 && !isOpen;
              const cleared = isChatCleared(chat);

              return (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => onSelectChat(chat.id)}
                  className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors cursor-pointer ${
                    isSelected ? 'bg-blue-50' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <Avatar
                    name={display.title}
                    photoURL={display.photoURL}
                    isGroup={chat.isGroup}
                    size="lg"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-sm truncate ${
                          showUnread ? 'font-semibold text-slate-900' : 'font-medium text-slate-900'
                        }`}
                      >
                        {display.title}
                      </span>
                      {timeLabel && (
                        <span
                          className={`text-xs tabular-nums shrink-0 ${
                            showUnread ? 'text-green-600 font-medium' : 'text-slate-400'
                          }`}
                        >
                          {timeLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p
                        className={`text-xs truncate ${
                          showUnread ? 'font-semibold text-slate-900' : 'text-slate-500'
                        }`}
                      >
                        {cleared
                          ? 'Chat cleared'
                          : chat.lastMessage ||
                            (chat.isGroup ? `${chat.members.length} members` : 'No messages yet')}
                      </p>
                      {showUnread && (
                        <span
                          aria-label={`${unread} unread ${unread === 1 ? 'message' : 'messages'}`}
                          className="min-w-[20px] h-5 px-1.5 rounded-full bg-green-500 text-white text-[11px] font-semibold inline-flex items-center justify-center shrink-0 tabular-nums"
                        >
                          {unread > 99 ? '99+' : unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
