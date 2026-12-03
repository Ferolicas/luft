-- Seed Academia LUFT (11 módulos, 54 lecciones, Niveles 1 a 4)
-- Mantiene módulos anteriores con published = false para preservar LessonProgress histórico.
UPDATE luft."EducationModule" SET published = false WHERE slug NOT IN ('domina-tu-caja-diaria', 'habla-de-plata-en-casa', 'abre-tu-historial-con-plan', 'calcula-el-costo-real-de-deber', 'detecta-trampas-y-fraudes', 'exige-tus-derechos', 'convierte-deseos-en-metas', 'pon-tu-plata-a-rendir', 'entiende-tu-sueldo-e-impuestos', 'protege-tu-presente-y-futuro', 'ramas-de-maestria');

INSERT INTO luft."EducationModule" (id, slug, title, description, position, "durationMin", lessons, published, "createdAt", "updatedAt")
VALUES ('cba5ee55-a9c4-5a24-98f9-18f866e74f39'::uuid, 'domina-tu-caja-diaria', 'Domina tu caja diaria', 'Todo viaje empieza por saber dónde estás. Antes de pensar en grande, miremos cuánta plata te entra, en qué se va y cuánta tienes hoy. Sin regaños: casi nadie nos enseñó esto».', 1, 15, '[{"key": "1.1", "title": "Mide tu ingreso real (fijo vs. variable)", "durationMin": 3}, {"key": "1.2", "title": "Arma tu mapa de gastos y presupuesto", "durationMin": 3}, {"key": "1.3", "title": "Frena las fugas invisibles de tu bolsillo", "durationMin": 3}, {"key": "1.4", "title": "Calcula tu saldo real disponible", "durationMin": 3}, {"key": "1.5", "title": "Construye tu fondo de emergencia", "durationMin": 3}]'::jsonb, true, NOW(), NOW())
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  position = EXCLUDED.position,
  "durationMin" = EXCLUDED."durationMin",
  lessons = EXCLUDED.lessons,
  published = true,
  "updatedAt" = NOW();
INSERT INTO luft."EducationModule" (id, slug, title, description, position, "durationMin", lessons, published, "createdAt", "updatedAt")
VALUES ('3cb27e22-adcc-5383-874d-68d6c0cd3e50'::uuid, 'habla-de-plata-en-casa', 'Habla de plata con criterio en casa', 'En muchas casas de plata se habla poco, o solo cuando falta. Aquí vamos a hablarla con números, con calma y con respeto por quien la pone. El paso es grande: de “me dan” a “yo administro”».', 2, 15, '[{"key": "2.1", "title": "Traduce el lenguaje financiero a tu día a día", "durationMin": 3}, {"key": "2.2", "title": "Calcula el costo real de tu estilo de vida", "durationMin": 3}, {"key": "2.3", "title": "Asume la administración de tu presupuesto fijo", "durationMin": 3}, {"key": "2.4", "title": "Negocia acuerdos y préstamos familiares con plan", "durationMin": 3}, {"key": "2.5", "title": "Construye visibilidad bancaria con pagos recurrentes", "durationMin": 3}]'::jsonb, true, NOW(), NOW())
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  position = EXCLUDED.position,
  "durationMin" = EXCLUDED."durationMin",
  lessons = EXCLUDED.lessons,
  published = true,
  "updatedAt" = NOW();
INSERT INTO luft."EducationModule" (id, slug, title, description, position, "durationMin", lessons, published, "createdAt", "updatedAt")
VALUES ('28bd1537-6458-5c3b-ba3f-4e4b7cae6bdc'::uuid, 'abre-tu-historial-con-plan', 'Abre tu historial con plan', 'Tu historial es la memoria de cómo pagas. Si hoy está en blanco, no hiciste nada mal. Vamos a mirarlo con calma y a decidir tu siguiente paso.', 3, 15, '[{"key": "3.1", "title": "Elige tu primer producto sin costos escondidos", "durationMin": 3}, {"key": "3.2", "title": "Consulta y lee tu historial en centrales de riesgo", "durationMin": 3}, {"key": "3.3", "title": "Controla los hábitos que suben tu puntaje", "durationMin": 3}, {"key": "3.4", "title": "Traza tu ruta de historial crediticio desde cero", "durationMin": 3}, {"key": "3.5", "title": "Simula decisiones financieras con Lufty (caja de arena IA)", "durationMin": 3}]'::jsonb, true, NOW(), NOW())
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  position = EXCLUDED.position,
  "durationMin" = EXCLUDED."durationMin",
  lessons = EXCLUDED.lessons,
  published = true,
  "updatedAt" = NOW();
