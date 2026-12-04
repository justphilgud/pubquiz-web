import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

for(const file of ['bingo-colors.http.browser.mjs','bingo-review.http.browser.mjs','bingo-numeric.http.browser.mjs','bingo-live-moderation.http.browser.mjs','bingo-central.http.browser.mjs','bingo-event-operations.http.browser.mjs'])test(file+' expressions are valid JavaScript before remote execution',()=>{
 const source=ts.createSourceFile('browser.mjs',readFileSync('scripts/testing/'+file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
 let checked=0;
 function visit(node:ts.Node){
  if(ts.isCallExpression(node)&&node.expression.getText(source)==='evaluate'){
   const value=node.arguments[1];
   if(value&&(ts.isStringLiteral(value)||ts.isNoSubstitutionTemplateLiteral(value))){
    assert.doesNotThrow(()=>new Function('return ('+value.text+')'),value.text);checked++;
   }
  }
  ts.forEachChild(node,visit);
 }
 visit(source);assert.ok(checked>=(file.startsWith("bingo-colors")?15:8));
});
