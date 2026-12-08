import mongoose from 'mongoose';
const { Schema, model } = mongoose;

export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
}, { timestamps: true }));

export const Role = model('Role', new Schema({
  slug: { type: String, unique: true }, name: String, icon: String, about: String,
}));

export const Question = model('Question', new Schema({
  role: { type: String, required: true, index: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
  text: { type: String, required: true },
  answer: { type: String, required: true },
  keywords: { type: [String], required: true },
}));

// Each attempt keeps a copy of its questions, so editing the bank never rewrites history.
export const Attempt = model('Attempt', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  role: String,
  roleName: String,
  mode: { type: String, enum: ['practice', 'interview'] },
  items: [{
    text: String, difficulty: String, modelAnswer: String, keywords: [String],
    answer: String, score: Number, coverage: Number, detail: Number, clarity: Number,
    matched: [String], missed: [String], feedback: [String],
  }],
  score: { type: Number, default: 0 },
  finished: { type: Boolean, default: false },
}, { timestamps: true }));
