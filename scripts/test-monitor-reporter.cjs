const fs = require('node:fs');
const path = require('node:path');
function TestMonitorReporter() {
  const file=path.resolve(__dirname, '../test-reports', `cedar-cases-karma-${process.pid}-${Date.now()}.jsonl`);
  this.onSpecComplete=(browser,result)=>{
    fs.mkdirSync(path.dirname(file),{recursive:true});
    const browserName=browser.name.replace(/\s+\d+(?:\.\d+)+(?:\s.*)?$/, '');
    fs.appendFileSync(file,JSON.stringify({suite:'Karma',name:browserName+' · '+[...result.suite,result.description].join(' › '),status:result.skipped?'skipped':result.success?'passed':'failed',seconds:result.time/1000,message:(result.log||[]).join('\n')})+'\n');
  };
}
module.exports={'reporter:cedar-monitor':['type',TestMonitorReporter]};
