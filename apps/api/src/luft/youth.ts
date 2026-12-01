import { randomUUID } from 'node:crypto';
import { z } from 'zod';

/**
 * LUFT Jóvenes: estudios, plata del mes y preferencia de desembolso.
 * Los montos son enteros en COP. Nada de aquí llama a un tercero.
 */

const cop = z.coerce.number().int().min(0).max(100_000_000_000);

export const LIFE_MOMENTS = ['STUDYING', 'OWN_INCOME', 'HAS_CREDIT'] as const;
export type LifeMoment = (typeof LIFE_MOMENTS)[number];

export const studiesSchema = z
  .object({
    notStudying: z.boolean(),
    institution: z.string().trim().max(160).optional().default(''),
    gpa: z
      .union([z.null(), z.coerce.number().min(0).max(5)])
      .optional()
      .default(null),
    documentType: z.enum(['CC', 'CE', 'PPT']).optional(),
  })
  .refine(
    (value) => value.notStudying || value.institution.trim().length >= 2,
    {
      message: 'Escribe tu institución o marca que no estás estudiando.',
      path: ['institution'],
    },
  );
export type Studies = z.infer<typeof studiesSchema>;

export const INCOME_CATEGORIES = [
  'Mesada',
  'Salario',
  'Trabajo extra',
  'Ventas',
  'Beca',
  'Regalo',
  'Reembolso',
  'Otros',
] as const;
export const EXPENSE_CATEGORIES = [
  'Comida',
  'Transporte',
  'Salidas',
  'Compras',
  'Estudio',
  'Servicios',
  'Celular',
  'Otros',
] as const;

export const moneyPlanSchema = z.object({
  monthlyIncomeCOP: cop.min(1),
  incomeCategory: z.string().trim().min(2).max(40),
  cashOnHandCOP: cop.optional().default(0),
});
export type MoneyPlan = z.infer<typeof moneyPlanSchema> & { updatedAt: string };

export const moneyEntrySchema = z.object({
  direction: z.enum(['INCOME', 'EXPENSE']),
  category: z.string().trim().min(2).max(40),
  label: z.string().trim().min(1).max(80),
  amountCOP: z.coerce.number().int().min(1).max(100_000_000_000),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Gasto hormiga: café, snack, domicilio u otra salida pequeña. */
  ant: z.boolean().optional().default(false),
  /** El ingreso se repite; el resumen igual suma solo lo registrado en el mes. */
  recurring: z.boolean().optional().default(false),
});
export type MoneyEntry = z.infer<typeof moneyEntrySchema> & {
  id: string;
  createdAt: string;
};

export interface MoneyBlob {
  plan?: MoneyPlan;
  entries: MoneyEntry[];
}

export const MAX_MONEY_ENTRIES = 400;

export function emptyMoney(): MoneyBlob {
  return { entries: [] };
}

export function addMoneyEntry(
  blob: MoneyBlob,
  input: z.input<typeof moneyEntrySchema>,
  now = new Date(),
): MoneyBlob {
  if (blob.entries.length >= MAX_MONEY_ENTRIES) {
    throw new Error('money_full');
  }
  const parsed = moneyEntrySchema.parse(input);
  const entry: MoneyEntry = {
    ...parsed,
    id: randomUUID(),
    createdAt: now.toISOString(),
  };
  return { ...blob, entries: [entry, ...blob.entries] };
}

export function removeMoneyEntry(
  blob: MoneyBlob,
  id: string,
): MoneyBlob | null {
  if (!blob.entries.some((entry) => entry.id === id)) return null;
  return { ...blob, entries: blob.entries.filter((entry) => entry.id !== id) };
}

export interface MoneyMonth {
  month: string;
  incomeCOP: number;
  expenseCOP: number;
  todayExpenseCOP: number;
  todayCount: number;
  byCategory: Array<{ category: string; amountCOP: number }>;
}

/** Totales del mes (YYYY-MM) a partir de movimientos reales. El ingreso mensual declarado se usa solo si aún no hay ingresos registrados. */
export function colombiaDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function summarizeMonth(
  blob: MoneyBlob,
  month: string,
  today: string,
): MoneyMonth {
  const inMonth = blob.entries.filter((entry) =>
    entry.occurredOn.startsWith(month),
  );
  const incomeMoves = inMonth
    .filter((entry) => entry.direction === 'INCOME')
    .reduce((sum, entry) => sum + entry.amountCOP, 0);
  const expenseCOP = inMonth
    .filter((entry) => entry.direction === 'EXPENSE')
    .reduce((sum, entry) => sum + entry.amountCOP, 0);
  const todayExpenses = blob.entries.filter(
    (entry) => entry.direction === 'EXPENSE' && entry.occurredOn === today,
  );
  const categories = new Map<string, number>();
  for (const entry of inMonth) {
    if (entry.direction !== 'EXPENSE') continue;
    categories.set(
      entry.category,
      (categories.get(entry.category) ?? 0) + entry.amountCOP,
    );
  }
  return {
    month,
    incomeCOP:
      incomeMoves > 0 ? incomeMoves : (blob.plan?.monthlyIncomeCOP ?? 0),
    expenseCOP,
    todayExpenseCOP: todayExpenses.reduce(
      (sum, entry) => sum + entry.amountCOP,
      0,
    ),
    todayCount: todayExpenses.length,
    byCategory: [...categories.entries()]
      .map(([category, amountCOP]) => ({ category, amountCOP }))
      .sort((a, b) => b.amountCOP - a.amountCOP),
  };
}

export const payoutSchema = z
  .object({
    method: z.enum(['NEQUI', 'DAVIPLATA', 'SAVINGS']),
    phone: z.string().trim().optional().default(''),
    bank: z.string().trim().max(80).optional().default(''),
    accountLast4: z.string().trim().optional().default(''),
  })
  .superRefine((value, context) => {
    if (value.method === 'SAVINGS') {
      if (value.bank.length < 2)
        context.addIssue({
          code: 'custom',
          path: ['bank'],
          message: 'Escribe el banco.',
        });
      if (!/^\d{4}$/.test(value.accountLast4))
        context.addIssue({
          code: 'custom',
          path: ['accountLast4'],
          message: 'Escribe los últimos 4 dígitos.',
        });
    } else if (!/^3\d{9}$/.test(value.phone.replace(/\D/g, ''))) {
      context.addIssue({
        code: 'custom',
        path: ['phone'],
        message: 'Escribe el celular de 10 dígitos de la billetera.',
      });
    }
  });

export type Payout = {
  method: 'NEQUI' | 'DAVIPLATA' | 'SAVINGS';
  phone?: string;
  bank?: string;
  accountLast4?: string;
  savedAt: string;
  /** Este producto financia el servicio: no hay giro. La preferencia queda guardada. */
  transfer: 'not_applicable';
};

export function payoutView(
  input: z.infer<typeof payoutSchema>,
  savedAt: string,
): Payout {
  const phone = input.phone.replace(/\D/g, '');
  return {
    method: input.method,
    ...(input.method === 'SAVINGS'
      ? { bank: input.bank, accountLast4: input.accountLast4 }
      : { phone: phone.slice(-4) }),
    savedAt,
    transfer: 'not_applicable',
  };
}
