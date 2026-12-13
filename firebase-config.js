// 開発環境のFirebase設定
const developmentConfig = {
  apiKey: "AIzaSyCv0elm4Ua3HJDqPiTPRAr8ln0PYZZMiu4",
  authDomain: "gyotoku-zantou-dev.firebaseapp.com",
  projectId: "gyotoku-zantou-dev",
  storageBucket: "gyotoku-zantou-dev.firebasestorage.app",
  messagingSenderId: "934014496161",
  appId: "1:934014496161:web:14f0853a3e182cdd062fe0"
};

// 本番環境のFirebase設定
const productionConfig = {
  apiKey: "AIzaSyDDACBQ7PnumBBLMzmM46RBODoiFMsR7l4",
  authDomain: "gyotoku-zantou.firebaseapp.com",
  projectId: "gyotoku-zantou",
  storageBucket: "gyotoku-zantou.firebasestorage.app",
  messagingSenderId: "1061971367437",
  appId: "1:1061971367437:web:b9c4da3652e36677332744"
};

// ローカル環境かどうかを判定
const hostname = location.hostname;

const isDevelopment =
  hostname === "localhost" ||
  hostname === "127.0.0.1" ||
  hostname.startsWith("192.168.") ||
  hostname.startsWith("10.") ||
  hostname.startsWith("172.16.") ||
  hostname.startsWith("172.17.") ||
  hostname.startsWith("172.18.") ||
  hostname.startsWith("172.19.") ||
  hostname.startsWith("172.2") ||
  hostname.startsWith("172.30.") ||
  hostname.startsWith("172.31.");

// 環境に応じた設定を出力
export const firebaseConfig = isDevelopment
  ? developmentConfig
  : productionConfig;