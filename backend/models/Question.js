import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema({
  source: {type: Object},
  question: { type: String, required: true },
  options: { type: [String], required: true },
  correctIndex: { type: Number, required: true },
  subject: { type: String, required: true },
  topic: { type: String, required: true },
  severity: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
  trainerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

export default mongoose.model('Question', questionSchema);
