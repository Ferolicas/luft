import type { IconName } from "@/components/luft/icon-data";

/** Momento de LUFT Jóvenes. La pregunta 2 de Senior sigue siendo la experiencia con crédito. */
export type LifeMoment = "STUDYING" | "OWN_INCOME" | "HAS_CREDIT";

export const MOMENTS: Array<{ value: LifeMoment; icon: IconName; title: string; text: string }> = [
  { value: "STUDYING", icon: "school", title: "Estoy estudiando", text: "Aún no tengo ingresos propios." },
  { value: "OWN_INCOME", icon: "payments", title: "Ya tengo ingresos", text: "Trabajo, hago prácticas o tengo un emprendimiento." },
  { value: "HAS_CREDIT", icon: "credit_card", title: "Ya tengo un crédito o tarjeta", text: "Quiero aprender a manejarlo bien." },
];

/** Empezar mi vida financiera abre LUFT Jóvenes. Mejorar el puntaje y acompañar a un joven abren LUFT Senior. */
export const isYouthGoal = (goal?: string | null) => goal === "START";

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
