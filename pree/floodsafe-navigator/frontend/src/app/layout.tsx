import type { Metadata } from "next";
import Link from "next/link";
import { Activity, HeartHandshake, MapPinned, RadioTower } from "lucide-react";
import { HubProvider } from "@/components/HubProvider";
import { AiAssistant } from "@/components/AiAssistant";
import { PassAlongSync } from "@/components/PassAlongSync";
import "./globals.css";

export const metadata: Metadata = {
  title: "FloodSafe Hubballi",
  description: "Flood-aware shelter coordination and emergency response for Hubballi-Dharwad.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><HubProvider>
    <header className="top-nav">
      <Link href="/" className="brand"><span className="brand-mark"><Activity size={21}/></span><span>FloodSafe<small>HUBBALLI · DHARWAD</small></span></Link>
      <nav aria-label="Main navigation">
        <Link href="/"><MapPinned size={16}/> Situation map</Link>
        <Link href="/admin"><HeartHandshake size={16}/> Operations</Link>
        <Link href="/dispatch"><RadioTower size={16}/> Dispatch</Link>
      </nav>
      <span className="live-indicator"><i/> Response coordination</span>
    </header>
    {children}
    <PassAlongSync/>
    <AiAssistant/>
    <footer className="site-footer">FloodSafe Hubballi · Community coordination tool. In an emergency, call <a href="tel:112">112</a>. Always verify conditions with local authorities.</footer>
  </HubProvider></body></html>;
}
