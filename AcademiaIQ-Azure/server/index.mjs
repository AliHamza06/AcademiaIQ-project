import express from 'express';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '1mb' }));

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'academiaiq.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  rollNumber TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email TEXT NOT NULL,
  department TEXT NOT NULL,
  semester INTEGER NOT NULL CHECK(semester BETWEEN 1 AND 8),
  gender TEXT DEFAULT 'Prefer not to say',
  joinedAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS marks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  studentId INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  marks REAL NOT NULL,
  total REAL NOT NULL,
  date TEXT NOT NULL,
  UNIQUE(studentId, subject)
);
CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  studentId INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('Present','Absent','Late')),
  UNIQUE(studentId, date)
);
`);

const count = db.prepare('SELECT COUNT(*) AS n FROM students').get().n;
if (!count) {
  const addStudent = db.prepare(`INSERT INTO students
    (name,rollNumber,email,department,semester,gender,joinedAt) VALUES (?,?,?,?,?,?,?)`);
  const demo = [
    ['Ayesha Khan','DS-2026-001','ayesha.khan@university.edu','Data Science',6,'Female','2026-11-20'],
    ['Hamza Ali','CS-2026-002','hamza.ali@university.edu','Computer Science',6,'Male','2026-11-18'],
    ['Sara Ahmed','SE-2026-003','sara.ahmed@university.edu','Software Engineering',5,'Female','2026-11-15'],
    ['Usman Shah','DS-2026-004','usman.shah@university.edu','Data Science',7,'Male','2026-11-12'],
    ['Mariam Noor','BU-2026-005','mariam.noor@university.edu','Business',4,'Female','2026-11-10'],
    ['Bilal Khan','CS-2026-006','bilal.khan@university.edu','Computer Science',6,'Male','2026-11-08'],
    ['Zara Iqbal','SE-2026-007','zara.iqbal@university.edu','Software Engineering',5,'Female','2026-11-05'],
    ['Danish Raza','DS-2026-008','danish.raza@university.edu','Data Science',7,'Male','2026-11-02']
  ];
  const tx = db.transaction(rows => rows.forEach(row => addStudent.run(...row)));
  tx(demo);
  const ids = db.prepare('SELECT id FROM students ORDER BY id').all().map(x => x.id);
  const addMark = db.prepare('INSERT INTO marks(studentId,subject,marks,total,date) VALUES(?,?,?,?,?)');
  const demoMarks = [
    [0,'Data Analytics',91],[0,'Database Systems',87],[0,'Python Programming',94],
    [1,'Data Analytics',76],[1,'Database Systems',82],[1,'Python Programming',79],
    [2,'Data Analytics',88],[2,'Statistics',92],[2,'Web Development',85],
    [3,'Data Analytics',54],[3,'Database Systems',61],[3,'Statistics',49],
    [4,'Statistics',72],[4,'Web Development',68],[5,'Python Programming',63],
    [5,'Database Systems',58],[6,'Web Development',95],[6,'Python Programming',89],
    [7,'Data Analytics',43],[7,'Statistics',51]
  ];
  const marksTx = db.transaction(rows => rows.forEach(([i,s,m]) => addMark.run(ids[i],s,m,100,'2026-11-20')));
  marksTx(demoMarks);
  const addAttendance = db.prepare('INSERT INTO attendance(studentId,date,status) VALUES(?,?,?)');
  const dates = ['2026-11-24','2026-11-25','2026-11-26','2026-12-01','2026-12-02'];
  const attTx = db.transaction(() => ids.forEach((id,i) => dates.forEach((date,d) => {
    const status = (i+d)%9===0 ? 'Absent' : (i+d)%7===0 ? 'Late' : 'Present';
    addAttendance.run(id,date,status);
  })));
  attTx();
}

const today = () => new Date().toISOString().slice(0,10);
const validText = (v, max=120) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;
const fail = (res, message, code=400) => res.status(code).json({ error: message });

app.get('/api/health', (_req,res) => res.json({ ok:true, service:'AcademiaIQ API' }));
app.get('/api/dashboard', (_req,res) => {
  const students = db.prepare('SELECT * FROM students ORDER BY id DESC').all();
  const marks = db.prepare('SELECT * FROM marks ORDER BY date DESC,id DESC').all();
  const attendance = db.prepare('SELECT * FROM attendance ORDER BY date DESC,id DESC').all();
  res.json({ students, marks, attendance });
});

app.post('/api/students', (req,res) => {
  const b = req.body || {};
  if (!validText(b.name) || !validText(b.rollNumber,40) || !validText(b.email,160) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email) || !validText(b.department,80) ||
      !Number.isInteger(Number(b.semester)) || Number(b.semester)<1 || Number(b.semester)>8) {
    return fail(res,'Enter a name, unique roll number, valid email, department and semester (1–8).');
  }
  try {
    const info = db.prepare(`INSERT INTO students(name,rollNumber,email,department,semester,gender,joinedAt)
      VALUES(?,?,?,?,?,?,?)`).run(b.name.trim(),b.rollNumber.trim(),b.email.trim(),b.department.trim(),
      Number(b.semester),b.gender || 'Prefer not to say',today());
    res.status(201).json({ id: info.lastInsertRowid });
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) return fail(res,'That roll number already exists.',409);
    return fail(res,'Could not create student.');
  }
});

app.put('/api/students/:id', (req,res) => {
  const b = req.body || {};
  if (!validText(b.name) || !validText(b.rollNumber,40) || !validText(b.email,160) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email) || !validText(b.department,80) ||
      !Number.isInteger(Number(b.semester)) || Number(b.semester)<1 || Number(b.semester)>8) {
    return fail(res,'Please provide valid student details.');
  }
  try {
    const info = db.prepare(`UPDATE students SET name=?,rollNumber=?,email=?,department=?,semester=?,gender=?
      WHERE id=?`).run(b.name.trim(),b.rollNumber.trim(),b.email.trim(),b.department.trim(),
      Number(b.semester),b.gender || 'Prefer not to say',req.params.id);
    if (!info.changes) return fail(res,'Student not found.',404);
    res.json({ updated:true });
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) return fail(res,'That roll number already exists.',409);
    return fail(res,'Could not update student.');
  }
});

app.delete('/api/students/:id', (req,res) => {
  const info = db.prepare('DELETE FROM students WHERE id=?').run(req.params.id);
  if (!info.changes) return fail(res,'Student not found.',404);
  res.json({ deleted:true });
});

app.post('/api/marks', (req,res) => {
  const b = req.body || {};
  const marks = Number(b.marks), total = Number(b.total);
  if (!b.studentId || !validText(b.subject,80) || !validText(b.date,20) ||
      !Number.isFinite(marks) || !Number.isFinite(total) || marks<0 || total<=0 || marks>total) {
    return fail(res,'Marks must be valid numbers and cannot exceed total marks.');
  }
  if (!db.prepare('SELECT id FROM students WHERE id=?').get(b.studentId)) return fail(res,'Student not found.',404);
  db.prepare(`INSERT INTO marks(studentId,subject,marks,total,date) VALUES(?,?,?,?,?)
    ON CONFLICT(studentId,subject) DO UPDATE SET marks=excluded.marks,total=excluded.total,date=excluded.date`)
    .run(Number(b.studentId),b.subject.trim(),marks,total,b.date);
  res.json({ saved:true });
});

app.post('/api/attendance', (req,res) => {
  const b = req.body || {};
  if (!b.studentId || !validText(b.date,20) || !['Present','Absent','Late'].includes(b.status)) {
    return fail(res,'Provide a valid student, date and attendance status.');
  }
  if (!db.prepare('SELECT id FROM students WHERE id=?').get(b.studentId)) return fail(res,'Student not found.',404);
  db.prepare(`INSERT INTO attendance(studentId,date,status) VALUES(?,?,?)
    ON CONFLICT(studentId,date) DO UPDATE SET status=excluded.status`)
    .run(Number(b.studentId),b.date,b.status);
  res.json({ saved:true });
});

const dist = path.join(__dirname,'..','dist');
app.use(express.static(dist));
app.get('*', (req,res,next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(dist,'index.html'), err => { if (err) next(err); });
});
app.use((err,_req,res,_next) => {
  console.error(err);
  res.status(500).json({ error:'Unexpected server error.' });
});

const port = Number(process.env.PORT || 3000);
app.listen(port,'0.0.0.0',() => console.log(`AcademiaIQ listening on ${port}; database: ${dbPath}`));
