'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface AssistantDoctorContextType {
  selectedDoctorId: string | null;
  setSelectedDoctorId: (id: string | null) => void;
}

const AssistantDoctorContext = createContext<AssistantDoctorContextType | undefined>(undefined);

export function AssistantDoctorProvider({ children }: { children: ReactNode }) {
  const [selectedDoctorId, setSelectedDoctorIdState] = useState<string | null>(null);

  useEffect(() => {
    // Load from localStorage on mount
    const saved = localStorage.getItem('chamberly_selected_doctor_id');
    if (saved) {
      setSelectedDoctorIdState(saved);
    }
  }, []);

  const setSelectedDoctorId = (id: string | null) => {
    setSelectedDoctorIdState(id);
    if (id) {
      localStorage.setItem('chamberly_selected_doctor_id', id);
    } else {
      localStorage.removeItem('chamberly_selected_doctor_id');
    }
  };

  return (
    <AssistantDoctorContext.Provider value={{ selectedDoctorId, setSelectedDoctorId }}>
      {children}
    </AssistantDoctorContext.Provider>
  );
}

export function useAssistantDoctor() {
  const context = useContext(AssistantDoctorContext);
  if (context === undefined) {
    throw new Error('useAssistantDoctor must be used within an AssistantDoctorProvider');
  }
  return context;
}
