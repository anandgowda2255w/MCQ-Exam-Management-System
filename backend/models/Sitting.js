import mongoose from 'mongoose';

// Records when a student opened an exam, so their time runs on the server, and keeps each
// answer as it is chosen, so no single browser tab decides what gets graded
const sittingSchema = new mongoose.Schema({
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startedAt: { type: Date, required: true },
  answers: { type: mongoose.Schema.Types.Mixed, default: {} },
  // Set in the same write that reads the answers for grading: nothing is saved after it
  closedAt: Date,
}, { minimize: false });

sittingSchema.index({ examId: 1, studentId: 1 }, { unique: true });

const Sitting = mongoose.model('Sitting', sittingSchema);

// Starting twice keeps the first start time
export async function begin(examId, studentId) {
  const start = () => Sitting.findOneAndUpdate(
    { examId, studentId },
    { $setOnInsert: { startedAt: new Date() } },
    { upsert: true, returnDocument: 'after' },
  );
  try {
    return await start();
  } catch (err) {
    if (err.code !== 11000) throw err;
    return start();
  }
}

// Save only the answers that changed. Null when the exam was already handed in
export const saveAnswers = (examId, studentId, answers) =>
  Sitting.findOneAndUpdate(
    { examId, studentId, closedAt: { $exists: false } },
    { $set: { examId, ...byQuestion(answers) } },
    { returnDocument: 'after' },
  );

// Add the last changes and return the final answers. Safe to repeat after a failure
export const handIn = (examId, studentId, answers) =>
  Sitting.findOneAndUpdate(
    { examId, studentId },
    { $set: { closedAt: new Date(), ...byQuestion(answers) } },
    { returnDocument: 'after' },
  );

const byQuestion = (answers) =>
  Object.fromEntries(Object.entries(answers).map(([id, option]) => [`answers.${id}`, option]));

export default Sitting;
