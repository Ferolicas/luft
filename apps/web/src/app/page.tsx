import { LandingPage } from "@/components/landing/landing-page";
import { ServiceWorker } from "@/components/service-worker";
import "./landing.css";

export default function Home() {
  return (
    <>
      <ServiceWorker />
      <LandingPage />
    </>
  );
}
