import { beforeEach, describe, expect, it, vi } from "vitest";
import { profileStorageKey, loadLocalProfile, saveLocalProfile } from "./profileStorage";

describe("account-specific local profile storage", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });
  });
  it("isolates guest and account profiles", () => {
    const guestKey = profileStorageKey("guest");
    const accountKey = profileStorageKey("account-1");

    saveLocalProfile("guest", { displayName: "Guest name" });
    saveLocalProfile("account-1", {
      displayName: "Account name",
      customAvatarDataUrl: "data:image/webp;base64,test",
    });

    expect(loadLocalProfile("guest")?.displayName).toBe("Guest name");
    expect(loadLocalProfile("account-1")).toEqual({
      displayName: "Account name",
      customAvatarDataUrl: "data:image/webp;base64,test",
    });
    expect(guestKey).not.toBe(accountKey);
  });
});
