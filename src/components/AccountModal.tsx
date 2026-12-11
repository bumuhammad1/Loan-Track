import { useRef, useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import {
  Check,
  Cloud,
  Coins,
  Download,
  FileJson,
  HardDrive,
  LogOut,
  Palette,
  ShieldCheck,
  Trash2,
  Upload,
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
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
import type { SaveCustomCurrencyInput } from '../services/ledgerService';
import type {
  CurrencyCode,
  CurrencyDefinition,
  CustomCurrencyRecord,
  LoanTransaction,
  Person,
} from '../types/ledger';
import {
  buildJsonBackupPayload,
  downloadCsvExport,
  downloadJsonBackup,
  getNameInitials,
  parseJsonBackup,
  type LedgerBackupPayload,
} from '../utils/formatters';
import { COLOR_THEMES, type ColorThemeId } from '../utils/themes';
import { CurrencyCombobox } from './CurrencyCombobox';
import { PWAInstallButton } from './PWAInstallButton';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  userName: string;
  userEmail: string;
  userPhotoUrl: string;
  isLocalMode: boolean;
  darkMode: boolean;
  colorTheme: ColorThemeId;
  onChangeColorTheme: (theme: ColorThemeId) => void;
  defaultCurrency: CurrencyCode;
  catalog: CurrencyDefinition[];
  customCurrencies: CustomCurrencyRecord[];
  people: Person[];
  transactions: LoanTransaction[];
  onChangeDefaultCurrency: (currency: CurrencyCode) => Promise<void>;
  onCreateCustomCurrency: (input: SaveCustomCurrencyInput) => Promise<CurrencyCode>;
  onImportJsonBackup: (payload: LedgerBackupPayload) => Promise<{ peopleCount: number; txCount: number }>;
  onConnectGoogle: () => void;
  onSignOutOrLeave: () => void;
  onOpenPrivacy: () => void;
  onDeleteAccountOrLocal: () => Promise<void>;
}

export function AccountModal({
  isOpen,
  onClose,
  userName,
  userEmail,
  userPhotoUrl,
  isLocalMode,
  darkMode,
  colorTheme,
  onChangeColorTheme,
  defaultCurrency,
  catalog,
  customCurrencies,
  people,
  transactions,
  onChangeDefaultCurrency,
  onCreateCustomCurrency,
  onImportJsonBackup,
  onConnectGoogle,
  onSignOutOrLeave,
  onOpenPrivacy,
  onDeleteAccountOrLocal,
}: AccountModalProps) {
  const { t, lang, dir } = useI18n();
  const [pendingBackup, setPendingBackup] = useState<LedgerBackupPayload | null>(null);
  const [importingBackup, setImportingBackup] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initials = getNameInitials(userName || userEmail || 'U', 'U');

  const handleBackupFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB
    const lowerName = file.name.toLowerCase();
    const allowedMime =
      !file.type ||
      file.type === 'application/json' ||
      file.type === 'text/json' ||
      file.type === 'text/plain';

    if (!lowerName.endsWith('.json') || !allowedMime || file.size <= 0 || file.size > MAX_BACKUP_BYTES) {
      toast.error(t.reports.importJsonError);
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseJsonBackup(text);
      setPendingBackup(parsed);
    } catch {
      toast.error(t.reports.importJsonError);
    }
  };

  const handleConfirmImportBackup = async () => {
    if (!pendingBackup) return;
    setImportingBackup(true);
    try {
      const res = await onImportJsonBackup(pendingBackup);
      setPendingBackup(null);
      toast.success(t.reports.importJsonSuccess(res.peopleCount, res.txCount));
    } catch {
      toast.error(t.reports.importJsonError);
    } finally {
      setImportingBackup(false);
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent
          dir={dir}
          className="w-[calc(100%-1.5rem)] sm:max-w-lg max-h-[90dvh] overflow-y-auto p-4 sm:p-6"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">{t.app.accountModalTitle}</DialogTitle>
            <DialogDescription>{t.app.accountModalDesc}</DialogDescription>
          </DialogHeader>

          <div className="space-y-5 pt-1">
            {/* Identity & Sync Status */}
            <div className="rounded-xl border bg-muted/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar size="lg" className="shrink-0">
                  {!isLocalMode && userPhotoUrl && <AvatarImage src={userPhotoUrl} alt={userName} />}
                  <AvatarFallback className="text-xs sm:text-sm font-semibold whitespace-nowrap bg-accent text-accent-foreground">
                    {isLocalMode ? <HardDrive className="size-4" /> : initials}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 space-y-0.5 text-start">
                  <p className="text-sm font-bold text-foreground truncate">
                    {isLocalMode ? t.app.localModeLabel : userName || t.app.personalAccount}
                  </p>
                  <p className="text-xs text-muted-foreground font-mono-num truncate">
                    {isLocalMode ? (
                      t.app.localAccountSubtitle
                    ) : (
                      <span dir="ltr" className="inline-block max-w-full truncate">
                        {userEmail}
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    {isLocalMode ? (
                      <HardDrive className="size-3 shrink-0" />
                    ) : (
                      <Cloud className="size-3 shrink-0" />
                    )}
                    <span>{isLocalMode ? t.reports.localSyncTitle : t.app.cloudModeLabel}</span>
                  </p>
                </div>
              </div>

              {isLocalMode && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onConnectGoogle();
                  }}
                  className="h-9 text-xs shrink-0"
                >
                  <Cloud className="size-3.5" />
                  <span>{t.app.switchToGoogle}</span>
                </Button>
              )}
            </div>

            <Separator />

            {/* Primary Default Currency */}
            <section className="space-y-2">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Coins className="size-4 text-muted-foreground shrink-0" />
                  <span>{t.reports.defaultCurrencyTitle}</span>
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t.reports.defaultCurrencyDesc}
                </p>
              </div>
              <CurrencyCombobox
                value={defaultCurrency}
                onChange={async (val) => {
                  try {
                    await onChangeDefaultCurrency(val);
                    toast.success(t.reports.defaultCurrencyUpdated);
                  } catch {
                    toast.error(t.reports.defaultCurrencyError);
                  }
                }}
                catalog={catalog}
                defaultCurrency={defaultCurrency}
                onCreateCustomCurrency={onCreateCustomCurrency}
                ariaLabel={t.reports.defaultCurrencyTitle}
              />
            </section>

            <Separator />

            {/* App Color & Identity */}
            <section className="space-y-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Palette className="size-4 text-accent-foreground shrink-0" />
                  <span>{t.app.colorThemeTitle}</span>
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t.app.colorThemeDesc}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {COLOR_THEMES.map((themeOption) => {
                  const selected = colorTheme === themeOption.id;
                  const swatch = darkMode ? themeOption.swatchDark : themeOption.swatchLight;
                  return (
                    <button
                      key={themeOption.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onChangeColorTheme(themeOption.id)}
                      className={`min-h-10 rounded-xl border px-2.5 py-2 flex items-center gap-2 text-xs transition-all cursor-pointer ${
                        selected
                          ? 'border-primary bg-accent text-accent-foreground font-semibold ring-1 ring-primary/30'
                          : 'border-border bg-card text-foreground hover:bg-muted/60'
                      }`}
                    >
                      <span
                        className="size-4 rounded-full shrink-0 flex items-center justify-center border border-black/15 dark:border-white/20"
                        style={{ backgroundColor: swatch }}
                        aria-hidden="true"
                      >
                        {selected && (
                          <Check
                            className={`size-2.5 stroke-[3] ${
                              (darkMode ? themeOption.darkInkOnDark : themeOption.darkInkOnLight)
                                ? 'text-neutral-950'
                                : 'text-white'
                            }`}
                          />
                        )}
                      </span>
                      <span className="truncate">{t.app.colorThemeNames[themeOption.id]}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <Separator />

            {/* Backup & Export Actions */}
            <section className="space-y-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold">{t.app.backupSectionTitle}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {isLocalMode ? t.reports.localSyncDesc : t.reports.syncDescSuffix}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 justify-start sm:justify-center gap-2 text-xs"
                  onClick={() => {
                    downloadCsvExport(people, transactions, 'all-loans-backup', lang);
                    toast.success(t.reports.exportAllCsvSuccess);
                  }}
                >
                  <Download className="size-3.5 shrink-0" />
                  <span className="truncate">{t.reports.exportAllCsv}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="h-10 justify-start sm:justify-center gap-2 text-xs"
                  onClick={() => {
                    const payload = buildJsonBackupPayload(
                      defaultCurrency,
                      customCurrencies,
                      people,
                      transactions,
                    );
                    downloadJsonBackup(payload, 'loan-ledger-backup');
                    toast.success(t.reports.exportJsonSuccess);
                  }}
                >
                  <FileJson className="size-3.5 shrink-0" />
                  <span className="truncate">{t.reports.exportJsonBtn}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="h-10 justify-start sm:justify-center gap-2 text-xs"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="size-3.5 shrink-0" />
                  <span className="truncate">{t.reports.importJsonBtn}</span>
                </Button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleBackupFileSelected(e)}
                className="hidden"
              />

              <div className="flex flex-wrap items-center gap-2">
                <PWAInstallButton />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-9 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    onClose();
                    onOpenPrivacy();
                  }}
                >
                  <ShieldCheck className="size-3.5" />
                  <span>{t.legal.privacyPolicyBtn}</span>
                </Button>
              </div>
            </section>

            <Separator />

            {/* Account & Data Deletion (Play Store Compliance) */}
            <section className="space-y-2.5 rounded-xl border border-destructive/25 bg-destructive/5 p-3.5">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-destructive flex items-center gap-2">
                  <Trash2 className="size-4 shrink-0" />
                  <span>{t.legal.dangerZoneTitle}</span>
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t.legal.dangerZoneDesc}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeleteDialogOpen(true)}
                className="h-9 text-xs border-destructive/40 text-destructive hover:bg-destructive hover:text-white"
              >
                <Trash2 className="size-3.5" />
                <span>
                  {isLocalMode ? t.legal.clearLocalDataBtn : t.legal.deleteCloudAccountBtn}
                </span>
              </Button>
            </section>
          </div>

          <DialogFooter className="mt-2 pt-4 border-t flex-row items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => {
                onClose();
                onSignOutOrLeave();
              }}
            >
              <LogOut className="size-4" />
              <span>{isLocalMode ? t.app.leaveLocalMode : t.app.signOut}</span>
            </Button>

            <Button type="button" variant="outline" className="h-9" onClick={onClose}>
              {t.auth.aboutCloseBtn}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(pendingBackup)}
        onOpenChange={(open) => !open && !importingBackup && setPendingBackup(null)}
      >
        <AlertDialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.reports.importJsonConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingBackup
                ? t.reports.importJsonConfirmDesc(
                    pendingBackup.people.length,
                    pendingBackup.transactions.length,
                  )
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={importingBackup}>{t.detail.cancel}</AlertDialogCancel>
            <AlertDialogAction disabled={importingBackup} onClick={() => void handleConfirmImportBackup()}>
              {importingBackup ? t.reports.importingJsonBtn : t.reports.importJsonConfirmBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deleteDialogOpen}
        onOpenChange={(open) => !deletingAccount && setDeleteDialogOpen(open)}
      >
        <AlertDialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isLocalMode ? t.legal.clearLocalConfirmTitle : t.legal.deleteCloudConfirmTitle}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isLocalMode ? t.legal.clearLocalConfirmDesc : t.legal.deleteCloudConfirmDesc}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingAccount}>{t.detail.cancel}</AlertDialogCancel>
            <AlertDialogAction
              disabled={deletingAccount}
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={async (e) => {
                e.preventDefault();
                setDeletingAccount(true);
                try {
                  await onDeleteAccountOrLocal();
                  setDeleteDialogOpen(false);
                  onClose();
                } catch {
                  toast.error(t.legal.deleteCloudError);
                } finally {
                  setDeletingAccount(false);
                }
              }}
            >
              {deletingAccount
                ? t.legal.deletingCloudBtn
                : isLocalMode
                  ? t.legal.clearLocalConfirmBtn
                  : t.legal.deleteCloudConfirmBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
