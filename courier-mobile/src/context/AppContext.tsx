import { PropsWithChildren, createContext, useContext, useEffect, useRef, useState } from 'react';
import i18n from 'i18next';
import { Platform } from 'react-native';

import { WS_BASE_URL } from '../constants/config';
import { defaultLocale } from '../i18n/translations';
import { startBackgroundLocationTracking, stopBackgroundLocationTracking } from '../lib/background-location';
import {
  LocationSubscription,
  requestForegroundPermissionsAsync,
  watchPositionAsync,
} from '../lib/location';
import { notifyCourierOrder } from '../lib/notifications';
import { ApiRequestError, courierApi, courierAuthApi, mergeSessionSnapshot } from '../services/api';
import {
  clearSession,
  getLanguage,
  getSession,
  saveLanguage,
  saveSession,
} from '../services/storage';
import {
  CourierActiveOrder,
  CourierAuthResponse,
  CourierMapSnapshot,
  CourierOffer,
  CourierOrdersDashboard,
  CourierProfilePayload,
  CourierRegisterPayload,
  CourierSession,
  CourierTopupPayload,
  CourierWarningResponse,
  Locale,
  MapPoint,
} from '../types';

type CourierAppContextValue = {
  session: CourierSession | null;
  locale: Locale;
  isBootstrapping: boolean;
  authLoading: boolean;
  savingProfile: boolean;
  submittingTopup: boolean;
  ordersLoading: boolean;
  mapLoading: boolean;
  orderActionLoadingId: string | null;
  locationSyncing: boolean;
  backgroundTrackingEnabled: boolean;
  locationError: string | null;
  incomingOffer: CourierOffer | null;
  activeOrder: CourierActiveOrder | null;
  mapSnapshot: CourierMapSnapshot | null;
  locationTrail: MapPoint[];
  responseLimitSeconds: number;
  warningThresholdSeconds: number;
  setLocale: (language: Locale) => Promise<void>;
  login: (phone: string) => Promise<CourierAuthResponse>;
  register: (payload: CourierRegisterPayload) => Promise<CourierAuthResponse>;
  refreshCourier: () => Promise<void>;
  refreshOrders: () => Promise<void>;
  refreshMap: () => Promise<void>;
  updateProfile: (payload: CourierProfilePayload) => Promise<void>;
  setOnlineStatus: (isOnline: boolean) => Promise<void>;
  submitTopup: (payload: CourierTopupPayload) => Promise<void>;
  acceptOrder: (orderId: string) => Promise<void>;
  skipOrder: (orderId: string, reason?: string) => Promise<void>;
  markArrived: (orderId: string) => Promise<void>;
  markPickedUp: (orderId: string) => Promise<void>;
  markDelivered: (orderId: string) => Promise<void>;
  sendWarning: (orderId: string, response: CourierWarningResponse, message?: string) => Promise<void>;
  logout: () => Promise<void>;
};

const CourierAppContext = createContext<CourierAppContextValue | undefined>(undefined);
const MAP_RADIUS_METERS = 5_000;

