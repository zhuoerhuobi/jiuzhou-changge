import { createContext } from 'react';
import type { Session } from './session';

interface SessionActions {
  session: Session; loading: boolean; error: string; refresh: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  request: <T>(url: string, method?: string, body?: unknown) => Promise<T>;
}

// Keep the context identity stable when account forms and requests hot-reload.
export const SessionContext = createContext<SessionActions | null>(null);
