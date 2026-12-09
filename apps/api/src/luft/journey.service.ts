import {
  BadRequestException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AuthenticatedUser } from '../auth/auth.types';
import { AuditService } from '../common/audit.service';
import { CryptoService } from '../common/crypto.service';
import { DatabaseService } from '../database/database.service';
import { taxAnswersSchema } from '../formalization/formalization';
import { FormalizationService } from '../formalization/formalization.service';
import { RealtimeService } from '../realtime/realtime.service';
import { RouteService } from '../route/route.service';
import {
  calculateAgeYears,
  classificationSchema,
  DOCUMENT_KINDS,
  DREAM_CREDIT_GOALS,
  enforceYouthAgeLimit,
  MAX_DOCUMENT_BYTES,
  MAX_DOCUMENTS_PER_KIND,
  MAX_YOUTH_AGE,
  parseBirthDate,
  profileBlocks,
  SECTION_KEYS,
  sectionSchemas,
  sniffMime,
  targetTaxYear,
  type Classification,
  type DocumentKind,
  type FinancialContext,
  type SectionKey,
  type StoredDocument,
} from './journey';
import { z } from 'zod';

import {
  readJourneyState,
  type JourneyState,
  type TaxReturnState,
} from './journey-state';
import { CREDIT_PURPOSES } from '../startif/second-credit';
import {
  addMoneyEntry,
  colombiaDate,
  emptyMoney,
  moneyEntrySchema,
  moneyPlanSchema,
  payoutSchema,
  payoutView,
  removeMoneyEntry,
  studiesSchema,
  summarizeMonth,
  type MoneyBlob,
  type Payout,
  type Studies,
} from './youth';

export type { JourneyState, TaxReturnState };

/**
 * Archetype codes used before V2. They are only a fallback for the credit
 * flow when a category has no active archetypes; the versioned engine in
 * `catalog/archetype-engine.ts` assigns the real one.
 */
const ARCHETYPE_BY_GOAL: Record<Classification['goal'], string> = {
  START: 'INICIADOR',
  IMPROVE_SCORE: 'CONSTRUCTOR',
  GUIDE_YOUTH: 'EXPLORADOR',
};

@Injectable()
export class JourneyService {
  constructor(
    private readonly db: DatabaseService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeService,
    private readonly config: ConfigService,
    private readonly formalization: FormalizationService,
    private readonly routes: RouteService,
  ) {}

  static readState(value: unknown): JourneyState {
    return readJourneyState(value);
  }

  private async load(userId: string) {
    const profile = await this.db.luft.financialProfile.findUnique({
      where: { userId },
    });
    return {
      profile,
      state: JourneyService.readState(profile?.demographicAnswers),
    };
  }

  private context(state: JourneyState): FinancialContext {
    if (!state.context) return {};
    return JSON.parse(this.crypto.decrypt(state.context)) as FinancialContext;
  }

  private birthDateIso(state: JourneyState): string | null {
    if (!state.birthDate) return null;
    try {
      return parseBirthDate(this.crypto.decrypt(state.birthDate));
    } catch {
      return null;
    }
  }

  private ageYears(state: JourneyState): number | null {
    const iso = this.birthDateIso(state);
    return iso ? calculateAgeYears(iso) : null;
  }

  /** Non-sensitive summary; safe to ship with the dashboard. */
  summarize(state: JourneyState) {
    const documents = state.documents ?? [];
    const ageYears = this.ageYears(state);
    return {
      classification: state.classification ?? null,
      dreamCreditGoal:
        state.dreamCreditGoal ?? state.classification?.dreamCreditGoal ?? null,
      limitedAccessChosenAt: state.limitedAccessChosenAt ?? null,
      ageYears,
      youthEligible: ageYears === null ? true : ageYears <= MAX_YOUTH_AGE,
      sections: state.sections ?? {},
      documents,
      ...profileBlocks(state.sections ?? {}, documents),
      taxReturn: state.taxReturn ?? null,
    };
  }

  private async save(
    userId: string,
    state: JourneyState,
    extra: {
      archetype?: string;
      primaryGoal?: string;
      existingHistory?: boolean;
    } = {},
  ) {
    const { percent } = profileBlocks(
      state.sections ?? {},
      state.documents ?? [],
    );
    const data = {
      demographicAnswers: state as object,
      completionPercent: percent,
      ...extra,
    };
    await this.db.luft.financialProfile.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return this.summarize(state);
  }

