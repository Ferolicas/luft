import { DM_Sans } from "next/font/google";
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

export default function Home() {
  return (
    <div className={dmSansLanding.variable}>
      <ServiceWorker />
      <LandingPage />
    </div>
  );
}
