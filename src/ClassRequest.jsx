import React,{useState} from 'react';
import {ArrowRight} from 'lucide-react';
import {accepted,groups,policyLabel,subjectsFor} from '../curriculum.js';
export function ClassRequest({s,call}){
 const [grade,setGrade]=useState('8'),[subject,setSubject]=useState('Mathematics');
 const available=subjectsFor(grade),degrees=accepted(grade,subject);
 function changeGrade(g){setGrade(g);if(!subjectsFor(g).includes(subject))setSubject(subjectsFor(g)[0]);}
 function submit(e){e.preventDefault();call('needs',Object.fromEntries(new FormData(e.currentTarget)),'Opportunities');}
 return <><div className="title"><h1>Post a weekly class</h1><p>Choose a grade and subject to see the eligible qualifications.</p></div>
 <form className="panel narrow" onSubmit={submit}>
 <label>Grade<select aria-label="Grade" name="grade" value={grade} onChange={e=>changeGrade(e.target.value)}>{s.options.grade.map(g=><option key={g}>{g}</option>)}</select></label>
 <label>Subject<select aria-label="Subject" name="subject" value={subject} onChange={e=>setSubject(e.target.value)}>{Object.entries(groups).map(([group,list])=>list.some(x=>available.includes(x))&&<optgroup key={group} label={group}>{list.filter(x=>available.includes(x)).map(x=><option key={x}>{x}</option>)}</optgroup>)}</select></label>
 <label>Qualification requirement<select aria-label="Qualification requirement" key={grade+subject} name="qualification"><option value={policyLabel}>Any eligible subject-specific qualification</option>{degrees.map(d=><option key={d}>{d}</option>)}</select></label>
 <small>Accepted for {subject} · {grade}: {degrees.join(', ')}. The issuer must also confirm the teaching subject.</small>
 {['language','day'].map(k=><label key={k}>{k==='language'?'Teaching language':'Weekday'}<select name={k}>{s.options[k].map(x=><option key={x}>{x}</option>)}</select></label>)}
 <button className="primary">Publish class <ArrowRight/></button></form></>;
}
