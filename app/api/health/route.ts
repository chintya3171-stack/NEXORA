import {NextResponse} from 'next/server';
export function GET(){return NextResponse.json({ok:true,service:'NEXORA',version:'1.0.0',mode:'prelaunch'});}
