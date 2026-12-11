import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Info,
  Languages,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { useI18n } from '../locales';

interface LegalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenDeletePage?: () => void;
}

export function LegalDialog({ open, onOpenChange, onOpenDeletePage }: LegalDialogProps) {
  const { t, dir } = useI18n();

  const sections = [
    { title: t.legal.sec1Title, body: t.legal.sec1Body },
    { title: t.legal.sec2Title, body: t.legal.sec2Body },
    { title: t.legal.sec3Title, body: t.legal.sec3Body },
    { title: t.legal.sec4Title, body: t.legal.sec4Body },
    { title: t.legal.sec5Title, body: t.legal.sec5Body },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={dir}
        className="w-[calc(100%-1.5rem)] sm:max-w-xl max-h-[90dvh] overflow-y-auto p-4 sm:p-6"
      >
        <DialogHeader className="space-y-1.5 text-start">
          <div className="flex items-center gap-2 text-accent-foreground">
            <ShieldCheck className="size-5 shrink-0" />
            <DialogTitle className="text-lg font-bold">{t.legal.privacyTitle}</DialogTitle>
          </div>
          <DialogDescription className="text-xs sm:text-sm leading-relaxed">
            {t.legal.privacySubtitle}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1 text-start">
          <div className="rounded-lg border border-primary/25 bg-accent/50 p-3 space-y-1">
            <p className="text-xs font-bold text-accent-foreground flex items-center gap-1.5">
              <Info className="size-3.5 shrink-0" />
              <span>{t.legal.nonLendingBadge}</span>
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t.legal.nonLendingDesc}
            </p>
          </div>

          <div className="space-y-3 divide-y">
            {sections.map((sec) => (
              <div key={sec.title} className="pt-3 first:pt-0 space-y-1">
                <h3 className="text-xs sm:text-sm font-semibold text-foreground">{sec.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{sec.body}</p>
              </div>
            ))}
          </div>
        </div>

        <DialogFooter className="pt-3 border-t flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2">
          {onOpenDeletePage ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs text-destructive hover:text-destructive border-destructive/30"
              onClick={() => {
                onOpenChange(false);
                onOpenDeletePage();
              }}
            >
              <Trash2 className="size-3.5" />
              <span>{t.legal.openDeletePageBtn}</span>
            </Button>
          ) : (
            <span />
          )}

          <Button type="button" variant="outline" className="h-9" onClick={() => onOpenChange(false)}>
            {t.auth.aboutCloseBtn}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface StandaloneLegalPageProps {
  mode: 'privacy' | 'delete-account';
  user: User | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onBackToApp: () => void;
  onSwitchMode: (mode: 'privacy' | 'delete-account') => void;
  onConnectGoogle: () => Promise<void>;
  onDeleteCloudAccount: () => Promise<void>;
  onClearLocalData: () => void;
}

export function StandaloneLegalPage({
  mode,
  user,
  darkMode,
  onToggleDarkMode,
  onBackToApp,
  onSwitchMode,
  onConnectGoogle,
  onDeleteCloudAccount,
  onClearLocalData,
}: StandaloneLegalPageProps) {
  const { t, dir, toggleLang } = useI18n();
  const [confirmCloudOpen, setConfirmCloudOpen] = useState(false);
  const [confirmLocalOpen, setConfirmLocalOpen] = useState(false);
  const [deletingCloud, setDeletingCloud] = useState(false);

  const sections = [
    { title: t.legal.sec1Title, body: t.legal.sec1Body },
    { title: t.legal.sec2Title, body: t.legal.sec2Body },
    { title: t.legal.sec3Title, body: t.legal.sec3Body },
    { title: t.legal.sec4Title, body: t.legal.sec4Body },
    { title: t.legal.sec5Title, body: t.legal.sec5Body },
  ];

  const handleConfirmDeleteCloud = async () => {
    setDeletingCloud(true);
    try {
      await onDeleteCloudAccount();
      setConfirmCloudOpen(false);
    } finally {
      setDeletingCloud(false);
    }
  };

  return (
    <div dir={dir} className="min-h-dvh w-full bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur pt-[env(safe-area-inset-top)]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToApp}
            className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-accent-foreground cursor-pointer"
          >
            {dir === 'rtl' ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
            <span>{t.legal.backToAppBtn}</span>
          </button>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 px-2.5 text-xs font-medium"
              onClick={toggleLang}
              aria-label={t.switchLangAria}
            >
              <Languages className="size-4" />
              <span>{t.switchLangLabel}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-9"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? t.app.toggleLight : t.app.toggleDark}
            >
              {darkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={mode === 'privacy' ? 'default' : 'outline'}
            size="sm"
            onClick={() => onSwitchMode('privacy')}
          >
            <ShieldCheck className="size-3.5" />
            <span>{t.legal.privacyTitle}</span>
          </Button>
          <Button
            type="button"
            variant={mode === 'delete-account' ? 'default' : 'outline'}
            size="sm"
            onClick={() => onSwitchMode('delete-account')}
          >
            <Trash2 className="size-3.5" />
            <span>{t.legal.deletePageTitle}</span>
          </Button>
        </div>

        {mode === 'privacy' ? (
          <Card className="p-5 sm:p-7 space-y-5">
            <div className="space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-bold">{t.legal.privacyTitle}</h1>
              <p className="text-xs sm:text-sm text-muted-foreground">{t.legal.privacySubtitle}</p>
            </div>

            <div className="rounded-lg border border-primary/25 bg-accent/50 p-3.5 space-y-1">
              <p className="text-xs sm:text-sm font-bold text-accent-foreground flex items-center gap-1.5">
                <Info className="size-4 shrink-0" />
                <span>{t.legal.nonLendingBadge}</span>
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t.legal.nonLendingDesc}
              </p>
            </div>

            <div className="space-y-4 divide-y">
              {sections.map((sec) => (
                <section key={sec.title} className="pt-4 first:pt-0 space-y-1.5">
                  <h2 className="text-sm sm:text-base font-semibold">{sec.title}</h2>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {sec.body}
                  </p>
                </section>
              ))}
            </div>
          </Card>
        ) : (
          <Card className="p-5 sm:p-7 space-y-5">
            <div className="space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-bold text-destructive flex items-center gap-2">
                <Trash2 className="size-5 shrink-0" />
                <span>{t.legal.deletePageTitle}</span>
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t.legal.deletePageDesc}
              </p>
            </div>

            <div className="rounded-lg border bg-muted/40 p-3.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t.legal.deletePageScopeNote}
            </div>

            <Separator />

            {user ? (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm font-medium text-foreground">
                  {t.legal.deletePageSignedInAs(user.email || user.displayName || user.uid)}
                </p>
                <Button
                  type="button"
                  variant="destructive"
                  className="h-10"
                  onClick={() => setConfirmCloudOpen(true)}
                >
                  <Trash2 className="size-4" />
                  <span>{t.legal.deleteCloudAccountBtn}</span>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm text-muted-foreground">
                  {t.legal.deletePageSignInPrompt}
                </p>
                <Button type="button" onClick={() => void onConnectGoogle()} className="h-10">
                  <span>{t.auth.googleBtn}</span>
                </Button>
              </div>
            )}

            <Separator />

            <div className="space-y-2.5">
              <h2 className="text-sm font-semibold">{t.app.localModeLabel}</h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t.legal.clearLocalConfirmDesc}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive border-destructive/30"
                onClick={() => setConfirmLocalOpen(true)}
              >
                <Trash2 className="size-3.5" />
                <span>{t.legal.clearLocalDataBtn}</span>
              </Button>
            </div>
          </Card>
        )}
      </main>

      <AlertDialog
        open={confirmCloudOpen}
        onOpenChange={(open) => !deletingCloud && setConfirmCloudOpen(open)}
      >
        <AlertDialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.legal.deleteCloudConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.legal.deleteCloudConfirmDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingCloud}>{t.detail.cancel}</AlertDialogCancel>
            <AlertDialogAction
              disabled={deletingCloud}
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => void handleConfirmDeleteCloud()}
            >
              {deletingCloud ? t.legal.deletingCloudBtn : t.legal.deleteCloudConfirmBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmLocalOpen} onOpenChange={setConfirmLocalOpen}>
        <AlertDialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.legal.clearLocalConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.legal.clearLocalConfirmDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.detail.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                onClearLocalData();
                setConfirmLocalOpen(false);
              }}
            >
              {t.legal.clearLocalConfirmBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
