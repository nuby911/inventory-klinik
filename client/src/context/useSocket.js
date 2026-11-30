import { createContext, useContext } from 'react';

export const SocketContext = createContext(null);
export const SocketAlertContext = createContext(null);

export function useSocket() {
  return useContext(SocketContext);
}

export function useSocketAlerts() {
  return useContext(SocketAlertContext);
}
