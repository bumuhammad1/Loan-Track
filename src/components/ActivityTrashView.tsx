import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowDownLeft,
  ArrowUpRight,
  History,
  RotateCcw,
  Trash2,
  UserMinus,
  UserPlus,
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useI18n } from '../locales';
import type {
  ActivityLog,
  CurrencyDefinition,
  Person,
  TrashItem,
} from '../types/ledger';
import { formatAmount, formatDateTime, getCategoryLabel } from '../utils/formatters';

interface ActivityTrashViewProps {
  trash: TrashItem[];
  activityLogs: ActivityLog[];
  activePeople: Person[];
  hideAmounts: boolean;
  catalog: CurrencyDefinition[];
  onRestoreTrashItem: (item: TrashItem) => Promise<void>;
  onDeleteTrashItemPermanently: (trashId: string) => Promise<void>;
  onEmptyTrash: () => Promise<void>;
  onClearActivityLogs: () => Promise<void>;
  onSelectPerson: (personId: string) => void;
}

type ConfirmAction =
  | { type: 'empty_trash' }
  | { type: 'clear_logs' }
  | { type: 'delete_item'; trashId: string };

export function ActivityTrashView({
  trash,
  activityLogs,
  activePeople,
  hideAmounts,
  catalog,
  onRestoreTrashItem,
  onDeleteTrashItemPermanently,
  onEmptyTrash,
  onClearActivityLogs,
  onSelectPerson,
}: ActivityTrashViewProps) {
  const { t, lang, dir } = useI18n();
  const [subTab, setSubTab] = useState<'trash' | 'recent'>('trash');
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [busyBulk, setBusyBulk] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  const activePersonIds = useMemo(() => new Set(activePeople.map((p) => p.id)), [activePeople]);

  const sortedTrash = useMemo(
    () =>
      [...trash].sort(
        (a, b) => (b.deletedAt?.toMillis?.() ?? 0) - (a.deletedAt?.toMillis?.() ?? 0),
      ),
    [trash],
  );

  // Count how many trashed transactions belong to each trashed person card
  const linkedTxCountByGroup = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of trash) {
      if (item.itemType === 'transaction') {
        map.set(item.batchGroupId, (map.get(item.batchGroupId) ?? 0) + 1);
      }
    }
    return map;
  }, [trash]);

  const sortedLogs = useMemo(
    () =>
      [...activityLogs].sort(
        (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
      ),
    [activityLogs],
  );

  const handleRestore = async (item: TrashItem) => {
    setRestoringId(item.id);
    try {
      await onRestoreTrashItem(item);
      toast.success(t.activity.restoreSuccess);
    } catch {
      toast.error(t.activity.restoreError);
    } finally {
      setRestoringId(null);
    }
  };

  const handleConfirmDestructiveAction = async () => {
    if (!confirmAction) return;
    setBusyBulk(true);
    try {
      if (confirmAction.type === 'delete_item') {
        await onDeleteTrashItemPermanently(confirmAction.trashId);
        toast.success(t.activity.deletePermanentSuccess);
      } else if (confirmAction.type === 'empty_trash') {
        await onEmptyTrash();
        toast.success(t.activity.emptyTrashSuccess);
      } else if (confirmAction.type === 'clear_logs') {
        await onClearActivityLogs();
        toast.success(t.activity.clearLogsSuccess);
      }
      setConfirmAction(null);
    } catch {
      toast.error(t.activity.bulkActionError);
    } finally {
      setBusyBulk(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h1 className="text-lg sm:text-xl font-bold">{t.activity.pageTitle}</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">{t.activity.pageDesc}</p>
        </div>

        <div className="inline-flex items-center rounded-lg bg-muted/60 p-1 border shrink-0 self-start">
          <button
            type="button"
            onClick={() => setSubTab('trash')}
            className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'trash'
                ? 'bg-background text-foreground shadow-xs font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t.activity.tabTrash} ({sortedTrash.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('recent')}
            className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'recent'
                ? 'bg-background text-foreground shadow-xs font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t.activity.tabRecent} ({sortedLogs.length})
          </button>
        </div>
      </div>

      {subTab === 'trash' ? (
        <Card>
          <CardHeader className="border-b pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <Trash2 className="size-4 text-muted-foreground shrink-0" />
                <CardTitle>{t.activity.trashTitle}</CardTitle>
              </div>
              <CardDescription>{t.activity.trashDesc}</CardDescription>
            </div>
            {sortedTrash.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busyBulk}
                onClick={() => setConfirmAction({ type: 'empty_trash' })}
                className="h-9 text-destructive hover:text-destructive shrink-0 self-start sm:self-auto"
              >
                <Trash2 className="size-3.5" />
                <span>{t.activity.emptyTrashBtn}</span>
              </Button>
            )}
          </CardHeader>

          <CardContent className="p-0">
            {sortedTrash.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                {t.activity.noTrash}
              </div>
            ) : (
              <div className="divide-y">
                {sortedTrash.map((item) => {
                  const isPerson = item.itemType === 'person';
                  const isGiven = item.direction === 'given';
                  const deletedTime = item.deletedAt?.toDate
                    ? formatDateTime(item.deletedAt.toDate(), lang)
                    : '';
                  const linkedCount = isPerson ? (linkedTxCountByGroup.get(item.batchGroupId) ?? 0) : 0;

                  return (
                    <div
                      key={item.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`size-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                            isPerson
                              ? 'bg-muted text-foreground'
                              : isGiven
                                ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isPerson ? (
                            <UserMinus className="size-4" />
                          ) : isGiven ? (
                            <ArrowUpRight className="size-4" />
                          ) : (
                            <ArrowDownLeft className="size-4" />
                          )}
                        </div>

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold truncate">{item.personName}</p>
                            <span className="text-[11px] text-muted-foreground">
                              · {isPerson ? t.activity.deletedPersonTag : t.activity.deletedTxTag}
                            </span>
                          </div>

                          {!isPerson ? (
                            <p className="text-xs text-muted-foreground">
                              {isGiven ? t.detail.btnGive : t.detail.btnReceive}
                              {' · '}
                              <span className="font-mono-num font-semibold text-foreground">
                                {formatAmount(item.amount, item.currency, lang, hideAmounts, catalog)}
                              </span>
                              {item.note ? ` — ${item.note}` : ` · ${getCategoryLabel(item.category, lang)}`}
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground">
                              <span className="font-mono-num font-semibold text-foreground">
                                {formatAmount(item.amount, item.currency, lang, hideAmounts, catalog)}
                              </span>
                              {linkedCount > 0 ? ` · ${t.activity.linkedOpsCount(linkedCount)}` : ''}
                            </p>
                          )}

                          {deletedTime && (
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              {t.activity.deletedAtPrefix} {deletedTime}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={restoringId === item.id || busyBulk}
                          onClick={() => void handleRestore(item)}
                          className="h-9"
                        >
                          <RotateCcw className="size-3.5" />
                          <span>
                            {restoringId === item.id
                              ? t.activity.restoringBtn
                              : t.activity.restoreBtn}
                          </span>
                        </Button>
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          disabled={busyBulk}
                          aria-label={t.activity.deletePermanentBtn}
                          onClick={() => setConfirmAction({ type: 'delete_item', trashId: item.id })}
                          className="h-9 w-9 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="border-b pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <History className="size-4 text-muted-foreground shrink-0" />
                <CardTitle>{t.activity.recentTitle}</CardTitle>
              </div>
              <CardDescription>{t.activity.recentDesc}</CardDescription>
            </div>
            {sortedLogs.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busyBulk}
                onClick={() => setConfirmAction({ type: 'clear_logs' })}
                className="h-9 shrink-0 self-start sm:self-auto"
              >
                <Trash2 className="size-3.5" />
                <span>{t.activity.clearLogsBtn}</span>
              </Button>
            )}
          </CardHeader>

          <CardContent className="p-0">
            {sortedLogs.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                {t.activity.noActivity}
              </div>
            ) : (
              <div className="divide-y">
                {sortedLogs.map((log) => {
                  const dt = log.createdAt?.toDate ? formatDateTime(log.createdAt.toDate(), lang) : '';
                  const canOpen = activePersonIds.has(log.personId);
                  const isRestored =
                    log.action === 'tx_restored' || log.action === 'person_restored';
                  const isDeleted =
                    log.action === 'tx_deleted' || log.action === 'person_deleted';
                  const isCreatedPerson = log.action === 'person_created';

                  return (
                    <div
                      key={log.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`size-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                            isRestored
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : isDeleted
                                ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                : log.direction === 'given'
                                  ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                  : log.direction === 'received'
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                    : 'bg-muted text-foreground'
                          }`}
                        >
                          {isRestored ? (
                            <RotateCcw className="size-4" />
                          ) : isDeleted ? (
                            <Trash2 className="size-4" />
                          ) : isCreatedPerson ? (
                            <UserPlus className="size-4" />
                          ) : log.direction === 'given' ? (
                            <ArrowUpRight className="size-4" />
                          ) : log.direction === 'received' ? (
                            <ArrowDownLeft className="size-4" />
                          ) : (
                            <History className="size-4" />
                          )}
                        </div>

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="text-xs font-semibold text-foreground">
                              {t.activity.actionLabels[log.action]}
                            </span>
                            <span aria-hidden="true" className="text-muted-foreground">
                              ·
                            </span>
                            {canOpen ? (
                              <button
                                type="button"
                                onClick={() => onSelectPerson(log.personId)}
                                className="text-xs font-semibold underline underline-offset-2 hover:text-foreground cursor-pointer truncate"
                              >
                                {log.personName}
                              </button>
                            ) : (
                              <span className="text-xs text-muted-foreground truncate">
                                {log.personName}
                              </span>
                            )}
                          </div>

                          {log.summary && (
                            <p className="text-xs text-muted-foreground truncate">{log.summary}</p>
                          )}
                          {dt && (
                            <p className="text-[11px] text-muted-foreground tabular-nums">{dt}</p>
                          )}
                        </div>
                      </div>

                      {log.amount > 0 && (
                        <span
                          className={`text-sm font-bold font-mono-num shrink-0 ${
                            log.direction === 'given'
                              ? 'text-red-600 dark:text-red-400'
                              : log.direction === 'received'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-foreground'
                          }`}
                        >
                          {formatAmount(log.amount, log.currency, lang, hideAmounts, catalog)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <AlertDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => !open && !busyBulk && setConfirmAction(null)}
      >
        <AlertDialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.type === 'empty_trash'
                ? t.activity.emptyTrashConfirmTitle
                : confirmAction?.type === 'clear_logs'
                  ? t.activity.clearLogsConfirmTitle
                  : t.activity.deletePermanentConfirmTitle}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.type === 'empty_trash'
                ? t.activity.emptyTrashConfirmDesc(sortedTrash.length)
                : confirmAction?.type === 'clear_logs'
                  ? t.activity.clearLogsConfirmDesc(sortedLogs.length)
                  : t.activity.deletePermanentConfirmDesc}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busyBulk}>{t.detail.cancel}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busyBulk}
              onClick={() => void handleConfirmDestructiveAction()}
            >
              {busyBulk
                ? t.detail.deleting
                : confirmAction?.type === 'clear_logs'
                  ? t.activity.clearLogsBtn
                  : t.activity.deletePermanentBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
