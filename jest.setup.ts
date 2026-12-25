const mockAsyncStorageData = new Map<string, string>();
const mockSecureStoreData = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string): Promise<string | null> => {
      return mockAsyncStorageData.get(key) ?? null;
    }),
    setItem: jest.fn(async (key: string, value: string): Promise<void> => {
      mockAsyncStorageData.set(key, value);
    }),
    removeItem: jest.fn(async (key: string): Promise<void> => {
      mockAsyncStorageData.delete(key);
    }),
    clear: jest.fn(async (): Promise<void> => {
      mockAsyncStorageData.clear();
    }),
  },
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string): Promise<string | null> => {
    return mockSecureStoreData.get(key) ?? null;
  }),
  setItemAsync: jest.fn(async (key: string, value: string): Promise<void> => {
    mockSecureStoreData.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string): Promise<void> => {
    mockSecureStoreData.delete(key);
  }),
}));

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    fetch: jest.fn(async () => ({
      isConnected: true,
      isInternetReachable: true,
      type: 'wifi',
    })),
    addEventListener: jest.fn(() => jest.fn()),
  },
  useNetInfo: jest.fn(() => ({
    isConnected: true,
    isInternetReachable: true,
    type: 'wifi',
  })),
}));

jest.mock('expo-location', () => ({
  Accuracy: {
    Lowest: 1,
    Low: 2,
    Balanced: 3,
    High: 4,
    Highest: 5,
    BestForNavigation: 6,
  },
  hasServicesEnabledAsync: jest.fn(async () => true),
  requestForegroundPermissionsAsync: jest.fn(async () => ({
    status: 'granted',
    granted: true,
  })),
  getCurrentPositionAsync: jest.fn(async () => ({
    coords: {
      latitude: -7.9666,
      longitude: 112.6326,
      altitude: null,
      accuracy: 10,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
    },
    timestamp: Date.now(),
  })),
  watchPositionAsync: jest.fn(async () => ({
    remove: jest.fn(),
  })),
}));

jest.mock('react-native-reanimated', () => {
  const react = jest.requireActual<typeof import('react')>('react');
  const reactNative = jest.requireActual<typeof import('react-native')>('react-native');

  const createLayoutAnimationBuilder = () => ({
    duration: jest.fn().mockReturnThis(),
    delay: jest.fn().mockReturnThis(),
    springify: jest.fn().mockReturnThis(),
  });

  return {
    __esModule: true,
    default: {
      View: reactNative.View,
      Text: reactNative.Text,
      ScrollView: reactNative.ScrollView,
      createAnimatedComponent: <T,>(component: T): T => component,
    },
    View: reactNative.View,
    Text: reactNative.Text,
    ScrollView: reactNative.ScrollView,
    useSharedValue: <T,>(initialValue: T) => {
      const ref = react.useRef({ value: initialValue });
      return ref.current;
    },
    useAnimatedStyle: (updater: () => Record<string, unknown>) => updater(),
    withTiming: <T,>(toValue: T): T => toValue,
    withSpring: <T,>(toValue: T): T => toValue,
    withRepeat: <T,>(animation: T): T => animation,
    cancelAnimation: jest.fn(),
    Easing: {
      ease: jest.fn(),
      cubic: jest.fn(),
      inOut: jest.fn(() => jest.fn()),
      out: jest.fn(() => jest.fn()),
    },
    FadeInUp: createLayoutAnimationBuilder(),
    FadeOutUp: createLayoutAnimationBuilder(),
  };
});

jest.mock('expo-linear-gradient', () => {
  const reactNative = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    LinearGradient: reactNative.View,
  };
});

jest.mock('react-native-svg', () => {
  const reactNative = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: reactNative.View,
    Svg: reactNative.View,
    G: reactNative.View,
    Path: reactNative.View,
    Circle: reactNative.View,
    Ellipse: reactNative.View,
  };
});

jest.mock('@/services/supabaseClient', () => ({
  getSupabaseClient: jest.fn(() => null),
}));

beforeEach(() => {
  mockAsyncStorageData.clear();
  mockSecureStoreData.clear();
});
