/** Local dry-run only: no database, upload, deletion or source-file changes. */
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import ffmpeg from 'ffmpeg-static';
import sharp from 'sharp';
import {planMediaImport,type LocalFile} from './plan';

async function main(){
const [folder,targetFile,output]=process.argv.slice(2);
if(!folder||!targetFile||!output)throw Error('Aufruf: inspect-local.ts <Quellordner> <nummerierte-Ziele.json> <Ausgabeordner>');
const targets=JSON.parse(await readFile(targetFile,'utf8'));
const files:LocalFile[]=[];
const diagnostics:Record<string,unknown>={};
for(const name of (await readdir(folder)).sort()){
 if(!/^\d{3}\.(mp3|wav|ogg|jpg|jpeg|png|webp)$/i.test(name))continue;
 const path=join(folder,name),bytes=await readFile(path);
 let valid=false;
 try{
  if(/\.(mp3|wav|ogg)$/i.test(name)){
   if(!ffmpeg)throw Error('FFmpeg fehlt.');
   await promisify(execFile)(ffmpeg,['-v','error','-xerror','-i',path,'-map','0:a:0','-f','null','-'],{timeout:60000,maxBuffer:1024*1024});
   diagnostics[name]={decoded:true};valid=bytes.length<=25*1024*1024;
  }else{
   const image=sharp(bytes,{failOn:'error',limitInputPixels:40000000}),meta=await image.metadata();
   await image.raw().toBuffer();valid=Boolean(meta.width&&meta.height&&(meta.pages??1)===1&&bytes.length<=10*1024*1024);
   diagnostics[name]={width:meta.width,height:meta.height,format:meta.format,decoded:true,pixelStage:'NOT_INFERRED_FROM_FILENAME'};
  }
 }catch{diagnostics[name]={decoded:false};}
 files.push({name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),valid});
}
const plan=planMediaImport(targets,files);
await mkdir(output,{recursive:true});
await writeFile(resolve(output,'local-dry-run.json'),JSON.stringify({checkedAt:new Date().toISOString(),mode:'LOCAL_ONLY',files,diagnostics,plan},null,2));
console.log(JSON.stringify({files:files.length,valid:files.filter(f=>f.valid).length,audio:plan.filter(p=>p.type==='AUDIO'&&p.status==='READY_LOCAL').length,images:plan.filter(p=>p.type==='IMAGE'&&p.status==='READY_LOCAL').length,textReadOnly:plan.filter(p=>p.type==='TEXT').length,output:resolve(output,'local-dry-run.json')}));

}
main().catch(()=>{console.error("Lokale Prüfung fehlgeschlagen; keine Daten verändert.");process.exitCode=1;});
