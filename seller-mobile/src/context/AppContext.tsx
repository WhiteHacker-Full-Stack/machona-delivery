import { PropsWithChildren, createContext, useContext, useEffect, useRef, useState } from 'react';
import i18n from 'i18next';

import { WS_BASE_URL } from '../constants/config';
import { defaultLocale } from '../i18n/translations';
import { notifyIncomingOrder, requestNotificationPermissions } from '../lib/notifications';
import { catalogApi, mergeSessionSnapshot, sellerApi, sellerAuthApi } from '../services/api';
import {
  clearSession,
  getLanguage,
  getPushPreference,
  getSession,
  saveLanguage,
  savePushPreference,
  saveSession,
} from '../services/storage';
import {
  Category,
  Locale,
  SellerAuthResponse,
  SellerHistoryRange,
  SellerOrderDetails,
  SellerOrdersDashboard,
  SellerProfilePayload,
  SellerRegisterPayload,
  SellerSession,
  SellerSnapshot,
  SellerTopupPayload,
  SellerWarningResponse,
} from '../types';

type SellerAppContextValue = {
  session: SellerSession | null;
  categories: Category[];
  locale: Locale;
  notificationsEnabled: boolean;
  isBootstrapping: boolean;
  authLoading: boolean;
  ordersLoading: boolean;
  orderActionLoadingId: string | null;
  ordersDashboard: SellerOrdersDashboard | null;
  incomingOrder: SellerOrderDetails | null;
  historyRange: SellerHistoryRange;
  setLocale: (language: Locale) => Promise<void>;
  setNotificationsEnabled: (enabled: boolean) => Promise<void>;
  setHistoryRange: (range: SellerHistoryRange) => void;
  login: (phone: string) => Promise<SellerAuthResponse>;
  register: (payload: SellerRegisterPayload) => Promise<SellerAuthResponse>;
  refreshSeller: () => Promise<void>;
  refreshOrders: (range?: SellerHistoryRange) => Promise<void>;
  updateProfile: (payload: SellerProfilePayload) => Promise<void>;
  submitTopup: (payload: SellerTopupPayload) => Promise<void>;
  confirmOrder: (orderId: string, estimatedMinutes?: number) => Promise<void>;
  rejectOrder: (orderId: string, message?: string) => Promise<void>;
  sendOrderWarning: (
    orderId: string,
    response: SellerWarningResponse,
    message?: string,
  ) => Promise<void>;
  markOrderReady: (orderId: string) => Promise<void>;
  logout: () => Promise<void>;
};

const SellerAppContext = createContext<SellerAppContextValue | undefined>(undefined);

