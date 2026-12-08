import { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useI18n } from '../locales';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  variant?: 'default' | 'outline' | 'ghost' | 'secondary';
}

export function PWAInstallButton({
  compact = false,
  variant = 'outline',
}: PWAInstallButtonProps) {
  const { t, dir } = useI18n();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <Button
        type="button"
        variant={compact ? 'ghost' : variant}
        size="sm"
        onClick={() => void install()}
        className={compact ? 'h-9 px-2 text-xs font-medium' : 'h-10 sm:h-9'}
      >
        <Download className="size-3.5" />
        <span>{compact ? t.pwa.installShort : t.pwa.installBtn}</span>
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button
          type="button"
          variant={compact ? 'ghost' : variant}
          size="sm"
          onClick={() => setShowIOSGuide(true)}
          className={compact ? 'h-9 px-2 text-xs font-medium' : 'h-10 sm:h-9'}
        >
          <Smartphone className="size-3.5" />
          <span>{compact ? t.pwa.installShort : t.pwa.iosInstallBtn}</span>
        </Button>

        <Dialog open={showIOSGuide} onOpenChange={setShowIOSGuide}>
          <DialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>{t.pwa.iosTitle}</DialogTitle>
              <DialogDescription className="space-y-2 pt-2 text-start leading-relaxed">
                <span className="block">{t.pwa.iosStep1}</span>
                <span className="block">{t.pwa.iosStep2}</span>
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" onClick={() => setShowIOSGuide(false)} className="w-full h-9">
                {t.pwa.closeBtn}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return null;
}

export function OfflineIndicator({ isLocalMode }: { isLocalMode: boolean }) {
  const { t } = useI18n();
  const isOnline = useOnlineStatus();

  if (isOnline || !isLocalMode) return null;

  return (
    <div className="no-print fixed bottom-16 md:bottom-4 start-4 z-50 flex items-center gap-2 rounded-lg border bg-amber-500/95 px-3 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur">
      <WifiOff className="size-3.5 shrink-0" />
      <span>{t.pwa.offlineBanner}</span>
    </div>
  );
}
