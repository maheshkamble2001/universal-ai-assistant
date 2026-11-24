import { useSyncExternalStore } from "react";

const initialState = { isSidebarOpen: true };
let state = initialState;
const listeners = new Set();

function emit() {
  listeners.forEach((listener) => listener());
}

export const uiStore = {
  getState: () => state,
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  toggleSidebar() {
    state = { ...state, isSidebarOpen: !state.isSidebarOpen };
    emit();
  },
  setSidebarOpen(isSidebarOpen) {
    state = { ...state, isSidebarOpen: Boolean(isSidebarOpen) };
    emit();
  },
};

export function useUIStore(selector = (value) => value) {
  const snapshot = useSyncExternalStore(uiStore.subscribe, uiStore.getState, uiStore.getState);
  return selector(snapshot);
}
