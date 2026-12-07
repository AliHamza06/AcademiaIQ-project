import { useEffect, useMemo, useState } from 'react';
import {
  Activity, BarChart3, CalendarCheck, Download, GraduationCap, LayoutDashboard,
  Menu, Plus, Search, Settings, Trash2, Pencil, Users, X, Award, AlertTriangle,
  BookOpen, CheckCircle2, ChevronRight
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  LineChart, Line, PieChart, Pie, Cell, Legend
} from 'recharts';

const nav = [
  ['Dashboard',LayoutDashboard],['Students',Users],['Performance',BarChart3],
  ['Attendance',CalendarCheck],['Analytics & Reports',Activity],['Settings',Settings]
];
const departments = ['Computer Science','Data Science','Software Engineering','Business'];
const subjects = ['Data Analytics','Database Systems','Python Programming','Statistics','Web Development'];
const colors = ['#5874e8','#8b78e8','#28ad9b','#f0a34a','#e47d9a','#a1aabe'];
const grade = n => n>=90?'A+':n>=80?'A':n>=70?'B':n>=60?'C':n>=50?'D':'F';
const average = a => a.length ? a.reduce((x,y)=>x+y,0)/a.length : 0;
const dateToday = () => new Date().toISOString().slice(0,10);

export default function App() {
  const [tab,setTab] = useState('Dashboard');
  const [data,setData] = useState({students:[],marks:[],attendance:[]});
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [search,setSearch] = useState('');
  const [department,setDepartment] = useState('All departments');
  const [semester,setSemester] = useState('All semesters');
  const [modal,setModal] = useState('');
  const [editing,setEditing] = useState(null);
  const [toast,setToast] = useState('');
  const [mobile,setMobile] = useState(false);

  async function request(url, options={}) {
    const response = await fetch(url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});
    const body = await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(body.error || 'Request failed');
    return body;
  }
  async function refresh() {
    try { setData(await request('/api/dashboard')); setError(''); }
    catch(e) { setError(e.message || 'Could not load records.'); }
    finally { setLoading(false); }
  }
  useEffect(()=>{ refresh(); },[]);
  function notify(message) { setToast(message); window.setTimeout(()=>setToast(''),2600); }

  const marksByStudent = useMemo(()=>{
    const m = new Map();
    data.marks.forEach(x=>m.set(x.studentId,[...(m.get(x.studentId)||[]),x]));
    return m;
  },[data.marks]);
  const performance = useMemo(()=>data.students.map(s=>{
    const ms=marksByStudent.get(s.id)||[];
    const score=ms.length?average(ms.map(m=>m.marks/m.total*100)):0;
    return {...s,score:Math.round(score*10)/10,grade:grade(score),subjects:ms.length};
  }).sort((a,b)=>b.score-a.score),[data.students,marksByStudent]);
  const attendanceRate = data.attendance.length
    ? Math.round(data.attendance.filter(a=>a.status!=='Absent').length/data.attendance.length*1000)/10 : 0;
  const avgMarks = Math.round(average(performance.filter(p=>p.subjects).map(p=>p.score))*10)/10;
  const assessed = performance.filter(p=>p.subjects);
  const passRate = assessed.length ? Math.round(assessed.filter(p=>p.score>=50).length/assessed.length*1000)/10 : 0;
  const filtered = data.students.filter(s=>
    (s.name.toLowerCase().includes(search.toLowerCase())||s.rollNumber.toLowerCase().includes(search.toLowerCase())) &&
    (department==='All departments'||s.department===department) &&
    (semester==='All semesters'||String(s.semester)===semester)
  );
  const gradeData = ['A+','A','B','C','D','F'].map(g=>({name:g,value:assessed.filter(p=>p.grade===g).length})).filter(x=>x.value);
  const deptData = departments.map(d=>({name:d.replace('Computer Science','Comp. Sci.').replace('Software Engineering','Software Eng.'),average:Math.round(average(performance.filter(p=>p.department===d&&p.subjects).map(p=>p.score))*10)/10})).filter(x=>x.average>0);
  const deptData = departments.map(d=>({name:d.replace('Computer Science','Comp. Sci.').replace('Software Engineering','Software Eng.'),
    average:Math.round(average(performance.filter(p=>p.department===d&&p.subjects).map(p=>p.score))*10)/10}))
    .filter(x=>x.average>0);
  const monthly = Object.values(data.attendance.reduce((acc,a)=>{
    const key=a.date.slice(0,7);
    acc[key] ||= {month:new Date(key+'-01T00:00:00').toLocaleString('en',{month:'short',year:'2-digit'}),present:0,total:0};
    acc[key].total++; if(a.status!=='Absent')acc[key].present++; return acc;
  },{})).map(x=>({...x,attendance:Math.round(x.present/x.total*100)}));
  const top = assessed.slice(0,5);
  const low = assessed.filter(p=>p.score<60);

  async function submitStudent(e) {
    e.preventDefault(); const body=Object.fromEntries(new FormData(e.currentTarget));
    try {
      await request(editing?`/api/students/${editing.id}`:'/api/students',{
        method:editing?'PUT':'POST',body:JSON.stringify(body)
      });
      await refresh(); setModal(''); setEditing(null); notify(editing?'Student updated':'Student added');
    } catch(err) { setError(err.message); }
  }
  async function deleteStudent(s) {
    if(!window.confirm(`Delete ${s.name}? Their marks and attendance will also be removed.`))return;
    try { await request(`/api/students/${s.id}`,{method:'DELETE'}); await refresh(); notify('Student deleted'); }
    catch(err){setError(err.message);}
  }
  async function submitMarks(e) {
    e.preventDefault(); const body=Object.fromEntries(new FormData(e.currentTarget));
    try { await request('/api/marks',{method:'POST',body:JSON.stringify(body)}); await refresh(); setModal(''); notify('Marks saved'); }
    catch(err){setError(err.message);}
  }
  async function submitAttendance(e) {
    e.preventDefault(); const body=Object.fromEntries(new FormData(e.currentTarget));
    try { await request('/api/attendance',{method:'POST',body:JSON.stringify(body)}); await refresh(); setModal(''); notify('Attendance saved'); }
    catch(err){setError(err.message);}
  }
  function exportCsv(kind) {
    const rows = kind==='students'
      ? [['Name','Roll Number','Email','Department','Semester'],...filtered.map(s=>[s.name,s.rollNumber,s.email,s.department,s.semester])]
      : kind==='performance'
      ? [['Student','Roll Number','Average %','Grade','Subjects'],...performance.map(p=>[p.name,p.rollNumber,p.score,p.grade,p.subjects])]
      : [['Student','Roll Number','Date','Status'],...data.attendance.map(a=>{const s=data.students.find(x=>x.id===a.studentId);return[s?.name||'',s?.rollNumber||'',a.date,a.status];})];
    const csv=rows.map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(',')).join('\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=`academiaiq-${kind}-report.csv`;a.click();URL.revokeObjectURL(url);
    notify('CSV downloaded');
  }
  const title = tab==='Dashboard'?'Good afternoon, Admin':tab;

  return <div className="shell">
    <aside className={`sidebar ${mobile?'open':''}`}>
      <div className="brand"><div className="brand-icon"><GraduationCap size={23}/></div><div><b>Academia<span>IQ</span></b><small>ACADEMIC INTELLIGENCE</small></div><button className="mobile-close" onClick={()=>setMobile(false)}><X/></button></div>
      <div className="side-label">WORKSPACE</div>
      <nav>{nav.map(([label,Icon])=><button key={label} className={`nav-item ${tab===label?'active':''}`} onClick={()=>{setTab(label);setMobile(false)}}><Icon size={18}/><span>{label}</span>{label==='Students'&&<em>{data.students.length}</em>}</button>)}</nav>
      <div className="side-bottom"><div className="help"><b>Need a hand?</b><p>Manage student records and explore your academic insights.</p></div><div className="admin"><div className="avatar">AD</div><div><b>Admin Dashboard</b><small>Institution admin</small></div></div></div>
    </aside>
    {mobile&&<button className="scrim" onClick={()=>setMobile(false)} aria-label="Close menu"/>}
    <main className="main">
      <header className="topbar"><div className="crumb"><button className="hamb" onClick={()=>setMobile(true)}><Menu/></button>Workspace <ChevronRight size={14}/><b>{tab}</b></div><div className="top-right"><span className="term"><i/> Academic year 2026–27</span><span className="avatar">AD</span></div></header>
      <section className="content">
        <div className="page-head"><div><div className="eyebrow">ACADEMIC OVERVIEW / 2026–27</div><h1>{title}<span>✳</span></h1><p>{tab==='Dashboard'?'Here’s what’s happening across your institution.':tab==='Students'?'Manage student records and academic profiles.':tab==='Performance'?'Track subject results and identify academic trends.':tab==='Attendance'?'Monitor daily attendance and student engagement.':tab==='Analytics & Reports'?'Explore insights and export meaningful reports.':'Manage your dashboard preferences.'}</p></div>
          <div className="actions"><button className="btn light" onClick={()=>exportCsv(tab==='Attendance'?'attendance':tab==='Performance'||tab==='Analytics & Reports'?'performance':'students')}><Download size={16}/> Export report</button>
          {tab==='Students'&&<button className="btn primary" onClick={()=>{setEditing(null);setModal('student')}}><Plus size={16}/> Add student</button>}
          {tab==='Performance'&&<button className="btn primary" onClick={()=>setModal('marks')}><Plus size={16}/> Add marks</button>}
          {tab==='Attendance'&&<button className="btn primary" onClick={()=>setModal('attendance')}><Plus size={16}/> Record attendance</button>}</div>
        </div>
        {error&&<div className="error"><AlertTriangle size={17}/>{error}<button onClick={()=>refresh()}>Retry</button><button className="close-error" onClick={()=>setError('')}><X size={16}/></button></div>}
        {loading?<div className="loading">Loading academic insights…</div>:<>
          {tab==='Dashboard'&&<Dashboard students={data.students} performance={performance} avgMarks={avgMarks} attendanceRate={attendanceRate} passRate={passRate} gradeData={gradeData} monthly={monthly} top={top} low={low} setTab={setTab}/>}
          {tab==='Students'&&<section className="panel"><div className="panel-head"><div><h2>Student directory</h2><p>{filtered.length} students found in your workspace</p></div><div className="filters"><div className="search"><Search size={15}/><input placeholder="Search name or roll number" value={search} onChange={e=>setSearch(e.target.value)}/></div><select value={department} onChange={e=>setDepartment(e.target.value)}><option>All departments</option>{departments.map(d=><option key={d}>{d}</option>)}</select><select value={semester} onChange={e=>setSemester(e.target.value)}><option>All semesters</option>{[1,2,3,4,5,6,7,8].map(n=><option key={n} value={n}>Semester {n}</option>)}</select></div></div>
            <div className="table-wrap"><table><thead><tr><th>STUDENT</th><th>ROLL NUMBER</th><th>DEPARTMENT</th><th>SEMESTER</th><th>EMAIL</th><th>ACTIONS</th></tr></thead><tbody>{filtered.map(s=><tr key={s.id}><td><b>{s.name}</b></td><td className="mono">{s.rollNumber}</td><td>{s.department}</td><td><span className="chip">Semester {s.semester}</span></td><td>{s.email}</td><td><div className="row-actions"><button title="Edit" onClick={()=>{setEditing(s);setModal('student')}}><Pencil size={15}/></button><button title="Delete" className="danger" onClick={()=>deleteStudent(s)}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table>{!filtered.length&&<div className="empty">No students match your search.</div>}</div></section>}
          {tab==='Performance'&&<><div className="kpis three"><Kpi icon={Award} label="Average marks" value={`${avgMarks}%`} color="violet"/><Kpi icon={CheckCircle2} label="Pass percentage" value={`${passRate}%`} color="teal"/><Kpi icon={AlertTriangle} label="Needs improvement" value={low.length} color="orange"/></div><section className="panel"><div className="panel-head"><div><h2>Student performance rankings</h2><p>Average score calculated from saved subject marks</p></div></div><div className="table-wrap"><table><thead><tr><th>RANK</th><th>STUDENT</th><th>ROLL NUMBER</th><th>AVERAGE</th><th>GRADE</th><th>SUBJECTS</th><th>STATUS</th></tr></thead><tbody>{performance.map((p,i)=><tr key={p.id}><td>#{i+1}</td><td><b>{p.name}</b></td><td className="mono">{p.rollNumber}</td><td><b>{p.subjects?p.score+'%':'—'}</b></td><td><span className={`grade ${p.grade}`}>{p.subjects?p.grade:'N/A'}</span></td><td>{p.subjects}</td><td>{p.subjects?(p.score<60?<span className="warning">Needs support</span>:<span className="good">On track</span>):'Not assessed'}</td></tr>)}</tbody></table></div></section><div className="panel chart-panel"><h2>Department performance</h2><ChartBox><BarChart data={deptData}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" tick={{fontSize:11}}/><YAxis domain={[0,100]} tick={{fontSize:10}}/><Tooltip/><Bar dataKey="average" fill="#6379e8" radius={[6,6,0,0]}/></BarChart></ChartBox></div></>}
          {tab==='Attendance'&&<><div className="kpis three"><Kpi icon={CalendarCheck} label="Overall attendance" value={`${attendanceRate}%`} color="teal"/><Kpi icon={CheckCircle2} label="Present records" value={data.attendance.filter(a=>a.status==='Present').length} color="blue"/><Kpi icon={AlertTriangle} label="Absent records" value={data.attendance.filter(a=>a.status==='Absent').length} color="orange"/></div><section className="panel"><div className="panel-head"><div><h2>Attendance register</h2><p>Latest saved daily attendance records</p></div></div><div className="table-wrap"><table><thead><tr><th>STUDENT</th><th>ROLL NUMBER</th><th>DATE</th><th>STATUS</th></tr></thead><tbody>{data.attendance.map(a=>{const s=data.students.find(x=>x.id===a.studentId);return <tr key={a.id}><td><b>{s?.name||'Unknown'}</b></td><td className="mono">{s?.rollNumber||'—'}</td><td>{a.date}</td><td><span className={`attendance ${a.status.toLowerCase()}`}>{a.status}</span></td></tr>})}</tbody></table></div></section><div className="panel chart-panel"><h2>Attendance trend</h2><ChartBox><LineChart data={monthly}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="month"/><YAxis domain={[0,100]}/><Tooltip/><Line type="monotone" dataKey="attendance" stroke="#28ad9b" strokeWidth={3}/></LineChart></ChartBox></div></>}
          {tab==='Analytics & Reports'&&<><div className="kpis"><Kpi icon={Users} label="Total students" value={data.students.length} color="blue"/><Kpi icon={Award} label="Average marks" value={`${avgMarks}%`} color="violet"/><Kpi icon={CalendarCheck} label="Attendance" value={`${attendanceRate}%`} color="teal"/><Kpi icon={CheckCircle2} label="Pass percentage" value={`${passRate}%`} color="orange"/></div><div className="analytics-grid"><div className="panel chart-panel"><h2>Department-wise performance</h2><ChartBox><BarChart data={deptData}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name"/><YAxis domain={[0,100]}/><Tooltip/><Bar dataKey="average" fill="#6379e8" radius={[6,6,0,0]}/></BarChart></ChartBox></div><div className="panel chart-panel"><h2>Grade distribution</h2><ChartBox><PieChart><Pie data={gradeData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>{gradeData.map((x,i)=><Cell key={x.name} fill={colors[i%colors.length]}/>)}</Pie><Tooltip/><Legend/></PieChart></ChartBox></div></div><div className="report-actions"><button className="btn light" onClick={()=>exportCsv('students')}><Download size={16}/> Students CSV</button><button className="btn light" onClick={()=>exportCsv('performance')}><Download size={16}/> Performance CSV</button><button className="btn light" onClick={()=>exportCsv('attendance')}><Download size={16}/> Attendance CSV</button></div></>}
          {tab==='Settings'&&<section className="panel settings"><div className="setting-icon"><Settings/></div><h2>Workspace settings</h2><p>AcademiaIQ is configured for a single institution workspace. Student records, marks and attendance are stored in the connected SQLite database.</p><div className="setting-row"><span>Application</span><b>AcademiaIQ</b></div><div className="setting-row"><span>Database</span><b>SQLite persistent storage</b></div><div className="setting-row"><span>Student records</span><b>{data.students.length}</b></div><div className="setting-row"><span>Subjects recorded</span><b>{data.marks.length}</b></div><div className="setting-row"><span>Attendance entries</span><b>{data.attendance.length}</b></div></section>}
          <footer>© 2026 AcademiaIQ <span><i/> Database connected</span></footer>
        </>}
      </section>
    </main>
    {modal&&<div className="backdrop" onMouseDown={e=>{if(e.target===e.currentTarget){setModal('');setEditing(null)}}}><div className="modal"><div className="modal-head"><div><small>ACADEMIC RECORD</small><h2>{modal==='student'?(editing?'Edit student':'Add new student'):modal==='marks'?'Add / update marks':'Record attendance'}</h2></div><button className="icon-close" onClick={()=>{setModal('');setEditing(null)}}><X/></button></div>
      {modal==='student'&&<form onSubmit={submitStudent} className="form-grid"><label>Full name<input name="name" required maxLength="120" defaultValue={editing?.name||''}/></label><label>Roll number<input name="rollNumber" required maxLength="40" defaultValue={editing?.rollNumber||''}/></label><label>Email<input name="email" type="email" required defaultValue={editing?.email||''}/></label><label>Department<select name="department" defaultValue={editing?.department||departments[0]}>{departments.map(d=><option key={d}>{d}</option>)}</select></label><label>Semester<select name="semester" defaultValue={editing?.semester||1}>{[1,2,3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label><label>Gender<select name="gender" defaultValue={editing?.gender||'Prefer not to say'}><option>Prefer not to say</option><option>Female</option><option>Male</option></select></label><div className="form-actions"><button type="button" className="btn light" onClick={()=>{setModal('');setEditing(null)}}>Cancel</button><button className="btn primary">{editing?'Save changes':'Add student'}</button></div></form>}
      {modal==='marks'&&<form onSubmit={submitMarks} className="form-grid"><label className="wide">Student<select name="studentId" required>{data.students.map(s=><option key={s.id} value={s.id}>{s.name} · {s.rollNumber}</option>)}</select></label><label>Subject<select name="subject">{subjects.map(s=><option key={s}>{s}</option>)}</select></label><label>Date<input name="date" type="date" required defaultValue={dateToday()}/></label><label>Marks obtained<input name="marks" type="number" min="0" step="0.5" required/></label><label>Total marks<input name="total" type="number" min="1" step="0.5" required defaultValue="100"/></label><div className="form-actions"><button type="button" className="btn light" onClick={()=>setModal('')}>Cancel</button><button className="btn primary">Save marks</button></div></form>}
      {modal==='attendance'&&<form onSubmit={submitAttendance} className="form-grid"><label className="wide">Student<select name="studentId" required>{data.students.map(s=><option key={s.id} value={s.id}>{s.name} · {s.rollNumber}</option>)}</select></label><label>Date<input name="date" type="date" required defaultValue={dateToday()}/></label><label>Status<select name="status"><option>Present</option><option>Absent</option><option>Late</option></select></label><div className="form-actions"><button type="button" className="btn light" onClick={()=>setModal('')}>Cancel</button><button className="btn primary">Save attendance</button></div></form>}
    </div></div>}
    {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}

function ChartBox({children}) { return <div className="chart-box"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>; }
function Kpi({icon:Icon,label,value,color}) { return <div className="kpi"><div className="kpi-top"><span>{label}</span><i className={color}><Icon size={18}/></i></div><strong>{value}</strong><small>Based on saved academic records</small></div>; }
function Dashboard({students,performance,avgMarks,attendanceRate,passRate,gradeData,monthly,top,low,setTab}) {
  const bars=performance.filter(p=>p.subjects).slice(0,7).map(p=>({name:p.name.split(' ')[0],score:p.score}));
  return <>
    <div className="kpis"><Kpi icon={Users} label="Total students" value={students.length} color="blue"/><Kpi icon={Award} label="Average marks" value={`${avgMarks}%`} color="violet"/><Kpi icon={CalendarCheck} label="Average attendance" value={`${attendanceRate}%`} color="teal"/><Kpi icon={CheckCircle2} label="Pass percentage" value={`${passRate}%`} color="orange"/></div>
    <div className="charts-grid"><div className="panel chart-panel"><div className="panel-head"><div><h2>Student performance</h2><p>Average subject scores · top students</p></div><span className="tag">LIVE DATA</span></div><ChartBox><BarChart data={bars}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" tick={{fontSize:11}}/><YAxis domain={[0,100]} tick={{fontSize:10}}/><Tooltip/><Bar dataKey="score" fill="#6379e8" radius={[6,6,0,0]}/></BarChart></ChartBox></div>
    <div className="panel chart-panel"><div className="panel-head"><div><h2>Grade distribution</h2><p>Students by calculated grade</p></div></div><ChartBox><PieChart><Pie data={gradeData} dataKey="value" nameKey="name" innerRadius={54} outerRadius={82} paddingAngle={4}>{gradeData.map((x,i)=><Cell key={x.name} fill={colors[i%colors.length]}/>)}</Pie><Tooltip/><Legend/></PieChart></ChartBox></div>
    <div className="panel chart-panel"><div className="panel-head"><div><h2>Monthly attendance</h2><p>Present and late records counted as attended</p></div></div><ChartBox><LineChart data={monthly}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="month"/><YAxis domain={[0,100]}/><Tooltip/><Line type="monotone" dataKey="attendance" stroke="#28ad9b" strokeWidth={3} dot={{r:4}}/></LineChart></ChartBox></div>
    <div className="panel chart-panel"><div className="panel-head"><div><h2>Recently added students</h2><p>Latest student profiles</p></div><button className="text-link" onClick={()=>setTab('Students')}>View all <ChevronRight size={14}/></button></div><div className="recent">{[...students].slice(0,5).map(s=><div className="recent-row" key={s.id}><span className="mini-avatar">{s.name.split(' ').map(x=>x[0]).slice(0,2).join('')}</span><div><b>{s.name}</b><small>{s.department}</small></div><span className="chip">Sem {s.semester}</span></div>)}</div></div></div>
    <div className="bottom-grid"><div className="panel chart-panel"><div className="panel-head"><div><h2>Top performers</h2><p>Highest average marks</p></div><button className="text-link" onClick={()=>setTab('Performance')}>Rankings <ChevronRight size={14}/></button></div>{top.map((p,i)=><div className="rank-row" key={p.id}><b className="rank-no">{i+1}</b><span className="mini-avatar">{p.name.split(' ').map(x=>x[0]).slice(0,2).join('')}</span><div><b>{p.name}</b><small>{p.rollNumber}</small></div><strong>{p.score}%</strong><span className="grade">{p.grade}</span></div>)}</div>
    <div className="insight"><small>ACADEMIC INSIGHT</small><h2>{low.length?`${low.length} students may need support`:'Performance is on track'}</h2><p>{low.length?'Review students below 60% and consider targeted academic support.':'No students currently fall below the 60% improvement threshold.'}</p><button onClick={()=>setTab('Performance')}>Review performance <ChevronRight size={14}/></button></div></div>
  </>;
}
