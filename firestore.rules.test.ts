/**
 * Security Rules Verification Suite (Phase 0 TDD Spec)
 * Run against Firebase Local Emulator Suite with @firebase/rules-unit-testing.
 */

export const DIRTY_DOZEN_SPECS = [
  { id: 1, name: 'Cross-user PII read on /users/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Blanket list query on /users', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Blanket list query on /emailIndex', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Hijacking another user emailHash in /emailIndex', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection (isAdmin: true) on /users/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Unverified email user creating a chat', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Non-member reading /chats/{chatId}', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Unfiltered list query on /chats without members filter', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Sender UID spoofing in /chats/{chatId}/messages', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Non-member creating message in /chats/{chatId}/messages', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Backdated createdAt timestamp on message creation', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Mutating chat members or createdBy during lastMessage update', expected: 'PERMISSION_DENIED' },
] as const;
