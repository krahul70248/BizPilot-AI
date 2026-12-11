import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const app=readFileSync(new URL('../frontend/app.js',import.meta.url),'utf8');
const source=app.slice(app.indexOf('function premiumTrend('),app.indexOf('const beforePremiumOverview=render;'));
const ctx=vm.createContext({period15:30,esc:s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),realMoney15:n=>n==null?'—':String(n)});
vm.runInContext(source,ctx);
assert.match(ctx.premiumOverview(null,null),/No recorded sales/);
assert.match(ctx.premiumOverview(null,null),/not bank balance/);
assert.doesNotMatch(ctx.premiumOverview(null,null),/0%/);
const d={period:30,lines:3,recordedDays:3,from:'2026-01-01',asOf:'2026-01-04',revenue:100,grossProfit:-10,days:[
 {date:'2026-01-01',revenue:20,grossProfit:-10,lines:1},
 {date:'2026-01-02',revenue:null,grossProfit:null,lines:0},
 {date:'2026-01-03',revenue:30,grossProfit:0,lines:1},
 {date:'2026-01-04',revenue:50,grossProfit:0,lines:1}],
 alerts:[{id:'stock:x',title:'<script>bad</script>',detail:'low'},{id:'overdue',title:'Overdue invoices',detail:'review'}],
 transactions:[{price:2,cost:3}],customerCohorts:{observedReturnRate:0,returning:0,prior:{customers:5},current:{codedLines:2,lines:3}}};
const out=ctx.premiumOverview(d,{month:{net:-45}});
assert.match(out,/0%/);assert.match(out,/-45/);assert.match(out,/Review below-cost sales/);
assert.match(out,/&lt;script&gt;bad/);assert.doesNotMatch(out,/<script>/);
assert.match(out,/Gaps are missing data, not zero/);
assert.equal((out.match(/<circle /g)||[]).length,6);
assert.match(out,/<path d=" M[^"]+ M[^"]+ L/);
assert.match(out,/data-view="billing"/);assert.match(out,/data-view="inventory"/);
assert.match(out,/data-view="simulator"/);
console.log('PASS: premium dashboard empty and actual data, zero return, negative profit, chart gaps, escaped alerts, navigation and cash basis.');
