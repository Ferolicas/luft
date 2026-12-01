import {
  studiesSchema,
  summarizeMonth,
  addMoneyEntry,
  emptyMoney,
  payoutSchema,
} from './youth';

describe('LUFT Jóvenes', () => {
  it('exige institución solo cuando la persona está estudiando', () => {
    expect(
      studiesSchema.safeParse({ notStudying: true, institution: '' }).success,
    ).toBe(true);
    expect(
      studiesSchema.safeParse({ notStudying: false, institution: 'U' }).success,
    ).toBe(false);
    expect(
      studiesSchema.safeParse({
        notStudying: false,
        institution: 'Universidad Icesi',
        gpa: 4.2,
      }).success,
    ).toBe(true);
    expect(
      studiesSchema.safeParse({ notStudying: true, gpa: 5.1 }).success,
    ).toBe(false);
  });

  it('suma el mes y usa el ingreso declarado si aún no hay movimientos de ingreso', () => {
    const blob = addMoneyEntry(
      {
        ...emptyMoney(),
        plan: {
          monthlyIncomeCOP: 900_000,
          incomeCategory: 'Mesada',
          cashOnHandCOP: 0,
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      },
      {
        direction: 'EXPENSE',
        category: 'Comida',
        label: 'Almuerzo',
        amountCOP: 16_000,
        occurredOn: '2026-12-01',
      },
      new Date('2026-12-01T12:00:00.000Z'),
    );
    const month = summarizeMonth(blob, '2026-12', '2026-12-01');
    expect(month.incomeCOP).toBe(900_000);
    expect(month.expenseCOP).toBe(16_000);
    expect(month.todayCount).toBe(1);
    expect(month.byCategory).toEqual([
      { category: 'Comida', amountCOP: 16_000 },
    ]);
  });

  it('prefiere los ingresos registrados del mes sobre el declarado', () => {
    let blob = emptyMoney();
    blob = addMoneyEntry(blob, {
      direction: 'INCOME',
      category: 'Beca',
      label: 'Beca',
      amountCOP: 200_000,
      occurredOn: '2026-12-02',
    });
    expect(summarizeMonth(blob, '2026-12', '2026-12-02').incomeCOP).toBe(
      200_000,
    );
  });

  it('pide celular de billetera o banco con últimos 4 dígitos', () => {
    expect(
      payoutSchema.safeParse({ method: 'NEQUI', phone: '300 123 4567' })
        .success,
    ).toBe(true);
    expect(
      payoutSchema.safeParse({ method: 'NEQUI', phone: '123' }).success,
    ).toBe(false);
    expect(
      payoutSchema.safeParse({
        method: 'SAVINGS',
        bank: 'Bancolombia',
        accountLast4: '4321',
      }).success,
    ).toBe(true);
    expect(
      payoutSchema.safeParse({
        method: 'SAVINGS',
        bank: 'Bancolombia',
        accountLast4: '43210',
      }).success,
    ).toBe(false);
  });
});
