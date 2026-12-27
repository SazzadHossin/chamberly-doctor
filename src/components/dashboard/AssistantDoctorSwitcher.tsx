'use client';

import { useEffect } from 'react';
import { AuthPayload } from '@/lib/auth-client';
import { useAssistantDoctor } from '@/context/AssistantDoctorContext';

/**
 * AssistantDoctorSwitcher
 *
 * Solo-doctor project: every assistant is scoped to exactly one doctor (doctor_id is always set).
 * This component silently fetches the assistant's doctor_id and sets it in context.
 * No UI is rendered — the switcher dropdown is not needed in a solo-doctor setup.
 */
export function AssistantDoctorSwitcher({ user }: { user: AuthPayload | null }) {
  const { setSelectedDoctorId } = useAssistantDoctor();

  useEffect(() => {
    if (user?.role === 'assistant') {
      // Fetch assistant profile to get their assigned doctor_id and set context
      fetch('/api/dashboard/assistants/me')
        .then(res => res.json())
        .then(data => {
          if (data.assistant?.doctor_id) {
            setSelectedDoctorId(data.assistant.doctor_id);
          }
        })
        .catch(() => {});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return null;
}
