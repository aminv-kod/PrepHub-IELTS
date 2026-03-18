import { Question } from '../types';

export const isAnswerCorrect = (q: Question, answer: string | string[] | undefined): boolean => {
  if (answer === undefined || answer === null || answer === '') return false;
  
  if (q.type === 'multiple_selection') {
    const selected = Array.isArray(answer) ? answer : [];
    const correct = Array.isArray(q.correctAnswer) ? q.correctAnswer : [];
    if (selected.length !== correct.length) return false;
    const sortedSelected = [...selected].sort();
    const sortedCorrect = [...correct].sort();
    return sortedSelected.every((val, index) => val === sortedCorrect[index]);
  }
  
  if (q.type === 'fill_blank' || q.type === 'short_answer') {
    const correctAnswers = Array.isArray(q.correctAnswer) 
      ? q.correctAnswer.map(a => a.toLowerCase().trim())
      : (q.correctAnswer || '').split(',').map(a => a.toLowerCase().trim());
    const studentAnswer = (answer as string).toLowerCase().trim();
    return correctAnswers.includes(studentAnswer);
  }
  
  return (answer as string).toLowerCase().trim() === (q.correctAnswer as string || '').toLowerCase().trim();
};

export const formatAnswer = (answer: string | string[] | undefined): string => {
  if (answer === undefined || answer === null || answer === '') return 'No answer';
  if (Array.isArray(answer)) return answer.join(', ');
  return answer;
};
