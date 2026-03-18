import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { collection, query, where, getDocs, doc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { QuestionBankItem } from '../types';
import { PlusCircle, Trash2, FileText, Upload } from 'lucide-react';
import AIExtractorModal from './AIExtractorModal';

export default function QuestionBank() {
  const { type } = useParams<{ type: string }>();
  const [items, setItems] = useState<QuestionBankItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isExtractorOpen, setIsExtractorOpen] = useState(false);

  const fetchItems = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'questionBank'), where('sectionType', '==', type));
      const snap = await getDocs(q);
      setItems(snap.docs.map(d => ({ id: d.id, ...d.data() } as QuestionBankItem)));
    } catch (error) {
      console.error("Error fetching question bank items", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [type]);

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this item?')) return;
    try {
      await deleteDoc(doc(db, 'questionBank', id));
      setItems(items.filter(item => item.id !== id));
    } catch (error) {
      console.error("Error deleting item", error);
    }
  };

  const sectionName = type ? type.charAt(0).toUpperCase() + type.slice(1) : 'Library';

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">{sectionName} Library</h2>
        <div className="flex space-x-3">
          <button
            onClick={() => setIsExtractorOpen(true)}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700"
          >
            <Upload className="h-5 w-5 mr-2" />
            Extract via AI
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-8">Loading...</div>
      ) : (
        <div className="bg-white shadow overflow-hidden sm:rounded-md">
          <ul className="divide-y divide-gray-200">
            {items.length === 0 ? (
              <li className="px-6 py-8 text-center text-gray-500">
                <FileText className="mx-auto h-12 w-12 text-gray-300 mb-3" />
                <p>No items in this library yet.</p>
                <p className="text-sm mt-1">Click "Extract via AI" to add content from PDFs or images.</p>
              </li>
            ) : (
              items.map((item) => (
                <li key={item.id}>
                  <div className="px-4 py-4 sm:px-6 flex items-center justify-between">
                    <div className="flex items-center">
                      <FileText className="h-5 w-5 text-gray-400 mr-3" />
                      <div>
                        <p className="text-sm font-medium text-indigo-600 truncate">
                          {item.name ? `${item.name} - ${item.title}` : item.title}
                        </p>
                        {item.description && (
                          <p className="text-sm text-gray-600 mt-1 truncate max-w-md">{item.description}</p>
                        )}
                        <p className="text-xs text-gray-500 mt-1">
                          {item.questions?.length || 0} questions • Created {new Date(item.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                </li>
              ))
            )}
          </ul>
        </div>
      )}

      {isExtractorOpen && (
        <AIExtractorModal
          sectionType={type as any}
          onClose={() => setIsExtractorOpen(false)}
          onSuccess={() => {
            setIsExtractorOpen(false);
            fetchItems();
          }}
        />
      )}
    </div>
  );
}
