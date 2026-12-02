import { useRef, useState, type KeyboardEvent } from 'react';
import { Send } from 'lucide-react';

interface MessageInputProps {
  onSend: (text: string) => Promise<void>;
  disabled?: boolean;
  sending?: boolean;
}

export function MessageInput({ onSend, disabled = false, sending = false }: MessageInputProps) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const submitMessage = async () => {
    const trimmed = text.trim();
    if (!trimmed || disabled || sending) return;
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    await onSend(trimmed);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitMessage();
    }
  };

  const handleInput = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };

  const canSend = text.trim().length > 0 && !disabled && !sending;

  return (
    <div className="px-3 sm:px-4 py-2.5 bg-white border-t border-slate-200 shrink-0">
      <div className="max-w-4xl mx-auto flex items-end gap-2.5">
        <textarea
          ref={textareaRef}
          rows={1}
          maxLength={2000}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            handleInput();
          }}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder="Type a message"
          aria-label="Message input"
          className="flex-1 min-h-[40px] max-h-[120px] resize-none bg-slate-100 border-0 rounded-full px-4 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow disabled:opacity-60"
        />

        <button
          type="button"
          onClick={() => void submitMessage()}
          disabled={!canSend}
          aria-label="Send message"
          className="w-10 h-10 rounded-full inline-flex items-center justify-center bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          {sending ? (
            <span
              className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin"
              aria-hidden="true"
            />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </div>
    </div>
  );
}
