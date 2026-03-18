import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, query, getDocs, orderBy, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Test, Result } from '../types';
import { useAuth } from '../AuthContext';
import { PlusCircle, ClipboardList, LogOut, Lock, Unlock, BarChart2, Copy, Check } from 'lucide-react';

export default function AdminDashboard() {
  const { logout } = useAuth();
  const [tests, setTests] = useState<Test[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const testsQuery = query(collection(db, 'tests'), orderBy('createdAt', 'desc'));
        const testsSnap = await getDocs(testsQuery);
        setTests(testsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Test)));
      } catch (error) {
        console.error("Error fetching admin data", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleToggleLock = async (testId: string, currentLocked: boolean) => {
    try {
      await updateDoc(doc(db, 'tests', testId), { isLocked: !currentLocked });
      setTests(tests.map(t => t.id === testId ? { ...t, isLocked: !currentLocked } : t));
    } catch (error) {
      console.error("Error toggling lock", error);
    }
  };

  const handleCopyLink = (testId: string) => {
    const link = `${window.location.origin}/test/${testId}`;
    navigator.clipboard.writeText(link);
    setCopiedId(testId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (loading) return <div className="p-8 text-center">Loading dashboard...</div>;

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Generated Tests</h2>
        <Link
          to="/admin/create-test"
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700"
        >
          <PlusCircle className="h-5 w-5 mr-2" />
          Create New Test
        </Link>
      </div>

      <div className="bg-white shadow overflow-hidden sm:rounded-md mb-8">
        <ul className="divide-y divide-gray-200">
          {tests.length === 0 ? (
            <li className="px-6 py-4 text-gray-500">No tests created yet.</li>
          ) : (
            tests.map((test) => (
              <li key={test.id}>
                <div className="px-4 py-4 sm:px-6 flex items-center justify-between">
                  <div className="flex items-center">
                    <div className="mr-4">
                      {test.isLocked ? (
                        <Lock className="h-5 w-5 text-red-500" />
                      ) : (
                        <Unlock className="h-5 w-5 text-green-500" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-indigo-600 truncate">{test.title}</p>
                      <p className="text-sm text-gray-500 mt-1">Created: {new Date(test.createdAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleToggleLock(test.id, !!test.isLocked)}
                      className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                      title={test.isLocked ? "Unlock Test" : "Lock Test"}
                    >
                      {test.isLocked ? <Lock className="h-5 w-5" /> : <Unlock className="h-5 w-5" />}
                    </button>
                    <Link
                      to={`/admin/statistics/${test.id}`}
                      className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                      title="Statistics"
                    >
                      <BarChart2 className="h-5 w-5" />
                    </Link>
                    <button
                      onClick={() => handleCopyLink(test.id)}
                      className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                      title="Copy Link"
                    >
                      {copiedId === test.id ? <Check className="h-5 w-5 text-green-500" /> : <Copy className="h-5 w-5" />}
                    </button>
                  </div>
                </div>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
