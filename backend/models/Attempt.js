import mongoose from 'mongoose';
const attemptSchema = new mongoose.Schema({
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  answers: { type: mongoose.Schema.Types.Mixed, required: true },
  score: { type: Number, required: true },
  total: { type: Number, required: true },
}, { timestamps: true });

export default mongoose.model('Attempt', attemptSchema);