  async journey(user: AuthenticatedUser) {
    const { state } = await this.load(user.id);
    return this.summarize(state);
  }

  async classify(user: AuthenticatedUser, body: unknown) {
    const input = classificationSchema.parse(body);
    const { profile, state } = await this.load(user.id);
    const age = this.ageYears(state);
    const { goal: effectiveGoal, redirectedFromYouth } = enforceYouthAgeLimit(
      input.goal,
      age,
    );
    const lifeMoment = effectiveGoal === 'START' ? input.lifeMoment : undefined;
    const familyTarget =
      effectiveGoal === 'GUIDE_YOUTH' ? input.familyTarget : undefined;
    if (input.dreamCreditGoal) {
      state.dreamCreditGoal = input.dreamCreditGoal;
    }
    state.classification = {
      goal: effectiveGoal,
      creditExperience: input.creditExperience,
      ...(lifeMoment ? { lifeMoment } : {}),
      ...(familyTarget ? { familyTarget } : {}),
      ...(input.dreamCreditGoal
        ? { dreamCreditGoal: input.dreamCreditGoal }
        : {}),
      answeredAt: new Date().toISOString(),
    };
    await this.save(user.id, state, {
      primaryGoal: effectiveGoal,
      ...(profile?.existingHistory == null
        ? {
            existingHistory:
              input.creditExperience !== 'NONE' || lifeMoment === 'HAS_CREDIT',
          }
        : {}),
    });
    // Category suggestion, archetype (with explanation) and route stage follow the classification.
    const route = await this.routes.syncQuietly(user.id, 'classification');
    let archetype = route?.assignment?.archetypeCode ?? profile?.archetype;
    if (!archetype) {
      archetype = ARCHETYPE_BY_GOAL[effectiveGoal];
      await this.db.luft.financialProfile.update({
        where: { userId: user.id },
        data: { archetype },
      });
    }
    await this.audit.record({
      actorUserId: user.id,
      action: 'profile.classification.saved',
      resource: 'FinancialProfile',
      payload: {
        ...input,
        effectiveGoal,
        redirectedFromYouth,
        archetype,
        category: route?.route.category.code ?? null,
        ruleVersion: route?.assignment
          ? `archetype-v${route.assignment.archetypeVersion}`
          : 'classification-2026.11',
      },
    });
    this.realtime.toUser(user.id, 'profile:updated', { archetype });
    const summary = await this.journey(user);
    return { ...summary, redirectedFromYouth };
  }

  async saveDreamCreditGoal(user: AuthenticatedUser, body: unknown) {
    const input = z
      .object({
        dreamCreditGoal: z.enum(DREAM_CREDIT_GOALS),
        limitedAccess: z.boolean().optional(),
      })
      .parse(body);
    const { state } = await this.load(user.id);
    state.dreamCreditGoal = input.dreamCreditGoal;
    if (state.classification) {
      state.classification = {
        ...state.classification,
        dreamCreditGoal: input.dreamCreditGoal,
      };
    }
    if (input.limitedAccess) {
      state.limitedAccessChosenAt = new Date().toISOString();
    }
    const summary = await this.save(user.id, state);
    await this.audit.record({
      actorUserId: user.id,
      action: 'profile.dream_credit.saved',
      resource: 'FinancialProfile',
      payload: {
        dreamCreditGoal: input.dreamCreditGoal,
        limitedAccess: Boolean(input.limitedAccess),
      },
    });
    return summary;
  }

  async markLimitedAccess(user: AuthenticatedUser) {
    const { state } = await this.load(user.id);
    state.limitedAccessChosenAt = new Date().toISOString();
    return this.save(user.id, state);
  }

  async financialProfile(user: AuthenticatedUser) {
    const { state } = await this.load(user.id);
    const context = this.context(state);
    return {
      ...this.summarize(state),
      context,
      taxCheck: await this.formalization.check(context),
    };
  }

