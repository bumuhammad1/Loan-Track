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
}

export function AboutDialog({ open, onOpenChange }: AboutDialogProps) {
  const { t, dir } = useI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-lg">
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

        <DialogFooter>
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
