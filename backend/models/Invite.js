import mongoose from 'mongoose';
const inviteSchema = new mongoose.Schema({
  token: { type: String, unique: true, required: true },
  used: { type: Boolean, default: false },
}, { timestamps: true });

export default mongoose.model('Invite', inviteSchema);