export const SellerAppProvider = ({ children }: PropsWithChildren) => {
  const [session, setSession] = useState<SellerSession | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);
  const [notificationsEnabled, setNotificationsEnabledState] = useState(false);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderActionLoadingId, setOrderActionLoadingId] = useState<string | null>(null);
  const [ordersDashboard, setOrdersDashboard] = useState<SellerOrdersDashboard | null>(null);
  const [incomingOrder, setIncomingOrder] = useState<SellerOrderDetails | null>(null);
  const [historyRange, setHistoryRange] = useState<SellerHistoryRange>('today');
  const socketRef = useRef<WebSocket | null>(null);
  const seenIncomingOrdersRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const bootstrap = async () => {
      const [storedSession, storedLanguage, storedPush] = await Promise.all([
        getSession(),
        getLanguage(),
        getPushPreference(),
      ]);

      if (storedLanguage) {
        setLocaleState(storedLanguage);
        await i18n.changeLanguage(storedLanguage);
      }

      setNotificationsEnabledState(storedPush);

      if (storedSession) {
        setSession(storedSession);
      }

      setIsBootstrapping(false);
    };

    void bootstrap();
  }, []);

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const result = await catalogApi.getCategories(locale);
        setCategories(result);
      } catch {
        setCategories([]);
      }
    };

    void loadCategories();
  }, [locale]);

  const persistSession = async (nextSession: SellerSession) => {
    setSession(nextSession);
    await saveSession(nextSession);
  };

  const syncIncomingOrder = async (
    dashboard: SellerOrdersDashboard,
    shouldNotify: boolean,
  ) => {
    const nextIncomingOrder = dashboard.pendingOrders[0] ?? null;
    setIncomingOrder(nextIncomingOrder);

    if (!nextIncomingOrder) {
      return;
    }

    if (seenIncomingOrdersRef.current.has(nextIncomingOrder.id)) {
      return;
    }

    seenIncomingOrdersRef.current.add(nextIncomingOrder.id);

    if (!shouldNotify || !notificationsEnabled) {
      return;
    }

    await notifyIncomingOrder(
      'Yangi buyurtma',
      `${nextIncomingOrder.customer.name} • ${nextIncomingOrder.items.length} ta mahsulot`,
    );
  };

  const handleRefreshOrders = async (range = historyRange) => {
    if (!session) {
      return;
    }

    try {
      setOrdersLoading(true);
      const dashboard = await sellerApi.getOrdersDashboard(range, locale, session.token);
      setOrdersDashboard(dashboard);
      await syncIncomingOrder(dashboard, true);
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    if (!session) {
      setOrdersDashboard(null);
      setIncomingOrder(null);
      return;
    }

    void handleRefreshOrders(historyRange);
  }, [historyRange, locale, session?.shop.id, session?.token]);

  useEffect(() => {
    if (!session?.shop.id) {
      socketRef.current?.close();
      socketRef.current = null;
      return;
    }

    const socket = new WebSocket(`${WS_BASE_URL}/ws`);
    socketRef.current = socket;

    socket.onopen = () => {
      socket.send(
        JSON.stringify({
          type: 'subscribe_shop',
          shopId: session.shop.id,
        }),
      );
    };

    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data as string) as {
          type?: string;
          shopId?: string;
        };

        if (message.type === 'shop_update' && message.shopId === session.shop.id) {
          void handleRefreshOrders(historyRange);
        }
      } catch {
        return;
      }
    };

    return () => {
      socket.close();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [historyRange, locale, session?.shop.id, session?.token]);

  const handleSetLocale = async (language: Locale) => {
    setLocaleState(language);
    await i18n.changeLanguage(language);
    await saveLanguage(language);
  };

  const handleSetNotificationsEnabled = async (enabled: boolean) => {
    if (enabled) {
      const permissions = await requestNotificationPermissions();
      if (permissions.status !== 'granted') {
        setNotificationsEnabledState(false);
        await savePushPreference(false);
        return;
      }
    }

    setNotificationsEnabledState(enabled);
    await savePushPreference(enabled);
  };

  const handleLogin = async (phone: string) => {
    setAuthLoading(true);
    try {
      const response = await sellerAuthApi.login(phone, locale);
      await persistSession(response);
      return response;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (payload: SellerRegisterPayload) => {
    setAuthLoading(true);
    try {
      const response = await sellerAuthApi.register(payload, locale);
      await persistSession(response);
      return response;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRefreshSeller = async () => {
    if (!session) {
      return;
    }

    const snapshot = await sellerApi.getMe(locale, session.token);
    await persistSession(mergeSessionSnapshot(session, snapshot));
  };

  const handleUpdateProfile = async (payload: SellerProfilePayload) => {
    if (!session) {
      return;
    }

    const snapshot = await sellerApi.updateProfile(payload, locale, session.token);
    await persistSession(mergeSessionSnapshot(session, snapshot));
  };

  const handleSubmitTopup = async (payload: SellerTopupPayload) => {
    if (!session) {
      return;
    }

    await sellerApi.createTopup(payload, locale, session.token);
    const snapshot = await sellerApi.getMe(locale, session.token);
    await persistSession(mergeSessionSnapshot(session, snapshot));
  };

  const handleConfirmOrder = async (orderId: string, estimatedMinutes?: number) => {
    if (!session) {
      return;
    }

    try {
      setOrderActionLoadingId(orderId);
      await sellerApi.confirmOrder(orderId, { estimatedMinutes }, locale, session.token);
      await handleRefreshOrders(historyRange);
    } finally {
      setOrderActionLoadingId(null);
    }
  };

  const handleRejectOrder = async (orderId: string, message?: string) => {
    if (!session) {
      return;
    }

    try {
      setOrderActionLoadingId(orderId);
      await sellerApi.rejectOrder(orderId, { message }, locale, session.token);
      await handleRefreshOrders(historyRange);
    } finally {
      setOrderActionLoadingId(null);
    }
  };

  const handleSendOrderWarning = async (
    orderId: string,
    response: SellerWarningResponse,
    message?: string,
  ) => {
    if (!session) {
      return;
    }

    try {
      setOrderActionLoadingId(orderId);
      await sellerApi.sendOrderWarning(orderId, { response, message }, locale, session.token);
      await handleRefreshOrders(historyRange);
    } finally {
      setOrderActionLoadingId(null);
    }
  };

  const handleMarkOrderReady = async (orderId: string) => {
    if (!session) {
      return;
    }

    try {
      setOrderActionLoadingId(orderId);
      await sellerApi.markOrderReady(orderId, locale, session.token);
      await handleRefreshOrders(historyRange);
    } finally {
      setOrderActionLoadingId(null);
    }
  };

  const handleLogout = async () => {
    setSession(null);
    setOrdersDashboard(null);
    setIncomingOrder(null);
    socketRef.current?.close();
    socketRef.current = null;
    await clearSession();
  };

  const value = {
    session,
    categories,
    locale,
    notificationsEnabled,
    isBootstrapping,
    authLoading,
    ordersLoading,
    orderActionLoadingId,
    ordersDashboard,
    incomingOrder,
    historyRange,
    setLocale: handleSetLocale,
    setNotificationsEnabled: handleSetNotificationsEnabled,
    setHistoryRange,
    login: handleLogin,
    register: handleRegister,
    refreshSeller: handleRefreshSeller,
    refreshOrders: handleRefreshOrders,
    updateProfile: handleUpdateProfile,
    submitTopup: handleSubmitTopup,
    confirmOrder: handleConfirmOrder,
    rejectOrder: handleRejectOrder,
    sendOrderWarning: handleSendOrderWarning,
    markOrderReady: handleMarkOrderReady,
    logout: handleLogout,
  };

  return <SellerAppContext.Provider value={value}>{children}</SellerAppContext.Provider>;
};

export const useSellerApp = () => {
  const context = useContext(SellerAppContext);

  if (!context) {
    throw new Error('useSellerApp must be used inside SellerAppProvider');
  }

  return context;
};
