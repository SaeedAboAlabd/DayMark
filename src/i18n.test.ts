import { describe, expect, it } from "vitest";
import en from "./i18n/locales/en.json";
import ar from "./i18n/locales/ar.json";
import { detectBrowserLanguage } from "./i18n";

function flatten(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object") return prefix ? [prefix] : [];
  return Object.entries(value).flatMap(([key, child]) => {
    const next = prefix ? `${prefix}.${key}` : key;
    return typeof child === "object" && child !== null ? flatten(child, next) : [next];
  });
}

describe("language detection", () => {
  it("uses Arabic for Arabic browser languages", () => {
    expect(detectBrowserLanguage("ar-SA")).toBe("ar");
    expect(detectBrowserLanguage("ar")).toBe("ar");
  });

  it("falls back to English for all other browser languages", () => {
    expect(detectBrowserLanguage("en-US")).toBe("en");
    expect(detectBrowserLanguage("fr-FR")).toBe("en");
    expect(detectBrowserLanguage("")).toBe("en");
  });
});

describe("translation completeness", () => {
  it("has the same English and Arabic key set", () => {
    expect(flatten(ar).sort()).toEqual(flatten(en).sort());
  });
});
