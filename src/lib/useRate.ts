import { createContext, useContext } from 'react';

/** The stored speech rate that plays a recording at its natural pace (1.00×). */
export const NATURAL_RATE = 0.85;

/** Audio speed shared across the app. `rate` is the stored value; speed = rate / NATURAL_RATE. */
export const RateContext = createContext<{ rate: number; setRate: (rate: number) => void }>({
  rate: NATURAL_RATE,
  setRate: () => {},
});

export const useRate = () => useContext(RateContext).rate;
export const useSetRate = () => useContext(RateContext).setRate;

/** Speeds the in-lesson speed button cycles through. */
export const SPEED_STEPS = [0.7, 1, 1.3];
export const speedOf = (rate: number) => Math.round((rate / NATURAL_RATE) * 100) / 100;
