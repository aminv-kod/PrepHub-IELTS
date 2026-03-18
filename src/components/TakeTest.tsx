import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, addDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthContext';
import { Test, Result, Question, Section } from '../types';
import { CheckCircle, ArrowRight, ArrowLeft, Lock } from 'lucide-react';
import { isAnswerCorrect } from '../utils/grading';

export default function TakeTest() {
  const { testId } = useParams<{ testId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [test, setTest] = useState<Test | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentSection, setCurrentSection] = useState<'listening' | 'reading' | 'writing'>('listening');
  const [currentPartIndex, setCurrentPartIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [submitting, setSubmitting] = useState(false);
  
  const [studentName, setStudentName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    const fetchTest = async () => {
      if (!testId) return;
      try {
        const testRef = doc(db, 'tests', testId);
        const testSnap = await getDoc(testRef);
        if (testSnap.exists()) {
          setTest({ id: testSnap.id, ...testSnap.data() } as Test);
        } else {
          alert("Test not found");
          navigate('/');
        }
      } catch (error) {
        console.error("Error fetching test", error);
      } finally {
        setLoading(false);
      }
    };
    fetchTest();
  }, [testId, navigate]);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim()) return;
    setStudentId(Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15));
    setHasStarted(true);
  };

  const handleAnswerChange = (qId: string, value: string) => {
    setAnswers(prev => ({ ...prev, [qId]: value }));
  };

  const handleCheckboxChange = (qId: string, value: string, checked: boolean) => {
    setAnswers(prev => {
      const current = Array.isArray(prev[qId]) ? (prev[qId] as string[]) : [];
      if (checked) {
        return { ...prev, [qId]: [...current, value] };
      } else {
        return { ...prev, [qId]: current.filter(v => v !== value) };
      }
    });
  };

  const getAllQuestions = (section: Section) => {
    return [
      ...(section.questions || []),
      ...(section.parts?.flatMap(p => p.questions) || [])
    ];
  };

  const handleSubmit = async () => {
    if (!test || !studentName) return;
    setSubmitting(true);
    
    try {
      // Auto-grade listening and reading
      let listeningScore = 0;
      let readingScore = 0;

      getAllQuestions(test.listening).forEach(q => {
        if (isAnswerCorrect(q, answers[q.id])) {
          listeningScore++;
        }
      });

      getAllQuestions(test.reading).forEach(q => {
        if (isAnswerCorrect(q, answers[q.id])) {
          readingScore++;
        }
      });

      const resultRef = doc(collection(db, 'results'));
      const newResult: Result = {
        id: resultRef.id,
        testId: test.id,
        studentId: user?.uid || studentId,
        studentName: studentName.trim(),
        submittedAt: new Date().toISOString(),
        answers,
        scores: {
          listening: listeningScore,
          reading: readingScore,
          writing: 0, // Pending admin grade
          overall: 0
        },
        status: 'pending_writing_grade'
      };

      await setDoc(resultRef, newResult);
      navigate(`/result/${resultRef.id}`);
    } catch (error) {
      console.error("Error submitting test", error);
      alert("Failed to submit test");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-8 text-center">Loading test...</div>;
  if (!test) return null;

  if (test.isLocked) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
            <Lock className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Test Locked</h2>
            <p className="text-gray-500">This test is currently locked by the administrator and cannot be accessed.</p>
          </div>
        </div>
      </div>
    );
  }

  if (!hasStarted) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10 text-center">
            <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-indigo-900 mb-6">
              <svg className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </div>
            
            <h2 className="text-2xl font-bold text-gray-900 mb-2">{test.title}</h2>
            <p className="text-gray-500 mb-8">Please enter your name to begin.</p>
            
            <form onSubmit={handleStart} className="space-y-6">
              <div>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="appearance-none block w-full px-3 py-3 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-slate-50"
                  placeholder="Your Name"
                />
              </div>
              
              <button
                type="submit"
                disabled={!studentName.trim()}
                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-slate-500 hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500 disabled:opacity-50"
              >
                Start Test
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const sectionData = test[currentSection];

  const renderQuestion = (q: Question, idx: number) => (
    <div key={q.id} className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
      <p className="text-lg font-medium text-gray-900 mb-4">{idx + 1}. {q.text}</p>
      
      {q.type === 'multiple_choice' && (
        <div className="space-y-3">
          {q.options?.map((opt, optIdx) => (
            <label key={optIdx} className="flex items-center space-x-3 p-3 rounded-md border border-gray-200 hover:bg-gray-50 cursor-pointer">
              <input
                type="radio"
                name={`question-${q.id}`}
                value={opt}
                checked={answers[q.id] === opt}
                onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
              />
              <span className="text-gray-700">{opt}</span>
            </label>
          ))}
        </div>
      )}

      {q.type === 'multiple_selection' && (
        <div className="space-y-3">
          <p className="text-sm text-gray-500 mb-2">Select all that apply:</p>
          {q.options?.map((opt, optIdx) => (
            <label key={optIdx} className="flex items-center space-x-3 p-3 rounded-md border border-gray-200 hover:bg-gray-50 cursor-pointer">
              <input
                type="checkbox"
                value={opt}
                checked={Array.isArray(answers[q.id]) && (answers[q.id] as string[]).includes(opt)}
                onChange={(e) => handleCheckboxChange(q.id, e.target.value, e.target.checked)}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
              />
              <span className="text-gray-700">{opt}</span>
            </label>
          ))}
        </div>
      )}

      {(q.type === 'true_false_not_given' || q.type === 'yes_no_not_given') && (
        <div className="space-y-3">
          {q.options?.map((opt, optIdx) => (
            <label key={optIdx} className="flex items-center space-x-3 p-3 rounded-md border border-gray-200 hover:bg-gray-50 cursor-pointer">
              <input
                type="radio"
                name={`question-${q.id}`}
                value={opt}
                checked={answers[q.id] === opt}
                onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
              />
              <span className="text-gray-700">{opt}</span>
            </label>
          ))}
        </div>
      )}

      {q.type === 'matching' && (
        <div className="mt-2">
          <select
            value={(answers[q.id] as string) || ''}
            onChange={(e) => handleAnswerChange(q.id, e.target.value)}
            className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
          >
            <option value="" disabled>Select an option...</option>
            {q.options?.map((opt, optIdx) => (
              <option key={optIdx} value={opt}>{opt}</option>
            ))}
          </select>
        </div>
      )}

      {(q.type === 'fill_blank' || q.type === 'short_answer') && (
        <input
          type="text"
          value={(answers[q.id] as string) || ''}
          onChange={(e) => handleAnswerChange(q.id, e.target.value)}
          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
          placeholder="Type your answer here..."
        />
      )}

      {q.type === 'essay' && (
        <textarea
          rows={10}
          value={(answers[q.id] as string) || ''}
          onChange={(e) => handleAnswerChange(q.id, e.target.value)}
          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
          placeholder="Write your essay here..."
        />
      )}
    </div>
  );

  const currentPartData = currentPartIndex === 0 
    ? { text: sectionData.text, instructions: sectionData.instructions, audioUrl: sectionData.audioUrl, questions: sectionData.questions }
    : { 
        text: sectionData.parts?.[currentPartIndex - 1]?.text, 
        instructions: sectionData.parts?.[currentPartIndex - 1]?.instructions,
        audioUrl: sectionData.parts?.[currentPartIndex - 1]?.audioUrl, 
        questions: sectionData.parts?.[currentPartIndex - 1]?.questions || [] 
      };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <nav className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <h1 className="text-xl font-bold text-gray-900 truncate">{test.title}</h1>
            <div className="flex space-x-4">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${currentSection === 'listening' ? 'bg-indigo-100 text-indigo-800' : 'text-gray-500'}`}>Listening</span>
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${currentSection === 'reading' ? 'bg-indigo-100 text-indigo-800' : 'text-gray-500'}`}>Reading</span>
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${currentSection === 'writing' ? 'bg-indigo-100 text-indigo-800' : 'text-gray-500'}`}>Writing</span>
            </div>
          </div>
        </div>
      </nav>

      <main className={`flex-1 mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 ${currentSection === 'reading' ? 'max-w-[100rem]' : 'max-w-5xl'}`}>
        <div className="bg-white shadow sm:rounded-lg overflow-hidden flex flex-col h-full">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900 capitalize">{currentSection} Section</h2>
            {sectionData.parts && sectionData.parts.length > 0 && (
              <div className="mt-4 flex space-x-2 overflow-x-auto pb-2">
                <button
                  onClick={() => setCurrentPartIndex(0)}
                  className={`px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap ${currentPartIndex === 0 ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                >
                  Passage 1
                </button>
                {sectionData.parts.map((part, idx) => (
                  <button
                    key={part.id}
                    onClick={() => setCurrentPartIndex(idx + 1)}
                    className={`px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap ${currentPartIndex === idx + 1 ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                  >
                    {part.title || `Passage ${idx + 2}`}
                  </button>
                ))}
              </div>
            )}
          </div>

          {currentSection === 'reading' ? (
            <div className="flex flex-col lg:flex-row h-[calc(100vh-16rem)] min-h-[500px]">
              <div className="w-full lg:w-1/2 p-6 overflow-y-auto border-r border-gray-200 bg-white">
                {currentPartData.text && (
                  <div className="prose max-w-none">
                    {currentPartData.text.split('\n').map((paragraph, i) => (
                      <p key={i} className="mb-4 text-gray-800 leading-relaxed">{paragraph}</p>
                    ))}
                  </div>
                )}
              </div>
              <div className="w-full lg:w-1/2 p-6 overflow-y-auto bg-gray-50 space-y-8">
                {currentPartData.instructions && (
                  <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mb-6">
                    <p className="text-sm text-blue-700 font-medium whitespace-pre-wrap">{currentPartData.instructions}</p>
                  </div>
                )}
                {currentPartData.questions.map((q, idx) => renderQuestion(q, idx))}
              </div>
            </div>
          ) : (
            <>
              {(currentSection === 'listening' && currentPartData.audioUrl) || (currentSection === 'writing' && currentPartData.text) ? (
                <div className="p-6 border-b border-gray-200">
                  {currentSection === 'listening' && currentPartData.audioUrl && (
                    <div className="mt-4">
                      <audio controls className="w-full" key={currentPartData.audioUrl}>
                        <source src={currentPartData.audioUrl} type="audio/mpeg" />
                        Your browser does not support the audio element.
                      </audio>
                    </div>
                  )}

                  {currentSection === 'writing' && currentPartData.text && (
                    <div className="mt-4 p-4 bg-slate-50 rounded-md border border-gray-200 prose max-w-none">
                      {currentPartData.text.split('\n').map((paragraph, i) => (
                        <p key={i} className="mb-2">{paragraph}</p>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              <div className="p-6 space-y-8 bg-gray-50">
                {currentPartData.instructions && (
                  <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mb-6">
                    <p className="text-sm text-blue-700 font-medium whitespace-pre-wrap">{currentPartData.instructions}</p>
                  </div>
                )}
                {currentPartData.questions.map((q, idx) => renderQuestion(q, idx))}
              </div>
            </>
          )}

          <div className="p-6 border-t border-gray-200 flex justify-between bg-white">
            <button
              onClick={() => {
                setCurrentSection(currentSection === 'writing' ? 'reading' : 'listening');
                setCurrentPartIndex(0);
              }}
              disabled={currentSection === 'listening'}
              className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              <ArrowLeft className="h-5 w-5 mr-2" /> Previous Section
            </button>

            {currentSection !== 'writing' ? (
              <button
                onClick={() => {
                  setCurrentSection(currentSection === 'listening' ? 'reading' : 'writing');
                  setCurrentPartIndex(0);
                }}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700"
              >
                Next Section <ArrowRight className="h-5 w-5 ml-2" />
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 disabled:opacity-50"
              >
                <CheckCircle className="h-5 w-5 mr-2" />
                {submitting ? 'Submitting...' : 'Submit Test'}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
