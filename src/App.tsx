import { useEffect, useState } from 'react';
import { AlertTriangle, Bell, X } from 'lucide-react';
import { ChatWindow } from './components/ChatWindow';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Login } from './components/Login';
import { NewChatModal } from './components/NewChatModal';
import { Sidebar } from './components/Sidebar';
import { isFirebaseConfigured, missingFirebaseVars } from './firebase';
import { useAuth } from './hooks/useAuth';
import { useChats } from './hooks/useChats';
import { useMessages } from './hooks/useMessages';
import { playNotificationChime } from './utils/sound';

const BASE_TITLE = 'Relay Chat — Real-Time Messaging';

function MissingConfigScreen({ missingVars }: { missingVars: string[] }) {
  return (
    <div className="min-h-dvh bg-sky-50 flex items-center justify-center p-4">
      <div
        role="alert"
        className="max-w-lg w-full bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
      >
        <div className="px-6 py-4 bg-blue-600 text-white flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <h1 className="text-base font-semibold">Firebase Configuration Required</h1>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            Relay cannot start because one or more required <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-900 text-xs">VITE_FIREBASE_*</code> environment variables are missing.
          </p>

          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-xs font-semibold text-red-800 uppercase tracking-wide mb-2">
              Missing Environment Variables
            </p>
            <ul className="space-y-1 text-xs font-mono text-red-700">
              {missingVars.map((envKey) => (
                <li key={envKey}>{envKey}</li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Add these variables to your local <code className="px-1 py-0.5 rounded bg-slate-100 text-slate-700">.env</code> file (see <code className="px-1 py-0.5 rounded bg-slate-100 text-slate-700">.env.example</code>) or configure them under <strong>Project Settings → Environment Variables</strong> in Vercel and redeploy.
          </p>
        </div>
      </div>
    </div>
  );
}

function ChatApp() {
  const {
    user,
    loading: authLoading,
    actionLoading: authActionLoading,
    error: authError,
    clearError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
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
    if (!user || !selectedChat || !isSelectedChatVisible) return;
    if ((selectedChat.unreadCount?.[user.uid] ?? 0) > 0) {
      void markChatAsRead(selectedChat);
    }
  }, [
    user,
    selectedChat,
    selectedChat?.unreadCount,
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
  } = useMessages(selectedChat?.id ?? null, user, selectedChat?.members ?? []);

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
          openChatId={isSelectedChatVisible ? selectedChatId : null}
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
  if (!isFirebaseConfigured) {
    return <MissingConfigScreen missingVars={missingFirebaseVars} />;
  }

  return (
    <ErrorBoundary>
      <ChatApp />
    </ErrorBoundary>
  );
}
