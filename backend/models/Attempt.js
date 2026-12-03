import mongoose from 'mongoose';
const attemptSchema = new mongoose.Schema({
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  answers: { type: mongoose.Schema.Types.Mixed, required: true },
  score: { type: Number, required: true },
  total: { type: Number, required: true },
}, { timestamps: true, minimize: false });

// One attempt per student per exam
attemptSchema.index({ examId: 1, studentId: 1 }, { unique: true });

export default mongoose.model('Attempt', attemptSchema);