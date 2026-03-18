import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Result, Test } from '../types';
import { useAuth } from '../AuthContext';
import { ArrowLeft, Save } from 'lucide-react';
import { formatAnswer } from '../utils/grading';

export default function GradeTest() {
  const { resultId } = useParams<{ resultId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [result, setResult] = useState<Result | null>(null);
  const [test, setTest] = useState<Test | null>(null);
  const [loading, setLoading] = useState(true);
  const [writingScore, setWritingScore] = useState<number>(0);
  const [overallScore, setOverallScore] = useState<number>(0);
  const [saving, setSaving] = useState(false);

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

  const handleSaveGrade = async () => {
    if (!result || !test) return;
    setSaving(true);
    try {
      const resultRef = doc(db, 'results', result.id);
      
      const newScores = {
        ...result.scores,
        writing: Number(writingScore),
        overall: Number(overallScore)
      };

      await updateDoc(resultRef, {
        scores: newScores,
        status: 'graded'
      });
      
      navigate('/');
    } catch (error) {
      console.error("Error saving grade", error);
      alert("Failed to save grade");
    } finally {
      setSaving(false);
    }
  };

  const getAllQuestions = (section: any) => {
    return [
      ...(section.questions || []),
      ...(section.parts?.flatMap((p: any) => p.questions) || [])
    ];
  };

  if (loading) return <div className="p-8 text-center">Loading result...</div>;
  if (!result || !test) return <div className="p-8 text-center text-red-500">Result or Test not found.</div>;

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <nav className="bg-white shadow-sm mb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center">
              <button onClick={() => navigate('/')} className="text-gray-500 hover:text-gray-700 mr-4">
                <ArrowLeft className="h-6 w-6" />
              </button>
              <h1 className="text-xl font-bold text-gray-900">Grade Test: {result.studentName}</h1>
            </div>
            <button
              onClick={handleSaveGrade}
              disabled={saving}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="h-5 w-5 mr-2" />
              {saving ? 'Saving...' : 'Save Grades'}
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white shadow sm:rounded-lg overflow-hidden mb-8">
          <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
            <h3 className="text-lg leading-6 font-medium text-gray-900">Current Scores</h3>
          </div>
          <div className="px-4 py-5 sm:p-6 grid grid-cols-1 gap-6 sm:grid-cols-4">
            <div className="bg-gray-50 rounded-lg p-4 text-center border border-gray-200">
              <dt className="text-sm font-medium text-gray-500 truncate">Listening Score</dt>
              <dd className="mt-1 text-3xl font-semibold text-gray-900">{result.scores?.listening || 0} / {getAllQuestions(test.listening).length}</dd>
            </div>
            <div className="bg-gray-50 rounded-lg p-4 text-center border border-gray-200">
              <dt className="text-sm font-medium text-gray-500 truncate">Reading Score</dt>
              <dd className="mt-1 text-3xl font-semibold text-gray-900">{result.scores?.reading || 0} / {getAllQuestions(test.reading).length}</dd>
            </div>
            
            <div className="bg-indigo-50 rounded-lg p-4 text-center border border-indigo-200 shadow-sm">
              <dt className="text-sm font-bold text-indigo-700 truncate mb-2">Writing Band</dt>
              <input
                type="number"
                step="0.5"
                min="0"
                max="9"
                value={writingScore}
                onChange={(e) => setWritingScore(parseFloat(e.target.value))}
                className="w-full text-center text-2xl font-bold text-indigo-900 bg-white border border-indigo-300 rounded-md py-1 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
            <div className="bg-green-50 rounded-lg p-4 text-center border border-green-200 shadow-sm">
              <dt className="text-sm font-bold text-green-700 truncate mb-2">Overall Band</dt>
              <input
                type="number"
                step="0.5"
                min="0"
                max="9"
                value={overallScore}
                onChange={(e) => setOverallScore(parseFloat(e.target.value))}
                className="w-full text-center text-2xl font-bold text-green-900 bg-white border border-green-300 rounded-md py-1 focus:ring-green-500 focus:border-green-500"
              />
            </div>
          </div>
        </div>

        <div className="bg-white shadow sm:rounded-lg overflow-hidden">
          <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
            <h3 className="text-lg leading-6 font-medium text-gray-900">Writing Submissions</h3>
          </div>
          <div className="px-4 py-5 sm:p-6 space-y-8">
            {getAllQuestions(test.writing).map((q, idx) => {
              const studentAnswer = formatAnswer(result.answers[q.id]);
              return (
                <div key={q.id} className="text-sm">
                  <p className="font-medium text-gray-700 mb-2">{idx + 1}. {q.text}</p>
                  <div className="bg-gray-50 p-4 rounded-md border border-gray-200 whitespace-pre-wrap font-serif text-base leading-relaxed">
                    {studentAnswer}
                  </div>
                  <div className="mt-2 text-xs text-gray-500 text-right">
                    Word count: {studentAnswer === 'No answer' ? 0 : studentAnswer.trim().split(/\s+/).filter(w => w.length > 0).length}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
