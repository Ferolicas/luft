import type { IconName } from "@/components/luft/icon-data";
import type { DashboardData, DreamCreditGoal, FamilyTarget } from "./types";

/** Momento de LUFT Jóvenes. La pregunta 2 de Senior sigue siendo la experiencia con crédito. */
export type LifeMoment = "STUDYING" | "OWN_INCOME" | "HAS_CREDIT";
export type { DreamCreditGoal, FamilyTarget };

export const MOMENTS: Array<{ value: LifeMoment; icon: IconName; title: string; text: string }> = [
  { value: "STUDYING", icon: "school", title: "Estoy estudiando", text: "Aún no tengo ingresos propios." },
  { value: "OWN_INCOME", icon: "payments", title: "Ya tengo ingresos", text: "Trabajo, hago prácticas o tengo un emprendimiento." },
  { value: "HAS_CREDIT", icon: "credit_card", title: "Ya tengo un crédito o tarjeta", text: "Quiero aprender a manejarlo bien." },
];

export const FAMILY_TARGETS: Array<{ value: FamilyTarget; icon: IconName; title: string; text: string }> = [
  { value: "PARTNER", icon: "favorite_fill", title: "Mi pareja", text: "Construir juntos nuestras finanzas." },
  { value: "CHILDREN", icon: "school", title: "Mis hijos o hijas", text: "Que aprendan y empiecen bien desde ya." },
  { value: "PARENTS_OR_FAMILY", icon: "group", title: "Padres u otros familiares", text: "Acompañarlos a ordenar su plata." },
];

export const DREAM_GOALS: Array<{
  value: DreamCreditGoal;
  icon: IconName;
  title: string;
  text: string;
  eyebrowLabel: string;
  heroTitle: string;
  heroSubtitle: string;
  image: string;
}> = [
  {
    value: "VIVIENDA",
    icon: "home",
    title: "Vivienda",
    text: "Compra de casa, apartamento o lote",
    eyebrowLabel: "VIVIENDA",
    heroTitle: "Tu hogar propio",
    heroSubtitle: "Las llaves de tu casa",
    image: "/luft/dream-vivienda.svg",
  },
  {
    value: "VEHICULO",
    icon: "directions_car",
    title: "Vehículo",
    text: "Carro o moto, nuevo o usado",
    eyebrowLabel: "VEHÍCULO",
    heroTitle: "Tu propio vehículo",
    heroSubtitle: "Tu historial te acerca a estrenarlo",
    image: "/luft/dream-vehiculo.svg",
  },
  {
    value: "EDUCACION",
    icon: "school",
    title: "Educación",
    text: "Pregrado, posgrado o cursos",
    eyebrowLabel: "EDUCACIÓN",
    heroTitle: "Tu próxima meta académica",
    heroSubtitle: "Tu historial impulsa tu formación",
    image: "/luft/dream-educacion.svg",
  },
  {
    value: "LIBRE_INVERSION",
    icon: "paid",
    title: "Libre inversión",
    text: "Úsalo para lo que necesites",
    eyebrowLabel: "LIBRE INVERSIÓN",
    heroTitle: "Tus próximos planes",
    heroSubtitle: "Tu historial te da respaldo real",
    image: "/luft/dream-libre.svg",
  },
  {
    value: "NEGOCIO_PROPIO",
    icon: "storefront",
    title: "Negocio propio",
    text: "Capital para emprender o crecer",
    eyebrowLabel: "NEGOCIO PROPIO",
    heroTitle: "Tu propio negocio",
    heroSubtitle: "Tu historial impulsa tu capital",
    image: "/luft/dream-negocio.svg",
  },
];

/** Empezar mi vida financiera abre LUFT Jóvenes (exclusivo de 18 a 25 años). */
export const isYouthGoal = (goal?: string | null) => goal === "START";

/** Crear un plan familiar abre el flujo de LUFT Family. */
export const isFamilyGoal = (goal?: string | null) => goal === "GUIDE_YOUTH";

/**
 * Un usuario de LUFT Senior sin préstamo activo en Startif ni cupo familiar pagado
 * navega en modo de prueba gratuita ("acceso limitado").
 */
export const isLimitedSenior = (data: Pick<DashboardData, "journey" | "credit" | "householdSeat">) =>
  !isYouthGoal(data.journey.classification?.goal) && !data.credit?.loan && !data.householdSeat;

export const DOCUMENT_TYPES = [
  { value: "CC", label: "C.C" },
  { value: "CE", label: "C.E" },
  { value: "PPT", label: "PPT" },
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number]["value"];

export const STUDIES_KEY = "luft_studies";
export interface PendingStudies {
  notStudying: boolean;
  institution: string;
  gpa: number | null;
  documentType: DocumentType;
}
