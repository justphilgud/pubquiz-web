import type {ReactNode} from 'react';
import {readBingoRoute} from '../routeId.server';
import {BingoRouteProvider} from '../BingoLink';
export default async function Layout({children,params}:{children:ReactNode;params:Promise<{gameId:string}>}){
 const game=await readBingoRoute((await params).gameId);
 return <BingoRouteProvider gameId={game.id} publicId={game.publicId!}>{children}</BingoRouteProvider>;
}
