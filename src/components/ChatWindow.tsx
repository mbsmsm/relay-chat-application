import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { Timestamp } from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { Chat, Message, PublicProfile } from '../types';
import { Avatar } from './Avatar';
import { MessageInput } from './MessageInput';

interface ChatWindowProps {
  user: User;
  chat: Chat | null;
  messages: Message[];
  profilesByUid: Record<string, PublicProfile>;
  clearedAt?: Timestamp | null;
  otherUnreadCount?: number;
  loading: boolean;
  sending: boolean;
  deletingMessageId?: string | null;
  error: string | null;
  onSendMessage: (text: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onClearChat: () => Promise<void>;
  onBackMobile: () => void;
  onOpenNewChat: () => void;
}

function formatMessageTime(msg: Message): string {
  if (!msg.createdAt) return 'Sending...';
  return msg.createdAt.toDate().toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getDateLabel(msg: Message): string {
  if (!msg.createdAt) return 'Today';
  const d = msg.createdAt.toDate();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((today.getTime() - msgDay.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

export function ChatWindow({
  user,
  chat,
  messages,
  profilesByUid,
  clearedAt = null,
  otherUnreadCount = 0,
  loading,
  sending,
  deletingMessageId = null,
  error,
  onSendMessage,
  onDeleteMessage,
  onClearChat,
  onBackMobile,
  onOpenNewChat,
}: ChatWindowProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prevChatIdRef = useRef<string | null>(null);
  const prevCountRef = useRef<number>(0);
  const [showMembers, setShowMembers] = useState(false);
  const [confirmDeleteMsg, setConfirmDeleteMsg] = useState<Message | null>(null);
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const [clearingChat, setClearingChat] = useState(false);

  const visibleMessages = useMemo(() => {
    if (!clearedAt) return messages;
    const clearedMillis = clearedAt.toMillis();
    return messages.filter((msg) => {
      if (!msg.createdAt) return true;
      return msg.createdAt.toMillis() > clearedMillis;
    });
  }, [messages, clearedAt]);

  useEffect(() => {
    setShowMembers(false);
    setConfirmDeleteMsg(null);
    setConfirmClearChat(false);
  }, [chat?.id]);

  useEffect(() => {
    const chatChanged = prevChatIdRef.current !== (chat?.id ?? null);
    const messageAdded = visibleMessages.length > prevCountRef.current;

    if (chatChanged || messageAdded) {
      bottomRef.current?.scrollIntoView({ behavior: chatChanged ? 'auto' : 'smooth' });
    }

    prevChatIdRef.current = chat?.id ?? null;
    prevCountRef.current = visibleMessages.length;
  }, [visibleMessages.length, chat?.id]);

  useEffect(() => {
    if (!confirmDeleteMsg && !confirmClearChat) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDeleteMsg && !deletingMessageId) {
          setConfirmDeleteMsg(null);
        }
        if (confirmClearChat && !clearingChat) {
          setConfirmClearChat(false);
        }
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [confirmDeleteMsg, deletingMessageId, confirmClearChat, clearingChat]);

  const chatHeaderInfo = useMemo(() => {
    if (!chat) return null;
    if (chat.isGroup) {
      const participantNames = chat.members
        .map((uid) => (uid === user.uid ? 'You' : profilesByUid[uid]?.name))
        .filter(Boolean);
      return {
        title: chat.name,
        photoURL: '',
        statusText:
          participantNames.length > 0
            ? participantNames.join(', ')
            : `${chat.members.length} members`,
      };
    }
    const otherUid = chat.members.find((uid) => uid !== user.uid);
    const otherProfile = otherUid ? profilesByUid[otherUid] : undefined;
    return {
      title: otherProfile?.name || chat.name || 'Direct Message',
      photoURL: otherProfile?.photoURL || '',
      statusText: 'Active conversation',
    };
  }, [chat, profilesByUid, user.uid]);

  const handleConfirmDelete = async () => {
    if (!confirmDeleteMsg) return;
    const targetId = confirmDeleteMsg.id;
    await onDeleteMessage(targetId);
    setConfirmDeleteMsg(null);
  };

  const handleConfirmClearChat = async () => {
    setClearingChat(true);
    try {
      await onClearChat();
      setConfirmClearChat(false);
    } finally {
      setClearingChat(false);
    }
  };

  if (!chat || !chatHeaderInfo) {
    return (
      <section className="flex-1 h-full bg-sky-50 [background-image:radial-gradient(rgba(148,163,184,0.22)_1px,transparent_1px)] [background-size:20px_20px] flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-white border border-slate-200 rounded-xl shadow-sm p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
            <MessageSquare className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">Relay Web</h2>
          <p className="text-sm text-slate-500 mt-1.5 mb-5 leading-relaxed">
            Select a conversation from the left or start a new one-to-one or group chat.
          </p>
          <button
            type="button"
            onClick={onOpenNewChat}
            className="min-h-[40px] inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="flex-1 h-full bg-sky-50 [background-image:radial-gradient(rgba(148,163,184,0.22)_1px,transparent_1px)] [background-size:20px_20px] flex flex-col min-w-0">
      {/* Chat Header */}
      <header className="bg-white border-b border-slate-200 shrink-0">
        <div className="h-16 px-3 sm:px-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackMobile}
              aria-label="Back to conversations"
              className="relative md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-full transition-colors shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
              {otherUnreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {otherUnreadCount > 99 ? '99+' : otherUnreadCount}
                </span>
              )}
            </button>

            <Avatar
              name={chatHeaderInfo.title}
              photoURL={chatHeaderInfo.photoURL}
              isGroup={chat.isGroup}
              size="md"
            />

            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                {chatHeaderInfo.title}
              </h1>
              <p className="text-xs text-slate-500 truncate">{chatHeaderInfo.statusText}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {chat.isGroup && (
              <button
                type="button"
                onClick={() => setShowMembers((prev) => !prev)}
                aria-expanded={showMembers}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-blue-600 bg-slate-100 hover:bg-blue-50 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span className="tabular-nums">{chat.members.length}</span>
                <span className="hidden sm:inline">Members</span>
                {showMembers ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            {visibleMessages.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearChat(true)}
                disabled={clearingChat}
                aria-label="Clear chat messages"
                title="Clear chat"
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-600 bg-slate-100 hover:bg-red-50 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clear Chat</span>
              </button>
            )}
          </div>
        </div>

        {chat.isGroup && showMembers && (
          <div className="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-700">
            <span className="font-medium text-slate-500">Participants:</span>
            {chat.members.map((memberUid) => {
              const profile = profilesByUid[memberUid];
              const label =
                memberUid === user.uid
                  ? `${user.displayName || user.email?.split('@')[0] || 'You'} (You)`
                  : profile?.name || 'Member';
              return (
                <span key={memberUid} className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                  <Avatar name={label} photoURL={profile?.photoURL || ''} size="sm" />
                  <span>{label}</span>
                </span>
              );
            })}
          </div>
        )}
      </header>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="mx-4 mt-3 flex items-center gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 shrink-0"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4">
        <div className="max-w-4xl mx-auto space-y-2">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3" aria-label="Loading messages">
              <div className="w-7 h-7 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
              <span className="text-xs font-medium text-slate-500">Loading messages...</span>
            </div>
          ) : visibleMessages.length === 0 ? (
            <div className="py-16 text-center">
              <div className="inline-block bg-white/90 px-4 py-2 rounded-lg shadow-sm text-xs text-slate-500">
                {clearedAt && messages.length > 0
                  ? 'Chat cleared. Say hello below!'
                  : 'No messages yet. Say hello below!'}
              </div>
            </div>
          ) : (
            visibleMessages.map((msg, idx) => {
              const isOwn = msg.senderId === user.uid;
              const currentDay = getDateLabel(msg);
              const prevDay = idx > 0 ? getDateLabel(visibleMessages[idx - 1]) : null;
              const showDateDivider = idx === 0 || currentDay !== prevDay;
              const senderProfile = profilesByUid[msg.senderId];
              const displaySender = senderProfile?.name || msg.senderName;
              const isDeletingThis = deletingMessageId === msg.id;

              return (
                <div key={msg.id}>
                  {showDateDivider && (
                    <div className="flex justify-center my-4">
                      <span className="bg-white/95 text-slate-500 text-xs font-medium px-3 py-1 rounded-lg shadow-sm">
                        {currentDay}
                      </span>
                    </div>
                  )}

                  <div className={`group flex items-center gap-1.5 ${isOwn ? 'justify-end' : 'justify-start'}`}>
                    {isOwn && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteMsg(msg)}
                        disabled={Boolean(deletingMessageId)}
                        aria-label="Delete sent message"
                        title="Delete message"
                        className="p-1.5 rounded-full text-slate-400 hover:text-red-600 hover:bg-white shadow-none hover:shadow-sm opacity-75 sm:opacity-35 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-all shrink-0 cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <div
                      className={`max-w-[85%] sm:max-w-[70%] px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words transition-opacity ${
                        isDeletingThis ? 'opacity-50' : ''
                      } ${
                        isOwn
                          ? 'bg-blue-600 text-white rounded-2xl rounded-br-sm shadow-sm'
                          : 'bg-white text-slate-800 shadow-sm rounded-2xl rounded-bl-sm'
                      }`}
                    >
                      {!isOwn && chat.isGroup && (
                        <div className="text-xs font-semibold text-blue-600 mb-0.5">
                          {displaySender}
                        </div>
                      )}

                      <div className="flex flex-wrap items-end gap-x-2.5 gap-y-1">
                        <span className="min-w-0">{msg.text}</span>
                        <span
                          className={`text-xs tabular-nums ml-auto shrink-0 leading-none pb-0.5 ${
                            isOwn ? 'text-blue-100' : 'text-slate-400'
                          }`}
                        >
                          {formatMessageTime(msg)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteMsg && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => {
            if (!deletingMessageId) setConfirmDeleteMsg(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-message-title"
        >
          <div
            className="w-full max-w-sm bg-white rounded-xl shadow-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-blue-600 text-white flex items-center justify-between gap-3">
              <h2 id="delete-message-title" className="text-sm font-semibold text-white">
                Delete message?
              </h2>
              <button
                type="button"
                onClick={() => setConfirmDeleteMsg(null)}
                disabled={Boolean(deletingMessageId)}
                aria-label="Close modal"
                className="p-1 text-white/90 hover:text-white hover:bg-blue-700 rounded-full transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5">
              <p className="text-sm text-slate-700 leading-relaxed">
                This message will be permanently deleted for everyone in this chat.
              </p>
              <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-600 line-clamp-3 break-words">
                “{confirmDeleteMsg.text}”
              </div>

              <div className="mt-5 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteMsg(null)}
                  disabled={Boolean(deletingMessageId)}
                  className="min-h-[38px] px-4 py-1.5 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-full transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDelete()}
                  disabled={Boolean(deletingMessageId)}
                  className="min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-1.5 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-full transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {deletingMessageId ? (
                    <>
                      <span
                        className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin"
                        aria-hidden="true"
                      />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clear Chat Confirmation Modal */}
      {confirmClearChat && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => {
            if (!clearingChat) setConfirmClearChat(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-chat-title"
        >
          <div
            className="w-full max-w-sm bg-white rounded-xl shadow-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-blue-600 text-white flex items-center justify-between gap-3">
              <h2 id="clear-chat-title" className="text-sm font-semibold text-white">
                Clear this chat?
              </h2>
              <button
                type="button"
                onClick={() => setConfirmClearChat(false)}
                disabled={clearingChat}
                aria-label="Close modal"
                className="p-1 text-white/90 hover:text-white hover:bg-blue-700 rounded-full transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5">
              <p className="text-sm text-slate-700 leading-relaxed">
                All older messages in this conversation will be cleared from your view. New messages will still appear here.
              </p>

              <div className="mt-5 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmClearChat(false)}
                  disabled={clearingChat}
                  className="min-h-[38px] px-4 py-1.5 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-full transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmClearChat()}
                  disabled={clearingChat}
                  className="min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-1.5 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-full transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {clearingChat ? (
                    <>
                      <span
                        className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin"
                        aria-hidden="true"
                      />
                      <span>Clearing...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear Chat</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Message Composer */}
      <MessageInput onSend={onSendMessage} sending={sending} />
    </section>
  );
}
