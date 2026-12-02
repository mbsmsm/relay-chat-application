import { useEffect, useState } from 'react';
import { AlertCircle, Bell, LogOut, MailCheck, RefreshCw, X } from 'lucide-react';
import { ChatWindow } from './components/ChatWindow';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Login } from './components/Login';
import { NewChatModal } from './components/NewChatModal';
import { Sidebar } from './components/Sidebar';
import { useAuth } from './hooks/useAuth';
import { useChats } from './hooks/useChats';
import { useMessages } from './hooks/useMessages';
import { playNotificationChime } from './utils/sound';

const BASE_TITLE = 'Relay Chat — Real-Time Messaging';

function ChatApp() {
  const {
    user,
    loading: authLoading,
    actionLoading: authActionLoading,
    error: authError,
    verificationNotice,
    clearError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerification,
    refreshVerification,
    logout,
  } = useAuth();

  const {
    chats,
    chatStatesById,
    profilesByUid,
    unreadCounts,
    totalUnreadCount,
    latestIncomingAlert,
    loading: chatsLoading,
    error: chatsError,
    markChatAsRead,
    clearChatMessages,
    dismissIncomingAlert,
    createDirectChat,
    createGroupChat,
  } = useChats(user);

  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const updateMatch = () => setIsDesktop(media.matches);
    updateMatch();
    media.addEventListener('change', updateMatch);
    return () => media.removeEventListener('change', updateMatch);
  }, []);

  const selectedChat = chats.find((c) => c.id === selectedChatId) ?? null;
  const isSelectedChatVisible = Boolean(selectedChat) && (isDesktop || mobileShowChat);

  useEffect(() => {
    if (!user) {
      setSelectedChatId(null);
      setMobileShowChat(false);
    }
  }, [user]);

  useEffect(() => {
    if (totalUnreadCount > 0) {
      document.title = `(${totalUnreadCount}) ${BASE_TITLE}`;
    } else {
      document.title = BASE_TITLE;
    }
    return () => {
      document.title = BASE_TITLE;
    };
  }, [totalUnreadCount]);

  useEffect(() => {
    if (selectedChat && isSelectedChatVisible) {
      void markChatAsRead(selectedChat);
    }
  }, [
    selectedChat,
    selectedChat?.lastMessageAt,
    selectedChat?.messageCount,
    isSelectedChatVisible,
    markChatAsRead,
  ]);

  useEffect(() => {
    if (!latestIncomingAlert) return;
    const isViewingAlertChat =
      latestIncomingAlert.chatId === selectedChatId && isSelectedChatVisible;

    if (isViewingAlertChat) {
      dismissIncomingAlert();
      return;
    }

    playNotificationChime();
    const timer = window.setTimeout(() => {
      dismissIncomingAlert();
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [latestIncomingAlert, selectedChatId, isSelectedChatVisible, dismissIncomingAlert]);

  const {
    messages,
    loading: messagesLoading,
    sending: messageSending,
    deletingMessageId,
    error: messagesError,
    sendMessage,
    deleteMessage,
  } = useMessages(selectedChat?.id ?? null, user);

  if (authLoading) {
    return (
      <div className="min-h-dvh bg-sky-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
          <div
            className="w-6 h-6 rounded-full border-2 border-blue-600 border-t-transparent animate-spin"
            aria-hidden="true"
          />
          <span>Loading Relay...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Login
        onGoogleSignIn={signInWithGoogle}
        onEmailSignIn={signInWithEmail}
        onEmailSignUp={signUpWithEmail}
        loading={authActionLoading}
        error={authError}
        onClearError={clearError}
      />
    );
  }

  if (!user.emailVerified) {
    return (
      <div className="min-h-dvh bg-sky-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8">
          <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <MailCheck className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900">Verify your email address</h1>
          <p className="text-sm text-slate-500 mt-2 leading-relaxed">
            We sent a verification link to <span className="font-medium text-slate-800">{user.email}</span>.
            Please verify your email to protect your account and start chatting.
          </p>

          {(verificationNotice || authError) && (
            <div
              role="status"
              className={`mt-4 flex items-start gap-2.5 p-3 rounded-lg border text-sm ${
                authError
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-blue-50 border-blue-100 text-blue-800'
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError || verificationNotice}</span>
            </div>
          )}

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={() => void refreshVerification()}
              disabled={authActionLoading}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-full transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {authActionLoading ? (
                <span
                  className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>I’ve Verified — Continue</span>
            </button>

            <button
              type="button"
              onClick={() => void resendVerification()}
              disabled={authActionLoading}
              className="w-full min-h-[42px] px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-full transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Resend Verification Email
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-slate-600 hover:bg-slate-100 text-sm font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSelectChat = (chatId: string) => {
    setSelectedChatId(chatId);
    setMobileShowChat(true);
    if (latestIncomingAlert?.chatId === chatId) {
      dismissIncomingAlert();
    }
  };

  const selectedUnread = selectedChatId ? (unreadCounts[selectedChatId] ?? 0) : 0;
  const otherUnreadCount = Math.max(0, totalUnreadCount - selectedUnread);

  return (
    <main className="relative h-dvh w-full overflow-hidden flex bg-slate-50">
      <div className={`${mobileShowChat ? 'hidden md:flex' : 'flex'} w-full md:w-auto h-full`}>
        <Sidebar
          user={user}
          chats={chats}
          chatStatesById={chatStatesById}
          profilesByUid={profilesByUid}
          unreadCounts={unreadCounts}
          selectedChatId={selectedChatId}
          loading={chatsLoading}
          error={chatsError}
          onSelectChat={handleSelectChat}
          onOpenNewChat={() => setNewChatOpen(true)}
          onLogout={logout}
        />
      </div>

      <div className={`${mobileShowChat ? 'flex' : 'hidden md:flex'} flex-1 h-full min-w-0`}>
        <ChatWindow
          user={user}
          chat={selectedChat}
          messages={messages}
          profilesByUid={profilesByUid}
          clearedAt={selectedChat ? (chatStatesById[selectedChat.id]?.clearedAt ?? null) : null}
          otherUnreadCount={otherUnreadCount}
          loading={messagesLoading}
          sending={messageSending}
          deletingMessageId={deletingMessageId}
          error={messagesError}
          onSendMessage={sendMessage}
          onDeleteMessage={(messageId) => deleteMessage(messageId, selectedChat?.messageCount)}
          onClearChat={() => (selectedChat ? clearChatMessages(selectedChat) : Promise.resolve())}
          onBackMobile={() => setMobileShowChat(false)}
          onOpenNewChat={() => setNewChatOpen(true)}
        />
      </div>

      {latestIncomingAlert &&
        !(latestIncomingAlert.chatId === selectedChatId && isSelectedChatVisible) && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-4 right-4 left-4 sm:left-auto sm:w-88 z-50 bg-white border border-blue-200 rounded-xl shadow-lg p-3.5 flex items-start gap-3"
          >
            <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <button
              type="button"
              onClick={() => handleSelectChat(latestIncomingAlert.chatId)}
              className="flex-1 min-w-0 text-left cursor-pointer"
            >
              <p className="text-xs font-semibold text-blue-600">New message</p>
              <p className="text-sm font-semibold text-slate-900 truncate">
                {latestIncomingAlert.chatTitle}
              </p>
              <p className="text-xs text-slate-600 truncate mt-0.5">
                {latestIncomingAlert.text}
              </p>
            </button>
            <button
              type="button"
              onClick={dismissIncomingAlert}
              aria-label="Dismiss notification"
              className="p-1 text-slate-400 hover:text-slate-700 rounded-full transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

      <NewChatModal
        isOpen={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        onCreateDirect={createDirectChat}
        onCreateGroup={createGroupChat}
        onChatCreated={handleSelectChat}
      />
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ChatApp />
    </ErrorBoundary>
  );
}
