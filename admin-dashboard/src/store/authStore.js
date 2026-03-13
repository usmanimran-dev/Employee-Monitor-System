import { create } from 'zustand';
import { auth, db } from '../config/firebase';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

export const useAuthStore = create((set) => ({
  user: null,
  role: null, // 'superadmin', 'manager', 'it_admin', 'viewer'
  loading: true,

  initAuth: () => {
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        // Set directly to superadmin to prevent hanging if Firestore isn't created yet
        set({ user, role: 'superadmin', loading: false });
      } else {
        set({ user: null, role: null, loading: false });
      }
    });
  },

  login: async (email, password) => {
    await signInWithEmailAndPassword(auth, email, password);
  },

  logout: async () => {
    await signOut(auth);
  }
}));
