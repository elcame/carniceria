import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const app = initializeApp({
  apiKey: 'AIzaSyBVBUJCwVeoj9XDPsbt3b2i9tXWiTCqAbU',
  authDomain: 'dianeto-carniceria.firebaseapp.com',
  projectId: 'dianeto-carniceria',
  appId: '1:271291771780:web:a2d11663c9f9a671744bd1',
});

export const firebaseAuth = getAuth(app);
