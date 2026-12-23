// When an exam is open, how long one student has, and when results may be shown.
import Exam from "../models/Exam.js";
import Attempt from "../models/Attempt.js";

// Exams submit themselves when time runs out, so allow for a slow network
export const SUBMIT_GRACE_MS = 60 * 1000;

export const hasOpened = (exam, now = Date.now()) =>
  !exam.startTime || exam.startTime.getTime() <= now;

// The exam's closing time, or the end of this student's own time if that comes first
export const deadline = (exam, startedAt) => {
  const closes = exam.expiryTime.getTime();
  return exam.durationMinutes
    ? Math.min(closes, startedAt.getTime() + exam.durationMinutes * 60_000)
    : closes;
};

export const resultsAt = (exam) => new Date(exam.expiryTime.getTime() + SUBMIT_GRACE_MS);

// Results stay hidden while anyone can still submit. Otherwise a second account could
// submit first, read the answers and pass them on. Practice exams opt out.
export const resultsReleased = (exam, now = Date.now()) =>
  Boolean(exam.practice) || resultsAt(exam).getTime() < now;

// A submitted attempt without anything that reveals which answers were right
export const sealed = ({ _id, examId, studentId, createdAt }) => ({
  _id, examId, studentId, createdAt, sealed: true,
});

// Questions that another open exam still uses, so their answers can't be shown yet
export async function withheld(studentId, ids) {
  const submitted = await Attempt.distinct("examId", { studentId });
  const shared = await Exam.distinct("questionIds", {
    status: "approved",
    expiryTime: { $gte: new Date(Date.now() - SUBMIT_GRACE_MS) },
    questionIds: { $in: ids },
    // Submitting only unlocks practice exams: the others stay secret until they close
    $or: [{ practice: { $ne: true } }, { _id: { $nin: submitted } }],
  });
  return new Set(shared.map(String));
}
