// Project matching policy. Adjust these groups to the participating schools' requirements.
export const groups = {
  'Foundational learning': ['Early Years','Primary Generalist','Environmental Studies'],
  'Languages': ['English','Kannada','Hindi','Tamil','Telugu','Sanskrit'],
  'Science & technology': ['Mathematics','Science','Physics','Chemistry','Biology','Computer Science','Information Technology'],
  'Humanities': ['Social Science','History','Geography','Political Science','Sociology','Psychology','Economics'],
  'Commerce': ['Accountancy','Business Studies','Commerce'],
  'Creative arts': ['Visual Arts','Music','Dance','Theatre'],
  'Physical education': ['Physical Education','Sports Coaching','Yoga']
};
export const grades=['KG','LKG','UKG',...Array.from({length:12},(_,i)=>String(i+1))];
const teaching=['B.Ed','M.Ed','D.El.Ed','B.El.Ed'];
const science=['B.Sc','M.Sc','B.E.','B.Tech','M.Tech'];
const medical=['MBBS','BDS','B.Pharm','B.Sc Nursing'];
const arts=['B.A.','M.A.'];
const commerce=['B.Com','M.Com','BBA','MBA','CA'];
const specialist={
 'Physical Education':['B.P.Ed','M.P.Ed'], 'Sports Coaching':['Sports Coaching Diploma','B.P.Ed','M.P.Ed'],
 Yoga:['Yoga Diploma','B.Sc Yoga','M.Sc Yoga'], 'Visual Arts':['BFA','MFA'], Music:['B.Mus','M.Mus','BPA','MPA'],
 Dance:['BPA','MPA','Dance Diploma'], Theatre:['BPA','MPA','Theatre Diploma']
};
export const qualifications=[...new Set([...teaching,'ECCE Diploma','Montessori Diploma',...science,...medical,...arts,...commerce,'BCA','MCA',...Object.values(specialist).flat()])];
export const subjects=Object.values(groups).flat();
export function subjectsFor(grade){
 const kg=['KG','LKG','UKG'].includes(grade);
 if(kg)return ['Early Years',...groups.Languages,...groups['Creative arts'],...groups['Physical education']];
 const common=[...groups.Languages,...groups['Creative arts'],...groups['Physical education']];
 if(Number(grade)<=5)return ['Primary Generalist','Mathematics','Environmental Studies','Science','Computer Science',...common];
 if(Number(grade)<=10)return ['Mathematics','Science','Social Science','Computer Science','Information Technology',...common,...groups.Humanities.slice(1)];
 return [...groups['Science & technology'],...groups.Humanities,...groups.Commerce,...common];
}
export function accepted(grade,subject){
 if(specialist[subject])return specialist[subject];
 if(['KG','LKG','UKG'].includes(grade))return ['ECCE Diploma','Montessori Diploma','D.El.Ed','B.El.Ed'];
 if(subject==='Primary Generalist'||subject==='Environmental Studies')return teaching;
 let degrees=arts;
 if(subject==='Science'||subject==='Biology')degrees=[...science,...medical];
 else if(['Computer Science','Information Technology'].includes(subject))degrees=[...science,'BCA','MCA'];
 else if(groups['Science & technology'].includes(subject))degrees=science;
 else if(groups.Commerce.includes(subject))degrees=commerce;
 else if(subject==='Economics')degrees=[...arts,...commerce,'B.Sc','M.Sc'];
 return Number(grade)>=11?degrees:[...teaching,...degrees];
}
export const policyLabel='Subject eligibility rules';
export function hasQualification(awards,slot){
 const allowed=slot.qualification===policyLabel?accepted(slot.grade,slot.subject):[slot.qualification];
 return awards.some(a=>allowed.includes(a.degree)&&Array.isArray(a.subjects)&&a.subjects.includes(slot.subject));
}