export const CourierAppProvider = ({ children }: PropsWithChildren) => {
  const [session, setSession] = useState<CourierSession | null>(null);
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [submittingTopup, setSubmittingTopup] = useState(false);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [mapLoading, setMapLoading] = useState(false);
  const [orderActionLoadingId, setOrderActionLoadingId] = useState<string | null>(null);
  const [locationSyncing, setLocationSyncing] = useState(false);
  const [backgroundTrackingEnabled, setBackgroundTrackingEnabled] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [incomingOffer, setIncomingOffer] = useState<CourierOffer | null>(null);
  const [activeOrder, setActiveOrder] = useState<CourierActiveOrder | null>(null);
  const [mapSnapshot, setMapSnapshot] = useState<CourierMapSnapshot | null>(null);
  const [locationTrail, setLocationTrail] = useState<MapPoint[]>([]);
  const [responseLimitSeconds, setResponseLimitSeconds] = useState(30);
  const [warningThresholdSeconds, setWarningThresholdSeconds] = useState(30);
  const locationSubscriptionRef = useRef<LocationSubscription | null>(null);
  const locationRequestInFlightRef = useRef(false);
  const socketRef = useRef<WebSocket | null>(null);
  const sessionRef = useRef<CourierSession | null>(null);
  const lastOfferIdRef = useRef<string | null>(null);

  const appendTrailPoint = (point: MapPoint) => {
    setLocationTrail((current) => {
      const lastPoint = current[current.length - 1] ?? null;

      if (
        lastPoint &&
        Math.abs(lastPoint.latitude - point.latitude) + Math.abs(lastPoint.longitude - point.longitude) <
          0.00004
      ) {
        return current;
      }

      return [...current, point].slice(-60);
    });
  };

  const syncSessionTrail = (nextSession: CourierSession) => {
    if (!nextSession.location) {
      return;
    }

    appendTrailPoint({
      latitude: nextSession.location.latitude,
      longitude: nextSession.location.longitude,
    });
  };

  const persistSession = async (nextSession: CourierSession) => {
    sessionRef.current = nextSession;
    setSession(nextSession);
    syncSessionTrail(nextSession);
    await saveSession(nextSession);
  };

  const syncOrdersDashboard = (dashboard: CourierOrdersDashboard, shouldNotify: boolean) => {
    setIncomingOffer(dashboard.incomingOffer);
    setActiveOrder(dashboard.activeOrder);
    setResponseLimitSeconds(dashboard.responseLimitSeconds);
    setWarningThresholdSeconds(dashboard.warningThresholdSeconds);

    if (shouldNotify && dashboard.incomingOffer && lastOfferIdRef.current !== dashboard.incomingOffer.id) {
      lastOfferIdRef.current = dashboard.incomingOffer.id;
      void notifyCourierOrder(
        'Yangi zakaz',
        `${dashboard.incomingOffer.shop.name} -> ${dashboard.incomingOffer.customer.name}`,
      );
    }

    if (!dashboard.incomingOffer) {
      lastOfferIdRef.current = null;
    }
  };

  useEffect(() => {
    const bootstrap = async () => {
      const [storedSession, storedLanguage] = await Promise.all([getSession(), getLanguage()]);

      if (storedLanguage) {
        setLocaleState(storedLanguage);
        await i18n.changeLanguage(storedLanguage);
      }

      if (storedSession) {
        sessionRef.current = storedSession;
        setSession(storedSession);
        syncSessionTrail(storedSession);
      }

      setIsBootstrapping(false);
    };

    void bootstrap();
  }, []);

  const handleRefreshMap = async () => {
    if (!sessionRef.current) {
      return;
    }

    try {
      setMapLoading(true);
      const snapshot = await courierApi.getMapOverview(
        MAP_RADIUS_METERS,
        locale,
        sessionRef.current.token,
      );
      setMapSnapshot(snapshot);
    } finally {
      setMapLoading(false);
    }
  };

  const handleRefreshOrders = async (shouldNotify = false) => {
    if (!sessionRef.current) {
      return;
    }

    try {
      setOrdersLoading(true);
      const dashboard = await courierApi.getOrdersDashboard(locale, sessionRef.current.token);
      syncOrdersDashboard(dashboard, shouldNotify);
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    if (!session?.courier.id) {
      socketRef.current?.close();
      socketRef.current = null;
      setIncomingOffer(null);
      setActiveOrder(null);
      setMapSnapshot(null);
      return;
    }

    const socket = new WebSocket(`${WS_BASE_URL}/ws`);
    socketRef.current = socket;

    socket.onopen = () => {
      socket.send(
        JSON.stringify({
          type: 'subscribe_courier',
          courierId: session.courier.id,
        }),
      );

      if (activeOrder?.id) {
        socket.send(
          JSON.stringify({
            type: 'subscribe',
            orderId: activeOrder.id,
          }),
        );
      }
    };

    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data as string) as {
          type?: string;
        };

        if (message.type === 'courier_update' || message.type === 'order_update') {
          void handleRefreshOrders(message.type === 'courier_update');
          void handleRefreshMap();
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
  }, [activeOrder?.id, locale, session?.courier.id]);

  useEffect(() => {
    if (socketRef.current?.readyState === WebSocket.OPEN && activeOrder?.id) {
      socketRef.current.send(
        JSON.stringify({
          type: 'subscribe',
          orderId: activeOrder.id,
        }),
      );
    }
  }, [activeOrder?.id]);

  useEffect(() => {
    if (!session?.courier.isOnline || session.courier.isBlocked) {
      locationSubscriptionRef.current?.remove();
      locationSubscriptionRef.current = null;
      setLocationSyncing(false);
      setBackgroundTrackingEnabled(false);
      void stopBackgroundLocationTracking();
      return;
    }

    let isActive = true;

    const startTracking = async () => {
      const permission = await requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setLocationError('LOCATION_PERMISSION_DENIED');
        setBackgroundTrackingEnabled(false);
        if (sessionRef.current?.token) {
          try {
            const snapshot = await courierApi.updateStatus(false, locale, sessionRef.current.token);
            await persistSession(mergeSessionSnapshot(sessionRef.current, snapshot));
          } catch {
            return;
          }
        }
        return;
      }

      const backgroundStarted =
        Platform.OS === 'web' ? false : await startBackgroundLocationTracking(locale);
      setBackgroundTrackingEnabled(backgroundStarted);
      setLocationError(backgroundStarted ? null : 'BACKGROUND_LOCATION_DENIED');
      setLocationSyncing(true);

      const subscription = await watchPositionAsync(async (position) => {
          if (!isActive || !sessionRef.current?.token || locationRequestInFlightRef.current) {
            return;
          }

          const point = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };

          locationRequestInFlightRef.current = true;
          try {
            const snapshot = await courierApi.updateLocation(point, locale, sessionRef.current.token);
            await persistSession(mergeSessionSnapshot(sessionRef.current, snapshot));
            appendTrailPoint(point);
          } catch (error) {
            if (error instanceof ApiRequestError) {
              setLocationError(error.code);
            } else {
              setLocationError('NETWORK_ERROR');
            }
          } finally {
            locationRequestInFlightRef.current = false;
          }
        });

      if (!isActive) {
        subscription.remove();
        return;
      }

      locationSubscriptionRef.current = subscription;
    };

    void startTracking();

    return () => {
      isActive = false;
      locationSubscriptionRef.current?.remove();
      locationSubscriptionRef.current = null;
      setLocationSyncing(false);
    };
  }, [locale, session?.courier.id, session?.courier.isBlocked, session?.courier.isOnline]);

  const handleSetLocale = async (language: Locale) => {
    setLocaleState(language);
    await i18n.changeLanguage(language);
    await saveLanguage(language);
  };

  const handleLogin = async (phone: string) => {
    setAuthLoading(true);
    try {
      const response = await courierAuthApi.login(phone, locale);
      await persistSession(response);
      await Promise.all([handleRefreshOrders(false), handleRefreshMap()]);
      return response;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (payload: CourierRegisterPayload) => {
    setAuthLoading(true);
    try {
      const response = await courierAuthApi.register(payload, locale);
      await persistSession(response);
      await Promise.all([handleRefreshOrders(false), handleRefreshMap()]);
      return response;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRefreshCourier = async () => {
    if (!sessionRef.current) {
      return;
    }

    const snapshot = await courierApi.getMe(locale, sessionRef.current.token);
    await persistSession(mergeSessionSnapshot(sessionRef.current, snapshot));
  };

  const handleUpdateProfile = async (payload: CourierProfilePayload) => {
    if (!sessionRef.current) {
      return;
    }

    setSavingProfile(true);
    try {
      const snapshot = await courierApi.updateProfile(payload, locale, sessionRef.current.token);
      await persistSession(mergeSessionSnapshot(sessionRef.current, snapshot));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSetOnlineStatus = async (isOnline: boolean) => {
    if (!sessionRef.current) {
      return;
    }

    if (isOnline) {
      const permission = await requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        throw new ApiRequestError('LOCATION_PERMISSION_DENIED', 'Location permission denied');
      }
    }

    const snapshot = await courierApi.updateStatus(isOnline, locale, sessionRef.current.token);
    await persistSession(mergeSessionSnapshot(sessionRef.current, snapshot));
    await Promise.all([handleRefreshOrders(false), handleRefreshMap()]);

    if (!isOnline) {
      setLocationSyncing(false);
      setBackgroundTrackingEnabled(false);
      setLocationError(null);
      await stopBackgroundLocationTracking();
    }
  };

  const handleSubmitTopup = async (payload: CourierTopupPayload) => {
    if (!sessionRef.current) {
      return;
    }

    setSubmittingTopup(true);
    try {
      const snapshot = await courierApi.createTopup(payload, locale, sessionRef.current.token);
      await persistSession(mergeSessionSnapshot(sessionRef.current, snapshot));
    } finally {
      setSubmittingTopup(false);
    }
  };

  const handleAcceptOrder = async (orderId: string) => {
    if (!sessionRef.current) {
      return;
    }

    setOrderActionLoadingId(orderId);
    try {
      const order = await courierApi.acceptOrder(orderId, locale, sessionRef.current.token);
      setIncomingOffer(null);
      setActiveOrder(order);
      lastOfferIdRef.current = null;
      await handleRefreshMap();
    } finally {
      setOrderActionLoadingId(null);
    }
  };

  const handleSkipOrder = async (orderId: string, reason?: string) => {
    if (!sessionRef.current) {
      return;
    }

    setOrderActionLoadingId(orderId);
    try {
      const dashboard = await courierApi.skipOrder(orderId, reason, locale, sessionRef.current.token);
      syncOrdersDashboard(dashboard, false);
      await handleRefreshMap();
    } finally {
      setOrderActionLoadingId(null);
    }
  };

  const handleMarkArrived = async (orderId: string) => {
    if (!sessionRef.current) {
      return;
    }

    setOrderActionLoadingId(orderId);
    try {
      const order = await courierApi.markArrived(orderId, locale, sessionRef.current.token);
      setActiveOrder(order);
      await handleRefreshMap();
    } finally {
      setOrderActionLoadingId(null);
    }
  };

  const handleMarkPickedUp = async (orderId: string) => {
    if (!sessionRef.current) {
      return;
    }

    setOrderActionLoadingId(orderId);
    try {
      const order = await courierApi.markPickedUp(orderId, locale, sessionRef.current.token);
      setActiveOrder(order);
      await handleRefreshMap();
    } finally {
      setOrderActionLoadingId(null);
    }
  };

  const handleMarkDelivered = async (orderId: string) => {
    if (!sessionRef.current) {
      return;
    }

    setOrderActionLoadingId(orderId);
    try {
      const dashboard = await courierApi.markDelivered(orderId, locale, sessionRef.current.token);
      syncOrdersDashboard(dashboard, false);
      await Promise.all([handleRefreshCourier(), handleRefreshMap()]);
    } finally {
      setOrderActionLoadingId(null);
    }
  };

  const handleSendWarning = async (
    orderId: string,
    response: CourierWarningResponse,
    message?: string,
  ) => {
    if (!sessionRef.current) {
      return;
    }

    setOrderActionLoadingId(orderId);
    try {
      const order = await courierApi.sendWarning(
        orderId,
        {
          response,
          message,
        },
        locale,
        sessionRef.current.token,
      );
      setActiveOrder(order);
      await handleRefreshMap();
    } finally {
      setOrderActionLoadingId(null);
    }
  };

  const handleLogout = async () => {
    locationSubscriptionRef.current?.remove();
    locationSubscriptionRef.current = null;
    socketRef.current?.close();
    socketRef.current = null;
    sessionRef.current = null;
    setSession(null);
    setMapSnapshot(null);
    setLocationTrail([]);
    setLocationError(null);
    setIncomingOffer(null);
    setActiveOrder(null);
    setBackgroundTrackingEnabled(false);
    await stopBackgroundLocationTracking();
    await clearSession();
  };

  return (
    <CourierAppContext.Provider
      value={{
        session,
        locale,
        isBootstrapping,
        authLoading,
        savingProfile,
        submittingTopup,
        ordersLoading,
        mapLoading,
        orderActionLoadingId,
        locationSyncing,
        backgroundTrackingEnabled,
        locationError,
        incomingOffer,
        activeOrder,
        mapSnapshot,
        locationTrail,
        responseLimitSeconds,
        warningThresholdSeconds,
        setLocale: handleSetLocale,
        login: handleLogin,
        register: handleRegister,
        refreshCourier: handleRefreshCourier,
        refreshOrders: () => handleRefreshOrders(false),
        refreshMap: handleRefreshMap,
        updateProfile: handleUpdateProfile,
        setOnlineStatus: handleSetOnlineStatus,
        submitTopup: handleSubmitTopup,
        acceptOrder: handleAcceptOrder,
        skipOrder: handleSkipOrder,
        markArrived: handleMarkArrived,
        markPickedUp: handleMarkPickedUp,
        markDelivered: handleMarkDelivered,
        sendWarning: handleSendWarning,
        logout: handleLogout,
      }}
    >
      {children}
    </CourierAppContext.Provider>
  );
};

export const useCourierApp = () => {
  const context = useContext(CourierAppContext);

  if (!context) {
    throw new Error('useCourierApp must be used inside CourierAppProvider');
  }

  return context;
};
