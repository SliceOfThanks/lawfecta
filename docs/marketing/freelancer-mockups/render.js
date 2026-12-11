const {chromium}=require('playwright');
(async()=>{
 const dir=process.argv[2];
 const b=await chromium.launch();
 const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:Number(process.argv[3]||1)});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+dir+'/mockups.html');await p.waitForTimeout(500);
 const n=await p.$$eval('.slide',x=>x.length);
 const names=["01-get-started","02-your-profile","03-services-and-prices","04-match-ready","05-find-work","06-read-the-firms-playbook","07-write-a-proposal","08-work-with-the-attorney","09-deliver-a-milestone","10-get-paid","11-join-their-bench","12-promotions","13-write-an-article","14-community","15-meetings-and-booking"];
 for(let i=0;i<n;i++){
  const s=(await p.$$('.slide'))[i];
  await s.screenshot({path:`${dir}/social/${names[i]}.png`});
  await (await s.$('.win')).screenshot({path:`${dir}/screens/${names[i]}.png`});
 }
 console.log(n,errs);await b.close();
})();
