
export type Category = 'التوصيل والمطاعم' | 'الوقود والمواصلات' | 'التسوق' | 'الاشتراكات' | 'الصحة' | 'أخرى';
export type TxKind = 'expense' | 'refund' | 'income' | 'transfer' | 'card_payment';

export interface Transaction {
  id: string;
  date: string;
  merchant: string;
  amountHalalas: number;
  kind: TxKind;
  category: Category | string;
  duplicate?: boolean;
  included?: boolean;
}

export interface BudgetInput {
  incomeHalalas: number;
  fixedHalalas: number;
  savingHalalas: number;
  spentHalalas: number;
  daysRemaining: number;
}

export interface BudgetResult {
  availableHalalas: number;
  remainingHalalas: number;
  dailyLimitHalalas: number | null;
  deficit: boolean;
  expired: boolean;
}

export const CATEGORIES: Category[] = [
  'التوصيل والمطاعم',
  'الوقود والمواصلات',
  'التسوق',
  'الاشتراكات',
  'الصحة',
  'أخرى',
];

export function toHalalas(value: number | string): number {
  const n = typeof value === 'string' ? Number(value.replace(/,/g, '')) : value;
  if (!Number.isFinite(n)) throw new Error('المبلغ غير صالح');
  return Math.round(n * 100);
}

export function formatSAR(halalas: number): string {
  return new Intl.NumberFormat('ar-SA', {
    style: 'currency',
    currency: 'SAR',
    maximumFractionDigits: 2,
  }).format(halalas / 100);
}

export function calculateBudget(input: BudgetInput): BudgetResult {
  for (const [key, value] of Object.entries(input)) {
    if (!Number.isFinite(value)) throw new Error(`قيمة غير صالحة ${key}`);
  }

  if (!Number.isInteger(input.daysRemaining) || input.daysRemaining < 0) {
    throw new Error('الأيام المتبقية يجب أن تكون عدداً صحيحاً غير سالب');
  }

  if (
    input.incomeHalalas < 0 ||
    input.fixedHalalas < 0 ||
    input.savingHalalas < 0 ||
    input.spentHalalas < 0
  ) {
    throw new Error('المبالغ المالية يجب أن تكون موجبة أو صفراً');
  }

  const availableHalalas =
    input.incomeHalalas - input.fixedHalalas - input.savingHalalas;

  const remainingHalalas = availableHalalas - input.spentHalalas;
  const expired = input.daysRemaining === 0;

  const dailyLimitHalalas =
    expired || remainingHalalas < 0
      ? null
      : Math.floor(remainingHalalas / input.daysRemaining);

  return {
    availableHalalas,
    remainingHalalas,
    dailyLimitHalalas,
    deficit: remainingHalalas < 0,
    expired,
  };
}

export function eligibleSpending(transactions: Transaction[]): number {
  const eligible = transactions.filter(
    t =>
      t.included !== false &&
      !t.duplicate &&
      Number.isInteger(t.amountHalalas) &&
      t.amountHalalas > 0,
  );

  const expenses = eligible
    .filter(t => t.kind === 'expense')
    .reduce((sum, t) => sum + t.amountHalalas, 0);

  const refunds = eligible
    .filter(t => t.kind === 'refund')
    .reduce((sum, t) => sum + t.amountHalalas, 0);

  return expenses - refunds;
}

export function remainingDays(endDate: Date, now = new Date()): number {
  const end = Date.UTC(
    endDate.getUTCFullYear(),
    endDate.getUTCMonth(),
    endDate.getUTCDate(),
  );

  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );

  if (Number.isNaN(end) || Number.isNaN(today)) {
    throw new Error('تاريخ غير صالح');
  }

  return Math.max(0, Math.floor((end - today) / 86400000) + 1);
}

export function classifyMerchant(name: string): Category {
  const n = name.toLowerCase();

  if (/uber|careem|jahez|hunger|toyou|مطعم|مقهى|cafe|mcdonalds|starbucks/.test(n))
    return 'التوصيل والمطاعم';

  if (/netflix|spotify|icloud|subscription|اشتراك|شاهد/.test(n))
    return 'الاشتراكات';

  if (/amazon|noon|shein|جرير|اكسترا|extra/.test(n))
    return 'التسوق';

  if (/fuel|petrol|gas|وقود|بنزين/.test(n))
    return 'الوقود والمواصلات';

  if (/electric|water|stc|mobily|zain|كهرباء|فاتورة/.test(n))
    return 'الوقود والمواصلات';

  if (/cinema|game|steam|العاب|ترفيه/.test(n))
    return 'أخرى';

  if (/pharmacy|hospital|clinic|صيدلية|مستشفى|عيادة/.test(n))
    return 'الصحة';

  return 'أخرى';
}

export function detectPotentialSubscriptions(items: Transaction[]) {
  const expenses = items.filter(
    t => t.kind === 'expense' && t.included !== false && !t.duplicate,
  );

  const groups = new Map<string, Transaction[]>();

  for (const tx of expenses) {
    const key = tx.merchant.trim().toLowerCase();
    groups.set(key, [...(groups.get(key) || []), tx]);
  }

  return [...groups.entries()].flatMap(([merchant, rows]) => {
    if (rows.length < 2) return [];

    const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
    const amounts = sorted.map(x => x.amountHalalas);
    const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;

    const similar = amounts.every(
      x => Math.abs(x - avg) <= Math.max(100, avg * 0.05),
    );

    const gaps = sorted.slice(1).map(
      (x, i) =>
        (Date.parse(x.date) - Date.parse(sorted[i].date)) / 86400000,
    );

    const recurring =
      gaps.some(g => g >= 26 && g <= 35) ||
      gaps.some(g => g >= 350 && g <= 380);

    return similar && recurring
      ? [{
          merchant,
          count: rows.length,
          totalHalalas: amounts.reduce((a, b) => a + b, 0),
          lastDate: sorted[sorted.length - 1].date,
          amountHalalas: Math.round(avg),
          confirmed: false,
        }]
      : [];
  });
}

export function potentialDuplicateIds(items: Transaction[]): Set<string> {
  const seen = new Map<string, string>();
  const duplicates = new Set<string>();

  for (const tx of items) {
    if (tx.kind !== 'expense' || tx.included === false) continue;

    const key = [
      tx.date,
      tx.merchant.trim().toLowerCase(),
      tx.amountHalalas,
    ].join('|');

    if (seen.has(key)) {
      duplicates.add(tx.id);
    } else {
      seen.set(key, tx.id);
    }
  }

  return duplicates;
}

