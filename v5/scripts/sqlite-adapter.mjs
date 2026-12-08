import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function localDatabase(path=':memory:'){
 const sqlite=new DatabaseSync(path);sqlite.exec(readFileSync(new URL('../drizzle/0000_business_records.sql',import.meta.url),'utf8'));
 const prepare=sql=>({bind(...values){return {sql,values,first:async()=>sqlite.prepare(sql).get(...values)||null,run:async()=>({meta:{changes:sqlite.prepare(sql).run(...values).changes}}),all:async()=>({results:sqlite.prepare(sql).all(...values)})}}});
 return {prepare,async batch(stmts){sqlite.exec('BEGIN IMMEDIATE');try{const result=stmts.map(s=>({meta:{changes:sqlite.prepare(s.sql).run(...s.values).changes}}));sqlite.exec('COMMIT');return result}catch(e){sqlite.exec('ROLLBACK');throw e}},sqlite};
}
