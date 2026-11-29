import React, { useEffect, useState, useMemo } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './useAuth';
import { SocketContext } from './useSocket';
import { formatTimeWIB } from '../utils/dateUtils';

export function SocketProvider({ children }) {
  const { currentUser } = useAuth();
  const token = currentUser?.token || null;
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [incomingAlert, setIncomingAlert] = useState(null);

  useEffect(() => {
    if (!token) return undefined;

    const socketUrl =
      import.meta.env.VITE_WS_URL ||
      (window.location.port === '5173' || window.location.port === '3000'
        ? `${window.location.protocol}//${window.location.hostname}:5000`
        : window.location.origin);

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
      const isOtc =
        newRx?.prescription_type === 'otc' ||
        newRx?.doctor_role === 'apoteker' ||
        newRx?.prescription_code?.startsWith('APT-') ||
        newRx?.medical_record_number === 'UMUM';

      setIncomingAlert({
        type: 'prescription:new',
        title: isOtc ? 'Pembelian Umum Baru' : 'E-Resep Baru Diterima',
        message: isOtc
          ? `Pembeli Umum · ${newRx.item_count} item obat`
          : `${newRx.patient_name} (${newRx.medical_record_number}) - ${newRx.item_count} item obat`,
        timestamp: formatTimeWIB(new Date())
      });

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
      setIncomingAlert(null);
    };
  }, [token]);

  const value = useMemo(
    () => ({
      socket: token ? socket : null,
      isConnected: token ? isConnected : false,
      incomingAlert: token ? incomingAlert : null,
      setIncomingAlert
    }),
    [token, socket, isConnected, incomingAlert]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}
