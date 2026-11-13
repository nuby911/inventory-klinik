import React, { createContext, useEffect, useState, useMemo } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './useAuth';

export const SocketContext = createContext(null);
import { formatTimeWIB } from '../utils/dateUtils';

export function SocketProvider({ children }) {
  const { currentUser } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [incomingAlert, setIncomingAlert] = useState(null);

  useEffect(() => {
    const token = currentUser?.token;
    if (!token) {
      setSocket(null);
      setIsConnected(false);
      return;
    }

    // Connect to backend port 5000 in local dev, or current origin in production
    const socketUrl = import.meta.env.VITE_WS_URL || (
      window.location.port === '5173' || window.location.port === '3000'
        ? `${window.location.protocol}//${window.location.hostname}:5000`
        : window.location.origin
    );

    const socketInstance = io(socketUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      auth: { token }
    });

    socketInstance.on('connect', () => {
      setIsConnected(true);
      setSocket(socketInstance);
    });

    socketInstance.on('disconnect', () => {
      setIsConnected(false);
    });

    socketInstance.on('prescription:new', (newRx) => {
      setIncomingAlert({
        type: 'prescription:new',
        title: 'E-Resep Baru Diterima',
        message: `${newRx.patient_name} (${newRx.medical_record_number}) - ${newRx.item_count} item obat`,
        timestamp: formatTimeWIB(new Date()),
      });

      // Play soft notification beep using Web Audio API (safely closed on ended)
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const audioCtx = new AudioCtx();
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
          gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.6);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.onended = () => {
            audioCtx.close().catch(() => {});
          };
          osc.start();
          osc.stop(audioCtx.currentTime + 0.6);
        }
      } catch (e) {
        console.log('Audio context play failed:', e);
      }
    });

    return () => {
      socketInstance.disconnect();
      setSocket(null);
      setIsConnected(false);
    };
  }, [currentUser?.token]);

  const value = useMemo(
    () => ({ socket, isConnected, incomingAlert, setIncomingAlert }),
    [socket, isConnected, incomingAlert]
  );

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
}
