import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '../locales';
import {
  BLUEPRINT_LIMITS,
  RELATION_KEYS,
  type CurrencyCode,
  type CurrencyDefinition,
  type Person,
} from '../types/ledger';
import type {
  CreatePersonInput,
  SaveCustomCurrencyInput,
  UpdatePersonInput,
} from '../services/ledgerService';
import { getRelationLabel, normalizeRelationKey } from '../utils/formatters';
import { CurrencyCombobox } from './CurrencyCombobox';

interface PersonModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCurrency: CurrencyCode;
  catalog: CurrencyDefinition[];
  editingPerson?: Person | null;
  onSave: (data: CreatePersonInput | UpdatePersonInput) => Promise<void>;
  onCreateCustomCurrency: (input: SaveCustomCurrencyInput) => Promise<CurrencyCode>;
}

export function PersonModal({
  isOpen,
  onClose,
  defaultCurrency,
  catalog,
  editingPerson,
  onSave,
  onCreateCustomCurrency,
}: PersonModalProps) {
  const { t, lang, dir } = useI18n();
  const initialRelation = editingPerson?.relation
    ? normalizeRelationKey(editingPerson.relation) ?? editingPerson.relation
    : RELATION_KEYS[0];

  const [name, setName] = useState(editingPerson?.name ?? '');
  const [phone, setPhone] = useState(editingPerson?.phone ?? '');
  const [relation, setRelation] = useState(initialRelation);
  const [currency, setCurrency] = useState<CurrencyCode>(
    editingPerson?.currency ?? defaultCurrency,
  );
  const [dueDate, setDueDate] = useState(editingPerson?.dueDate ?? '');
  const [notes, setNotes] = useState(editingPerson?.notes ?? '');
  const [isArchived, setIsArchived] = useState(editingPerson?.isArchived ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t.personModal.errNameRequired);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: trimmedName,
        phone: phone.trim(),
        relation: relation.trim(),
        notes: notes.trim(),
        currency,
        dueDate: dueDate.trim(),
        isArchived,
      });
      onClose();
    } catch {
      setError(t.personModal.errSaveFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        dir={dir}
        className="w-[calc(100%-1.5rem)] sm:max-w-lg max-h-[90dvh] overflow-y-auto p-4 sm:p-6"
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">
            {editingPerson ? t.personModal.editTitle : t.personModal.addTitle}
          </DialogTitle>
          <DialogDescription>{t.personModal.desc}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label htmlFor="person-name">
              {t.personModal.nameLabel} <span className="text-destructive">*</span>
            </Label>
            <Input
              id="person-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.PERSON_NAME_MAX}
              placeholder={t.personModal.namePlaceholder}
              required
              autoFocus
              className="h-10"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="person-phone">{t.personModal.phoneLabel}</Label>
              <Input
                id="person-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
                placeholder={t.personModal.phonePlaceholder}
                className="h-10 text-start font-mono-num"
              />
              <p className="text-[11px] text-muted-foreground">{t.personModal.phoneHint}</p>
            </div>

            <div className="space-y-2">
              <Label>{t.personModal.relationLabel}</Label>
              <Select
                value={relation}
                onValueChange={(val) => val && setRelation(val)}
              >
                <SelectTrigger className="w-full h-10">
                  <SelectValue>{getRelationLabel(relation, lang)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {RELATION_KEYS.map((key) => (
                    <SelectItem key={key} value={key}>
                      {t.relations[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2 sm:col-span-2">
              <Label>{t.personModal.currencyLabel}</Label>
              {editingPerson && editingPerson.transactionCount > 0 ? (
                <div className="space-y-1.5">
                  <div className="h-10 px-3 rounded-lg border bg-muted/40 flex items-center justify-between text-sm text-muted-foreground">
                    <span className="font-mono-num font-semibold text-foreground">{currency}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {t.personModal.currencyLockedHint}
                  </p>
                </div>
              ) : (
                <CurrencyCombobox
                  value={currency}
                  onChange={setCurrency}
                  catalog={catalog}
                  defaultCurrency={defaultCurrency}
                  onCreateCustomCurrency={onCreateCustomCurrency}
                  ariaLabel={t.personModal.currencyLabel}
                />
              )}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="person-due-date">{t.personModal.dueDateLabel}</Label>
              <Input
                id="person-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 font-mono-num"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="person-notes">{t.personModal.notesLabel}</Label>
            <Textarea
              id="person-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.NOTES_MAX}
              rows={2}
              placeholder={t.personModal.notesPlaceholder}
            />
          </div>

          {editingPerson && (
            <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={isArchived}
                onChange={(e) => setIsArchived(e.target.checked)}
                className="size-4 rounded border-input accent-primary"
              />
              <span>{t.personModal.archiveLabel}</span>
            </label>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter className="mt-2 pt-4">
            <Button type="button" variant="outline" className="h-10" onClick={onClose}>
              {t.personModal.cancel}
            </Button>
            <Button type="submit" className="h-10" disabled={saving}>
              {saving
                ? t.personModal.saving
                : editingPerson
                  ? t.personModal.saveChanges
                  : t.personModal.createCard}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
