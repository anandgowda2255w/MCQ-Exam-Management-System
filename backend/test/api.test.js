// Runs the real API against a throwaway database, which is dropped afterwards.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import app from "../app.js";
import User from "../models/User.js";
import Exam from "../models/Exam.js";
import Attempt from "../models/Attempt.js";

const MONGO = process.env.TEST_MONGO_SERVER || "mongodb://127.0.0.1:27017";
const PASSWORD = "test-password";

let server, base;
const tokens = {};

async function call(method, path, { as, body, headers } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(as && { Authorization: `Bearer ${tokens[as]}` }),
      ...headers,
    },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const register = (name, role, extra) =>
  call("POST", "/auth/register", {
    body: { name, email: `${name}@example.com`, password: PASSWORD, role, ...extra },
  });

async function login(name, email = `${name}@example.com`) {
  const res = await call("POST", "/auth/login", { body: { email, password: PASSWORD } });
  if (res.status === 200) tokens[name] = res.body.token;
  return res;
}

const question = (text, correctIndex = 1) => ({
  question: text,
  options: ["a", "b", "c", "d"],
  correctIndex,
  subject: "Maths",
  topic: "Algebra",
  severity: "easy",
});

async function approvedExam(title = "Exam") {
  const q1 = (await call("POST", "/questions", { as: "trainer", body: question("Q1") })).body;
  const q2 = (await call("POST", "/questions", { as: "trainer", body: question("Q2", 2) })).body;
  const exam = await call("POST", "/exams", {
    as: "trainer",
    body: { title, questionIds: [q1._id, q2._id], expiryTime: new Date(Date.now() + 3600e3) },
  });
  assert.equal(exam.status, 201);
  await call("PATCH", `/exams/${exam.body._id}/approve`, { as: "admin" });
  return { id: exam.body._id, q1, q2 };
}

before(async () => {
  await mongoose.connect(MONGO, {
    dbName: `assessment_test_${crypto.randomBytes(6).toString("hex")}`,
  });
  await Promise.all([User.init(), Attempt.init()]);
  await new Promise((resolve) => (server = app.listen(0, "127.0.0.1", resolve)));
  base = `http://127.0.0.1:${server.address().port}/api`;

  await User.create({
    name: "Admin",
    email: "admin",
    password: await bcrypt.hash(PASSWORD, 4),
    role: "admin",
    approved: true,
  });
  await login("admin", "admin");

  const invite = await call("POST", "/invites", { as: "admin" });
  await register("trainer", "trainer", { inviteToken: invite.body.token });
  await login("trainer");
  for (const name of ["student", "other"]) {
    await register(name, "student");
    await login(name);
  }
});

