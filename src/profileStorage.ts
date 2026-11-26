export type LocalProfile = {
  displayName: string;
  customAvatarDataUrl?: string;
};

export function profileStorageKey(scope: string): string {
  return `daymark-profile-${scope}`;
}

export function loadLocalProfile(scope: string): LocalProfile | null {
  try {
    const value = localStorage.getItem(profileStorageKey(scope));
    if (!value) return null;
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== "object" || parsed === null) return null;
    const record = parsed as { displayName?: unknown; customAvatarDataUrl?: unknown };
    return {
      displayName: typeof record.displayName === "string" ? record.displayName : "",
      ...(typeof record.customAvatarDataUrl === "string"
        ? { customAvatarDataUrl: record.customAvatarDataUrl }
        : {}),
    };
  } catch {
    return null;
  }
}

export function saveLocalProfile(scope: string, profile: LocalProfile): void {
  localStorage.setItem(profileStorageKey(scope), JSON.stringify(profile));
}

export async function readAndResizeImage(file: File, maxBytes = 5 * 1024 * 1024): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("invalid-type");
  }
  if (file.size > maxBytes) throw new Error("too-large");
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read-error"));
    reader.readAsDataURL(file);
  });
  return compressAvatar(source);
}

function compressAvatar(source: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("canvas-error"));
        return;
      }
      const scale = Math.max(size / image.width, size / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
      resolve(canvas.toDataURL("image/webp", 0.82));
    };
    image.onerror = () => reject(new Error("image-error"));
    image.src = source;
  });
}
