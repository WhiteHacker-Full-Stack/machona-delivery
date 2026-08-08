import { PropsWithChildren, createContext, useContext, useEffect, useState } from 'react';
import i18n from 'i18next';

import { authApi } from '../services/api';
import { clearSession, getLanguage, getSession, saveLanguage, saveSession } from '../services/storage';
import {
  AccountSnapshot,
  Address,
  AuthResponse,
  AuthSession,
  CartItem,
  DeliveryAddressOption,
  Locale,
  Product,
  RegisterPayload,
  ShopDetails,
  ShopSummary,
} from '../types';
import { defaultLocale } from '../i18n/translations';

type AppContextValue = {
  session: AuthSession | null;
  savedAddresses: Address[];
  locale: Locale;
  isBootstrapping: boolean;
  authLoading: boolean;
  cartItems: CartItem[];
  cartShop: ShopSummary | ShopDetails | null;
  deliveryOptions: DeliveryAddressOption[];
  checkoutAddress: DeliveryAddressOption | null;
  setLocale: (language: Locale) => Promise<void>;
  setDeliveryOptions: (options: DeliveryAddressOption[]) => void;
  setCheckoutAddress: (option: DeliveryAddressOption | null) => void;
  syncAccount: (payload: AccountSnapshot & { token?: string }) => Promise<void>;
  login: (phone: string) => Promise<AuthResponse>;
  register: (payload: RegisterPayload) => Promise<AuthResponse>;
  addToCart: (product: Product, shop: ShopSummary | ShopDetails) => void;
  updateCartItemQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  logout: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

const mapSavedAddressOptions = (addresses: Address[]): DeliveryAddressOption[] =>
  addresses.map((address) => ({
    id: `saved-${address.id}`,
    label: address.name,
    addressText: address.addressText,
    latitude: address.latitude,
    longitude: address.longitude,
    source: 'saved',
  }));

export const AppProvider = ({ children }: PropsWithChildren) => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartShop, setCartShop] = useState<ShopSummary | ShopDetails | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [deliveryOptions, setDeliveryOptionsState] = useState<DeliveryAddressOption[]>([]);
  const [checkoutAddress, setCheckoutAddressState] = useState<DeliveryAddressOption | null>(null);

  useEffect(() => {
    const bootstrap = async () => {
      const [storedSession, storedLanguage] = await Promise.all([getSession(), getLanguage()]);

      if (storedLanguage) {
        setLocaleState(storedLanguage);
        await i18n.changeLanguage(storedLanguage);
      }

      if (storedSession) {
        const storedAddresses =
          storedSession.addresses ??
          (storedSession.defaultAddress ? [storedSession.defaultAddress] : []);
        const normalizedSession: AuthSession = {
          ...storedSession,
          addresses: storedAddresses,
        };

        setSession(normalizedSession);
        setSavedAddresses(storedAddresses);
        const savedOptions = mapSavedAddressOptions(storedAddresses);
        setDeliveryOptionsState(savedOptions);
        setCheckoutAddressState(
          normalizedSession.defaultAddress
            ? savedOptions.find(
                (option) => option.id === `saved-${normalizedSession.defaultAddress?.id}`,
              ) ?? savedOptions[0] ?? null
            : savedOptions[0] ?? null,
        );
      }

      setIsBootstrapping(false);
    };

    void bootstrap();
  }, []);

  const syncAccount = async (
    payload: AccountSnapshot & {
      token?: string;
    },
  ) => {
    const nextToken = payload.token ?? session?.token;
    if (!nextToken) {
      return;
    }

    const nextSession: AuthSession = {
      token: nextToken,
      user: payload.user,
      addresses: payload.addresses,
      defaultAddress: payload.defaultAddress,
    };

    setSession(nextSession);
    await saveSession(nextSession);

    setSavedAddresses(payload.addresses);
    setDeliveryOptionsState((currentOptions) => {
      const currentLocationOption = currentOptions.find((option) => option.source === 'current');
      const nextSavedOptions = mapSavedAddressOptions(payload.addresses);
      return currentLocationOption ? [currentLocationOption, ...nextSavedOptions] : nextSavedOptions;
    });

    setCheckoutAddressState((currentCheckoutAddress) => {
      if (currentCheckoutAddress?.source === 'current') {
        return currentCheckoutAddress;
      }

      if (payload.defaultAddress) {
        return {
          id: `saved-${payload.defaultAddress.id}`,
          label: payload.defaultAddress.name,
          addressText: payload.defaultAddress.addressText,
          latitude: payload.defaultAddress.latitude,
          longitude: payload.defaultAddress.longitude,
          source: 'saved',
        };
      }

      return mapSavedAddressOptions(payload.addresses)[0] ?? null;
    });
  };

  const persistAuth = async (response: AuthResponse) => {
    const nextSession: AuthSession = {
      token: response.token,
      user: response.user,
      addresses: response.addresses,
      defaultAddress: response.defaultAddress,
    };

    setSession(nextSession);
    await saveSession(nextSession);
    setSavedAddresses(nextSession.addresses);

    const savedOptions = mapSavedAddressOptions(nextSession.addresses);
    setDeliveryOptionsState((currentOptions) => {
      const currentLocationOption = currentOptions.find((option) => option.source === 'current');
      return currentLocationOption ? [currentLocationOption, ...savedOptions] : savedOptions;
    });
    setCheckoutAddressState(
      nextSession.defaultAddress
        ? savedOptions.find((option) => option.id === `saved-${nextSession.defaultAddress?.id}`) ??
            savedOptions[0] ??
            null
        : savedOptions[0] ?? null,
    );
  };

  const handleLogin = async (phone: string) => {
    setAuthLoading(true);
    try {
      const response = await authApi.login(phone, locale);
      await persistAuth(response);
      return response;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (payload: RegisterPayload) => {
    setAuthLoading(true);
    try {
      const response = await authApi.register(payload, locale);
      await persistAuth(response);
      return response;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSetLocale = async (language: Locale) => {
    setLocaleState(language);
    await i18n.changeLanguage(language);
    await saveLanguage(language);
  };

  const handleSetDeliveryOptions = (options: DeliveryAddressOption[]) => {
    setDeliveryOptionsState(options);

    if (!checkoutAddress && options[0]) {
      setCheckoutAddressState(options[0]);
      return;
    }

    if (checkoutAddress && !options.some((option) => option.id === checkoutAddress.id)) {
      setCheckoutAddressState(options[0] ?? null);
    }
  };

  const handleSetCheckoutAddress = (option: DeliveryAddressOption | null) => {
    setCheckoutAddressState(option);
  };

  const handleAddToCart = (product: Product, shop: ShopSummary | ShopDetails) => {
    if (cartShop && cartShop.id !== shop.id) {
      setCartItems([{ product, quantity: 1 }]);
      setCartShop(shop);
      return;
    }

    setCartShop(shop);
    setCartItems((currentItems) => {
      const existingItem = currentItems.find((item) => item.product.id === product.id);

      if (existingItem) {
        return currentItems.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }

      return [...currentItems, { product, quantity: 1 }];
    });
  };

  const handleUpdateCartItemQuantity = (productId: string, quantity: number) => {
    setCartItems((currentItems) => {
      const nextItems = currentItems
        .map((item) => (item.product.id === productId ? { ...item, quantity } : item))
        .filter((item) => item.quantity > 0);

      if (nextItems.length === 0) {
        setCartShop(null);
      }

      return nextItems;
    });
  };

  const handleClearCart = () => {
    setCartItems([]);
    setCartShop(null);
  };

  const handleLogout = async () => {
    setSession(null);
    setSavedAddresses([]);
    setCartItems([]);
    setCartShop(null);
    setDeliveryOptionsState([]);
    setCheckoutAddressState(null);
    await clearSession();
  };

  const value = {
    session,
    savedAddresses,
    locale,
    isBootstrapping,
    authLoading,
    cartItems,
    cartShop,
    deliveryOptions,
    checkoutAddress,
    setLocale: handleSetLocale,
    setDeliveryOptions: handleSetDeliveryOptions,
    setCheckoutAddress: handleSetCheckoutAddress,
    syncAccount,
    login: handleLogin,
    register: handleRegister,
    addToCart: handleAddToCart,
    updateCartItemQuantity: handleUpdateCartItemQuantity,
    clearCart: handleClearCart,
    logout: handleLogout,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => {
  const context = useContext(AppContext);

  if (!context) {
    throw new Error('useAppContext must be used inside AppProvider');
  }

  return context;
};
