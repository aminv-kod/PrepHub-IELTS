export interface User {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'student';
  createdAt: string;
}

export interface Question {
  id: string;
  type: 'multiple_choice' | 'fill_blank' | 'essay' | 'true_false_not_given' | 'yes_no_not_given' | 'matching' | 'multiple_selection' | 'short_answer';
  text: string;
  options?: string[];
  correctAnswer?: string | string[];
}

export interface SectionPart {
  id: string;
  title?: string;
  text?: string;
  instructions?: string;
  audioUrl?: string;
  questions: Question[];
}

export interface Section {
  title: string;
  audioUrl?: string;
  text?: string;
  instructions?: string;
  questions: Question[];
  parts?: SectionPart[];
}

export interface Test {
  id: string;
  title: string;
  description?: string;
  createdAt: string;
  createdBy: string;
  listening: Section;
  reading: Section;
  writing: Section;
  isLocked?: boolean;
}

export interface QuestionBankItem {
  id: string;
  name?: string;
  title: string;
  description?: string;
  sectionType: 'listening' | 'reading' | 'writing';
  passage?: string;
  instructions?: string;
  audioUrl?: string;
  questions: Question[];
  createdAt: string;
  createdBy: string;
}

export interface Result {
  id: string;
  testId: string;
  studentId: string;
  studentName: string;
  submittedAt: string;
  answers: Record<string, string | string[]>;
  scores?: {
    listening: number;
    reading: number;
    writing: number;
    overall: number;
  };
  status: 'pending_writing_grade' | 'graded';
}
