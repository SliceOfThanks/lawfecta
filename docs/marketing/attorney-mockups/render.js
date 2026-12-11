const {chromium}=require('playwright');
(async()=>{
 const dir=process.argv[2];
 const b=await chromium.launch();
 const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:Number(process.argv[3]||1)});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+dir+'/mockups.html');await p.waitForTimeout(500);
 const n=await p.$$eval('.slide',x=>x.length);
 const names=["01-get-set-up","02-teach-dela-your-firm","03-ask-dela-writes-playbook","04-create-a-document","05-edit-like-a-document","06-quality-check","07-process-recorder","08-review-recording","09-scribe-import","10-automate-or-delegate","11-post-a-gig","12-compare-proposals","13-milestones","14-review-deliverable","15-trusted-bench"];
 for(let i=0;i<n;i++){
  const s=(await p.$$('.slide'))[i];
  await s.screenshot({path:`${dir}/social/${names[i]}.png`});
  await (await s.$('.win')).screenshot({path:`${dir}/screens/${names[i]}.png`});
 }
 console.log(n,errs);await b.close();
})();
