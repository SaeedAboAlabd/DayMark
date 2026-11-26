import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  browserLocalPersistence,
  sendEmailVerification,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  type User,
} from "firebase/auth";

import { auth, googleProvider } from "./firebase";
import App from "./App";
import "./auth.css";
import { copyGuestDataIfAccountEmpty, GUEST_STORAGE_KEY, storageKeyForUser } from "./taskData";
import { SettingsProvider } from "./settingsContext";
import i18n from "./i18n";

function authErrorMessage(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  const messages: Record<string, string> = {
    "auth/invalid-email": i18n.t("auth.invalidEmail"),
    "auth/invalid-credential": i18n.t("auth.invalidCredential"),
    "auth/user-not-found": i18n.t("auth.invalidCredential"),
    "auth/wrong-password": i18n.t("auth.invalidCredential"),
    "auth/email-already-in-use": i18n.t("auth.emailInUse"),
    "auth/weak-password": i18n.t("auth.weakPassword"),
    "auth/too-many-requests": i18n.t("auth.tooMany"),
    "auth/popup-closed-by-user": i18n.t("auth.popupClosed"),
    "auth/network-request-failed": i18n.t("auth.network"),
    "auth/unauthorized-domain": i18n.t("auth.unauthorized"),
    "auth/operation-not-allowed": i18n.t("auth.operation"),
  };
  return messages[code] ?? i18n.t("auth.signInError");
}

function Login({ onGuest, initialError = "" }: { onGuest: () => void; initialError?: string }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [message, setMessage] = useState("");

  async function run(action: () => Promise<unknown>) {
    setError("");
    setMessage("");
    setBusy(true);

    try {
      await action();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    void run(async () => {
      if (register) {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(credential.user);
        setMessage(t("auth.accountCreated"));
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    });
  }

  function resetPassword() {
    if (!email.trim()) {
      setError(t("auth.emailReset"));
      return;
    }

    void run(async () => {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage(t("auth.resetSent"));
    });
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="auth-logo">✓</span>
          daymark<span>.</span>
        </div>

        <h1>{register ? t("auth.createAccount") : t("auth.welcome")}</h1>

        <p className="auth-subtitle">{t("auth.makeSpace")}</p>

        <button
          className="auth-google"
          disabled={busy}
          onClick={() => void run(() => signInWithPopup(auth, googleProvider))}
        >
          {t("auth.google")}
        </button>

        <div className="auth-divider">{t("auth.emailDivider")}</div>

        <form onSubmit={handleSubmit}>
          <label htmlFor="auth-email">{t("auth.email")}</label>
          <input
            id="auth-email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label htmlFor="auth-password">{t("auth.password")}</label>
          <div className="auth-password-field">
            <input
              id="auth-password"
              type={showPassword ? "text" : "password"}
              placeholder={t("auth.enterPassword")}
              autoComplete={register ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
            <button
              type="button"
              className="auth-password-toggle"
              aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
              onClick={() => setShowPassword((visible) => !visible)}
            >
              {showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
            </button>
          </div>

          {!register && (
            <button type="button" className="auth-link" disabled={busy} onClick={resetPassword}>
              {t("auth.forgot")}
            </button>
          )}

          <button type="submit" className="auth-primary" disabled={busy}>
            {busy ? t("auth.pleaseWait") : register ? t("auth.create") : t("auth.signInButton")}
          </button>
        </form>

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="auth-success" role="status">
            {message}
          </p>
        )}

        <button
          className="auth-link"
          disabled={busy}
          onClick={() => {
            setRegister(!register);
            setError("");
            setMessage("");
          }}
        >
          {register ? t("auth.alreadyAccount") : t("auth.newAccount")}
        </button>

        <hr />

        <button className="auth-guest" disabled={busy} onClick={onGuest}>
          {t("auth.guest")}
        </button>

        <p className="auth-privacy">{t("auth.privacy")}</p>
      </section>
    </main>
  );
}

function AccountWorkspace({ user }: { user: User }) {
  const { t } = useTranslation();
  const storageKey = storageKeyForUser(user.uid);
  const [initialCheck] = useState(() => {
    try {
      return {
        state:
          localStorage.getItem(storageKey) !== null ||
          localStorage.getItem(GUEST_STORAGE_KEY) === null
            ? ("ready" as const)
            : ("choice" as const),
        error: "",
      };
    } catch {
      return {
        state: "error" as const,
        error: t("auth.storageError"),
      };
    }
  });
  const [state, setState] = useState(initialCheck.state);
  const [error, setError] = useState(initialCheck.error);

  function logout() {
    void signOut(auth).catch((err: Error) => {
      window.alert(authErrorMessage(err));
    });
  }

  function copyGuestTasks() {
    try {
      copyGuestDataIfAccountEmpty(localStorage, user.uid);
      setState("ready");
    } catch (copyError) {
      setError(copyError instanceof Error ? copyError.message : t("auth.copyError"));
    }
  }

  if (state === "choice" || state === "error") {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <h1>{state === "choice" ? t("auth.existingTasks") : t("auth.storageUnavailable")}</h1>
          {state === "choice" && (
            <>
              <p>{t("auth.migrationText")}</p>
              <button className="auth-primary" onClick={copyGuestTasks}>
                {t("auth.copyTasks")}
              </button>
              <button className="auth-guest" onClick={() => setState("ready")}>
                {t("auth.newWorkspace")}
              </button>
            </>
          )}
          <button className="auth-link" onClick={logout}>
            {t("app.signOut")}
          </button>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </main>
    );
  }

  return (
    <App
      key={user.uid}
      user={user}
      storageKey={storageKey}
      onAccountClick={logout}
      onSignOut={logout}
      onResendVerification={() => sendEmailVerification(user)}
    />
  );
}

export default function AuthGate() {
  const { t } = useTranslation();
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [showLogin, setShowLogin] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    void setPersistence(auth, browserLocalPersistence)
      .then(() => {
        if (!active) return;
        unsubscribe = onAuthStateChanged(
          auth,
          (currentUser) => {
            setUser(currentUser);
            if (currentUser) setShowLogin(false);
          },
          (error) => {
            setAuthError(authErrorMessage(error));
            setUser(null);
          },
        );
      })
      .catch((error: unknown) => {
        setAuthError(authErrorMessage(error));
        setUser(null);
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  if (user === undefined) {
    return (
      <SettingsProvider user={null}>
        <main className="auth-page">
          {authError ? (
            <p className="auth-error" role="alert">
              {authError}
            </p>
          ) : (
            t("auth.loading")
          )}
        </main>
      </SettingsProvider>
    );
  }

  if (user) {
    return (
      <SettingsProvider user={user}>
        <AccountWorkspace key={user.uid} user={user} />
      </SettingsProvider>
    );
  }

  if (showLogin) {
    return (
      <SettingsProvider user={null}>
        <Login onGuest={() => setShowLogin(false)} initialError={authError} />
      </SettingsProvider>
    );
  }

  return (
    <SettingsProvider user={null}>
      <App
        key="guest"
        user={null}
        storageKey={GUEST_STORAGE_KEY}
        onAccountClick={() => setShowLogin(true)}
      />
    </SettingsProvider>
  );
}
