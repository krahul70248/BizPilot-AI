const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements=new Map();
const document={querySelector:s=>{if(!elements.has(s))elements.set(s,{insertAdjacentHTML(){}});return elements.get(s)},querySelectorAll:()=>[],addEventListener:()=>{}};
const c=vm.createContext({document,Intl,console});
vm.runInContext(fs.readFileSync('frontend/app.js','utf8'),c);
vm.runInContext(`
if(A.items.length!==8||A.hist.length!==56||A.future.length!==14||!Number.isFinite(A.mae))throw Error('Demo analytics failed');
if(forecast([1,2,3,4],2).join(',')!=='5,6')throw Error('Forecast failed');
let parsed=parseCSV('date,product,units,price,cost,stock,order_id\\n2026-12-01,"Rice, 5 kg",2,100,60,9,A');
if(parsed[0].product!=='Rice, 5 kg')throw Error('CSV quoting failed');
rows=parsed;A=analyze();if(A.rev!==200||A.profit!==80||A.items[0].stock!==9)throw Error('Analytics totals failed');
for(let v of ['inventory','basket','assistant','data','overview','simulator','invoice','alerts','businesses','cash','payments','marketing','sales']){view=v;render();if(!document.querySelector('#page').innerHTML)throw Error('Render failed '+v)}
if(!answer('profit').includes('₹80'))throw Error('Assistant failed');
document.querySelector('#scenarioProduct').value='Rice, 5 kg';
for(let [id,value] of Object.entries({scenarioDays:7,priceChange:10,volumeChange:0,extraStock:10}))document.querySelector('#'+id).value=value;
const sc=scenario();if(!Number.isFinite(sc.profit)||sc.extraCash!==600)throw Error('Scenario calculation failed');
if(!Array.isArray(alerts()))throw Error('Alert calculation failed');
`,c);
console.log('PASS: demo metrics, trend forecast, quoted CSV, gross profit, all views, assistant');
