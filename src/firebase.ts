import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyAA1kZAFsswJempqzKT_RDN1YWCL16XhcI",
  authDomain: "daymark-3cfcf.firebaseapp.com",
  projectId: "daymark-3cfcf",
  storageBucket: "daymark-3cfcf.firebasestorage.app",
  messagingSenderId: "146510936558",
  appId: "1:146510936558:web:96bbb6d2e3962c49fb76ff",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({
  prompt: "select_account",
});