  async saveSection(user: AuthenticatedUser, section: string, body: unknown) {
    if (!SECTION_KEYS.includes(section as SectionKey))
      throw new NotFoundException('Sección no encontrada.');
    const key = section as SectionKey;
    const parsed = sectionSchemas[key].parse(body);
    const { state } = await this.load(user.id);
    const context = {
      ...this.context(state),
      [key]: parsed,
    } as FinancialContext;
    state.context = this.crypto.encrypt(JSON.stringify(context));
    state.sections = { ...state.sections, [key]: new Date().toISOString() };
    const summary = await this.save(user.id, state);
    await this.audit.record({
      actorUserId: user.id,
      action: 'profile.financial_section.saved',
      resource: 'FinancialProfile',
      payload: { section: key, completionPercent: summary.percent },
    });
    this.realtime.toUser(user.id, 'profile:updated', {
      completionPercent: summary.percent,
    });
    // New facts: re-run the tax diagnosis, then the archetype, route and evidence.
    const diagnosis = await this.formalization.diagnoseQuietly(
      user.id,
      context,
    );
    await this.routes.syncQuietly(user.id, `profile_section:${key}`);
    return {
      ...summary,
      context,
      taxCheck: diagnosis?.check ?? (await this.formalization.check(context)),
    };
  }

  private storageDir(userId: string) {
    return join(
      this.config.getOrThrow<string>('PRIVATE_STORAGE_PATH'),
      'documents',
      userId,
    );
  }

  async uploadDocument(
    user: AuthenticatedUser,
    kind: string,
    fileName: string,
    buffer: Buffer,
  ) {
    if (!DOCUMENT_KINDS.includes(kind as DocumentKind))
      throw new NotFoundException('Tipo de documento no reconocido.');
    if (buffer.length === 0)
      throw new BadRequestException('El archivo está vacío.');
    if (buffer.length > MAX_DOCUMENT_BYTES)
      throw new PayloadTooLargeException('El archivo supera los 10 MB.');
    const mimeType = sniffMime(buffer);
    if (!mimeType)
      throw new BadRequestException('Solo aceptamos archivos PDF, JPG o PNG.');
    const { state } = await this.load(user.id);
    const documents = state.documents ?? [];
    if (
      documents.filter((item) => item.kind === kind).length >=
      MAX_DOCUMENTS_PER_KIND
    )
      throw new BadRequestException(
        `Puedes cargar máximo ${MAX_DOCUMENTS_PER_KIND} archivos en este documento.`,
      );
    const document: StoredDocument = {
      id: randomUUID(),
      kind: kind as DocumentKind,
      fileName:
        fileName
          .replace(/[^\p{L}\p{N} ._()-]/gu, '')
          .trim()
          .slice(0, 120) || 'documento',
      mimeType,
      sizeBytes: buffer.length,
      sha256: createHash('sha256').update(buffer).digest('hex'),
      uploadedAt: new Date().toISOString(),
    };
    const dir = this.storageDir(user.id);
    await mkdir(dir, { recursive: true, mode: 0o700 });
    await writeFile(
      join(dir, `${document.id}.bin`),
      this.crypto.encryptBuffer(buffer),
      { mode: 0o600 },
    );
    state.documents = [...documents, document];
    const summary = await this.save(user.id, state);
    await this.audit.record({
      actorUserId: user.id,
      action: 'profile.document.uploaded',
      resource: 'UserDocument',
      resourceId: document.id,
      payload: {
        kind: document.kind,
        mimeType,
        sizeBytes: document.sizeBytes,
        sha256: document.sha256,
      },
    });
    await this.routes.syncQuietly(user.id, 'profile_document');
    return { document, ...summary };
  }

  async documentFile(user: AuthenticatedUser, id: string) {
    const { state } = await this.load(user.id);
    const document = (state.documents ?? []).find((item) => item.id === id);
    if (!document) throw new NotFoundException('Documento no encontrado.');
    const encrypted = await readFile(
      join(this.storageDir(user.id), `${document.id}.bin`),
    ).catch(() => null);
    if (!encrypted) throw new NotFoundException('Documento no encontrado.');
    return { document, content: this.crypto.decryptBuffer(encrypted) };
  }

