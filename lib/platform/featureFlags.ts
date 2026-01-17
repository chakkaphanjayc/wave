///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

export type FeatureFlagKey =
  | "inventory"
  | "catalog"
  | "orders"
  | "payments"
  | "notifications"
  | "reports"
  | "plugins";

export type FeatureFlagMap = Record<FeatureFlagKey, boolean>;

const DEFAULT_FLAGS: FeatureFlagMap = {
  inventory: true,
  catalog: true,
  orders: true,
  payments: false,
  notifications: true,
  reports: false,
  plugins: false,
};

const ENV_PREFIX = "NEXT_PUBLIC_FEATURE_";

const parseEnvFlag = (key: FeatureFlagKey): boolean | null => {
  const envKey = `${ENV_PREFIX}${key.toUpperCase()}`;
  const value = typeof process !== "undefined" ? process.env[envKey] : undefined;
  if (value === undefined) return null;
  return value === "1" || value === "true" || value === "TRUE";
};

export const resolveFeatureFlags = (overrides?: Partial<FeatureFlagMap>): FeatureFlagMap => {
  const fromEnv = (Object.keys(DEFAULT_FLAGS) as FeatureFlagKey[]).reduce((acc, key) => {
    const envValue = parseEnvFlag(key);
    return { ...acc, [key]: envValue ?? DEFAULT_FLAGS[key] };
  }, {} as FeatureFlagMap);

  return { ...fromEnv, ...overrides };
};

export const isFeatureEnabled = (flags: FeatureFlagMap, key: FeatureFlagKey): boolean => {
  return Boolean(flags[key]);
};
