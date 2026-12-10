import {localDatabase} from '../scripts/sqlite-adapter.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const context={module:{exports:{}}};vm.runInNewContext(readFileSync('frontend/guest.js','utf8'),context);
const calc=context.module.exports.guestCalculation;
const result=calc({revenue:1000,cost:300,expenses:200,cash:50});
assert.equal(result.gross,700);assert.equal(result.operating,500);assert.equal(result.margin,70);assert.equal(result.cash,50);
assert.equal(calc({revenue:0,cost:10,expenses:5,cash:null}).margin,null);
assert.equal(calc({revenue:0,cost:10,expenses:5,cash:null}).operating,-15);
assert.throws(()=>calc({revenue:-1,cost:0,expenses:0,cash:null}));
const {default:w}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync('dist/server/index.js')).toString('base64'));
const r=await w.fetch(new Request('https://test.invalid/guest.js'),{});assert.equal(r.status,200);assert.match(await r.text(),/guestCalculation/);
const DB=localDatabase();try{const api=await w.fetch(new Request('https://test.invalid/api/dataset'),{DB});assert.equal(api.status,401);}finally{DB.sqlite.close()}
console.log('Guest analysis: actual input math, empty revenue, negative result, invalid input, public asset and protected records passed.');

const personalize=context.module.exports.guestPersonalize;assert.equal(personalize({industry:'Manufacturing',model:'Product sales',size:'Enterprise'}).cost,'Cost of goods sold');assert.match(personalize({industry:'Services',model:'Services / projects',size:'Small'}).focus,/project margins/);assert.match(personalize({industry:'Startup',model:'Subscription',size:'Medium'}).next,/teams or locations/);

const help=await w.fetch(new Request('https://test.invalid/help'),{});assert.equal(help.status,200);assert.match(await help.text(),/Help &amp; support/);
const head=await w.fetch(new Request('https://test.invalid/help',{method:'HEAD'}),{});assert.equal(head.status,200);assert.equal(await head.text(),'');

const compare=context.module.exports.guestPeriodComparison;
const current={revenue:1200,cost:400,expenses:250},previous={revenue:1000,cost:300,expenses:200};
const comparison=compare(current,previous);
assert.equal(comparison.previousOperating,500);
assert.equal(comparison.operatingChange,50);
assert.equal(comparison.contributions.reduce((sum,[,amount])=>sum+amount,0),50);
assert.equal(comparison.contributions[0][1],200);
assert.equal(comparison.contributions[1][1],-100);
assert.equal(comparison.contributions[2][1],-50);
assert.equal(compare(current,{revenue:null,cost:null,expenses:null}),null);
assert.throws(()=>compare(current,{revenue:100,cost:null,expenses:0}),/all three/);
assert.throws(()=>compare(current,{revenue:100,cost:-1,expenses:0}),/valid/);
assert.equal(compare(current,{revenue:0,cost:0,expenses:0}).marginChange,null);
assert.equal(compare(previous,current).operatingChange,-50);
assert.equal(compare(current,current).operatingChange,0);
console.log('Guest comparison: signed results, reconciliation, blank and partial input, invalid amounts, zero revenue and reversed periods passed.');

const translate=context.module.exports.guestTranslate;assert.equal(translate('Operating result change','hi'),'परिचालन परिणाम में बदलाव');assert.equal(translate('Operating result change','es'),'Cambio en resultado operativo');assert.equal(translate('Operating result change','en'),'Operating result change');assert.equal(translate('My own business','es'),'My own business');

const priority=context.module.exports.guestPriority;
const loss=calc({revenue:120000,cost:80000,expenses:45000,cash:15000});
const deterioration=compare({revenue:120000,cost:80000,expenses:45000},{revenue:100000,cost:60000,expenses:30000});
assert.equal(loss.operating,-5000);assert.equal(deterioration.operatingChange,-15000);
assert.equal(priority(loss,deterioration,120000).label,'Direct cost change');
assert.equal(priority(loss,deterioration,120000).amount,-20000);
assert.match(priority(loss,null,120000).action,/overhead/);
assert.match(priority(result,null,1000).action,/next reporting period/);
console.log('Guest result priority: operating loss, deterioration and adverse contribution verified.');

assert.equal(calc({revenue:0.3,cost:0.1,expenses:0.2,cash:null}).operating,0);
assert.equal(calc({revenue:0.3,cost:0.1,expenses:0.2,cash:null}).gross,0.2);
assert.equal(calc({revenue:1e12,cost:999999999999.99,expenses:0,cash:null}).operating,0.01);
assert.throws(()=>calc({revenue:0.001,cost:0,expenses:0,cash:null},'USD'),/decimal precision/);
assert.throws(()=>calc({revenue:1.5,cost:0,expenses:0,cash:null},'JPY'),/decimal precision/);
assert.equal(calc({revenue:100,cost:30,expenses:70,cash:0},'JPY').operating,0);
assert.equal(compare({revenue:0.3,cost:0.1,expenses:0.2},{revenue:0.1,cost:0,expenses:0.1}).operatingChange,0);
console.log('Exact minor units: break-even, large amounts, fractional-currency rejection, JPY and period reconciliation passed.');
