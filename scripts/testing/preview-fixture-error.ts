/** Never print raw Prisma errors: they may contain SQL parameters or connection details. */
export function previewFixtureError(error:unknown){
 const codes=new Set<string>(),objects=new Set<string>(),seen=new Set<object>();
 const scan=(value:unknown,depth:number)=>{
  if(!value||typeof value!=='object'||depth>6||seen.has(value))return;
  seen.add(value);
  const row=value as Record<string,unknown>;
  for(const key of ['code','originalCode','sqlState'])if(typeof row[key]==='string'&&/^(?:08|22|23|28|3D|3F|40|42|53|54|55|57|58|XX)[0-9A-Z]{3}$/.test(row[key]))codes.add(row[key]);
  for(const key of ['message','originalMessage'])if(typeof row[key]==='string'){
   const match=row[key].match(/permission denied for (?:table|relation|sequence|schema) ([a-z_][a-z0-9_]{0,62})(?:$|[.\s])/);
   if(match)objects.add(match[1]);
  }
  for(const key of ['meta','cause','driverAdapterError'])scan(row[key],depth+1);
 };
 scan(error,0);
 const row=error&&typeof error==='object'?error as Record<string,unknown>:{};
 return {code:typeof row.code==='string'&&/^(?:P\d{4}|ERR_ASSERTION)$/.test(row.code)?row.code:'UNVERIFIED',sqlStates:[...codes],deniedObjects:[...objects]};
}
