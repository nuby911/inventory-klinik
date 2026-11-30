import React, { useEffect, useState, useMemo } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './useAuth';
import { SocketContext, SocketAlertContext } from './useSocket';
import { formatTimeWIB } from '../utils/dateUtils';
import { isOtcPrescription } from '../utils/clinicalUtils';

let sharedAudioCtx = null;
function playNotificationTone() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, sharedAudioCtx.currentTime);
    gain.gain.setValueAtTime(0.15, sharedAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, sharedAudioCtx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start();
    osc.stop(sharedAudioCtx.currentTime + 0.6);
  } catch {
    // Browser autoplay policy blocked audio before user gesture
  }
}

export function SocketProvider({ children }) {
  const { currentUser } = useAuth();
  const token = currentUser?.token || null;
  const role = currentUser?.role || null;
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [incomingAlert, setIncomingAlert] = useState(null);

  useEffect(() => {
    if (!token) return undefined;

    const socketUrl = import.meta.env.VITE_WS_URL || window.location.origin;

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
      // Only pharmacy staff need incoming queue alert chime & toast (doctors authored the prescription)
      if (role !== 'apoteker') return;
      const isOtc = isOtcPrescription(newRx);

      setIncomingAlert({
        type: 'prescription:new',
        title: isOtc ? 'Pembelian Umum Baru' : 'E-Resep Baru Diterima',
        message: isOtc
          ? `Pembeli Umum · ${newRx.item_count} item obat`
          : `${newRx.patient_name} (${newRx.medical_record_number}) - ${newRx.item_count} item obat`,
        timestamp: formatTimeWIB(new Date())
      });

      playNotificationTone();
    });

    return () => {
      socketInstance.disconnect();
      setSocket(null);
      setIsConnected(false);
      setIncomingAlert(null);
    };
  }, [token, role]);

  // Split stable socket connection from volatile notification banner state so alert dismissals
  // only re-render TopBar and never cascade across MainApp or active portals.
  const socketValue = useMemo(
    () => ({
      socket: token ? socket : null,
      isConnected: token ? isConnected : false
    }),
    [token, socket, isConnected]
  );

  const alertValue = useMemo(
    () => ({
      incomingAlert: token ? incomingAlert : null,
      setIncomingAlert
    }),
    [token, incomingAlert]
  );

  return (
    <SocketContext.Provider value={socketValue}>
      <SocketAlertContext.Provider value={alertValue}>{children}</SocketAlertContext.Provider>
    </SocketContext.Provider>
  );
}
