import { createContext, useContext, useSyncExternalStore } from "react";
import { readJobs, serverJobs, subscribeJobs, type OfflineJob } from "./queue";

function subscribeOnline(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

/** False when the phone says it has no connection (it can still be wrong the other way: a weak signal). */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

/** The jobs waiting on this phone (all users). */
export function useOfflineJobs(): OfflineJob[] {
  return useSyncExternalStore(subscribeJobs, readJobs, serverJobs);
}

/** Who is signed in, so queued changes are only ever sent with their own session. */
export const OfflineUserContext = createContext<string | null>(null);
export const useOfflineUser = () => useContext(OfflineUserContext);
