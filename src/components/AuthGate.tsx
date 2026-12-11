import { useState } from 'react';
import { signInWithPopup, signInWithRedirect } from 'firebase/auth';
import {
  Check,
  HardDrive,
  Info,
  Languages,
  Lock,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { auth, googleProvider } from '../firebase';
import { useI18n } from '../locales';
import { COLOR_THEMES, type ColorThemeId } from '../utils/themes';
import { AboutDialog } from './AboutDialog';
import { LegalDialog } from './LegalDialog';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  colorTheme: ColorThemeId;
  onChangeColorTheme: (theme: ColorThemeId) => void;
  onEnterLocalMode: () => void;
  onOpenLegalPage?: (page: 'privacy' | 'delete-account') => void;
}

function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden="true">
      <rect width="512" height="512" rx="112" fill="#0f172a" />
      <rect x="136" y="116" width="208" height="280" rx="18" fill="#ffffff" />
      <rect x="190" y="164" width="122" height="18" rx="9" fill="#0f172a" />
      <rect x="190" y="206" width="88" height="14" rx="7" fill="#94a3b8" />
      <rect x="190" y="246" width="114" height="14" rx="7" fill="#cbd5e1" />
      <circle cx="352" cy="352" r="76" fill="#0f172a" />
      <circle cx="352" cy="352" r="64" fill="#10b981" />
      <path
        d="M324 353l19 19 37-39"
        stroke="#ffffff"
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

function GoogleMark() {
  return (
    <svg className="size-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthGate({
  darkMode,
  onToggleDarkMode,
  colorTheme,
  onChangeColorTheme,
  onEnterLocalMode,
  onOpenLegalPage,
}: AuthGateProps) {
  const { t, dir, toggleLang } = useI18n();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const isTopLevelWindow = typeof window !== 'undefined' && window.self === window.top;
      if (
        isTopLevelWindow &&
        (msg.includes('popup-blocked') || msg.includes('operation-not-supported-in-this-environment'))
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          setErrorMsg(t.auth.errGeneric);
          return;
        }
      }
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg(t.auth.errPopupClosed);
      } else if (msg.includes('popup-blocked')) {
        setErrorMsg(t.auth.errPopupBlocked);
      } else {
        setErrorMsg(t.auth.errGeneric);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      dir={dir}
      className="min-h-dvh w-full overflow-x-clip bg-background text-foreground flex flex-col"
    >
      <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/70 pt-[env(safe-area-inset-top)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0">
            <BrandMark className="size-6.5 rounded-md shrink-0" />
            <span className="text-base font-bold tracking-tight whitespace-nowrap shrink-0">
              {t.app.title}
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <PWAInstallButton compact />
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

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9"
                    aria-label={t.app.colorThemeTitle}
                    title={t.app.colorThemeTitle}
                  />
                }
              >
                <Palette className="size-4 text-accent-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 p-2">
                <DropdownMenuLabel className="text-xs font-semibold px-1.5 py-1">
                  {t.app.colorThemeTitle}
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="my-1" />
                <div className="grid grid-cols-1 gap-1">
                  {COLOR_THEMES.map((themeOption) => {
                    const selected = colorTheme === themeOption.id;
                    const swatch = darkMode ? themeOption.swatchDark : themeOption.swatchLight;
                    return (
                      <button
                        key={themeOption.id}
                        type="button"
                        onClick={() => onChangeColorTheme(themeOption.id)}
                        className={`flex items-center justify-between gap-2.5 w-full rounded-lg px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'bg-accent text-accent-foreground font-semibold'
                            : 'text-foreground hover:bg-muted/70'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="size-4 rounded-full shrink-0 border border-black/15 dark:border-white/20 shadow-xs"
                            style={{ backgroundColor: swatch }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{t.app.colorThemeNames[themeOption.id]}</span>
                        </span>
                        {selected && <Check className="size-3.5 text-accent-foreground shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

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

      <main className="flex-1 w-full flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <div className="flex justify-center pb-1">
              <BrandMark className="size-12 rounded-2xl shadow-xs" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{t.auth.signInTitle}</h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t.auth.signInSubtitle}
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-sm text-center">
              {errorMsg}
            </div>
          )}

          <div className="rounded-2xl border bg-card p-5 sm:p-6 shadow-xs space-y-4">
            <div className="space-y-1.5">
              <Button
                type="button"
                size="lg"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full h-12 rounded-xl text-sm font-semibold justify-center gap-2.5 cursor-pointer"
              >
                <GoogleMark />
                <span>{loading ? t.auth.googleSigningInBtn : t.auth.googleBtn}</span>
              </Button>
              <p className="text-[11px] text-muted-foreground text-center">{t.auth.googleHint}</p>
            </div>

            <div className="relative flex items-center justify-center">
              <span className="h-px flex-1 bg-border" />
              <span className="px-3 text-xs text-muted-foreground">{t.auth.dividerOr}</span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <div className="space-y-1.5">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={onEnterLocalMode}
                disabled={loading}
                className="w-full h-12 rounded-xl text-sm font-semibold justify-center gap-2.5 cursor-pointer"
              >
                <HardDrive className="size-4 text-muted-foreground" />
                <span>{t.auth.localBtn}</span>
              </Button>
              <p className="text-[11px] text-muted-foreground text-center">{t.auth.localHint}</p>
            </div>
          </div>

          <div className="space-y-2.5 text-center">
            <p className="text-xs text-muted-foreground flex items-center justify-center gap-1.5">
              <Lock className="size-3.5 shrink-0" />
              <span>{t.auth.noDataNotice}</span>
            </p>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                <Info className="size-3.5 shrink-0" />
                <span>{t.auth.aboutLink}</span>
              </button>

              <button
                type="button"
                onClick={() => setPrivacyOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                <ShieldCheck className="size-3.5 shrink-0" />
                <span>{t.legal.privacyPolicyBtn}</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      <AboutDialog
        open={aboutOpen}
        onOpenChange={setAboutOpen}
        onOpenPrivacy={() => setPrivacyOpen(true)}
      />
      <LegalDialog
        open={privacyOpen}
        onOpenChange={setPrivacyOpen}
        onOpenDeletePage={onOpenLegalPage ? () => onOpenLegalPage('delete-account') : undefined}
      />
    </div>
  );
}
