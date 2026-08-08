import React, { useState } from 'react';
import Markdown from 'react-markdown';
import { Stethoscope, User, Copy, Check, AlertCircle, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';
import { ChatMessage as ChatMessageType } from '../types';

interface ChatMessageProps {
  message: ChatMessageType;
  onRetry?: () => void;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ message, onRetry }) => {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  const formattedTime = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`flex gap-3 px-4 py-3 max-w-4xl mx-auto w-full ${
        isUser ? 'justify-end' : 'justify-start'
      }`}
      id={`message-${message.id}`}
    >
      {!isUser && (
        <div
          id={`avatar-bot-${message.id}`}
          className="w-8 h-8 rounded-full bg-teal-600/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5 border border-teal-200/50 dark:border-teal-500/20 shadow-sm"
        >
          <Stethoscope className="w-4 h-4" />
        </div>
      )}

      <div
        className={`group relative max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm shadow-sm transition-all ${
          isUser
            ? 'bg-teal-700 text-white rounded-br-xs'
            : message.error
            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/50 rounded-bl-xs'
            : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-800 rounded-bl-xs'
        }`}
      >
        {/* Message Header / Status */}
        {message.error ? (
          <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-medium mb-1" id={`error-header-${message.id}`}>
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Response issue</span>
          </div>
        ) : null}

        {/* Content */}
        <div className="prose dark:prose-invert max-w-none text-sm leading-relaxed overflow-x-auto space-y-2">
          {isUser ? (
            <p className="whitespace-pre-wrap m-0 font-normal">{message.content}</p>
          ) : (
            <div className="markdown-body">
              <Markdown
                components={{
                  code({ node, className, children, ...props }) {
                    const isInline = !className;
                    return isInline ? (
                      <code
                        className="bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded text-xs font-mono"
                        {...props}
                      >
                        {children}
                      </code>
                    ) : (
                      <div className="relative group/code my-2 rounded-lg overflow-hidden bg-slate-950 text-slate-100 text-xs">
                        <pre className="p-3 overflow-x-auto font-mono text-xs leading-relaxed m-0">
                          <code className={className} {...props}>
                            {children}
                          </code>
                        </pre>
                      </div>
                    );
                  },
                  p({ children }) {
                    return <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>;
                  },
                  ul({ children }) {
                    return <ul className="list-disc pl-4 mb-2 space-y-1">{children}</ul>;
                  },
                  ol({ children }) {
                    return <ol className="list-decimal pl-4 mb-2 space-y-1">{children}</ol>;
                  },
                }}
              >
                {message.content || (message.isStreaming ? '...' : '')}
              </Markdown>
              {message.isStreaming && (
                <span className="inline-block w-2 h-4 ml-1 bg-teal-500 animate-pulse vertical-middle rounded-full" />
              )}
            </div>
          )}
        </div>

        {/* Action bar and Footer */}
        <div className="flex items-center justify-between gap-3 mt-2 pt-1 border-t border-black/5 dark:border-white/5 text-[11px] text-slate-400 dark:text-slate-500">
          <span>{formattedTime}</span>

          <div className="flex items-center gap-1 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
            {!isUser && !message.isStreaming && !message.error && (
              <button
                onClick={handleCopy}
                id={`btn-copy-${message.id}`}
                className="p-1 hover:text-slate-700 dark:hover:text-slate-300 transition-colors rounded"
                title="Copy response"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}

            {message.error && onRetry && (
              <button
                onClick={onRetry}
                id={`btn-retry-${message.id}`}
                className="flex items-center gap-1 px-2 py-0.5 bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 rounded text-xs hover:bg-rose-200 dark:hover:bg-rose-900/80 transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            )}
          </div>
        </div>
      </div>

      {isUser && (
        <div
          id={`avatar-user-${message.id}`}
          className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 flex items-center justify-center shrink-0 mt-0.5 border border-slate-300/60 dark:border-slate-700 shadow-sm"
        >
          <User className="w-4 h-4" />
        </div>
      )}
    </motion.div>
  );
};
