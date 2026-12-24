import { createContext, useContext, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { User } from './api';

type AuthContextValue = {
  user: User | null;
  signIn: (user: User) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const SESSION_KEY = 'session';

// Accès sûrs à localStorage : si le stockage est inaccessible (SecurityError,
// quota...), on avale l'erreur et l'application fonctionne sans persistance.
const storage = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Stockage indisponible : la session ne sera pas gardée.
    }
  },
  remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // Stockage indisponible : rien à supprimer.
    }
  },
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

// Relit la session au démarrage. Toute valeur invalide est ignorée et supprimée.
function readSession(): User | null {
  const raw = storage.get(SESSION_KEY);
  if (raw === null) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
      const { email, name } = data as Record<string, unknown>;
      if (isNonEmptyString(email) && isNonEmptyString(name)) {
        return { email, name };
      }
    }
  } catch {
    // JSON corrompu : on repart sans session.
  }
  storage.remove(SESSION_KEY);
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(readSession);

  // On n'enregistre que l'email et le nom, jamais le mot de passe.
  const signIn = (next: User) => {
    const session: User = { email: next.email, name: next.name };
    storage.set(SESSION_KEY, JSON.stringify(session));
    setUser(session);
  };

  const signOut = () => {
    storage.remove(SESSION_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>');
  return ctx;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
