export type Role = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  error?: boolean;
}

export type PersonaType = 'default' | 'coder' | 'creative' | 'concise';

export interface PersonaOption {
  id: PersonaType;
  name: string;
  description: string;
  icon: string;
}
