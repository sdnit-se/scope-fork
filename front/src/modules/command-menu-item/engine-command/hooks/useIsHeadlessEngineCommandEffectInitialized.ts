import { useRef } from 'react';

export const useIsHeadlessEngineCommandEffectInitialized = () => {
  const isInitializedRef = useRef(false);

  const setIsInitialized = (value: boolean) => {
    isInitializedRef.current = value;
  };

  return { isInitializedRef, setIsInitialized };
};
