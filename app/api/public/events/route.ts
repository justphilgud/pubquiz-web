import {programmeResponse} from '@/app/calendar/programmeHttp';
import {readPublicProgramme} from '@/app/calendar/programme.server';
import { prisma } from "@/app/lib/prisma";
import { readPublicEventSeries } from "@/app/eventreihen/publicEventsRepository";
import { publicEventHeaders, publicEventsResponse } from "@/app/eventreihen/publicEventsHttp";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  if(new URL(request.url).searchParams.has('format'))return programmeResponse(request,readPublicProgramme);
  return publicEventsResponse(request, (options, now) => readPublicEventSeries(prisma.eventreihen, options, now));
}
export function OPTIONS() {
  return new Response(null, { status: 204, headers: publicEventHeaders });
}
