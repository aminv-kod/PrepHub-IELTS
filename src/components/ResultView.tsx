import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Result, Test } from '../types';
import { useAuth } from '../AuthContext';
import { ArrowLeft, CheckCircle, Clock } from 'lucide-react';
import { isAnswerCorrect, formatAnswer } from '../utils/grading';

export default function ResultView() {
  const { resultId } = useParams<{ resultId: string }>();
  const { user } = useAuth();
  
  const [result, setResult] = useState<Result | null>(null);
  const [test, setTest] = useState<Test | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchResultAndTest = async () => {
      if (!resultId) return;
      try {
        const resultRef = doc(db, 'results', resultId);
        const resultSnap = await getDoc(resultRef);
        
        if (resultSnap.exists()) {
          const resData = { id: resultSnap.id, ...resultSnap.data() } as Result;
          setResult(resData);

          const testRef = doc(db, 'tests', resData.testId);
          const testSnap = await getDoc(testRef);
          if (testSnap.exists()) {
            setTest({ id: testSnap.id, ...testSnap.data() } as Test);
          }
        }
      } catch (error) {
        console.error("Error fetching result", error);
      } finally {
        setLoading(false);
      }
    };
    fetchResultAndTest();
  }, [resultId]);

  if (loading) return <div className="p-8 text-center">Loading result...</div>;
  if (!result || !test) return <div className="p-8 text-center text-red-500">Result or Test not found.</div>;

  const getAllQuestions = (section: any) => {
    return [
      ...(section.questions || []),
      ...(section.parts?.flatMap((p: any) => p.questions) || [])
    ];
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <nav className="bg-white shadow-sm mb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center">
              <Link to="/" className="text-gray-500 hover:text-gray-700 mr-4">
                <ArrowLeft className="h-6 w-6" />
              </Link>
              <h1 className="text-xl font-bold text-gray-900">Test Result</h1>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white shadow sm:rounded-lg overflow-hidden mb-8">
          <div className="px-4 py-5 sm:px-6 flex justify-between items-center border-b border-gray-200">
            <div>
              <h3 className="text-lg leading-6 font-medium text-gray-900">{test.title}</h3>
              <p className="mt-1 max-w-2xl text-sm text-gray-500">
                Submitted on {new Date(result.submittedAt).toLocaleString()} by {result.studentName}
              </p>
            </div>
            <div>
              {result.status === 'graded' ? (
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                  <CheckCircle className="h-5 w-5 mr-1" /> Graded
                </span>
              ) : (
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-yellow-100 text-yellow-800">
                  <Clock className="h-5 w-5 mr-1" /> Pending Writing Grade
                </span>
              )}
            </div>
          </div>
          
          <div className="px-4 py-5 sm:p-6 grid grid-cols-1 gap-6 sm:grid-cols-4">
            <div className="bg-indigo-50 rounded-lg p-4 text-center border border-indigo-100">
              <dt className="text-sm font-medium text-indigo-500 truncate">Listening Score</dt>
              <dd className="mt-1 text-3xl font-semibold text-indigo-900">{result.scores?.listening || 0} / {getAllQuestions(test.listening).length}</dd>
            </div>
            <div className="bg-indigo-50 rounded-lg p-4 text-center border border-indigo-100">
              <dt className="text-sm font-medium text-indigo-500 truncate">Reading Score</dt>
              <dd className="mt-1 text-3xl font-semibold text-indigo-900">{result.scores?.reading || 0} / {getAllQuestions(test.reading).length}</dd>
            </div>
            <div className="bg-indigo-50 rounded-lg p-4 text-center border border-indigo-100">
              <dt className="text-sm font-medium text-indigo-500 truncate">Writing Score</dt>
              <dd className="mt-1 text-3xl font-semibold text-indigo-900">
                {result.status === 'graded' ? `${result.scores?.writing || 0} / ${getAllQuestions(test.writing).length * 9}` : '-'}
              </dd>
            </div>
            <div className="bg-green-50 rounded-lg p-4 text-center border border-green-200 shadow-sm">
              <dt className="text-sm font-bold text-green-700 truncate">Overall Band</dt>
              <dd className="mt-1 text-4xl font-extrabold text-green-900">
                {result.status === 'graded' ? result.scores?.overall : '-'}
              </dd>
            </div>
          </div>
        </div>

        {/* Detailed Answers Section */}
        <div className="bg-white shadow sm:rounded-lg overflow-hidden">
          <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
            <h3 className="text-lg leading-6 font-medium text-gray-900">Detailed Answers</h3>
          </div>
          <div className="px-4 py-5 sm:p-6 space-y-8">
            
            {/* Listening Answers */}
            <div>
              <h4 className="text-md font-bold text-gray-800 mb-4 border-b pb-2">Listening Section</h4>
              <ul className="space-y-4">
                {getAllQuestions(test.listening).map((q, idx) => {
                  const studentAnswer = result.answers[q.id];
                  const isCorrect = isAnswerCorrect(q, studentAnswer);
                  return (
                    <li key={q.id} className="text-sm">
                      <p className="font-medium text-gray-700">{idx + 1}. {q.text}</p>
                      <div className="mt-1 flex items-center space-x-4">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${isCorrect ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                          Your Answer: {formatAnswer(studentAnswer)}
                        </span>
                        {!isCorrect && (
                          <span className="px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800">
                            Correct Answer: {formatAnswer(q.correctAnswer)}
                          </span>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* Reading Answers */}
            <div>
              <h4 className="text-md font-bold text-gray-800 mb-4 border-b pb-2 mt-8">Reading Section</h4>
              <ul className="space-y-4">
                {getAllQuestions(test.reading).map((q, idx) => {
                  const studentAnswer = result.answers[q.id];
                  const isCorrect = isAnswerCorrect(q, studentAnswer);
                  return (
                    <li key={q.id} className="text-sm">
                      <p className="font-medium text-gray-700">{idx + 1}. {q.text}</p>
                      <div className="mt-1 flex items-center space-x-4">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${isCorrect ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                          Your Answer: {formatAnswer(studentAnswer)}
                        </span>
                        {!isCorrect && (
                          <span className="px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800">
                            Correct Answer: {formatAnswer(q.correctAnswer)}
                          </span>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* Writing Answers */}
            <div>
              <h4 className="text-md font-bold text-gray-800 mb-4 border-b pb-2 mt-8">Writing Section</h4>
              <ul className="space-y-4">
                {getAllQuestions(test.writing).map((q, idx) => {
                  const studentAnswer = result.answers[q.id];
                  return (
                    <li key={q.id} className="text-sm">
                      <p className="font-medium text-gray-700 mb-2">{idx + 1}. {q.text}</p>
                      <div className="bg-gray-50 p-4 rounded-md border border-gray-200 whitespace-pre-wrap">
                        {formatAnswer(studentAnswer)}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}
