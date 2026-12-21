import {requireActor} from '@/app/lib/permissions';
import {writeBingoWorkbook} from '../workbook';
export async function GET(request:Request){
 await requireActor();
 const example=new URL(request.url).searchParams.get('example')==='1';
 return new Response(new Uint8Array(writeBingoWorkbook(example)),{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':`attachment; filename="bingo-${example?'beispiel-75':'importvorlage'}.xlsx"`,'Cache-Control':'private, no-store'}});
}
