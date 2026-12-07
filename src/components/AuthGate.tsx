import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Cloud,
  Languages,
  Lock,
  Moon,
  Smartphone,
  Sun,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { auth, googleProvider } from '../firebase';
import { useI18n } from '../locales';

interface AuthGateProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function AuthGate({ darkMode, onToggleDarkMode }: AuthGateProps) {
  const { t, dir, toggleLang } = useI18n();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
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
      className="min-h-screen w-full overflow-x-clip bg-background text-foreground flex flex-col"
    >
      <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <span className="text-base font-bold tracking-tight whitespace-nowrap shrink-0">
            {t.app.title}
          </span>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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
              onClick={onToggleDarkMode}
              aria-label={darkMode ? t.app.toggleLight : t.app.toggleDark}
            >
              {darkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>

            <Button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              size="sm"
            >
              {loading ? t.auth.signingInBtn : t.auth.signInBtn}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 lg:py-20 space-y-12">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-5 min-w-0">
            <p className="text-xs font-medium text-muted-foreground">{t.auth.tagline}</p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.2] [text-wrap:balance]">
              {t.auth.heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">
              {t.auth.heroDesc}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Button
                type="button"
                size="lg"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="h-11 px-5 text-sm font-semibold"
              >
                <span>{loading ? t.auth.ctaLoading : t.auth.ctaIdle}</span>
                {dir === 'rtl' ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}
              </Button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-sm">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Bank-style Statement Preview Card */}
          <div className="lg:col-span-6 min-w-0">
            <Card className="shadow-sm">
              <CardHeader className="border-b pb-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardDescription>{t.auth.sampleHeader}</CardDescription>
                    <CardTitle className="text-lg sm:text-xl font-bold mt-0.5 truncate">
                      {t.auth.sampleName}
                    </CardTitle>
                  </div>
                  <div className="text-end shrink-0">
                    <CardDescription>{t.auth.sampleNetLabel}</CardDescription>
                    <p className="text-xl sm:text-2xl font-bold font-mono-num text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {t.auth.sampleNetAmount}
                    </p>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-0 divide-y">
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-9 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                      <ArrowUpRight className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{t.auth.sampleRow1Title}</p>
                      <p className="text-xs text-muted-foreground">{t.auth.sampleRow1Sub}</p>
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-sm font-bold font-mono-num text-red-600 dark:text-red-400">
                      {t.auth.sampleRow1Amt}
                    </p>
                    <p className="text-[11px] font-mono-num text-emerald-600 dark:text-emerald-400">
                      {t.auth.sampleRow1Bal}
                    </p>
                  </div>
                </div>

                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-9 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <ArrowDownLeft className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{t.auth.sampleRow2Title}</p>
                      <p className="text-xs text-muted-foreground">{t.auth.sampleRow2Sub}</p>
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-sm font-bold font-mono-num text-emerald-600 dark:text-emerald-400">
                      {t.auth.sampleRow2Amt}
                    </p>
                    <p className="text-[11px] font-mono-num text-emerald-600 dark:text-emerald-400">
                      {t.auth.sampleRow2Bal}
                    </p>
                  </div>
                </div>

                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-9 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                      <ArrowUpRight className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{t.auth.sampleRow3Title}</p>
                      <p className="text-xs text-muted-foreground">{t.auth.sampleRow3Sub}</p>
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-sm font-bold font-mono-num text-red-600 dark:text-red-400">
                      {t.auth.sampleRow3Amt}
                    </p>
                    <p className="text-[11px] font-mono-num text-emerald-600 dark:text-emerald-400">
                      {t.auth.sampleRow3Bal}
                    </p>
                  </div>
                </div>
              </CardContent>

              <CardFooter className="justify-between text-xs text-muted-foreground py-3">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="size-3.5" />
                  {t.auth.sampleFooterLeft}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BookOpenCheck className="size-3.5" />
                  {t.auth.sampleFooterRight}
                </span>
              </CardFooter>
            </Card>
          </div>
        </section>

        <Separator />

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader>
              <Users className="size-5 text-muted-foreground mb-1" />
              <CardTitle>{t.auth.feat1Title}</CardTitle>
              <CardDescription className="leading-relaxed">{t.auth.feat1Desc}</CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Cloud className="size-5 text-muted-foreground mb-1" />
              <CardTitle>{t.auth.feat2Title}</CardTitle>
              <CardDescription className="leading-relaxed">{t.auth.feat2Desc}</CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Smartphone className="size-5 text-muted-foreground mb-1" />
              <CardTitle>{t.auth.feat3Title}</CardTitle>
              <CardDescription className="leading-relaxed">{t.auth.feat3Desc}</CardDescription>
            </CardHeader>
          </Card>
        </section>
      </main>
    </div>
  );
}
