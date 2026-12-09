import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

const AUTO_FULLSCREEN_KEY = 'loan-ledger-auto-fullscreen';

type FullscreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement || doc.webkitFullscreenElement || null;
}

function isFullscreenApiSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
}

function isMobileTopLevel(): boolean {
  if (typeof window === 'undefined') return false;
  const isTopWindow = window.self === window.top;
  const isMobileViewport =
    window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  return isTopWindow && isMobileViewport;
}

export function useFullscreen(errorMessage: string) {
  const fullscreenSupported = isFullscreenApiSupported();
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => Boolean(getFullscreenElement()));
  const [autoFullscreen, setAutoFullscreen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem(AUTO_FULLSCREEN_KEY);
    return saved !== 'false';
  });

  const autoFullscreenRef = useRef(autoFullscreen);
  autoFullscreenRef.current = autoFullscreen;

  // Avoid forcing fullscreen again in the same session if user exited via OS Back/swipe
  const sessionDismissedRef = useRef(false);
  const manualExitRef = useRef(false);
  const wasFullscreenRef = useRef(isFullscreen);

  const requestImmersiveFullscreen = useCallback(async (silent: boolean) => {
    const rootEl = document.documentElement as FullscreenElement;
    try {
      if (rootEl.requestFullscreen) {
        try {
          await rootEl.requestFullscreen({ navigationUI: 'hide' });
        } catch {
          await rootEl.requestFullscreen();
        }
        return true;
      }
      if (rootEl.webkitRequestFullscreen) {
        await rootEl.webkitRequestFullscreen();
        return true;
      }
      if (!silent) toast.error(errorMessage);
      return false;
    } catch {
      if (!silent) toast.error(errorMessage);
      return false;
    }
  }, [errorMessage]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = Boolean(getFullscreenElement());
      if (wasFullscreenRef.current && !active && !manualExitRef.current) {
        sessionDismissedRef.current = true;
      }
      manualExitRef.current = false;
      wasFullscreenRef.current = active;
      setIsFullscreen(active);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Enter true fullscreen automatically on the first tap on mobile when enabled
  useEffect(() => {
    if (!fullscreenSupported || !isMobileTopLevel()) return;

    const handleFirstUserTap = (event: MouseEvent) => {
      if (!autoFullscreenRef.current || sessionDismissedRef.current) return;
      if (getFullscreenElement()) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-fullscreen-toggle="true"]')) return;
      void requestImmersiveFullscreen(true);
    };

    window.addEventListener('click', handleFirstUserTap, true);
    return () => {
      window.removeEventListener('click', handleFirstUserTap, true);
    };
  }, [fullscreenSupported, requestImmersiveFullscreen]);

  const toggleFullscreen = useCallback(async () => {
    const doc = document as FullscreenDocument;
    try {
      if (getFullscreenElement()) {
        manualExitRef.current = true;
        setAutoFullscreen(false);
        localStorage.setItem(AUTO_FULLSCREEN_KEY, 'false');
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } else {
        sessionDismissedRef.current = false;
        setAutoFullscreen(true);
        localStorage.setItem(AUTO_FULLSCREEN_KEY, 'true');
        await requestImmersiveFullscreen(false);
      }
    } catch {
      toast.error(errorMessage);
    }
  }, [errorMessage, requestImmersiveFullscreen]);

  return {
    fullscreenSupported,
    isFullscreen,
    toggleFullscreen,
  };
}
