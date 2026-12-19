import { createContext, useContext } from 'react';
import { useApi } from './hooks.js';
import { DEFAULT_CAPACITY, DEFAULT_DURATION } from '../../shared/domain/schedule.js';

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const state = useApi('/settings');
  const value = {
    capacity: state.data?.capacity ?? DEFAULT_CAPACITY,
    defaultDuration: state.data?.default_duration ?? DEFAULT_DURATION,
    demo: !!state.data?.demo_data,
    anamnesisValidityMonths: Number(state.data?.anamnesis_validity_months ?? 6),
    assessmentIntervalDays: Number(state.data?.assessment_interval_days ?? 60),
    reload: state.reload,
  };
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
