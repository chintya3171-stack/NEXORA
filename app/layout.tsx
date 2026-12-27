import type { Metadata } from 'next';
import './globals.css';
export const metadata:Metadata={title:{default:'NEXORA — حلول رقمية أذكى لحياة أسهل',template:'%s | NEXORA'},description:'أدوات رقمية ذكية لتبسيط حياتك وتنظيم أموالك واتخاذ قرارات أفضل.',metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL||'http://localhost:3000'),openGraph:{title:'NEXORA — Smarter Digital Solutions',description:'أدوات رقمية أذكى لحياة أسهل.',type:'website'},robots:{index:true,follow:true}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ar" dir="rtl"><body>{children}</body></html>}
