import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { Notification } from '../types';

interface SocketContextType {
  socket: Socket | null;
  notifications: Notification[];
  unreadCount: number;
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: number) => Promise<void>;
  triggerQueueChange: (branchId: number) => void;
  triggerTransferApproved: (employeeId: number, employeeUserId: number, message: string) => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, apiRequest } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [toastNotification, setToastNotification] = useState<any | null>(null);

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const data = await apiRequest('/notifications');
      setNotifications(data);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  };

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      setNotifications([]);
      return;
    }

    const newSocket = io('http://localhost:5001');
    setSocket(newSocket);

    // Join general user room
    newSocket.emit('join_room', `user_${user.id}`);
    
    // Join branch room if manager or employee
    if (user.branchId) {
      newSocket.emit('join_room', `branch_${user.branchId}`);
    }

    // Fetch initial database notifications
    fetchNotifications();

    // Listen for real-time notifications
    newSocket.on('transfer_notification', (data: any) => {
      setToastNotification(data);
      fetchNotifications();
      // Remove toast after 5s
      setTimeout(() => setToastNotification(null), 6000);
    });

    newSocket.on('queue_updated', () => {
      // Re-trigger callbacks or updates if pages are listening
      window.dispatchEvent(new CustomEvent('queue_updated_event'));
    });

    return () => {
      newSocket.disconnect();
    };
  }, [user]);

  const markAsRead = async (id: number) => {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'PUT' });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const triggerQueueChange = (branchId: number) => {
    if (socket) {
      socket.emit('queue_change', { branchId });
    }
  };

  const triggerTransferApproved = (employeeId: number, employeeUserId: number, message: string) => {
    if (socket) {
      socket.emit('transfer_approved', { employeeId, employeeUserId, message });
    }
  };

  return (
    <SocketContext.Provider value={{
      socket,
      notifications,
      unreadCount,
      fetchNotifications,
      markAsRead,
      triggerQueueChange,
      triggerTransferApproved
    }}>
      {children}
      {toastNotification && (
        <div className="fixed bottom-4 right-4 z-50 bg-slate-900 border-l-4 border-blue-600 text-white p-4 rounded shadow-2xl flex flex-col max-w-sm animate-bounce">
          <div className="flex justify-between items-start">
            <span className="font-bold text-sm text-blue-400">{toastNotification.title}</span>
            <button onClick={() => setToastNotification(null)} className="text-slate-400 hover:text-white ml-2 text-xs">✕</button>
          </div>
          <p className="text-xs mt-1 text-slate-200">{toastNotification.message}</p>
        </div>
      )}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) throw new Error('useSocket must be used within a SocketProvider');
  return context;
};
