import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import ar from "./locales/ar.json";

export type LanguagePreference = "system" | "en" | "ar";
export const LANGUAGE_STORAGE_KEY = "daymark-language-preference";

export function detectBrowserLanguage(
  language = typeof navigator !== "undefined" ? navigator.language : "",
): "en" | "ar" {
  return language.toLowerCase().startsWith("ar") ? "ar" : "en";
}

export function getStoredLanguagePreference(): LanguagePreference {
  try {
    if (typeof localStorage === "undefined") return "system";
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored === "en" || stored === "ar" || stored === "system") return stored;
  } catch {
    // Storage can be unavailable; fall back to browser detection.
  }
  return "system";
}

export function resolveLanguage(preference: LanguagePreference): "en" | "ar" {
  if (preference === "en" || preference === "ar") return preference;
  return detectBrowserLanguage();
}

const initialPreference = getStoredLanguagePreference();
const initialLanguage = resolveLanguage(initialPreference);

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ar: { translation: ar } },
  lng: initialLanguage,
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export function applyDocumentLanguage(language: "en" | "ar") {
  if (typeof document === "undefined") return;
  document.documentElement.lang = language;
  document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
}

applyDocumentLanguage(initialLanguage);

export function setLanguagePreference(preference: LanguagePreference) {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(LANGUAGE_STORAGE_KEY, preference);
  } catch {
    // The active language still works for this session.
  }
  void i18n.changeLanguage(resolveLanguage(preference));
}

export default i18n;
