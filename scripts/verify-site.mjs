import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
const output=resolve('.preview-check');
await mkdir(output,{recursive:true});
const browser=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',[
  '--headless=new','--no-first-run','--no-default-browser-check','--disable-extensions',
  '--remote-debugging-port=9415','--remote-allow-origins=http://127.0.0.1:9415',
  '--user-data-dir='+join(tmpdir(),'ayrasoft-browser-qa'), '--use-angle=swiftshader','--enable-unsafe-swiftshader',
  'about:blank'
],{windowsHide:true,stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let ws,send,sequence=0;
const pending=new Map(),errors=[],failures=[],checks=[];
function assert(condition,label,details){checks.push({label,passed:!!condition,details});if(!condition)failures.push(label);}
try{
  let targets;
  for(let i=0;i<60;i++){try{targets=await(await fetch('http://127.0.0.1:9415/json')).json();if(targets.some(t=>t.type==='page'))break;}catch{}await delay(250);}
  const target=targets?.find(t=>t.type==='page');
  if(!target)throw new Error('Headless browser unavailable');
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(new Error(JSON.stringify(m.error))):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+': '+(m.params.exceptionDetails.exception?.description||''));};
  send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
  const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  const screenshot=async name=>{const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(join(output,name+'.png'),Buffer.from(r.data,'base64'));};
  const layout=()=>evaluate('({width:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth,broken:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src)})');
  const load=async path=>{
    const previous=await evaluate('performance.timeOrigin');
    await send('Page.navigate',{url:'http://127.0.0.1:4175/'+path});
    let ready=false;
    for(let i=0;i<100;i++){
      try { ready=await evaluate("performance.timeOrigin!=="+previous+" && document.readyState==='complete' && typeof window.ayrasoftMotionPaused==='function'"); } catch {}
      if(ready)break;
      await delay(100);
    }
    if(!ready)throw new Error('Page did not finish loading: '+path);
    await send('Page.bringToFront');
    await delay(200);
  };
  await send('Page.enable');await send('Runtime.enable');
  if(process.argv.includes('--hero-only')||process.argv.includes('--hero-motion-only')){
    const canvasHash=()=>evaluate("(()=>{const c=document.querySelector('.kinetic-scene canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=0;for(let i=0;i<d.length;i+=16)h=(Math.imul(h,31)+d[i])|0;return h})()");
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    for(const width of (process.argv.includes('--hero-motion-only')?[1440]:[320,390,718,1195,1440])){
      await send('Emulation.setDeviceMetricsOverride',{width,height:width===1195?678:900,deviceScaleFactor:1,mobile:width===390});
      await load('');
      await evaluate("document.querySelector('.kinetic-fallback').decode()");
      const dimensions=await layout();
      assert(dimensions.document<=dimensions.width,'Hero fits at '+width+'px',dimensions);
      assert(await evaluate("document.querySelector('.kinetic-scene').classList.contains('is-ready') && getComputedStyle(document.querySelector('.kinetic-scene canvas')).opacity==='1'"),'Hero renders at '+width+'px');
      await screenshot('animated-hero-'+width);
    }
    await evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
    await delay(250);
    const initialMotion=await evaluate("(()=>{window.heroCheckDraws=0;const context=document.querySelector('.kinetic-scene canvas').getContext('2d'),clear=context.clearRect.bind(context);context.clearRect=(...args)=>{window.heroCheckDraws++;clear(...args)};return matchMedia('(prefers-reduced-motion: reduce)').matches})()");
    await delay(350);
    const stillDraws=await evaluate('window.heroCheckDraws');
    assert(initialMotion && stillDraws===0,'Reduced motion keeps the hero still',{reduced:initialMotion,redraws:stillDraws});
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    await evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
    const first=await canvasHash();
    await delay(650);
    assert(first!==await canvasHash(),'Hero animates automatically without pointer input');
    await screenshot('animated-hero-motion');
    await evaluate("document.querySelector('#about').scrollIntoView({behavior:'instant'})");
    await delay(350);
    const offscreen=await canvasHash();
    await delay(350);
    assert(offscreen===await canvasHash(),'Hero pauses when offscreen');
    const beforeResume=await evaluate('window.heroCheckDraws');
    await evaluate("window.scrollTo({top:0,behavior:'instant'})");
    let resumed=false;
    for(let attempt=0;attempt<20;attempt++){
      await delay(100);
      resumed=await evaluate('window.heroCheckDraws>'+beforeResume+'+1');
      if(resumed)break;
    }
    assert(resumed,'Hero resumes when visible again',await evaluate("({draws:window.heroCheckDraws,visibility:document.visibilityState,scrollY,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches})"));
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await delay(150);
    const changedPreference=await canvasHash();
    await delay(300);
    assert(changedPreference===await canvasHash(),'Changing motion preferences stops the animation');
    await send('Network.enable');
    await send('Network.setBlockedURLs',{urls:['*hero-motion.js*']});
    await load('');
    assert(await evaluate("!document.querySelector('.kinetic-scene').classList.contains('is-ready') && document.querySelector('.kinetic-fallback').naturalWidth>0 && getComputedStyle(document.querySelector('.kinetic-fallback')).opacity==='1'"),'Static artwork remains if the animation script cannot load');
    await screenshot('animated-hero-fallback');
    await send('Network.setBlockedURLs',{urls:[]});
  } else {
  if(!process.argv.includes('--marquee-only')){
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await load('');
  await screenshot('desktop-home');
  assert(await evaluate("document.querySelectorAll('.expertise-card').length===3 && !document.querySelector('.additional-services')"),'Three clearly defined service offerings');
  await evaluate("document.querySelector('#services').scrollIntoView()");
  await evaluate("Promise.all([...document.querySelectorAll('.expertise-art img')].map(img=>img.decode()))");
  assert(await evaluate("[...document.querySelectorAll('.expertise-art img')].every(img=>img.naturalWidth>0)"),'All three service illustrations load');

  let l=await layout();assert(l.document<=l.width,'Desktop has no horizontal overflow',l);assert(!l.broken.length,'Desktop logos load',l.broken);
  assert(await evaluate("document.querySelector('.kinetic-scene').classList.contains('is-ready') && document.querySelector('.kinetic-fallback').naturalWidth>0"),'Animated network hero and fallback render');
  assert(await evaluate("!document.querySelector('.motion-toggle') && !document.body.textContent.includes('Pause motion')"),'Manual motion control removed');
  assert(await evaluate("new Set([...document.querySelectorAll('.expertise-card')].map(el=>{const s=getComputedStyle(el);return [s.backgroundColor,s.backgroundImage,s.color].join('|')})).size===1"),'All three service cards use the same color palette');
  assert(await evaluate("!document.querySelector('.technology-row')"),'Technology row removed');
  await evaluate("document.querySelector('[data-service=web]').click()");
  assert(await evaluate("document.querySelector('#service-dialog').open && document.querySelector('#dialog-title').textContent==='Web Development'"),'Service details open');
  await screenshot('service-dialog');
  await evaluate("document.querySelector('#dialog-contact').click()");
  assert(await evaluate("!document.querySelector('#service-dialog').open && document.querySelector('[name=service]').value==='Web Development'"),'Service inquiry preselects requested service');
  assert(await evaluate("!document.querySelector('.announcement')"),'Announcement bar removed');
  assert(await evaluate("!document.querySelector('#work') && !document.querySelector('.project-card') && !document.querySelector('.showreel')"),'Detailed portfolio and showreel removed');
  await evaluate("document.querySelector('#clients').scrollIntoView()");
  await evaluate("Promise.all([...document.querySelectorAll('#clients img')].map(img=>img.decode()))");
  assert(await evaluate("document.querySelectorAll('.client-logos:not(.marquee-clone) img').length===8 && [...document.querySelectorAll('#clients img')].every(img=>img.naturalWidth>0)"),'All eight client logos load');
  assert(await evaluate("document.querySelector('#clients-title').textContent==='some of our clients:'"),'Client heading matches requested wording');
  assert(await evaluate("document.querySelector('.marquee-clone').inert && document.querySelector('.marquee-clone').getAttribute('aria-hidden')==='true'"),'Repeated marquee logos are excluded from keyboard and assistive navigation');
  assert(await evaluate("document.querySelector('#clients').querySelectorAll('h3,p,video').length===0"),'Clients area contains logos without project details');
  await screenshot('desktop-clients');
  for(const service of ['mobile','software']){
    await evaluate("document.querySelector('[data-service="+service+"]').click()");
    const expected=service==='mobile'?'Mobile App Development':'Custom Software Development (including embedded)';
    assert(await evaluate("document.querySelector('#service-dialog').open"),service+' service details open');
    if(service==='software')assert(await evaluate("document.querySelector('#dialog-list').textContent.includes('Embedded software and firmware development')"),'Custom software includes embedded development');
    await evaluate("document.querySelector('#dialog-contact').click()");
    assert(await evaluate("document.querySelector('[name=service]').value")===expected,service+' inquiry selects matching service');
  }

  await evaluate("document.querySelector('.faq-list summary').click()");
  assert(await evaluate("document.querySelector('.faq-list details').open"),'FAQ accordion opens');
  assert(await evaluate("!document.querySelector('#inquiry-form').checkValidity()"),'Empty inquiry is rejected');
  await evaluate("document.querySelector('[name=name]').value='Website QA';document.querySelector('[name=email]').value='qa@example.com';document.querySelector('[name=message]').value='Testing the inquiry preparation without sending a message.';");
  assert(await evaluate("document.querySelector('#inquiry-form').checkValidity()"),'Complete inquiry is valid');
  // Prevent external navigation while testing the submit handler in a sandboxed same-origin iframe.
  const formCheck=await evaluate(`(async()=>{const f=document.createElement('iframe');f.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms');f.style.display='none';f.src='index.html';document.body.append(f);await new Promise(r=>f.onload=r);const d=f.contentDocument;d.querySelector('[name=name]').value='Website QA';d.querySelector('[name=email]').value='qa@example.com';d.querySelector('[name=service]').value='Web Development';d.querySelector('[name=message]').value='Testing the inquiry without sending any message.';d.querySelector('#inquiry-form').requestSubmit();const result={ready:!d.querySelector('#inquiry-fallback').hidden,status:d.querySelector('#form-status').textContent,whatsapp:d.querySelector('#whatsapp-inquiry').href};f.remove();return result;})()`);
  assert(formCheck.ready&&formCheck.status.includes('Nothing has been sent yet')&&formCheck.whatsapp.includes('Website%20QA'),'Inquiry prepares a message without claiming delivery',formCheck);
  for(const id of ['services','about','process','contact']){
    await evaluate("document.querySelector('#"+id+"').scrollIntoView()");await delay(100);await screenshot('desktop-'+id);
  }
  await evaluate("document.querySelector('.purpose-panels').scrollIntoView()");
  await evaluate("Promise.all([...document.querySelectorAll('#about img, #process img')].map(img=>img.decode()))");
  await screenshot('desktop-purpose');
  assert(await evaluate("document.querySelectorAll('#about img').length===3 && document.querySelectorAll('#process img').length===4 && [...document.querySelectorAll('#about img,#process img')].every(img=>img.naturalWidth>0)"),'Company and all four process illustrations load');
  await evaluate("document.querySelector('.dentos-feature').scrollIntoView()");await screenshot('desktop-dentos-feature');
  for(const width of [320,390,718,768,1024,1195]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width===390});
    await load('');
    l=await layout();assert(l.document<=l.width,'No horizontal overflow at '+width+'px',l);
    await screenshot('home-'+width);
    await evaluate("document.querySelector('#services').scrollIntoView()");
    await delay(150);
    const serviceLayout=await evaluate("({cards:[...document.querySelectorAll('.expertise-card')].map(el=>({width:el.clientWidth,scroll:el.scrollWidth})),labels:[...document.querySelectorAll('.expertise-action')].map(el=>({width:el.clientWidth,scroll:el.scrollWidth}))})");
    assert([...serviceLayout.cards,...serviceLayout.labels].every(el=>el.scroll<=el.width),'Service cards fit at '+width+'px',serviceLayout);
    await screenshot('services-'+width);
    if(width===390){
      await evaluate("document.querySelector('.menu-toggle').click()");
      assert(await evaluate("!document.querySelector('.mobile-nav').hidden && document.activeElement===document.querySelector('.mobile-nav a')"),'Mobile menu opens and focuses a link');
      await screenshot('mobile-menu');
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
      assert(await evaluate("document.querySelector('.mobile-nav').hidden && document.activeElement===document.querySelector('.menu-toggle')"),'Escape closes mobile menu and restores focus');
      for(const id of ['services','clients','about','process','contact']){await evaluate("document.querySelector('#"+id+"').scrollIntoView()");await delay(100);await screenshot('mobile-'+id);}
    }
  }
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await load('dentos.html');await screenshot('desktop-dentos');
  l=await layout();assert(l.document<=l.width,'DentOS desktop has no horizontal overflow',l);
  assert(await evaluate("document.querySelector('video').preload==='none'"),'DentOS video is loaded only on demand');
  await evaluate("document.querySelector('#video').scrollIntoView()");await screenshot('dentos-video');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await load('dentos.html');await screenshot('mobile-dentos');
  l=await layout();assert(l.document<=l.width,'DentOS mobile has no horizontal overflow',l);
  await load('privacy.html');l=await layout();assert(l.document<=l.width,'Privacy notice has no mobile overflow',l);
  await screenshot('mobile-privacy');
  if(process.argv.includes('--media')){
    for(const name of ['dentos-demo','design-demo-1','design-demo-2','design-demo-3']){
      const media=await evaluate(`(async()=>{const v=document.createElement('video');v.muted=true;v.preload='auto';v.style.display='none';document.body.append(v);v.src='/assets/videos/${name}.mp4';v.load();await Promise.race([new Promise((r,j)=>{v.onloadedmetadata=r;v.onerror=()=>j(new Error('Video unavailable'));}),new Promise((_,j)=>setTimeout(()=>j(new Error('Video metadata timeout')),20000))]);v.currentTime=Math.min(3,v.duration/3);await new Promise(r=>v.onseeked=r);const c=document.createElement('canvas');c.width=960;c.height=Math.round(v.videoHeight/v.videoWidth*960);c.getContext('2d').drawImage(v,0,0,c.width,c.height);return {width:v.videoWidth,height:v.videoHeight,duration:v.duration,frame:c.toDataURL('image/jpeg',.86)};})()`);
      await writeFile(join(output,name+'.jpg'),Buffer.from(media.frame.split(',')[1],'base64'));
      assert(media.width>0&&media.duration>0,name+' video decodes',{width:media.width,height:media.height,duration:media.duration});
    }
  }
  }
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await load('');
  assert(await evaluate("!window.ayrasoftMotionPaused()"),'Motion starts when allowed');
  await evaluate("document.querySelector('#clients').scrollIntoView()");
  const initialRailPosition=await evaluate("getComputedStyle(document.querySelector('.client-track')).transform");
  await evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
  await delay(300);
  assert(initialRailPosition!==await evaluate("getComputedStyle(document.querySelector('.client-track')).transform"),'Client marquee scrolls when motion is allowed');
  await evaluate("document.querySelector('.client-logos a').focus()");
  assert(await evaluate("getComputedStyle(document.querySelector('.client-track')).animationName==='none'"),'Client marquee stops for keyboard navigation');
  await evaluate("document.querySelector('.client-logos a:last-child').focus()");
  assert(await evaluate("(()=>{const a=document.activeElement.getBoundingClientRect(),v=document.querySelector('.client-marquee').getBoundingClientRect();return a.left>=v.left-1 && a.right<=v.right+1})()"),'Last client remains reachable by keyboard');
  await evaluate("document.activeElement.blur()");
  await evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
  const marqueeResume=await evaluate("({animation:getComputedStyle(document.querySelector('.client-track')).animationName,scroll:document.querySelector('.client-marquee').scrollLeft,focused:document.querySelector('.client-marquee').matches(':focus-within'),active:document.activeElement.tagName})");
  assert(marqueeResume.animation==='client-drift' && marqueeResume.scroll===0,'Marquee resumes after keyboard focus leaves',marqueeResume);
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await load('');
  assert(await evaluate("window.ayrasoftMotionPaused() && [...document.querySelectorAll('.reveal')].every(x=>getComputedStyle(x).opacity==='1')"),'Reduced motion keeps all content visible');
  assert(await evaluate("getComputedStyle(document.querySelector('.client-track')).animationName==='none' && getComputedStyle(document.querySelector('.marquee-clone')).display==='none'"),'Reduced motion presents client logos as a static grid');
  }
  assert(!errors.length,'No browser JavaScript exceptions',errors);
  await writeFile(join(output,'results.json'),JSON.stringify({checks,failures,errors},null,2));
  console.log(JSON.stringify({checks,failures,errors},null,2));
  await Promise.race([send('Browser.close'),delay(1000)]);
} finally {try{if(send)await Promise.race([send('Browser.close'),delay(1000)]);}catch{}ws?.close();browser.kill();}
if(failures.length)process.exitCode=1;


