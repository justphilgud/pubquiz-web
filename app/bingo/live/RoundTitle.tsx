import type {AudienceView} from './repository.server';
import {roundColor} from '../roundColors';

/** Audience-only projection. It neither starts the round nor mutates a clock. */
export default function RoundTitle({data,between=false}:{data:AudienceView;between?:boolean}){
 const number=data.roundNumber??1;
 const colors=roundColor(Math.min(10,Math.max(1,number)),data.roundColor);
 const heading=between?`Runde ${number} ist beendet`:`Runde ${number}`;
 const next=data.nextRound;
 const nextLabel=next&&next.label!==`Runde ${next.number}`?` · ${next.label}`:'';
 return <section aria-label={between?'Zwischen den Runden':'Rundentitel'} style={{height:'100%',display:'grid',placeContent:'center',textAlign:'center',background:colors.background,color:colors.foreground,padding:40}}>
  <h1 style={{fontSize:'clamp(42px,8vw,120px)',margin:0}}>{heading}</h1>
  {between&&next&&<p style={{fontSize:'clamp(24px,4vw,60px)',overflowWrap:'anywhere'}}>Als Nächstes: Runde {next.number}{nextLabel}</p>}
  {!between&&data.themed&&data.label!==heading&&<p style={{fontSize:'clamp(28px,4vw,64px)',overflowWrap:'anywhere'}}>{data.label}</p>}
 </section>;
}
