import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { Chat, ChatReadState, IncomingMessageAlert, PublicProfile } from '../types';
import { hashEmail } from '../utils/crypto';
import {
  handleFirestoreError,
  isPermissionError,
  OperationType,
} from '../utils/firestoreErrors';

export function useChats(user: User | null) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatStatesById, setChatStatesById] = useState<Record<string, ChatReadState>>({});
  const [profilesByUid, setProfilesByUid] = useState<Record<string, PublicProfile>>({});
  const [latestIncomingAlert, setLatestIncomingAlert] = useState<IncomingMessageAlert | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const fetchedUidsRef = useRef<Set<string>>(new Set());
  const prevChatMetaRef = useRef<Map<string, { lastMsgAt: number; count: number; lastMsg: string }> | null>(
    null
  );
  const profilesRef = useRef<Record<string, PublicProfile>>({});

  useEffect(() => {
    profilesRef.current = profilesByUid;
  }, [profilesByUid]);

  if (fatalError) {
    throw fatalError;
  }

  useEffect(() => {
    if (!user || !user.emailVerified) {
      setChats([]);
      setChatStatesById({});
      setLatestIncomingAlert(null);
      prevChatMetaRef.current = null;
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    prevChatMetaRef.current = null;

    const chatsQuery = query(
      collection(db, 'chats'),
      where('members', 'array-contains', user.uid)
    );

    const unsubscribeChats = onSnapshot(
      chatsQuery,
      (snapshot) => {
        const loaded: Chat[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            name: String(data.name ?? 'Conversation'),
            isGroup: Boolean(data.isGroup),
            members: Array.isArray(data.members) ? data.members.map(String) : [],
            createdBy: String(data.createdBy ?? ''),
            createdAt: data.createdAt ?? null,
            lastMessage: String(data.lastMessage ?? ''),
            lastMessageAt: data.lastMessageAt ?? null,
            lastMessageSenderId:
              typeof data.lastMessageSenderId === 'string' ? data.lastMessageSenderId : undefined,
            messageCount:
              typeof data.messageCount === 'number' ? data.messageCount : undefined,
          };
        });

        loaded.sort((a, b) => {
          const timeA = a.lastMessageAt?.toMillis() ?? a.createdAt?.toMillis() ?? 0;
          const timeB = b.lastMessageAt?.toMillis() ?? b.createdAt?.toMillis() ?? 0;
          return timeB - timeA;
        });

        const prevMap = prevChatMetaRef.current;
        if (prevMap !== null) {
          for (const chat of loaded) {
            const nextTime = chat.lastMessageAt?.toMillis() ?? 0;
            const nextCount = chat.messageCount ?? 0;
            const prev = prevMap.get(chat.id);
            const hasNewMessage =
              Boolean(chat.lastMessage) &&
              chat.lastMessageSenderId !== user.uid &&
              (!prev ||
                nextCount > prev.count ||
                nextTime > prev.lastMsgAt ||
                (chat.lastMessage !== prev.lastMsg && prev.lastMsg === ''));

            if (hasNewMessage && !snapshot.metadata.hasPendingWrites) {
              let chatTitle = chat.name;
              if (!chat.isGroup) {
                const otherUid = chat.members.find((uid) => uid !== user.uid);
                chatTitle =
                  (otherUid && profilesRef.current[otherUid]?.name) ||
                  chat.name ||
                  'Direct Message';
              }
              setLatestIncomingAlert({
                id: `${chat.id}-${nextTime || Date.now()}`,
                chatId: chat.id,
                chatTitle,
                text: chat.lastMessage,
              });
              break;
            }
          }
        }

        const nextMap = new Map<string, { lastMsgAt: number; count: number; lastMsg: string }>();
        for (const chat of loaded) {
          nextMap.set(chat.id, {
            lastMsgAt: chat.lastMessageAt?.toMillis() ?? 0,
            count: chat.messageCount ?? 0,
            lastMsg: chat.lastMessage,
          });
        }
        prevChatMetaRef.current = nextMap;

        setChats(loaded);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        if (isPermissionError(err)) {
          try {
            handleFirestoreError(err, OperationType.LIST, 'chats');
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        } else {
          setError(err.message || 'Unable to load your conversations.');
        }
      }
    );

    const statesPath = `users/${user.uid}/chatStates`;
    const unsubscribeStates = onSnapshot(
      collection(db, 'users', user.uid, 'chatStates'),
      (snapshot) => {
        const nextStates: Record<string, ChatReadState> = {};
        for (const docSnap of snapshot.docs) {
          const data = docSnap.data();
          nextStates[docSnap.id] = {
            lastReadAt: data.lastReadAt ?? null,
            lastReadCount: typeof data.lastReadCount === 'number' ? data.lastReadCount : 0,
            clearedAt: data.clearedAt ?? null,
          };
        }
        setChatStatesById(nextStates);
      },
      (err) => {
        if (isPermissionError(err)) {
          try {
            handleFirestoreError(err, OperationType.LIST, statesPath);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
      }
    );

    return () => {
      unsubscribeChats();
      unsubscribeStates();
    };
  }, [user]);

  useEffect(() => {
    if (!user || !user.emailVerified || chats.length === 0) return;

    const missingUids = new Set<string>();
    for (const chat of chats) {
      for (const uid of chat.members) {
        if (!fetchedUidsRef.current.has(uid)) {
          missingUids.add(uid);
        }
      }
    }

    if (missingUids.size === 0) return;

    missingUids.forEach((uid) => fetchedUidsRef.current.add(uid));

    void Promise.all(
      Array.from(missingUids).map(async (uid) => {
        const path = `publicProfiles/${uid}`;
        try {
          const snap = await getDoc(doc(db, 'publicProfiles', uid));
          if (snap.exists()) {
            const data = snap.data();
            return {
              uid,
              name: String(data.name ?? 'Member'),
              photoURL: String(data.photoURL ?? ''),
            } satisfies PublicProfile;
          }
          return null;
        } catch (err) {
          if (isPermissionError(err)) {
            handleFirestoreError(err, OperationType.GET, path);
          }
          return null;
        }
      })
    )
      .then((results) => {
        const updates: Record<string, PublicProfile> = {};
        for (const profile of results) {
          if (profile) {
            updates[profile.uid] = profile;
          }
        }
        if (Object.keys(updates).length > 0) {
          setProfilesByUid((prev) => ({ ...prev, ...updates }));
        }
      })
      .catch((err) => {
        if (err instanceof Error && err.message.startsWith('{')) {
          setFatalError(err);
        }
      });
  }, [chats, user]);

  const unreadCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!user) return counts;

    for (const chat of chats) {
      if (!chat.lastMessage || chat.lastMessageSenderId === user.uid) {
        counts[chat.id] = 0;
        continue;
      }

      const readState = chatStatesById[chat.id];
      const msgTime = chat.lastMessageAt?.toMillis() ?? 0;
      const readTime = readState?.lastReadAt?.toMillis() ?? 0;

      if (readTime > 0 && msgTime > 0 && msgTime <= readTime) {
        counts[chat.id] = 0;
        continue;
      }

      if (typeof chat.messageCount === 'number') {
        const diff = chat.messageCount - (readState?.lastReadCount ?? 0);
        counts[chat.id] = diff > 0 ? diff : readState ? 0 : 1;
      } else {
        counts[chat.id] = !readState || msgTime > readTime ? 1 : 0;
      }
    }

    return counts;
  }, [chats, chatStatesById, user]);

  const totalUnreadCount = useMemo(
    () => Object.values(unreadCounts).reduce((sum, count) => sum + count, 0),
    [unreadCounts]
  );

  const markChatAsRead = useCallback(
    async (chat: Chat) => {
      if (!user || !user.emailVerified) return;
      const statePath = `users/${user.uid}/chatStates/${chat.id}`;
      const targetCount = chat.messageCount ?? 0;
      const existingState = chatStatesById[chat.id];
      const msgTime = chat.lastMessageAt?.toMillis() ?? 0;
      const readTime = existingState?.lastReadAt?.toMillis() ?? 0;

      if (
        existingState &&
        existingState.lastReadCount >= targetCount &&
        (msgTime === 0 || readTime >= msgTime)
      ) {
        return;
      }

      try {
        await setDoc(
          doc(db, 'users', user.uid, 'chatStates', chat.id),
          {
            lastReadAt: serverTimestamp(),
            lastReadCount: targetCount,
          },
          { merge: true }
        );
      } catch (err) {
        if (isPermissionError(err)) {
          handleFirestoreError(err, OperationType.WRITE, statePath);
        }
      }
    },
    [chatStatesById, user]
  );

  const clearChatMessages = useCallback(
    async (chat: Chat) => {
      if (!user || !user.emailVerified) return;
      const statePath = `users/${user.uid}/chatStates/${chat.id}`;
      try {
        await setDoc(
          doc(db, 'users', user.uid, 'chatStates', chat.id),
          {
            lastReadAt: serverTimestamp(),
            lastReadCount: chat.messageCount ?? 0,
            clearedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        if (isPermissionError(err)) {
          handleFirestoreError(err, OperationType.WRITE, statePath);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to clear chat messages.');
        }
      }
    },
    [user]
  );

  const dismissIncomingAlert = useCallback(() => {
    setLatestIncomingAlert(null);
  }, []);

  const lookupUserByEmail = useCallback(async (email: string): Promise<PublicProfile> => {
    const normalized = email.trim().toLowerCase();
    const emailHash = await hashEmail(normalized);
    const path = `emailIndex/${emailHash}`;
    try {
      const snap = await getDoc(doc(db, 'emailIndex', emailHash));
      if (!snap.exists()) {
        throw new Error(
          `No verified account found for "${email.trim()}". They need to sign in to Relay Chat first.`
        );
      }
      const data = snap.data();
      return {
        uid: String(data.uid),
        name: String(data.name ?? normalized),
        photoURL: String(data.photoURL ?? ''),
      };
    } catch (err) {
      if (isPermissionError(err)) {
        handleFirestoreError(err, OperationType.GET, path);
      }
      throw err;
    }
  }, []);

  const createDirectChat = useCallback(
    async (recipientEmail: string): Promise<string> => {
      if (!user) throw new Error('You must be signed in to start a chat.');
      const normalized = recipientEmail.trim().toLowerCase();
      if (!normalized || !normalized.includes('@')) {
        throw new Error('Please enter a valid email address.');
      }
      if (user.email && normalized === user.email.trim().toLowerCase()) {
        throw new Error('Enter another person’s email address to start a 1-on-1 chat.');
      }

      const recipient = await lookupUserByEmail(normalized);
      setProfilesByUid((prev) => ({ ...prev, [recipient.uid]: recipient }));

      const existingDirect = chats.find(
        (c) =>
          !c.isGroup &&
          c.members.length === 2 &&
          c.members.includes(user.uid) &&
          c.members.includes(recipient.uid)
      );
      if (existingDirect) {
        return existingDirect.id;
      }

      try {
        const docRef = await addDoc(collection(db, 'chats'), {
          name: recipient.name.slice(0, 100),
          isGroup: false,
          members: [user.uid, recipient.uid],
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          lastMessage: '',
          lastMessageAt: serverTimestamp(),
          lastMessageSenderId: '',
          messageCount: 0,
        });
        return docRef.id;
      } catch (err) {
        if (isPermissionError(err)) {
          handleFirestoreError(err, OperationType.CREATE, 'chats');
        }
        throw new Error(err instanceof Error ? err.message : 'Failed to create chat.');
      }
    },
    [chats, lookupUserByEmail, user]
  );

  const createGroupChat = useCallback(
    async (groupName: string, memberEmails: string[]): Promise<string> => {
      if (!user) throw new Error('You must be signed in to create a group.');
      const trimmedName = groupName.trim().slice(0, 100);
      if (!trimmedName) {
        throw new Error('Please enter a group name.');
      }

      const uniqueEmails = Array.from(
        new Set(
          memberEmails
            .map((e) => e.trim().toLowerCase())
            .filter((e) => e.length > 0 && e !== user.email?.trim().toLowerCase())
        )
      );

      if (uniqueEmails.length === 0) {
        throw new Error('Add at least one other member email to create a group chat.');
      }
      if (uniqueEmails.length > 49) {
        throw new Error('Groups can have at most 50 members.');
      }

      const lookedUpProfiles = await Promise.all(
        uniqueEmails.map((email) => lookupUserByEmail(email))
      );

      const profileUpdates: Record<string, PublicProfile> = {};
      const memberUids = new Set<string>([user.uid]);
      for (const profile of lookedUpProfiles) {
        memberUids.add(profile.uid);
        profileUpdates[profile.uid] = profile;
      }
      setProfilesByUid((prev) => ({ ...prev, ...profileUpdates }));

      try {
        const docRef = await addDoc(collection(db, 'chats'), {
          name: trimmedName,
          isGroup: true,
          members: Array.from(memberUids),
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          lastMessage: '',
          lastMessageAt: serverTimestamp(),
          lastMessageSenderId: '',
          messageCount: 0,
        });
        return docRef.id;
      } catch (err) {
        if (isPermissionError(err)) {
          handleFirestoreError(err, OperationType.CREATE, 'chats');
        }
        throw new Error(err instanceof Error ? err.message : 'Failed to create group chat.');
      }
    },
    [lookupUserByEmail, user]
  );

  return {
    chats,
    chatStatesById,
    profilesByUid,
    unreadCounts,
    totalUnreadCount,
    latestIncomingAlert,
    loading,
    error,
    markChatAsRead,
    clearChatMessages,
    dismissIncomingAlert,
    createDirectChat,
    createGroupChat,
  };
}
