import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const SERVER = 'http://YOUR_PC_IP:5000';

const SocketContext = createContext({ socket: null, connected: false });

export function SocketProvider({ children }) {
    const socketRef = useRef(null);
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        socketRef.current = io(SERVER, { transports: ['websocket'] });

        socketRef.current.on('connect', () => {
            setConnected(true);
        });

        socketRef.current.on('disconnect', () => {
            setConnected(false);
        });

        return () => {
            socketRef.current?.disconnect();
        };
    }, []);

    return (
        <SocketContext.Provider value={{ socket: socketRef.current, connected }}>
            {children}
        </SocketContext.Provider>
    );
}

export function useSocket() {
    return useContext(SocketContext);
}