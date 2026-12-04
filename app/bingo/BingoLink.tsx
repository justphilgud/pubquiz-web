'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {createContext,useContext,useCallback,useMemo,type AnchorHTMLAttributes,type ComponentProps,type ReactNode} from 'react';
import {shortBingoHref} from './routeId';
const RouteContext=createContext<{gameId:string;publicId:number}|null>(null);
export function BingoRouteProvider({gameId,publicId,children}:{gameId:string;publicId:number;children:ReactNode}){return <RouteContext value={{gameId,publicId}}>{children}</RouteContext>;}
export function useBingoHref(){const route=useContext(RouteContext);return useCallback((href:string)=>route?shortBingoHref(href,route.gameId,route.publicId):href,[route]);}
export default function BingoLink({href,...props}:ComponentProps<typeof Link>){const short=useBingoHref();return <Link {...props} href={typeof href==='string'?short(href):href}/>;}
export function useBingoRouter(){const router=useRouter(),short=useBingoHref();return useMemo(()=>({...router,push:(href:string,options?:Parameters<typeof router.push>[1])=>router.push(short(href),options),replace:(href:string,options?:Parameters<typeof router.replace>[1])=>router.replace(short(href),options)}),[router,short]);}

export function BingoAnchor({href,...props}:AnchorHTMLAttributes<HTMLAnchorElement>){const short=useBingoHref();return <a {...props} href={href?short(href):href}/>;}
