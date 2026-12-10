import {subjects,qualifications} from './curriculum.js';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const practice = JSON.parse(readFileSync(new URL('./credentials/practice-registry.json', import.meta.url)));
const external = process.env.TEACHMATCH_REGISTRY
  ? JSON.parse(readFileSync(process.env.TEACHMATCH_REGISTRY, 'utf8')) : [];
const records = [...practice.map(r => ({...r, practice:true})), ...external.map(r => ({...r, practice:false}))];
const normalize = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
export function verifyRecord(user, reference, image, used, code='') {
  const digest = createHash('sha256').update(image).digest('hex');
  const record = records.find(r => normalize(r.reference) === normalize(reference) && r.role === user.role && r.sha256 === digest);
  if (!record) return {passed:false, reason:'The document and reference do not match an enrolled issuer record. Upload the original digital file and check the reference.'};
  const fields = ['name','email','block', ...(user.role === 'teacher' ? ['qualification'] : [])];
  const mismatch = fields.filter(k => normalize(record[k]) !== normalize(user[k]));
  if (mismatch.length) return {passed:false, reason:'The issuer record differs from this profile for '+mismatch.join(', ')+'. Sign in with the matching profile or submit its correct document.'};
  if (!code || createHash('sha256').update(code.trim()).digest('hex') !== record.identityCodeHash)
    return {passed:false,reason:'The issuer identity code did not match. Use the code issued to the credential holder or authorised school representative.'};
  if(user.role==='teacher'){
    const awards=record.awards;
    if(!Array.isArray(awards)||!awards.length||!awards.every(a=>a&&qualifications.includes(a.degree)&&Array.isArray(a.subjects)&&a.subjects.length&&a.subjects.every(s=>subjects.includes(s))))
      return {passed:false,reason:'The issuer must supply a supported award and its approved teaching subjects.'};
    if(!awards.some(a=>a.subjects.includes(user.subject))||!awards.some(a=>a.degree===user.qualification))
      return {passed:false,reason:'Your selected subject or qualification is missing from the issuer record.'};
  }
  if (used(record)) return {passed:false, reason:'This issuer reference is already attached to an approved account.'};
  return {passed:true, record, reason:'Issuer identity code, original document, profile and credential reference passed.'};
}
