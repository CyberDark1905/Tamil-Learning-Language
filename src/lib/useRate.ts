import { createContext, useContext } from 'react';

/** Speech rate from settings, shared without prop drilling. */
export const RateContext = createContext(0.85);
export const useRate = () => useContext(RateContext);
