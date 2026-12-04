/** Same visual acceptance guard in local Chrome and the hosted Preview.
 * It measures actual text ranges, clipping ancestors and QR overlap, rather
 * than treating a decodable but obscuring QR as a passing slide. */
export const fixedSlideLayoutCheckSource=String.raw`function checkFixedSlideLayout(){
 const roots=[...document.querySelectorAll('.presentation-flow-slide')],issues=[];
 const box=r=>({x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height});
 const intersects=(a,b)=>Math.min(a.right,b.right)-Math.max(a.x,b.x)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>2;
 let texts=0;
 for(const root of roots){
  const text=[...root.querySelectorAll('h2,p,strong,li')].filter(e=>e.getClientRects().length&&e.textContent.trim()&&!e.querySelector('h2,p,strong,li')).map(e=>{const range=document.createRange();range.selectNodeContents(e);return {element:e,text:e.textContent.slice(0,80),rect:range.getBoundingClientRect()};});
  texts+=text.length;
  const codes=[...root.querySelectorAll('.booking-qr,.presentation-flow-qr')].map(e=>e.getBoundingClientRect());
  for(const entry of text){
   for(let ancestor=entry.element;ancestor&&ancestor!==document.body;ancestor=ancestor.parentElement){
    const style=getComputedStyle(ancestor),r=ancestor.getBoundingClientRect();
    const clippedX=style.overflowX!=='visible'&&(entry.rect.x<r.x-2||entry.rect.right>r.right+2),clippedY=style.overflowY!=='visible'&&(entry.rect.y<r.y-2||entry.rect.bottom>r.bottom+2);
    if(clippedX||clippedY){issues.push({kind:'clipped-text',text:entry.text,rect:box(entry.rect),ancestor:ancestor.className,clip:box(r)});break;}
   }
   if(codes.some(r=>intersects(entry.rect,r)))issues.push({kind:'qr-overlap',text:entry.text,rect:box(entry.rect)});
  }
  for(let i=0;i<text.length;i++)for(let j=i+1;j<text.length;j++)if(intersects(text[i].rect,text[j].rect))issues.push({kind:'text-overlap',text:text[i].text,other:text[j].text});
 }
 return {roots:roots.length,texts,issues};
}`;
