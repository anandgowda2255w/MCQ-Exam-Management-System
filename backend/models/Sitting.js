import mongoose from 'mongoose';

// Records when a student opened an exam, so their time runs on the server
const sittingSchema = new mongoose.Schema({
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startedAt: { type: Date, required: true },
});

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

export default Sitting;