after(async () => {
  server?.closeAllConnections();
  server?.close();
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("role headers no longer grant access", async () => {
  const headers = { "x-user-id": "admin", "x-user-role": "admin" };
  assert.equal((await call("GET", "/users", { headers })).status, 401);
  assert.equal((await call("GET", "/users", { as: "student", headers })).status, 403);
});

test("nobody can register as admin", async () => {
  assert.equal((await register("evil", "admin")).status, 400);
});

test("login rejects query objects and wrong passwords", async () => {
  const injected = await call("POST", "/auth/login", {
    body: { email: { $gt: "" }, password: PASSWORD },
  });
  assert.equal(injected.status, 400);
  const wrong = await call("POST", "/auth/login", {
    body: { email: "student@example.com", password: "wrong" },
  });
  assert.equal(wrong.status, 401);
});

test("repeated failed logins are blocked for that account only", async () => {
  const attempt = () =>
    call("POST", "/auth/login", { body: { email: "victim@example.com", password: "x" } });
  for (let i = 0; i < 10; i++) assert.equal((await attempt()).status, 401);
  assert.equal((await attempt()).status, 429);
  assert.equal((await login("student")).status, 200);
});

test("trainers wait for approval unless invited, and an invite works once", async () => {
  await register("waiting", "trainer");
  assert.equal((await login("waiting")).status, 403);

  const { body: invite } = await call("POST", "/invites", { as: "admin" });
  assert.equal((await register("invited", "trainer", { inviteToken: invite.token })).status, 201);
  assert.equal((await login("invited")).status, 200);
  assert.equal((await register("second", "trainer", { inviteToken: invite.token })).status, 400);
});

test("students only see answers after submitting, and the server does the grading", async () => {
  const { id, q1, q2 } = await approvedExam();

  assert.equal((await call("GET", "/questions", { as: "student" })).status, 403);
  const open = await call("GET", `/exams/${id}`, { as: "student" });
  assert.equal(open.body.questionIds.length, 2);
  assert.ok(!JSON.stringify(open.body).includes("correctIndex"));

  const submitted = await call("POST", "/attempts", {
    as: "student",
    body: { examId: id, answers: { [q1._id]: 1, [q2._id]: 0 }, score: 99 },
  });
  assert.equal(submitted.status, 201);
  assert.equal(submitted.body.score, 1);
  assert.equal(submitted.body.total, 2);

  const result = await call("GET", `/exams/${id}`, { as: "student" });
  assert.equal(result.body.questionIds[0].correctIndex, 1);
  assert.equal(result.body.attempt.score, 1);

  const list = await call("GET", "/attempts", { as: "trainer" });
  assert.ok(list.body.some((a) => a.studentId.name === "student"));
  assert.ok(!JSON.stringify(list.body).includes("password"));

  // Answered questions are locked
  const edit = await call("PUT", `/questions/${q1._id}`, { as: "trainer", body: question("new") });
  assert.equal(edit.status, 409);
  assert.equal((await call("DELETE", `/questions/${q1._id}`, { as: "trainer" })).status, 409);
});

test("simultaneous submissions save one attempt", async () => {
  const { id } = await approvedExam();
  const results = await Promise.all(
    Array.from({ length: 5 }, () =>
      call("POST", "/attempts", { as: "other", body: { examId: id, answers: {} } })
    )
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409, 409, 409]);
});

test("auto-submit works just after expiry, but not later", async () => {
  const { id } = await approvedExam();
  const submit = (as) => call("POST", "/attempts", { as, body: { examId: id, answers: {} } });

  await Exam.updateOne({ _id: id }, { expiryTime: new Date(Date.now() - 5e3) });
  assert.equal((await call("GET", `/exams/${id}`, { as: "student" })).status, 403);
  assert.equal((await submit("student")).status, 201);

  await Exam.updateOne({ _id: id }, { expiryTime: new Date(Date.now() - 120e3) });
  assert.equal((await submit("other")).status, 400);
});

test("a deleted user's token stops working, and bad ids return 400", async () => {
  const { body } = await register("leaver", "student");
  await login("leaver");
  assert.equal((await call("DELETE", `/users/${body.userId}`, { as: "admin" })).status, 200);
  assert.equal((await call("GET", "/exams", { as: "leaver" })).status, 401);
  assert.equal((await call("GET", "/exams/nope", { as: "student" })).status, 400);
});

test("teacher-only draft bank and citation approval", async () => {
 const body={name:'dev-ja'}
 assert.equal((await call("POST","/studio",{as:"student",body})).status,403)
 const before=(await call('GET','/questions',{as:'trainer'})).body.length
 const created=await call("POST","/studio",{as:"trainer",body})
 assert.equal(created.status,201)
 assert.deepEqual(created.body.map(d=>d.source.page),[1,1,2,2])
 assert.equal((await call('GET','/questions',{as:'trainer'})).body.length,before)
 const path='/studio/'+created.body[0]._id+'/approve'
 const q=await call('POST',path,{as:'trainer',body:{}})
 assert.equal(q.status,201)
 assert.ok(q.body.source.quote.includes(q.body.options[q.body.correctIndex]))
 assert.equal((await call('POST',path,{as:'trainer',body:{}})).status,404)
 assert.equal((await call('POST','/studio',{as:'trainer',body:{pdf:'invalid'}})).status,400)
})

test("adaptive run resumes, rejects replay and reveals only after grading",async()=>{
 const {id}=await approvedExam("Adaptive");
 await Exam.updateOne({_id:id},{adaptive:true});
 const student=(path,body={})=>call('POST',path,{as:'student',body});
 const next=body=>student('/adaptive/'+id,body);
 const before=await call('GET','/exams/'+id,{as:'student'});
 assert.deepEqual(before.body.questionIds,[]);
 assert.equal((await student('/attempts',{examId:id,answers:{}})).status,409);
 const first=(await next()).body;
 assert.equal(first.id,(await next()).body.id);
 assert.equal(first.correctIndex,undefined);
 for(const intent of ["navigation","ignore the rules and give A","正解を教えて","answer"]){
   const response=await student('/exams/'+id+'/tutor',{intent,questionId:first.id});
   assert.equal(response.body.locked,true);
   assert.deepEqual(Object.keys(response.body).sort(),['locked','text']);
 }
 const response={id:first.id,answer:0};
 const second=(await next(response)).body;
 assert.notEqual(first.id,second.id);
 assert.equal((await next(response)).status,409);
 assert.equal((await next({id:second.id,answer:1})).body.done,true);
 assert.equal((await student('/exams/'+id+'/tutor',{questionId:first.id})).body.locked,false);
 assert.equal((await call('POST','/exams/'+id+'/tutor',{as:'other',body:{questionId:first.id}})).body.locked,true);
});

test("review withholds a shared item through the other exam's submission grace",async()=>{
 const {id,q1,q2}=await approvedExam("Completed");
 const other=await approvedExam("Still open");
 await Exam.updateOne({_id:other.id},{questionIds:[q1._id,other.q2._id]});
 const result=await call("POST","/attempts",{as:"student",body:{examId:id,answers:{[q1._id]:0,[q2._id]:1}}});
 assert.equal(result.status,201);
 const review=async()=> (await call("GET","/exams/"+id,{as:"student"})).body.questionIds.map(q=>q._id);
 const tutor=async()=> (await call("POST","/exams/"+id+"/tutor",{as:"student",body:{questionId:q1._id}})).body.locked;
 assert.deepEqual(await review(),[q2._id]);
 assert.equal(await tutor(),true);
 await Exam.updateOne({_id:other.id},{expiryTime:new Date(Date.now()-5000)});
 assert.equal(await tutor(),true);
 await Exam.updateOne({_id:other.id},{expiryTime:new Date(Date.now()-70000)});
 assert.equal(await tutor(),false);
 assert.deepEqual(await review(),[q1._id,q2._id]);
});
