import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { collection, query, getDocs, where, orderBy, doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Result, Test } from '../types';
import { ArrowLeft, Clock, CheckCircle } from 'lucide-react';

export default function TestStatistics() {
  const { testId } = useParams<{ testId: string }>();
  const [test, setTest] = useState<Test | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStatistics = async () => {
      if (!testId) return;
      try {
        const testRef = doc(db, 'tests', testId);
        const testSnap = await getDoc(testRef);
        if (testSnap.exists()) {
          setTest({ id: testSnap.id, ...testSnap.data() } as Test);
        }

        const resultsQuery = query(
          collection(db, 'results'),
          where('testId', '==', testId),
          orderBy('submittedAt', 'desc')
        );
        const resultsSnap = await getDocs(resultsQuery);
        setResults(resultsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Result)));
      } catch (error) {
        console.error("Error fetching statistics", error);
      } finally {
        setLoading(false);
      }
    };
    fetchStatistics();
  }, [testId]);

  if (loading) return <div className="p-8 text-center">Loading statistics...</div>;
  if (!test) return <div className="p-8 text-center text-red-500">Test not found.</div>;

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-white shadow-sm mb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16">
            <Link to="/" className="text-gray-500 hover:text-gray-700 mr-4">
              <ArrowLeft className="h-6 w-6" />
            </Link>
            <h1 className="text-xl font-bold text-gray-900">Statistics: {test.title}</h1>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white shadow overflow-hidden sm:rounded-md">
          <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
            <h3 className="text-lg leading-6 font-medium text-gray-900">Student Results</h3>
            <p className="mt-1 text-sm text-gray-500">
              Total submissions: {results.length}
            </p>
          </div>
          <ul className="divide-y divide-gray-200">
            {results.length === 0 ? (
              <li className="px-6 py-4 text-gray-500">No results submitted yet.</li>
            ) : (
              results.map((result) => (
                <li key={result.id}>
                  <div className="px-4 py-4 sm:px-6 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{result.studentName}</p>
                      <p className="text-xs text-gray-400 mt-1">Submitted: {new Date(result.submittedAt).toLocaleString()}</p>
                    </div>
                    <div className="flex items-center space-x-4">
                      {result.status === 'pending_writing_grade' ? (
                        <Link
                          to={`/admin/grade/${result.id}`}
                          className="inline-flex items-center px-3 py-1 border border-transparent text-xs font-medium rounded shadow-sm text-white bg-amber-600 hover:bg-amber-700"
                        >
                          <Clock className="h-4 w-4 mr-1" /> Grade Writing
                        </Link>
                      ) : (
                        <div className="text-right">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            <CheckCircle className="h-4 w-4 mr-1" /> Graded
                          </span>
                          <p className="text-sm font-bold mt-1">Overall: {result.scores?.overall}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))
            )}
          </ul>
        </div>
      </main>
    </div>
  );
}
