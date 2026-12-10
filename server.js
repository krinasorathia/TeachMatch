import {subjectsFor,accepted,policyLabel} from './curriculum.js';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {ROOT,reviewCredential,one,all,run,transaction,state,eligible,slotsQuery,days,options,hash,matches} from './store.js';

const sessions=new Map();
function fail(message,status=400){throw Object.assign(new Error(message),{status});}
function field(v,label,max=100){
 if(typeof v!=='string'||!v.trim()||v.trim().length>max)fail('Enter a valid '+label+'.');
 return v.trim();
}
function pick(d,key){if(!options[key].includes(d[key]))fail('Choose a valid '+key+'.');return d[key];}
function ready(u){return ['Verified','Sample'].includes(u.status);}
function requireRole(u,role){if(u?.role!==role)fail('This action requires a '+role+' account.',403);}
async function body(req){
 const chunks=[];let total=0;
 for await(const chunk of req){total+=chunk.length;if(total>2900000)fail('Choose an image under 2 MB.',413);chunks.push(chunk);}
 try{const d=JSON.parse(Buffer.concat(chunks).toString());if(d&&typeof d==='object'&&!Array.isArray(d))return d;}catch{}
 fail('Invalid form.');
}
const assets={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css'],'/manrope.woff2':['manrope.woff2','font/woff2']};
for(const role of ['teacher','school']) assets['/examples/'+role+'.png']=['../credentials/'+role+'.png','image/png'];
assets['/campus.webp']=['campus.webp','image/webp'];
const server=http.createServer(async(req,res)=>{
 const json=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  const token=(req.headers.cookie||'').match(/(?:^|; )tm=([a-f0-9]+)/)?.[1];
  const session=sessions.get(token);
  const u=session&&session.expires>Date.now()?one('SELECT * FROM accounts WHERE id=?',session.id):null;
  if(req.method==='GET'){
   if(Object.hasOwn(assets,path)){const [filename,type]=assets[path];const bytes=readFileSync(ROOT+'public/'+filename);res.writeHead(200,{'Content-Type':type});return res.end(bytes);}
   if(path==='/api/state')return json(state(u));
   fail('Page unavailable.',404);
  }
  if(req.method!=='POST')fail('Unsupported method.',405);
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)fail('Invalid origin.',403);
  if(!req.headers['content-type']?.startsWith('application/json'))fail('Expected a JSON form.',415);
  const d=await body(req);
  function signin(id){
   sessions.delete(token);const key=randomBytes(32).toString('hex');sessions.set(key,{id,expires:Date.now()+8*3600000});
   res.setHeader('Set-Cookie','tm='+key+'; HttpOnly; SameSite=Strict; Max-Age=28800; Path=/');return json(state(one('SELECT * FROM accounts WHERE id=?',id)));
  }
  if(path==='/api/demo'){
   const identities={teacher:'ananya',aruvu:'aruvu',tavare:'tavare'};
   if(!Object.hasOwn(identities,d.account))fail('Choose a presentation account.');
   const account=one("SELECT id FROM accounts WHERE email=? AND sample=1 AND status='Sample'",identities[d.account]+'@teachmatch.local');
   if(!account)fail('Presentation account unavailable.',404);
   return signin(account.id);
  }
  if(path==='/api/login'||path==='/api/register'){
   const email=field(d.email,'email').toLowerCase();const pass=field(d.password,'password',128);
   const account=one('SELECT * FROM accounts WHERE email=?',email);
   if(path==='/api/login'){if(!account||account.role==='reviewer'||!matches(pass,account.password))fail('Email or password is incorrect.',401);return signin(account.id);}
   if(!['teacher','school'].includes(d.role)||!/^\S+@\S+\.\S+$/.test(email)||pass.length<10)fail('Choose a role, valid email and password of at least 10 characters.');
   if(account)fail('This email already has an account.',409);
   const t=d.role==='teacher';
   const result=run('INSERT INTO accounts(role,name,email,password,block,subject,language,qualification,days) VALUES(?,?,?,?,?,?,?,?,?)',d.role,field(d.name,'name'),email,hash(pass),field(d.block,'block'),t?pick(d,'subject'):'',t?pick(d,'language'):'',t?pick(d,'qualification'):'',t?days.join(','):'');
   return signin(Number(result.lastInsertRowid));
  }
  if(path==='/api/logout'){sessions.delete(token);res.setHeader('Set-Cookie','tm=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict');return json(state(null));}
  if(!u)fail('Please sign in.',401);
  transaction(()=>{
   if(path==='/api/submit'){
    if(!['teacher','school'].includes(u.role)||!['Unsubmitted','Returned'].includes(u.status))fail('Your record is already under review or approved.',409);
    const identifier=field(d.identifier,'document reference');
    const file=typeof d.image==='string'&&d.image.match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/);
    if(!file)fail('Upload a PNG or JPEG image.');const image=Buffer.from(file[2],'base64');
    if(image.length>2*1024*1024||!(file[1]==='png'?image.subarray(0,8).toString('hex')==='89504e470d0a1a0a':image.subarray(0,3).toString('hex')==='ffd8ff'))fail('Choose a valid PNG or JPEG image under 2 MB.');
    reviewCredential(u,identifier,image,'image/'+file[1],field(d.identityCode,'issuer identity code'));
   }else if(path==='/api/availability'){
    requireRole(u,'teacher');if(!Array.isArray(d.days)||d.days.some(day=>!days.includes(day)))fail('Choose valid days.');
    const booked=all("SELECT day FROM slots s JOIN bids b ON b.slot=s.id WHERE b.teacher=? AND b.status='Confirmed'",u.id);
    if(booked.some(b=>!d.days.includes(b.day)))fail('A confirmed day must remain available.',409);
    run('UPDATE accounts SET days=? WHERE id=?',days.filter(day=>d.days.includes(day)).join(','),u.id);
   }else{
    if(!ready(u))fail('Complete identity verification first.',403);
    if(path==='/api/needs'){
     requireRole(u,'school');
     const grade=pick(d,'grade'),subject=pick(d,'subject');
     if(!subjectsFor(grade).includes(subject))fail('Choose a subject offered for this grade.');
     const requirement=d.qualification||policyLabel;
     if(requirement!==policyLabel&&!accepted(grade,subject).includes(requirement))fail('This qualification is outside the subject and grade policy.');
     run('INSERT INTO slots(school,subject,grade,language,qualification,day) VALUES(?,?,?,?,?,?)',u.id,subject,grade,pick(d,'language'),requirement,pick(d,'day'));
    }else if(path==='/api/apply'||path==='/api/apply-pair'){
     requireRole(u,'teacher');
     const paired=path==='/api/apply-pair';
     const ids=paired?d.ids:[d.id];
     if(!Array.isArray(ids)||ids.length!==(paired?2:1)||!ids.every(Number.isSafeInteger)||new Set(ids).size!==ids.length)fail('Choose distinct class slots.');
     const slots=ids.map(id=>one(slotsQuery+' WHERE s.id=?',id));
     for(const slot of slots){
      if(!slot||slot.schoolSample!==u.sample||eligible(u,slot).length||one("SELECT 1 FROM bids WHERE slot=? AND (teacher=? OR status='Confirmed')",slot.id,u.id))fail('A selected class is no longer available. Refresh to see current options.',409);
     }
     if(paired&&(slots[0].school===slots[1].school||slots[0].day===slots[1].day))fail('Choose different schools on different days.',409);
     for(const id of ids)run("INSERT INTO bids VALUES(?,?,'Applied')",id,u.id);
    }else if(path==='/api/review'){
     requireRole(u,'school');const s=one(slotsQuery+' WHERE s.id=? AND s.school=?',d.id,u.id);
     const t=one('SELECT * FROM accounts WHERE id=?',d.teacher);
     if(!s||!t||t.sample!==u.sample||!one("SELECT 1 FROM bids WHERE slot=? AND teacher=? AND status='Applied'",d.id,d.teacher))fail('Application unavailable.',409);
     if(!['Confirmed','Declined'].includes(d.status))fail('Select a decision.');
     if(d.status==='Confirmed'){
      if(!ready(t)||eligible(t,s).length||one("SELECT 1 FROM bids WHERE slot=? AND status='Confirmed'",d.id))fail('Teacher unavailable or slot filled.',409);
      run("UPDATE bids SET status='Declined' WHERE slot=? AND teacher<>? AND status='Applied'",d.id,d.teacher);
     }
     run('UPDATE bids SET status=? WHERE slot=? AND teacher=?',d.status,d.id,d.teacher);
    }else fail('Action unavailable.',404);
   }
  });
  json(state(one('SELECT * FROM accounts WHERE id=?',u.id)));
 }catch(e){json({error:e.status?e.message:'Unable to complete the request.'},e.status||500);}
});
server.listen(Number(process.env.PORT||3000),'127.0.0.1',()=>console.log('TeachMatch: http://localhost:'+server.address().port));
