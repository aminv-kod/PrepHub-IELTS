import React, { useEffect, useState } from 'react';
import { X, Search, FileText } from 'lucide-react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { QuestionBankItem } from '../types';

interface Props {
  sectionType: 'listening' | 'reading' | 'writing';
  onClose: () => void;
  onSelect: (item: QuestionBankItem) => void;
}

export default function ImportFromLibraryModal({ sectionType, onClose, onSelect }: Props) {
  const [items, setItems] = useState<QuestionBankItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchItems = async () => {
      setLoading(true);
      try {
        const q = query(collection(db, 'questionBank'), where('sectionType', '==', sectionType));
        const snap = await getDocs(q);
        setItems(snap.docs.map(d => ({ id: d.id, ...d.data() } as QuestionBankItem)));
      } catch (error) {
        console.error("Error fetching question bank items", error);
      } finally {
        setLoading(false);
      }
    };
    fetchItems();
  }, [sectionType]);

  const filteredItems = items.filter(item => 
    item.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
      <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:p-0">
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" aria-hidden="true" onClick={onClose}></div>

        <div className="relative bg-white rounded-lg px-4 pt-5 pb-4 text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:max-w-2xl sm:w-full sm:p-6">
          <div className="absolute top-0 right-0 pt-4 pr-4">
            <button
              type="button"
              className="bg-white rounded-md text-gray-400 hover:text-gray-500 focus:outline-none"
              onClick={onClose}
            >
              <span className="sr-only">Close</span>
              <X className="h-6 w-6" />
            </button>
          </div>
          
          <div className="sm:flex sm:items-start w-full">
            <div className="mt-3 text-center sm:mt-0 sm:text-left w-full">
              <h3 className="text-lg leading-6 font-medium text-gray-900" id="modal-title">
                Import from {sectionType.charAt(0).toUpperCase() + sectionType.slice(1)} Library
              </h3>
              
              <div className="mt-4">
                <div className="relative rounded-md shadow-sm mb-4">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    className="focus:ring-indigo-500 focus:border-indigo-500 block w-full pl-10 sm:text-sm border-gray-300 rounded-md py-2 border"
                    placeholder="Search library..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>

                <div className="max-h-96 overflow-y-auto border border-gray-200 rounded-md">
                  {loading ? (
                    <div className="p-4 text-center text-gray-500">Loading library...</div>
                  ) : filteredItems.length === 0 ? (
                    <div className="p-4 text-center text-gray-500">No items found.</div>
                  ) : (
                    <ul className="divide-y divide-gray-200">
                      {filteredItems.map((item) => (
                        <li 
                          key={item.id} 
                          className="p-4 hover:bg-gray-50 cursor-pointer flex justify-between items-center"
                          onClick={() => onSelect(item)}
                        >
                          <div className="flex items-center">
                            <FileText className="h-5 w-5 text-gray-400 mr-3" />
                            <div>
                              <p className="text-sm font-medium text-indigo-600">
                                {item.name ? `${item.name} - ${item.title}` : item.title}
                              </p>
                              {item.description && (
                                <p className="text-sm text-gray-600 mt-1 truncate max-w-sm">{item.description}</p>
                              )}
                              <p className="text-xs text-gray-500 mt-1">
                                {item.questions?.length || 0} questions
                              </p>
                            </div>
                          </div>
                          <button className="text-sm text-indigo-600 font-medium hover:text-indigo-800">
                            Import
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