INSERT INTO luft."EducationModule" (id, slug, title, description, position, "durationMin", lessons, published, "createdAt", "updatedAt")
VALUES ('0b973b11-c9bf-5695-a54c-d313d41d0f8a'::uuid, 'calcula-el-costo-real-de-deber', 'Calcula el costo real de deber', 'Deber tiene un precio, y casi nunca está en letras grandes. Vamos a sacar la cuenta completa antes de que la cuenta te encuentre.', 4, 15, '[{"key": "4.1", "title": "Calcula el costo total y lee tasas (M.V. vs. E.A.)", "durationMin": 3}, {"key": "4.2", "title": "Domina tu extracto y evita la trampa del pago mínimo", "durationMin": 3}, {"key": "4.3", "title": "Consolida el mapa de tus obligaciones actuales", "durationMin": 3}, {"key": "4.4", "title": "Mide tu capacidad real de endeudamiento", "durationMin": 3}, {"key": "4.5", "title": "Compara ofertas y detecta costos escondidos", "durationMin": 3}]'::jsonb, true, NOW(), NOW())
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  position = EXCLUDED.position,
  "durationMin" = EXCLUDED."durationMin",
  lessons = EXCLUDED.lessons,
  published = true,
  "updatedAt" = NOW();
INSERT INTO luft."EducationModule" (id, slug, title, description, position, "durationMin", lessons, published, "createdAt", "updatedAt")
VALUES ('8dc55a18-9a55-5f6f-90fa-362223a9803c'::uuid, 'detecta-trampas-y-fraudes', 'Detecta trampas y fraudes a tiempo', 'Las trampas de plata casi nunca se ven como trampas. Vamos a entrenar tu radar en un lugar seguro, sin culpas y sin usar tus datos reales.', 5, 15, '[{"key": "5.1", "title": "Identifica y evita préstamos ilegales («gota a gota»)", "durationMin": 3}, {"key": "5.2", "title": "Desmonta esquemas piramidales y promesas de plata", "durationMin": 3}, {"key": "5.3", "title": "Blinda tus cuentas contra phishing y suplantación", "durationMin": 3}, {"key": "5.4", "title": "Frena el bicicleteo financiero antes de perder el control", "durationMin": 3}, {"key": "5.5", "title": "Pon a prueba tu radar en un simulacro de estafa", "durationMin": 3}]'::jsonb, true, NOW(), NOW())
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  position = EXCLUDED.position,
  "durationMin" = EXCLUDED."durationMin",
  lessons = EXCLUDED.lessons,
  published = true,
  "updatedAt" = NOW();
INSERT INTO luft."EducationModule" (id, slug, title, description, position, "durationMin", lessons, published, "createdAt", "updatedAt")
VALUES ('86787c70-460e-5322-a782-7aefd921c69c'::uuid, 'exige-tus-derechos', 'Exige tus derechos con argumentos', 'Reclamar no es pelear. Es saber qué te deben, pedirlo con calma y dejarlo por escrito. Vamos paso a paso.', 6, 15, '[{"key": "6.1", "title": "Exige información completa y transparente antes de", "durationMin": 3}, {"key": "6.2", "title": "Calcula los tiempos y reglas de un reporte negativo", "durationMin": 3}, {"key": "6.3", "title": "Diagnostica un rechazo crediticio y traza tu plan de mejora", "durationMin": 3}, {"key": "6.4", "title": "Activa la ruta oficial de reclamo y límites de cobranza", "durationMin": 3}, {"key": "6.5", "title": "Redactemos y radiquemos una petición o queja formal", "durationMin": 3}]'::jsonb, true, NOW(), NOW())
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  position = EXCLUDED.position,
  "durationMin" = EXCLUDED."durationMin",
  lessons = EXCLUDED.lessons,
  published = true,
  "updatedAt" = NOW();
INSERT INTO luft."EducationModule" (id, slug, title, description, position, "durationMin", lessons, published, "createdAt", "updatedAt")
VALUES ('68a31465-8af1-5623-bf36-4674964be5c5'::uuid, 'convierte-deseos-en-metas', 'Convierte deseos en metas con fecha', 'Todo lo que quieres tiene un precio y un calendario. Aquí vamos a ponerlos sobre la mesa, sin afán y sin culpa, para que decidas con números.', 7, 15, '[{"key": "7.1", "title": "Formula metas medibles con monto y plazo", "durationMin": 3}, {"key": "7.2", "title": "Automatiza tu ahorro semanal programado", "durationMin": 3}, {"key": "7.3", "title": "Evalúa el costo de oportunidad antes de gastar", "durationMin": 3}, {"key": "7.4", "title": "Distingue activos que suman de pasivos que restan", "durationMin": 3}, {"key": "7.5", "title": "Decide con números entre ahorrar o financiar", "durationMin": 3}]'::jsonb, true, NOW(), NOW())
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  position = EXCLUDED.position,
  "durationMin" = EXCLUDED."durationMin",
  lessons = EXCLUDED.lessons,
  published = true,
  "updatedAt" = NOW();