  async deleteDocument(user: AuthenticatedUser, id: string) {
    const { state } = await this.load(user.id);
    const document = (state.documents ?? []).find((item) => item.id === id);
    if (!document) throw new NotFoundException('Documento no encontrado.');
    await rm(join(this.storageDir(user.id), `${document.id}.bin`), {
      force: true,
    });
    state.documents = (state.documents ?? []).filter((item) => item.id !== id);
    const summary = await this.save(user.id, state);
    await this.audit.record({
      actorUserId: user.id,
      action: 'profile.document.deleted',
      resource: 'UserDocument',
      resourceId: document.id,
      payload: { kind: document.kind, sha256: document.sha256 },
    });
    await this.routes.syncQuietly(user.id, 'profile_document');
    return summary;
  }

  async saveTaxAnswers(user: AuthenticatedUser, body: unknown) {
    const answers = taxAnswersSchema.parse(body);
    // The guided preparation belongs to the formalization case of that taxable year.
    await this.formalization.storePreparation(user.id, answers);
    const { state } = await this.load(user.id);
    state.taxReturn = {
      taxYear: targetTaxYear(),
      status: state.taxReturn?.status ?? 'DRAFT',
      requestedAt: state.taxReturn?.requestedAt,
      answers,
      updatedAt: new Date().toISOString(),
    };
    return this.save(user.id, state);
  }

  /**
   * There is no contracted DIAN channel yet. The request is kept as a pending
   * workflow and the call fails closed instead of simulating a tax result.
   */
  async requestTaxService(
    user: AuthenticatedUser,
    step: 'connection' | 'calculation',
  ) {
    const { state } = await this.load(user.id);
    const now = new Date().toISOString();
    state.taxReturn = {
      taxYear: state.taxReturn?.taxYear ?? targetTaxYear(),
      answers: state.taxReturn?.answers,
      status: 'CONFIGURATION_REQUIRED',
      requestedAt: state.taxReturn?.requestedAt ?? now,
      updatedAt: now,
    };
    await this.save(user.id, state);
    await this.audit.record({
      actorUserId: user.id,
      action: 'tax_return.requested',
      resource: 'TaxReturn',
      payload: { step, status: 'CONFIGURATION_REQUIRED' },
    });
    await this.formalization.recordDianRequest(user.id, step).catch(() => null);
    throw new ServiceUnavailableException({
      code: 'configuration_required',
      provider: 'DIAN',
      message:
        'La preparación y presentación de la declaración ante la DIAN aún no está habilitada. Tu solicitud quedó registrada y te avisaremos cuando puedas continuar.',
    });
  }

  private readJson<T>(cipher: string | undefined, fallback: T): T {
    if (!cipher) return fallback;
    try {
      return JSON.parse(this.crypto.decrypt(cipher)) as T;
    } catch {
      return fallback;
    }
  }

  async studies(user: AuthenticatedUser) {
    const { state } = await this.load(user.id);
    return { studies: this.readJson<Studies | null>(state.studies, null) };
  }

  async saveStudies(user: AuthenticatedUser, body: unknown) {
    const studies = studiesSchema.parse(body);
    const { state } = await this.load(user.id);
    state.studies = this.crypto.encrypt(JSON.stringify(studies));
    await this.save(user.id, state);
    await this.audit.record({
      actorUserId: user.id,
      action: 'profile.studies.saved',
      resource: 'FinancialProfile',
      payload: {
        notStudying: studies.notStudying,
        hasGpa: studies.gpa != null,
        documentType: studies.documentType ?? null,
      },
    });
    return { studies };
  }

  private moneyOf(state: JourneyState) {
    return this.readJson<MoneyBlob>(state.money, emptyMoney());
  }

  private moneyPayload(blob: MoneyBlob) {
    const today = colombiaDate();
    return {
      plan: blob.plan ?? null,
      entries: blob.entries,
      summary: summarizeMonth(blob, today.slice(0, 7), today),
    };
  }

  async money(user: AuthenticatedUser) {
    const { state } = await this.load(user.id);
    return this.moneyPayload(this.moneyOf(state));
  }

