import { useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  updateProfile,
  sendPasswordResetEmail,
  sendEmailVerification,
  type User,
} from "firebase/auth";
import { Settings as SettingsIcon, Download, Upload, UserRound, X } from "lucide-react";
import { auth } from "./firebase";
import { useSettings } from "./settingsContext";
import { readAndResizeImage, saveLocalProfile } from "./profileStorage";

type SettingsPageProps = {
  user: User | null;
  onClose: () => void;
  onExportWorkspace: () => void;
  onExportSavedData: () => void;
  onImportWorkspace: (file: File | undefined) => void;
  onSignOut: () => void;
};

export default function SettingsPage({
  user,
  onClose,
  onExportWorkspace,
  onExportSavedData,
  onImportWorkspace,
  onSignOut,
}: SettingsPageProps) {
  const { t } = useTranslation();
  const { preference, setPreference, scope, profile, setProfile } = useSettings();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [previewAvatar, setPreviewAvatar] = useState(profile.customAvatarDataUrl);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function saveProfile() {
    if (!displayName.trim()) {
      setError(t("settings.nameRequired"));
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (user) await updateProfile(user, { displayName: displayName.trim() });
      const next = { displayName: displayName.trim(), customAvatarDataUrl: previewAvatar };
      saveLocalProfile(scope, next);
      setProfile(next);
      setMessage(t("settings.saved"));
    } catch {
      setError(t("settings.imageError"));
    } finally {
      setBusy(false);
    }
  }

  async function handleImage(event: ChangeEvent<HTMLInputElement>) {
    setError("");
    setMessage("");
    const file = event.target.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setBusy(true);
    try {
      setPreviewAvatar(await readAndResizeImage(file));
    } catch (caught) {
      const reason = caught instanceof Error ? caught.message : "";
      setError(
        reason === "invalid-type"
          ? t("settings.invalidImage")
          : reason === "too-large"
            ? t("settings.imageLarge")
            : t("settings.imageError"),
      );
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    if (!user?.email) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await sendPasswordResetEmail(auth, user.email);
      setMessage(t("auth.resetSent"));
    } catch {
      setError(t("auth.signInError"));
    } finally {
      setBusy(false);
    }
  }

  async function verifyEmail() {
    if (!user) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await sendEmailVerification(user);
      setMessage(t("app.verificationSent"));
    } catch {
      setError(t("app.verificationError"));
    } finally {
      setBusy(false);
    }
  }

  function providerName() {
    if (!user) return t("settings.providerGuest");
    if (user.providerData.some((provider) => provider.providerId === "google.com")) {
      return t("settings.providerGoogle");
    }
    return t("settings.providerPassword");
  }

  const visibleAvatar = previewAvatar || user?.photoURL;

  return (
    <div className="settings-backdrop" role="presentation">
      <section
        className="settings-panel"
        role="dialog"
        aria-modal="true"
        aria-label={t("settings.title")}
      >
        <header className="settings-header">
          <div className="settings-heading">
            <span className="settings-heading-icon">
              <SettingsIcon size={18} />
            </span>
            <h1>{t("settings.title")}</h1>
          </div>
          <button className="icon-button" onClick={onClose} aria-label={t("settings.close")}>
            <X size={19} />
          </button>
        </header>

        <div className="settings-content">
          <section className="settings-section">
            <h2>{t("settings.general")}</h2>
            <div className="settings-row">
              <div>
                <strong>{t("settings.language")}</strong>
                <p>{t("settings.languageDescription")}</p>
              </div>
              <select
                className="form-input settings-select"
                value={preference}
                onChange={(event) => setPreference(event.target.value as "system" | "en" | "ar")}
                aria-label={t("settings.language")}
              >
                <option value="system">{t("settings.system")}</option>
                <option value="en">{t("settings.english")}</option>
                <option value="ar">{t("settings.arabic")}</option>
              </select>
            </div>
          </section>

          <section className="settings-section">
            <h2>{t("settings.profile")}</h2>
            <div className="profile-editor">
              <div className="profile-preview">
                {visibleAvatar ? (
                  <img src={visibleAvatar} alt={t("settings.profilePicture")} />
                ) : (
                  <span>
                    <UserRound size={30} />
                  </span>
                )}
              </div>
              <div className="profile-editor-fields">
                <label htmlFor="display-name">{t("settings.displayName")}</label>
                <input
                  id="display-name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  maxLength={80}
                />
                <div className="profile-avatar-actions">
                  <label className="secondary-button upload-button">
                    <Upload size={15} />
                    {t("settings.upload")}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImage}
                    />
                  </label>
                  {previewAvatar && (
                    <button className="text-button" onClick={() => setPreviewAvatar(undefined)}>
                      {t("settings.remove")}
                    </button>
                  )}
                  {user?.photoURL && !previewAvatar && (
                    <button
                      className="text-button"
                      onClick={() => setPreviewAvatar(user.photoURL ?? undefined)}
                    >
                      {t("settings.restoreGoogle")}
                    </button>
                  )}
                </div>
              </div>
            </div>
            <dl className="profile-facts">
              <div>
                <dt>{t("settings.email")}</dt>
                <dd>{user?.email ?? t("settings.providerGuest")}</dd>
              </div>
              <div>
                <dt>{t("settings.provider")}</dt>
                <dd>{providerName()}</dd>
              </div>
              {user && (
                <div>
                  <dt>{t("settings.verification")}</dt>
                  <dd>{user.emailVerified ? t("settings.verified") : t("settings.notVerified")}</dd>
                </div>
              )}
            </dl>
            <div className="settings-actions">
              <button
                className="secondary-button"
                onClick={() => {
                  setDisplayName(profile.displayName);
                  setPreviewAvatar(profile.customAvatarDataUrl);
                  setError("");
                  setMessage("");
                }}
              >
                {t("settings.cancel")}
              </button>
              <button className="primary-button" onClick={() => void saveProfile()} disabled={busy}>
                {busy ? t("settings.saving") : t("settings.save")}
              </button>
            </div>
          </section>

          <section className="settings-section">
            <h2>{t("settings.dataPrivacy")}</h2>
            <p className="settings-description">{t("settings.localData")}</p>
            <div className="data-actions">
              <button className="secondary-button" onClick={onExportWorkspace}>
                <Download size={15} /> {t("settings.exportWorkspace")}
              </button>
              <label className="secondary-button upload-button">
                <Upload size={15} /> {t("settings.importWorkspace")}
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(event) => onImportWorkspace(event.currentTarget.files?.[0])}
                />
              </label>
              <button className="secondary-button" onClick={onExportSavedData}>
                {t("settings.localBackup")}
              </button>
            </div>
          </section>

          <section className="settings-section">
            <h2>{t("settings.account")}</h2>
            {user ? (
              <div className="account-actions">
                {user.providerData.some((provider) => provider.providerId === "password") && (
                  <button
                    className="secondary-button"
                    onClick={() => void resetPassword()}
                    disabled={busy}
                  >
                    {t("settings.passwordReset")}
                  </button>
                )}
                {!user.emailVerified && (
                  <button
                    className="secondary-button"
                    onClick={() => void verifyEmail()}
                    disabled={busy}
                  >
                    {t("settings.verifyEmail")}
                  </button>
                )}
                <button className="danger-button" onClick={onSignOut}>
                  {t("app.signOut")}
                </button>
              </div>
            ) : (
              <p className="settings-description">{t("settings.guestNotice")}</p>
            )}
          </section>

          {error && (
            <p className="settings-message error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="settings-message success" role="status">
              {message}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
