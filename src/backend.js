/* Firebase (Auth + Firestore). Everything else imports from "@backend" so the dev stub can stand in for this file. */
import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import "firebase/compat/firestore";

firebase.initializeApp({
  apiKey: "AIzaSyCTEQVBH3D1CXXnNyYp4qq6PmUIIiNrwQY",
  authDomain: "tripkit-fb6c4.firebaseapp.com",
  projectId: "tripkit-fb6c4",
  storageBucket: "tripkit-fb6c4.firebasestorage.app",
  messagingSenderId: "120729115111",
  appId: "1:120729115111:web:6c626184b745938bfbc542",
});

export const auth = firebase.auth();
export const db = firebase.firestore();
try { db.settings({ ignoreUndefinedProperties: true, merge: true }); } catch (e) { console.warn("Settings:", e); }
/* Offline cache: trips stay readable and editable with no connection; writes sync when back online */
try { db.enablePersistence({ synchronizeTabs: true }).catch(e => console.warn("Persistence:", e.code)); } catch (e) { console.warn("Persistence:", e); }

export const FieldValue = firebase.firestore.FieldValue;
export const googleCredential = accessToken => firebase.auth.GoogleAuthProvider.credential(null, accessToken);
/* The same browser key is used for Google Places search — restrict it by HTTP referrer in Google Cloud Console */
export const PLACES_KEY = "AIzaSyCTEQVBH3D1CXXnNyYp4qq6PmUIIiNrwQY";
export const G_CLIENT_ID = "120729115111-2mlpfejv5o79jhrh65ldmh1mcj495msb.apps.googleusercontent.com";