  async saveMoneyPlan(user: AuthenticatedUser, body: unknown) {
    const plan = moneyPlanSchema.parse(body);
    const { state } = await this.load(user.id);
    const blob = this.moneyOf(state);
    blob.plan = { ...plan, updatedAt: new Date().toISOString() };
    state.money = this.crypto.encrypt(JSON.stringify(blob));
    await this.save(user.id, state);
    await this.audit.record({
      actorUserId: user.id,
      action: 'money.plan.saved',
      resource: 'FinancialProfile',
      payload: {
        monthlyIncomeCOP: plan.monthlyIncomeCOP,
        incomeCategory: plan.incomeCategory,
      },
    });
    return this.moneyPayload(blob);
  }

  async addMoney(user: AuthenticatedUser, body: unknown) {
    const input = moneyEntrySchema.parse(body);
    const { state } = await this.load(user.id);
    let blob = this.moneyOf(state);
    try {
      blob = addMoneyEntry(blob, input);
    } catch {
      throw new BadRequestException({
        code: 'money_full',
        message:
          'Llegaste al máximo de movimientos. Borra alguno para registrar otro.',
      });
    }
    state.money = this.crypto.encrypt(JSON.stringify(blob));
    await this.save(user.id, state);
    await this.audit.record({
      actorUserId: user.id,
      action: 'money.entry.created',
      resource: 'FinancialProfile',
      payload: {
        direction: input.direction,
        category: input.category,
        amountCOP: input.amountCOP,
      },
    });
    return this.moneyPayload(blob);
  }

  async deleteMoney(user: AuthenticatedUser, id: string) {
    const { state } = await this.load(user.id);
    const next = removeMoneyEntry(this.moneyOf(state), id);
    if (!next) throw new NotFoundException('Ese movimiento no existe.');
    state.money = this.crypto.encrypt(JSON.stringify(next));
    await this.save(user.id, state);
    await this.audit.record({
      actorUserId: user.id,
      action: 'money.entry.deleted',
      resource: 'FinancialProfile',
      resourceId: id,
    });
    return this.moneyPayload(next);
  }

  async payout(user: AuthenticatedUser) {
    const { state } = await this.load(user.id);
    return { payout: this.readJson<Payout | null>(state.payout, null) };
  }

  async savePayout(user: AuthenticatedUser, body: unknown) {
    const input = payoutSchema.parse(body);
    const view = payoutView(input, new Date().toISOString());
    const { state } = await this.load(user.id);
    state.payout = this.crypto.encrypt(JSON.stringify(view));
    await this.save(user.id, state);
    await this.audit.record({
      actorUserId: user.id,
      action: 'credit.payout.preference_saved',
      resource: 'FinancialProfile',
      payload: { method: view.method, transfer: view.transfer },
    });
    return {
      payout: view,
      transfer: 'not_applicable' as const,
      message:
        'Guardamos dónde prefieres recibir dinero. El crédito vigente financia el programa LUFT: no hay un giro a tu billetera y no se envió dinero.',
    };
  }

  async creditPurpose(user: AuthenticatedUser) {
    const { state } = await this.load(user.id);
    const saved = this.readJson<{
      purpose: string;
      purposeDescription?: string;
      savedAt: string;
    } | null>(state.creditPurpose, null);
    return { creditPurpose: saved };
  }

  async saveCreditPurpose(user: AuthenticatedUser, body: unknown) {
    const { z } = await import('zod');
    const codes = CREDIT_PURPOSES.map((item) => item.code) as [
      string,
      ...string[],
    ];
    const input = z
      .object({
        purpose: z.enum(codes),
        purposeDescription: z.string().trim().max(300).optional(),
      })
      .superRefine((value, ctx) => {
        if (
          value.purpose === 'OTRO' &&
          (value.purposeDescription?.trim().length ?? 0) < 10
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['purposeDescription'],
            message: 'Describe la finalidad con al menos 10 caracteres.',
          });
        }
      })
      .parse(body);
    const value = {
      purpose: input.purpose,
      ...(input.purpose === 'OTRO' && input.purposeDescription
        ? { purposeDescription: input.purposeDescription.trim() }
        : {}),
      savedAt: new Date().toISOString(),
    };
    const { state } = await this.load(user.id);
    state.creditPurpose = this.crypto.encrypt(JSON.stringify(value));
    await this.save(user.id, state);
    await this.audit.record({
      actorUserId: user.id,
      action: 'credit.purpose.saved',
      resource: 'FinancialProfile',
      payload: { purpose: value.purpose },
    });
    return { creditPurpose: value };
  }
}
