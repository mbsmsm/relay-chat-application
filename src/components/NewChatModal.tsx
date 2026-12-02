import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AlertCircle, Plus, Trash2, Users, X } from 'lucide-react';

interface NewChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateDirect: (email: string) => Promise<string>;
  onCreateGroup: (name: string, memberEmails: string[]) => Promise<string>;
  onChatCreated: (chatId: string) => void;
}

export function NewChatModal({
  isOpen,
  onClose,
  onCreateDirect,
  onCreateGroup,
  onChatCreated,
}: NewChatModalProps) {
  const [tab, setTab] = useState<'direct' | 'group'>('direct');
  const [directEmail, setDirectEmail] = useState('');
  const [groupName, setGroupName] = useState('');
  const [memberEmailInput, setMemberEmailInput] = useState('');
  const [memberEmails, setMemberEmails] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, submitting]);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setDirectEmail('');
    setGroupName('');
    setMemberEmailInput('');
    setMemberEmails([]);
    setError(null);
    onClose();
  };

  const addMemberEmail = () => {
    const normalized = memberEmailInput.trim().toLowerCase();
    if (!normalized) return;
    if (!normalized.includes('@')) {
      setError('Enter a valid email address before adding.');
      return;
    }
    if (memberEmails.includes(normalized)) {
      setError('That email is already in the member list.');
      return;
    }
    setError(null);
    setMemberEmails((prev) => [...prev, normalized]);
    setMemberEmailInput('');
  };

  const handleMemberInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addMemberEmail();
    }
  };

  const removeMemberEmail = (email: string) => {
    setMemberEmails((prev) => prev.filter((item) => item !== email));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      if (tab === 'direct') {
        const chatId = await onCreateDirect(directEmail);
        onChatCreated(chatId);
        resetAndClose();
      } else {
        const pendingEmail = memberEmailInput.trim().toLowerCase();
        const finalEmails = pendingEmail
          ? Array.from(new Set([...memberEmails, pendingEmail]))
          : memberEmails;

        const chatId = await onCreateGroup(groupName, finalEmails);
        onChatCreated(chatId);
        resetAndClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create conversation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={() => {
        if (!submitting) resetAndClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-chat-modal-title"
    >
      <div
        className="w-full max-w-md bg-white rounded-xl shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-blue-600 text-white flex items-center justify-between gap-3">
          <h2 id="new-chat-modal-title" className="text-base font-semibold text-white">
            Start a new conversation
          </h2>
          <button
            type="button"
            onClick={resetAndClose}
            disabled={submitting}
            aria-label="Close modal"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-white/90 hover:text-white hover:bg-blue-700 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          <div
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-5"
            role="tablist"
            aria-label="Conversation type"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'direct'}
              onClick={() => {
                setTab('direct');
                setError(null);
              }}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'direct'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              One-to-One
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'group'}
              onClick={() => {
                setTab('group');
                setError(null);
              }}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'group'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Group Chat
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {tab === 'direct' ? (
              <div>
                <label
                  htmlFor="direct-email"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Recipient email address
                </label>
                <input
                  id="direct-email"
                  type="email"
                  required
                  value={directEmail}
                  onChange={(e) => setDirectEmail(e.target.value)}
                  placeholder="teammate@company.com"
                  autoFocus
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-slate-100 border-0 rounded-lg text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-slate-500 mt-1.5">
                  The recipient must have signed in to Relay at least once with this email.
                </p>
              </div>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="group-name"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Group name
                  </label>
                  <input
                    id="group-name"
                    type="text"
                    required
                    maxLength={100}
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Product Launch"
                    autoFocus
                    className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-slate-100 border-0 rounded-lg text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="group-member-email"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Add members by email
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="group-member-email"
                      type="email"
                      value={memberEmailInput}
                      onChange={(e) => setMemberEmailInput(e.target.value)}
                      onKeyDown={handleMemberInputKeyDown}
                      placeholder="member@company.com"
                      className="flex-1 min-h-[42px] px-3.5 py-2 text-sm bg-slate-100 border-0 rounded-lg text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={addMemberEmail}
                      className="min-h-[42px] px-3.5 py-2 inline-flex items-center gap-1 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Add
                    </button>
                  </div>
                </div>

                {memberEmails.length > 0 && (
                  <div className="border border-slate-100 rounded-lg divide-y divide-slate-100 max-h-40 overflow-y-auto">
                    {memberEmails.map((email) => (
                      <div
                        key={email}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-sm text-slate-800"
                      >
                        <span className="truncate">{email}</span>
                        <button
                          type="button"
                          onClick={() => removeMemberEmail(email)}
                          aria-label={`Remove ${email}`}
                          className="p-1.5 text-slate-400 hover:text-red-700 rounded-lg transition-colors shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={resetAndClose}
                disabled={submitting}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-full transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <span
                      className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin"
                      aria-hidden="true"
                    />
                    <span>Creating...</span>
                  </>
                ) : tab === 'direct' ? (
                  <span>Start Chat</span>
                ) : (
                  <>
                    <Users className="w-4 h-4" />
                    <span>Create Group</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
