import type {AudienceView} from './repository.server';
import {roundColor} from '../roundColors';
/** Audience-only projection. It neither starts the round nor mutates a clock. */
export default function RoundTitle({data}:{data:AudienceView}){
 const colors=roundColor(Math.min(10,Math.max(1,data.roundNumber??1)),data.roundColor);
 return <section aria-label="Rundentitel" style={{height:'100%',display:'grid',placeContent:'center',textAlign:'center',background:colors.background,color:colors.foreground,padding:40}}><h1 style={{fontSize:'clamp(48px,8vw,120px)',margin:0}}>Runde {data.roundNumber}</h1>{data.themed&&<p style={{fontSize:'clamp(28px,4vw,64px)',overflowWrap:'anywhere'}}>{data.label}</p>}</section>;
}