INSERT INTO luft."EducationModule" (id, slug, title, description, position, "durationMin", lessons, published, "createdAt", "updatedAt")
VALUES ('92347c6a-eab1-5861-a2c3-36abd16b49dd'::uuid, 'pon-tu-plata-a-rendir', 'Pon tu plata a rendir segura', 'Tu plata puede perder fuerza, crecer o correr riesgos. Vamos a entender cada cosa antes de mover un peso. Aquí se aprende; no te digo dónde invertir.', 8, 15, '[{"key": "8.1", "title": "Calcula el impacto de la inflación en tu ahorro", "durationMin": 3}, {"key": "8.2", "title": "Aprovecha el interés compuesto a largo plazo", "durationMin": 3}, {"key": "8.3", "title": "Elige vehículos de ahorro vigilados y rentables", "durationMin": 3}, {"key": "8.4", "title": "Identifica tu perfil de riesgo y opciones de inversión", "durationMin": 3}, {"key": "8.5", "title": "Calcula el retorno de invertir en tus habilidades", "durationMin": 3}]'::jsonb, true, NOW(), NOW())
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  position = EXCLUDED.position,
  "durationMin" = EXCLUDED."durationMin",
  lessons = EXCLUDED.lessons,
  published = true,
  "updatedAt" = NOW();
INSERT INTO luft."EducationModule" (id, slug, title, description, position, "durationMin", lessons, published, "createdAt", "updatedAt")
VALUES ('602df4c9-c33e-56c0-9d63-5e0a9918ed69'::uuid, 'entiende-tu-sueldo-e-impuestos', 'Entiende tu sueldo, contratos e impuestos', 'Tu primer pago llega con letras raras y descuentos que nadie te explicó. Aquí los traducimos, sin afán y con tus propios números.', 9, 15, '[{"key": "9.1", "title": "Desmenuza tu desprendible y calcula tu salario neto", "durationMin": 3}, {"key": "9.2", "title": "Compara ofertas laborales vs. prestación de servicios", "durationMin": 3}, {"key": "9.3", "title": "Gestiona tu RUT y entiende la retención en la fuente", "durationMin": 3}, {"key": "9.4", "title": "Verifica tus topes y prepárate para declarar renta", "durationMin": 3}, {"key": "9.5", "title": "Separa las cuentas de tu negocio y formaliza tu caja", "durationMin": 3}]'::jsonb, true, NOW(), NOW())
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  position = EXCLUDED.position,
  "durationMin" = EXCLUDED."durationMin",
  lessons = EXCLUDED.lessons,
  published = true,
  "updatedAt" = NOW();
INSERT INTO luft."EducationModule" (id, slug, title, description, position, "durationMin", lessons, published, "createdAt", "updatedAt")
VALUES ('66cda485-68e8-5699-8074-1dd2821ba6dc'::uuid, 'protege-tu-presente-y-futuro', 'Protege tu presente y tu yo del futuro', 'Hay golpes que no se pueden evitar, pero sí se puede saber quién responde. Y hay un yo del futuro esperando que le abras la puerta hoy.', 10, 15, '[{"key": "10.1", "title": "Identifica y activa las coberturas que ya te protegen", "durationMin": 3}, {"key": "10.2", "title": "Evalúa pólizas por cobertura, exclusiones y deducible", "durationMin": 3}, {"key": "10.3", "title": "Consulta tu historia laboral y entiende tu pensión", "durationMin": 3}, {"key": "10.4", "title": "Proyecta el impacto de ahorrar temprano para tu retiro", "durationMin": 3}, {"key": "10.5", "title": "Simula el bienestar de tu «yo del futuro»", "durationMin": 3}]'::jsonb, true, NOW(), NOW())
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  position = EXCLUDED.position,
  "durationMin" = EXCLUDED."durationMin",
  lessons = EXCLUDED.lessons,
  published = true,
  "updatedAt" = NOW();
INSERT INTO luft."EducationModule" (id, slug, title, description, position, "durationMin", lessons, published, "createdAt", "updatedAt")
VALUES ('49eae683-63f5-530a-924f-40f9135a3b8f'::uuid, 'ramas-de-maestria', 'Ramas de maestría (opcionales)', 'Estas ramas son opcionales. Elige la que te sirva hoy; las demás pueden esperar sin que pierdas nada.', 11, 12, '[{"key": "11.1", "title": "Estructura la compra de tu primera vivienda con criterio", "durationMin": 3}, {"key": "11.2", "title": "Gestiona remesas y divisas protegiendo tu tasa de cambio", "durationMin": 3}, {"key": "11.3", "title": "Prepara y aprovecha una asesoría financiera", "durationMin": 3}, {"key": "11.4", "title": "Diseña tu sistema de revisión y evolución patrimonial", "durationMin": 3}]'::jsonb, true, NOW(), NOW())
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  position = EXCLUDED.position,
  "durationMin" = EXCLUDED."durationMin",
  lessons = EXCLUDED.lessons,
  published = true,
  "updatedAt" = NOW();
