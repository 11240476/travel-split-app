/* 旅遊分帳系統：Firebase App 與 Authentication 初始化（CDN ESM，不載入 analytics） */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';

const firebaseConfig = {
  apiKey: 'AIzaSyDJkkzhnhhnjrcCg4NfyXCnDk2DD6yHSRU',
  authDomain: 'travel-split-app-e9aea.firebaseapp.com',
  projectId: 'travel-split-app-e9aea',
  storageBucket: 'travel-split-app-e9aea.firebasestorage.app',
  messagingSenderId: '783855807134',
  appId: '1:783855807134:web:7a4984792657e35c09a98f',
  measurementId: 'G-N1GNVWCMFT'
};

// 初始化 Firebase App 與 Auth（不載入 analytics）
const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const googleProvider = new GoogleAuthProvider();
// 每次登入都允許使用者選擇 Google 帳號
googleProvider.setCustomParameters({ prompt: 'select_account' });

function serializeUser(user) {
  if (!user) {
    return null;
  }
  return {
    uid: user.uid || '',
    email: user.email || '',
    displayName: user.displayName || '',
    photoURL: user.photoURL || ''
  };
}

/**
 * 透過 Google 彈出視窗登入
 */
async function signInWithGoogle() {
  const credential = await signInWithPopup(auth, googleProvider);
  return serializeUser(credential.user);
}

/**
 * 登出 Firebase Authentication
 */
async function signOutGoogle() {
  await signOut(auth);
}

/**
 * 監聽 Firebase 登入狀態變化
 */
function onAuthChange(callback) {
  return onAuthStateChanged(auth, function (user) {
    callback(serializeUser(user));
  });
}

// 掛載至全域命名空間，供傳統腳本 js/app.js 呼叫
window.TravelSplit = window.TravelSplit || {};
window.TravelSplit.firebase = {
  isReady: true,
  signInWithGoogle: signInWithGoogle,
  signOutGoogle: signOutGoogle,
  onAuthChange: onAuthChange
};

window.dispatchEvent(new CustomEvent('travelsplit:firebase-ready'));
