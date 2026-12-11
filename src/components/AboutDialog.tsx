import { Info, ShieldCheck } from 'lucide-react';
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

interface AboutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenPrivacy?: () => void;
}

export function AboutDialog({ open, onOpenChange, onOpenPrivacy }: AboutDialogProps) {
  const { t, dir } = useI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader className="space-y-1.5 text-start">
          <p className="text-xs font-medium text-muted-foreground">{t.auth.tagline}</p>
          <DialogTitle className="text-xl font-bold leading-snug">
            {t.auth.heroTitle}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed pt-1">
            {t.auth.heroDesc}
          </DialogDescription>
        </DialogHeader>

        <div className="divide-y border-t border-b my-1">
          {[
            { num: '01', title: t.auth.feat1Title, desc: t.auth.feat1Desc },
            { num: '02', title: t.auth.feat2Title, desc: t.auth.feat2Desc },
            { num: '03', title: t.auth.feat3Title, desc: t.auth.feat3Desc },
          ].map((item) => (
            <div key={item.num} className="py-3 flex items-baseline gap-3">
              <span className="font-mono-num text-xs font-semibold text-muted-foreground shrink-0">
                {item.num}.
              </span>
              <div className="space-y-0.5 min-w-0">
                <p className="text-sm font-semibold text-foreground">{item.title}</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-primary/25 bg-accent/40 p-3 space-y-1 text-start">
          <p className="text-xs font-semibold text-accent-foreground flex items-center gap-1.5">
            <Info className="size-3.5 shrink-0" />
            <span>{t.legal.nonLendingBadge}</span>
          </p>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t.legal.nonLendingDesc}
          </p>
        </div>

        <DialogFooter className="flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2">
          {onOpenPrivacy ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onOpenPrivacy();
              }}
              className="h-10 text-xs justify-center sm:justify-start"
            >
              <ShieldCheck className="size-3.5" />
              <span>{t.legal.privacyPolicyBtn}</span>
            </Button>
          ) : (
            <span />
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto h-10"
          >
            {t.auth.aboutCloseBtn}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
