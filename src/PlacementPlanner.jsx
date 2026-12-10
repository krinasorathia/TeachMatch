import React,{useState} from 'react';
import {ArrowRight,CalendarDays,CheckCircle2,GitBranch,MapPin,School} from 'lucide-react';

function Stop({slot,number}){
  return <div className="planStop">
    <div className="stopDay"><small>DAY {number}</small><strong>{slot.day}</strong></div>
    <div><h3>{slot.schoolName}</h3><p>{slot.subject} · Grade {slot.grade} · {slot.language} medium</p></div>
  </div>;
}

export function PlacementPlanner({s,go,call}){
  const [firstId,setFirst]=useState(0),[secondId,setSecond]=useState(0);
  const open=s.needs.filter(n=>!n.filled&&!n.application&&!n.reasons.length)
    .sort((a,b)=>s.days.indexOf(a.day)-s.days.indexOf(b.day));
  const compatible=(a,b)=>a.school!==b.school&&a.day!==b.day&&a.block.trim().toLowerCase()===b.block.trim().toLowerCase();
  const starts=open.filter(a=>open.some(b=>compatible(a,b)));
  const first=starts.find(n=>n.id===firstId)||starts[0];
  const ends=first?open.filter(b=>compatible(first,b)):[];
  const second=ends.find(n=>n.id===secondId)||ends[0];
  const verified=['Verified','Sample'].includes(s.user.status);
  return <><div className="title"><h1>Shared-week planner</h1><p>Combine two schools in your block on different teaching days.</p></div>
  {!first?<div className="panel"><CalendarDays/><h2>No available pair this week</h2><p>Pairs need two open classes at different schools that fit your profile and availability.</p><button onClick={()=>go('Timetable')}>View availability <ArrowRight/></button></div>:
  <div className="planLayout"><section className="panel"><h2>Choose your classes</h2><p>Each option fits your subject, language, qualification and available days.</p>
  <label>First school and day<select value={first.id} onChange={e=>{setFirst(Number(e.target.value));setSecond(0)}}>{starts.map(n=><option key={n.id} value={n.id}>{n.day} · {n.schoolName} · Grade {n.grade}</option>)}</select></label>
  <label>Second school and day<select value={second.id} onChange={e=>setSecond(Number(e.target.value))}>{ends.map(n=><option key={n.id} value={n.id}>{n.day} · {n.schoolName} · Grade {n.grade}</option>)}</select></label></section>
  <section className="planPreview"><div className="previewHead"><GitBranch/><b>Proposed teaching week</b></div>
  {[first,second].sort((a,b)=>s.days.indexOf(a.day)-s.days.indexOf(b.day)).map((n,i)=><Stop key={n.id} slot={n} number={i+1}/>)}
  <p className="planLocation"><MapPin/>{first.block} block</p>
  <button className="primary" onClick={()=>verified?call('apply-pair',{ids:[first.id,second.id]},'Applications'):go('Verification')}>{verified?'Apply to both schools':'Verify your account'} <ArrowRight/></button><small>Each school confirms its own placement.</small></section></div>}</>;
}

export function Coverage({s,go}){
 const total=s.needs.length,filled=s.needs.filter(n=>n.filled).length;
 return <section className="coverage"><div className="coverageHead"><div><div className="eyebrow"><CalendarDays/> WEEKLY COVERAGE</div><h2>{filled} of {total} class slots filled</h2></div><button onClick={()=>go('Applications')}>View applications <ArrowRight/></button></div>
 <div className="coverageWeek">{s.days.map(day=>{
 const slots=s.needs.filter(n=>n.day===day);
 return <div className="coverageDay" key={day}><b>{day.slice(0,3)}</b>{slots.length?slots.map(n=><div className={n.filled?'covered':'vacancy'} key={n.id}><strong>{n.subject}</strong><span>Grade {n.grade} · {n.filled?'Filled':'Open'}</span></div>):<small>No request</small>}</div>;
 })}</div></section>;
}
