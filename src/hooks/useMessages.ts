import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase';
import type { Message } from '../types';
import {
  handleFirestoreError,
  isPermissionError,
  OperationType,
} from '../utils/firestoreErrors';

export function useMessages(
  chatId: string | null,
  user: User | null,
  chatMembers: string[] = []
) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  useEffect(() => {
    if (!isFirebaseConfigured || !chatId || !user) {
      setMessages([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const path = `chats/${chatId}/messages`;
    const messagesQuery = query(
      collection(db, 'chats', chatId, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(
      messagesQuery,
      (snapshot) => {
        const loaded: Message[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            text: String(data.text ?? ''),
            senderId: String(data.senderId ?? ''),
            senderName: String(data.senderName ?? 'Unknown'),
            createdAt: data.createdAt ?? null,
          };
        });
        setMessages(loaded);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        if (isPermissionError(err)) {
          try {
            handleFirestoreError(err, OperationType.LIST, path);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        } else {
          setError(err.message || 'Unable to load messages.');
        }
      }
    );

    return () => unsubscribe();
  }, [chatId, user]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      if (!isFirebaseConfigured || !chatId || !user) return;
      const text = rawText.trim().slice(0, 2000);
      if (!text) return;

      setSending(true);
      setError(null);

      const senderName = (user.displayName || user.email?.split('@')[0] || 'User')
        .trim()
        .slice(0, 100);

      const path = `chats/${chatId}/messages`;
      try {
        const batch = writeBatch(db);
        const msgRef = doc(collection(db, 'chats', chatId, 'messages'));
        batch.set(msgRef, {
          text,
          senderId: user.uid,
          senderName,
          createdAt: serverTimestamp(),
        });

        const chatUpdates: Record<string, unknown> = {
          lastMessage: text.slice(0, 200),
          lastMessageAt: serverTimestamp(),
          lastMessageSenderId: user.uid,
          messageCount: increment(1),
        };

        for (const memberUid of chatMembers) {
          if (memberUid !== user.uid) {
            chatUpdates[`unreadCount.${memberUid}`] = increment(1);
          }
        }

        batch.update(doc(db, 'chats', chatId), chatUpdates);
        await batch.commit();
      } catch (err) {
        if (isPermissionError(err)) {
          try {
            handleFirestoreError(err, OperationType.WRITE, path);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        } else {
          setError(err instanceof Error ? err.message : 'Failed to send message.');
        }
      } finally {
        setSending(false);
      }
    },
    [chatId, chatMembers, user]
  );

  const deleteMessage = useCallback(
    async (messageId: string, chatMessageCount?: number) => {
      if (!isFirebaseConfigured || !chatId || !user) return;
      const target = messages.find((m) => m.id === messageId);
      if (!target || target.senderId !== user.uid) return;

      setDeletingMessageId(messageId);
      setError(null);

      const path = `chats/${chatId}/messages/${messageId}`;
      try {
        const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
        const remaining = messages.filter((m) => m.id !== messageId);
        const isLatest = messages[messages.length - 1]?.id === messageId;
        const canDecrement = typeof chatMessageCount === 'number' && chatMessageCount > 0;

        if (!isLatest && !canDecrement) {
          await deleteDoc(msgRef);
          return;
        }

        const batch = writeBatch(db);
        batch.delete(msgRef);

        const chatUpdates: Record<string, unknown> = {};
        if (canDecrement) {
          chatUpdates.messageCount = increment(-1);
        }

        if (isLatest) {
          const prevLast = remaining[remaining.length - 1];
          if (prevLast) {
            chatUpdates.lastMessage = prevLast.text.slice(0, 200);
            chatUpdates.lastMessageSenderId = prevLast.senderId;
          } else {
            chatUpdates.lastMessage = '';
            chatUpdates.lastMessageSenderId = '';
          }
        }

        batch.update(doc(db, 'chats', chatId), chatUpdates);
        await batch.commit();
      } catch (err) {
        if (isPermissionError(err)) {
          try {
            handleFirestoreError(err, OperationType.DELETE, path);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        } else {
          setError(err instanceof Error ? err.message : 'Failed to delete message.');
        }
      } finally {
        setDeletingMessageId(null);
      }
    },
    [chatId, messages, user]
  );

  return {
    messages,
    loading,
    sending,
    deletingMessageId,
    error,
    sendMessage,
    deleteMessage,
  };
}
