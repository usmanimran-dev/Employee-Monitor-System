import { create } from 'zustand';
import { db } from '../config/firebase';
import { collection, query, onSnapshot, orderBy, limit, where } from 'firebase/firestore';

export const useDataStore = create((set, get) => ({
  employees: [],
  screenshots: [], // recent
  unsubEmployees: null,
  unsubScreenshots: null,

  startListening: (role, manageId) => {
    // If we're already listening, don't restart
    if (get().unsubEmployees) return;

    // Build queries based on role
    let empQuery = collection(db, 'employees');
    // For a real scenario, you'd add role filtering here, e.g., if manager, where('managerId', '==', manageId)

    const unEmp = onSnapshot(empQuery, (snapshot) => {
      const emps = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      set({ employees: emps });
    });

    let scQuery = query(collection(db, 'screenshots'), orderBy('timestamp', 'desc'), limit(50));
    const unSc = onSnapshot(scQuery, (snapshot) => {
      const scs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      set({ screenshots: scs });
    });

    set({ unsubEmployees: unEmp, unsubScreenshots: unSc });
  },

  stopListening: () => {
    get().unsubEmployees?.();
    get().unsubScreenshots?.();
    set({ unsubEmployees: null, unsubScreenshots: null });
  }
}));
