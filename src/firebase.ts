import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyALZkJO3WZI3J-1Zm4hR-zsLaeqoW8UwHQ",
  authDomain: "pragyabodha-1.firebaseapp.com",
  projectId: "pragyabodha-1",
  storageBucket: "pragyabodha-1.firebasestorage.app",
  messagingSenderId: "480117101054",
  appId: "1:480117101054:web:80b992d2d8f48e93ce70af",
  measurementId: "G-D67REG5DGR"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const analytics = typeof window !== 'undefined' ? getAnalytics(app) : null;
export const db = getFirestore(app);
export const auth = getAuth(app);

export default app;
