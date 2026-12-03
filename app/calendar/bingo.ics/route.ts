import {programmeResponse} from '../programmeHttp';
import {readPublicProgramme} from '../programme.server';
export const dynamic='force-dynamic';
export async function GET(request:Request){return programmeResponse(request,readPublicProgramme,'BINGO');}
export async function HEAD(request:Request){return programmeResponse(request,readPublicProgramme,'BINGO');}
