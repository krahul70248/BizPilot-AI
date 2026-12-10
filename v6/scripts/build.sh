#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist
mkdir -p dist/server dist/.openai
node --input-type=module <<'JS'
import {readFileSync,writeFileSync} from 'node:fs';
const assets={};for(const [file,type] of [['index.html','text/html'],['welcome.html','text/html'],['style.css','text/css'],['welcome.css','text/css'],['guest.js','text/javascript'],['app.js','text/javascript'],['books-ui.js','text/javascript'],['autopilot.js','text/javascript'],['manifest.webmanifest','application/manifest+json'],['icon.svg','image/svg+xml'],['offline.html','text/html'],['offline.js','text/javascript'],['sw.js','text/javascript']])assets['/'+file]=[type+'; charset=utf-8',readFileSync('frontend/'+file,'utf8')];
writeFileSync('dist/server/index.js','const ASSETS='+JSON.stringify(assets)+';\n'+readFileSync('worker/database.js','utf8')+'\n'+readFileSync('worker/integrations.js','utf8')+'\n'+readFileSync('worker/analytics.js','utf8')+'\n'+readFileSync('worker/enterprise.js','utf8')+'\n'+readFileSync('worker/adaptive.js','utf8')+'\n'+readFileSync('worker/impact.js','utf8')+'\n'+readFileSync('worker/global.js','utf8')+'\n'+readFileSync('worker/commerce.js','utf8')+'\n'+readFileSync('worker/launch.js','utf8')+'\n'+readFileSync('worker/pilot.js','utf8')+'\n'+readFileSync('worker/gateway-verify.js','utf8')+'\n'+readFileSync('worker/oauth.js','utf8')+'\n'+readFileSync('worker/provider-connect.js','utf8')+'\n'+readFileSync('worker/connectors.js','utf8')+'\n'+readFileSync('worker/real.js','utf8')+'\n'+readFileSync('worker/books.js','utf8')+'\n'+readFileSync('worker/books-insights.js','utf8')+'\n'+readFileSync('worker/api.js','utf8'));
JS
if [ -f .openai/hosting.json ]; then cp .openai/hosting.json dist/.openai/hosting.json; else printf '{"r2":"BUCKET","d1":"DB"}\n' > dist/.openai/hosting.json; fi

cp -r drizzle dist/drizzle
