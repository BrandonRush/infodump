import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

const DISPLAY_MS = 2000;

const NotificationContext = createContext(() => {});

/** Returns `notify(message)`, which shows a short-lived toast. */
export function useNotify() {
  return useContext(NotificationContext);
}

export default function Notification({ body }) {
  return (
    <div className="notification" role="status">
      {body}
    </div>
  );
}

export function NotificationProvider({ children }) {
  const [note, setNote] = useState(null);
  const counter = useRef(0);

  const notify = useCallback(message => {
    counter.current += 1;
    setNote({ id: counter.current, message });
  }, []);

  useEffect(() => {
    if (!note) return undefined;
    const timer = setTimeout(() => setNote(null), DISPLAY_MS);
    return () => clearTimeout(timer);
  }, [note]);

  return (
    <NotificationContext.Provider value={notify}>
      {children}
      {note && <Notification key={note.id} body={note.message} />}
    </NotificationContext.Provider>
  );
}
