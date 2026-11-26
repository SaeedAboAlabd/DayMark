import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "firebase/auth";
import i18n, {
  applyDocumentLanguage,
  getStoredLanguagePreference,
  resolveLanguage,
  setLanguagePreference,
  type LanguagePreference,
} from "./i18n";
import { loadLocalProfile, saveLocalProfile, type LocalProfile } from "./profileStorage";

type SettingsContextValue = {
  preference: LanguagePreference;
  setPreference: (preference: LanguagePreference) => void;
  scope: string;
  profile: LocalProfile;
  setProfile: (profile: LocalProfile) => void;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children, user }: { children: ReactNode; user: User | null }) {
  const scope = user?.uid ?? "guest";
  const [preference, updatePreference] = useState(getStoredLanguagePreference);
  const [profile, updateProfileState] = useState<LocalProfile>(() => {
    const saved = loadLocalProfile(scope);
    if (saved) return saved;
    return { displayName: user?.displayName || user?.email || "" };
  });

  useEffect(() => {
    const language = resolveLanguage(preference);
    applyDocumentLanguage(language);
  }, [preference]);

  function setPreference(next: LanguagePreference) {
    updatePreference(next);
    setLanguagePreference(next);
  }

  function setProfile(next: LocalProfile) {
    saveLocalProfile(scope, next);
    updateProfileState(next);
  }

  useEffect(() => {
    const handleLanguageChanged = (language: string) => {
      applyDocumentLanguage(language.startsWith("ar") ? "ar" : "en");
    };
    i18n.on("languageChanged", handleLanguageChanged);
    return () => i18n.off("languageChanged", handleLanguageChanged);
  }, []);

  return (
    <SettingsContext.Provider value={{ preference, setPreference, scope, profile, setProfile }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) throw new Error("useSettings must be used inside SettingsProvider");
  return context;
}
