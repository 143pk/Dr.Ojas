import React, { useRef, useEffect } from 'react';
import { Send, Square } from 'lucide-react';

interface ChatInputProps {
  input: string;
  setInput: (value: string) => void;
  onSend: (text?: string) => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled?: boolean;
  suggestions?: string[];
}

export const ChatInput: React.FC<ChatInputProps> = ({
  input,
  setInput,
  onSend,
  onStop,
  isStreaming,
  disabled,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [input]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isStreaming) {
        onSend();
      }
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 pb-4 pt-2">
      {/* Input Box */}
      <div className="relative flex items-end bg-white dark:bg-slate-900 rounded-2xl border border-slate-300/80 dark:border-slate-800 shadow-sm focus-within:border-teal-600 dark:focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/20 transition-all p-2">
        <textarea
          ref={textareaRef}
          id="chat-input-textarea"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe your symptoms or ask Dr. Ojas a medical question..."
          disabled={disabled}
          rows={1}
          className="w-full resize-none border-0 bg-transparent px-3 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-0 max-h-40 min-h-[40px]"
        />

        <div className="flex items-center gap-1.5 pl-2 pb-1 shrink-0">
          {isStreaming ? (
            <button
              id="btn-stop-stream"
              onClick={onStop}
              className="p-2 bg-rose-500 hover:bg-rose-600 text-white rounded-xl transition-colors shadow-2xs"
              title="Stop generating"
            >
              <Square className="w-4 h-4 fill-current" />
            </button>
          ) : (
            <button
              id="btn-send-message"
              onClick={() => onSend()}
              disabled={!input.trim() || disabled}
              className={`p-2 rounded-xl transition-all shadow-2xs ${
                input.trim() && !disabled
                  ? 'bg-teal-600 hover:bg-teal-700 text-white cursor-pointer'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
              }`}
              title="Send message to Dr. Ojas"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="text-[11px] text-center text-slate-400 dark:text-slate-500 mt-2">
        Dr. Ojas AI Medical Assistant • Information provided is for educational consultation
      </div>
    </div>
  );
};
