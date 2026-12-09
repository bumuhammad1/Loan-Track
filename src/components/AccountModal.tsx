import { useRef, useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import {
  Cloud,
  Coins,
  Download,
  FileJson,
  HardDrive,
  LogOut,
  Maximize2,
  Minimize2,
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
import { CurrencyCombobox } from './CurrencyCombobox';
import { PWAInstallButton } from './PWAInstallButton';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  userName: string;
  userEmail: string;
  userPhotoUrl: string;
  isLocalMode: boolean;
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
  fullscreenSupported: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export function AccountModal({
  isOpen,
  onClose,
  userName,
  userEmail,
  userPhotoUrl,
  isLocalMode,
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
  fullscreenSupported,
  isFullscreen,
  onToggleFullscreen,
}: AccountModalProps) {
  const { t, lang, dir } = useI18n();
  const [pendingBackup, setPendingBackup] = useState<LedgerBackupPayload | null>(null);
  const [importingBackup, setImportingBackup] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initials = getNameInitials(userName || userEmail || 'U', 'U');

  const handleBackupFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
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
                  <AvatarFallback className="text-xs sm:text-sm font-semibold whitespace-nowrap bg-primary/10 text-primary">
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
                {fullscreenSupported && (
                  <Button
                    type="button"
                    variant={isFullscreen ? 'secondary' : 'outline'}
                    size="sm"
                    data-fullscreen-toggle="true"
                    onClick={onToggleFullscreen}
                    className="h-9 gap-2 text-xs"
                  >
                    {isFullscreen ? (
                      <Minimize2 className="size-3.5 shrink-0" />
                    ) : (
                      <Maximize2 className="size-3.5 shrink-0" />
                    )}
                    <span>{isFullscreen ? t.app.exitFullscreen : t.app.enterFullscreen}</span>
                  </Button>
                )}
              </div>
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
    </>
  );
}
