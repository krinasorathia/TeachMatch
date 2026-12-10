import {subjects,grades,qualifications,hasQualification,policyLabel} from './curriculum.js';
import { DatabaseSync } from 'node:sqlite';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {verifyRecord} from './verification.js';
export const ROOT=fileURLToPath(new URL('.',import.meta.url));
const dir=process.env.TEACHMATCH_DATA || join(ROOT,'data');
mkdirSync(dir,{recursive:true});
export const db=new DatabaseSync(join(dir,'teachmatch.sqlite'));
export const one=(q,...p)=>db.prepare(q).get(...p);
export const all=(q,...p)=>db.prepare(q).all(...p);
export const run=(q,...p)=>db.prepare(q).run(...p);
export const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export const options={subject:subjects,language:['Kannada','English','Hindi','Tamil','Telugu'],qualification:qualifications,grade:grades,day:days};
export function hash(password,salt=randomBytes(16).toString('hex')){
  return salt+':'+scryptSync(password,salt,64).toString('hex');
}
export function matches(password,stored){
  return timingSafeEqual(Buffer.from(hash(password,stored.split(':')[0])),Buffer.from(stored));
}
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY,role TEXT,name TEXT,email TEXT UNIQUE,password TEXT,block TEXT,subject TEXT,language TEXT,qualification TEXT,days TEXT DEFAULT '',status TEXT DEFAULT 'Unsubmitted',sample INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS proofs(owner INTEGER PRIMARY KEY REFERENCES accounts,holder TEXT,identifier TEXT,issuer TEXT,contact TEXT,image BLOB,mime TEXT,decision TEXT DEFAULT '',reviewedBy INTEGER REFERENCES accounts);
CREATE TABLE IF NOT EXISTS slots(id INTEGER PRIMARY KEY,school INTEGER REFERENCES accounts,subject TEXT,grade TEXT,language TEXT,qualification TEXT,day TEXT);
CREATE TABLE IF NOT EXISTS bids(slot INTEGER REFERENCES slots,teacher INTEGER REFERENCES accounts,status TEXT,PRIMARY KEY(slot,teacher));
CREATE UNIQUE INDEX IF NOT EXISTS filled ON bids(slot) WHERE status='Confirmed';`);
export function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
if(!one('SELECT id FROM accounts LIMIT 1'))transaction(()=>{
  const credentials=['ananya','aruvu','tavare'].map(alias=>({email:alias+'@teachmatch.local',password:randomBytes(24).toString('hex')}));
  const legacy=!!one("SELECT name FROM sqlite_master WHERE name='schools'");
  const schools=legacy?all('SELECT * FROM schools ORDER BY id'):[{id:1,name:'Aruvu High School',block:'Kanakapura'},{id:2,name:'Tavare Valley School',block:'Kanakapura'}];
  const profile=legacy?one('SELECT days FROM profile WHERE id=1').days:'Monday,Wednesday,Friday';
  function seed(id,role,name,block,cred,available=''){
    run('INSERT INTO accounts VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',id,role,name,cred.email,hash(cred.password),block,'Mathematics','Kannada','B.Ed',available,role==='reviewer'?'Verified':'Sample',role==='reviewer'?0:1);
  }
  seed(2,'teacher','Ananya Rao','Kanakapura',credentials[0],profile);
  schools.forEach((s,i)=>seed(s.id+2,'school',s.name,s.block,credentials[i+1]));
  if(legacy){
    db.exec("INSERT INTO slots SELECT id,school+2,subject,grade,language,qualification,day FROM needs; INSERT INTO bids SELECT need,2,status FROM applications;");
  }else{
    db.exec("INSERT INTO slots VALUES(1,3,'Mathematics','8','Kannada','B.Ed','Monday'),(2,4,'Mathematics','9','Kannada','B.Ed','Wednesday'),(3,3,'Science','8','English','B.Ed','Friday');");
  }
});
transaction(()=>{
 db.exec('CREATE TABLE IF NOT EXISTS teaching_awards(owner INTEGER PRIMARY KEY REFERENCES accounts, awards TEXT NOT NULL)');
 if(one('PRAGMA user_version').user_version<1){
  run("UPDATE accounts SET status='Returned' WHERE role IN ('school','teacher') AND status IN ('Pending','Verified')");
  run("UPDATE proofs SET decision='Please repeat the credential check with your issuer identity code.' WHERE owner IN (SELECT id FROM accounts WHERE status='Returned')");
  const demoSchool=one("SELECT id FROM accounts WHERE email='tavare@teachmatch.local' AND sample=1");
  if(demoSchool){
   for(const [subject,grade,day] of [['Early Years','KG','Monday'],['Physical Education','4','Wednesday'],['Physics','12','Tuesday'],['Accountancy','11','Thursday'],['Visual Arts','7','Friday']]){
    run("INSERT INTO slots(school,subject,grade,language,qualification,day) VALUES(?,?,?,'Kannada',?,?)",demoSchool.id,subject,grade,policyLabel,day);
   }
  }
  db.exec('PRAGMA user_version=1');
 }
});
function teacherAwards(t){
 if(t.status==='Sample'&&t.sample)return [{degree:t.qualification,subjects:[t.subject]}];
 if(t.status!=='Verified')return [];
 return JSON.parse(one('SELECT awards FROM teaching_awards WHERE owner=?',t.id)?.awards||'[]');
}
export function reviewCredential(user,reference,image,mime,code){
 const result=verifyRecord(user,reference,image,r=>one("SELECT 1 FROM proofs p JOIN accounts a ON a.id=p.owner WHERE p.owner<>? AND a.status='Verified' AND a.role=? AND p.identifier=? COLLATE NOCASE AND p.issuer=? COLLATE NOCASE",user.id,user.role,r.reference,r.issuer),code);
 const record=result.record;
 if(result.passed&&user.role==='teacher')run('INSERT OR REPLACE INTO teaching_awards VALUES(?,?)',user.id,JSON.stringify(record.awards));
 run('INSERT OR REPLACE INTO proofs(owner,holder,identifier,issuer,image,mime,decision) VALUES(?,?,?,?,?,?,?)',user.id,user.name,record?.reference||reference,record?.issuer||'',image,mime,result.reason);
 run('UPDATE accounts SET status=?,sample=? WHERE id=?',result.passed?'Verified':'Returned',record?.practice?1:0,user.id);
}
transaction(()=>{
 const pending=all("SELECT a.*,p.identifier,p.image,p.mime FROM accounts a JOIN proofs p ON p.owner=a.id WHERE a.status='Pending'");
 for(const p of pending)reviewCredential(p,p.identifier,p.image,p.mime);
});
export function eligible(t,s){
 const reasons=[];
 if(s.schoolStatus&&!['Sample','Verified'].includes(s.schoolStatus))reasons.push('School verification required');
 if(!hasQualification(teacherAwards(t),s))reasons.push('Verified subject-specific qualification required');
 for(const k of ['language','block'])if(t[k].trim().toLowerCase()!==s[k].trim().toLowerCase())reasons.push(k+' mismatch');
 if(!t.days.split(',').includes(s.day))reasons.push('Unavailable on '+s.day);
 if(one("SELECT b.slot FROM bids b JOIN slots n ON n.id=b.slot WHERE b.teacher=? AND b.status='Confirmed' AND n.day=? AND n.id<>?",t.id,s.day,s.id))reasons.push('Already booked on '+s.day);
 return reasons;
}
export const slotsQuery='SELECT s.*,a.name AS schoolName,a.block,a.status AS schoolStatus,a.sample AS schoolSample FROM slots s JOIN accounts a ON a.id=s.school';
export function state(u){
 const slots=all(slotsQuery+" ORDER BY s.id DESC");
 const visible=slots.filter(s=>!u || (u.role==='school'?s.school===u.id: (u.status==='Verified'||u.sample)?s.schoolSample===u.sample:true));
 const needs=visible.map(s=>({...s,filled:!!one("SELECT 1 FROM bids WHERE slot=? AND status='Confirmed'",s.id),reasons:u?.role==='teacher'?eligible(u,s):[],application:u?.role==='teacher'?one('SELECT status FROM bids WHERE slot=? AND teacher=?',s.id,u.id)?.status:null}));
 const base={needs,options,days,user:null};
 if(!u)return base;
 const {password,...user}=u;
 const bids=u.role==='school'?all("SELECT b.slot,b.teacher,b.status,a.name,a.qualification,a.status AS identity,n.subject,n.day FROM bids b JOIN slots n ON n.id=b.slot JOIN accounts a ON a.id=b.teacher WHERE n.school=? AND a.sample=? ORDER BY b.rowid DESC",u.id,u.sample):[];
 return {...base,user,bids,awards:user.role==='teacher'?teacherAwards(u):[],proof:one('SELECT holder,identifier,issuer,contact,decision FROM proofs WHERE owner=?',u.id)};
}
