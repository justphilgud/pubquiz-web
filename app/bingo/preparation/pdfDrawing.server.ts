import 'server-only';
import fontkit from '@pdf-lib/fontkit';
import {rgb,pushGraphicsState,popGraphicsState,concatTransformationMatrix,drawSvgPath,drawObject,type PDFPage,type PDFFont,type PDFImage,type PDFRef,type PDFName} from 'pdf-lib';
import {glyphGeometry} from './pdfSquare.server';
import {BingoPreparationError} from './policy';
export type Font={face:ReturnType<typeof fontkit.create>;font:PDFFont};
// Font instances belong to one PDF. Weak keys release all outlines with that export.
const outlines=new WeakMap<PDFFont,Map<string,PDFRef>>();
const pageOutlines=new WeakMap<PDFPage,Map<PDFRef,PDFName>>();
export function draw(page:PDFPage,value:string,f:Font,size:number,x:number,y:number,width:number,color:ReturnType<typeof rgb>,right=false){
  if([...value].some(c=>!f.face.hasGlyphForCodePoint(c.codePointAt(0)!)))throw new BingoPreparationError('Die Druckschrift unterstützt nicht alle Zeichen.');
  const run=glyphGeometry(f.face,value,size);
  if(run.width>width)throw new BingoPreparationError('Der Text passt nicht in das Druckfeld.');
  const left=x+(right?width-run.width:(width-run.width)/2)-run.min;
  page.drawText(value,{font:f.font,size,x:left,y,opacity:0});
  let cache=outlines.get(f.font);if(!cache){cache=new Map();outlines.set(f.font,cache);}
  for(const g of run.glyphs){
    const key=`${g.glyph.id}:${JSON.stringify(color)}`;let ref=cache.get(key);
    if(!ref){const path=g.glyph.path.toSVG();if(!path.trim())continue;const b=g.glyph.bbox;
      ref=page.doc.context.register(page.doc.context.formXObject(drawSvgPath(path,{x:0,y:0,scale:1,color,borderColor:undefined,borderWidth:0}),{BBox:[b.minX,-b.maxY,b.maxX,-b.minY]}));cache.set(key,ref);
    }
    let resources=pageOutlines.get(page);if(!resources){resources=new Map();pageOutlines.set(page,resources);}
    let name=resources.get(ref);if(!name){name=page.node.newXObject('Glyph',ref);resources.set(ref,name);}
    page.pushOperators(pushGraphicsState(),concatTransformationMatrix(run.scale,0,0,-run.scale,left+g.x,y+g.y),drawObject(name),popGraphicsState());
  }
}
export function logo(page:PDFPage,image:PDFImage,cx:number,cy:number,width:number,height:number){const scale=Math.min(width/image.width,height/image.height);page.drawImage(image,{x:cx-image.width*scale/2,y:cy-image.height*scale/2,width:image.width*scale,height:image.height*scale});}
