import mongoose from 'mongoose';
const examSchema = new mongoose.Schema({
  adaptive: {type:Boolean,default:false},
  title: { type: String, required: true },
  questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
  trainerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startTime: { type: Date },
  expiryTime: { type: Date, required: true },
  // Minutes each student has once they start. Empty: until the exam closes
  durationMinutes: { type: Number },
  // Practice exams show the answers right after submitting
  practice: { type: Boolean, default: false },
  status: { type: String, enum: ['pending', 'approved', 'expired'], default: 'pending' },
}, { timestamps: true });

export default mongoose.model('Exam', examSchema);