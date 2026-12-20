import mongoose from 'mongoose';
const examSchema = new mongoose.Schema({
  adaptive: {type:Boolean,default:false},
  title: { type: String, required: true },
  questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
  trainerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  expiryTime: { type: Date, required: true },
  status: { type: String, enum: ['pending', 'approved', 'expired'], default: 'pending' },
}, { timestamps: true });

export default mongoose.model('Exam', examSchema);