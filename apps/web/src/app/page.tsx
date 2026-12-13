import { DM_Sans, Inter } from "next/font/google";
import { LandingPage } from "@/components/landing/landing-page";
import { ServiceWorker } from "@/components/service-worker";
import "./landing.css";

/* DM Sans con eje de tamaño óptico (opsz): es la fuente del diseño de Figma; sin el eje los títulos grandes salen ~10 % más anchos. */
const dmSansLanding = DM_Sans({
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-dm-sans-landing",
});

/* Inter 400: etiquetas del selector de ruta (así está en el .fig). */
const interLanding = Inter({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-inter-landing" });

export default function Home() {
  return (
    <div className={`${dmSansLanding.variable} ${interLanding.variable}`}>
      <ServiceWorker />
      <LandingPage />
    </div>
  );
}
