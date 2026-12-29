export interface ConsentPreferences {
  marketing?: boolean;
  analytics?: boolean;
  preferences?: boolean;
}

export interface ConsentUpdateOptions {
  persist?: boolean;
  ttlDays?: number;
}

export interface ConsentSignals {
  ad_storage: 'granted' | 'denied';
  ad_user_data: 'granted' | 'denied';
  ad_personalization: 'granted' | 'denied';
  analytics_storage: 'granted' | 'denied';
  functionality_storage: 'granted';
  personalization_storage: 'granted' | 'denied';
  security_storage: 'granted';
}

export interface TAVARDTConsentAPI {
  init(): void;
  buildSignals(preferences?: ConsentPreferences): ConsentSignals;
  updateConsent(preferences: ConsentPreferences, options?: ConsentUpdateOptions): ConsentSignals;
  getConsent(): ConsentPreferences | null;
  resetConsent(): ConsentSignals;
  activateDeferredScripts(preferences: ConsentPreferences): number;
}

declare const TAVARDTConsent: TAVARDTConsentAPI;
export default TAVARDTConsent;

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag?: (...args: unknown[]) => void;
    tavardtUpdateConsent?: (preferences: ConsentPreferences, options?: ConsentUpdateOptions) => ConsentSignals;
    tavardtGetConsent?: () => ConsentPreferences | null;
    tavardtResetConsent?: () => ConsentSignals;
    TAVARDTConsent?: TAVARDTConsentAPI;
  }
}
