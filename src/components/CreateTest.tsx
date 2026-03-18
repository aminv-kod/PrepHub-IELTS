import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, addDoc, doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthContext';
import { Test, Section, Question, QuestionBankItem, SectionPart } from '../types';
import { Save, ArrowLeft, Plus, Trash2, BookOpen } from 'lucide-react';
import ImportFromLibraryModal from './ImportFromLibraryModal';

export default function CreateTest() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState<'listening' | 'reading' | 'writing' | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const [listening, setListening] = useState<Section>({ title: 'Listening', audioUrl: '', questions: [] });
  const [reading, setReading] = useState<Section>({ title: 'Reading', text: '', questions: [] });
  const [writing, setWriting] = useState<Section>({ title: 'Writing', text: '', questions: [] });

  const handleAddQuestion = (sectionType: 'listening' | 'reading' | 'writing') => {
    const newQuestion: Question = {
      id: Date.now().toString(),
      type: sectionType === 'writing' ? 'essay' : 'multiple_choice',
      text: '',
      options: sectionType === 'writing' ? [] : ['', '', '', ''],
      correctAnswer: ''
    };

    if (sectionType === 'listening') {
      setListening(prev => ({ ...prev, questions: [...prev.questions, newQuestion] }));
    } else if (sectionType === 'reading') {
      setReading(prev => ({ ...prev, questions: [...prev.questions, newQuestion] }));
    } else {
      setWriting(prev => ({ ...prev, questions: [...prev.questions, newQuestion] }));
    }
  };

  const handleRemoveQuestion = (sectionType: 'listening' | 'reading' | 'writing', qId: string) => {
    if (sectionType === 'listening') {
      setListening(prev => ({ ...prev, questions: prev.questions.filter(q => q.id !== qId) }));
    } else if (sectionType === 'reading') {
      setReading(prev => ({ ...prev, questions: prev.questions.filter(q => q.id !== qId) }));
    } else {
      setWriting(prev => ({ ...prev, questions: prev.questions.filter(q => q.id !== qId) }));
    }
  };

  const handleQuestionChange = (sectionType: 'listening' | 'reading' | 'writing', qId: string, field: keyof Question, value: any) => {
    if (sectionType === 'listening') {
      setListening(prev => ({ ...prev, questions: prev.questions.map(q => q.id === qId ? { ...q, [field]: value } : q) }));
    } else if (sectionType === 'reading') {
      setReading(prev => ({ ...prev, questions: prev.questions.map(q => q.id === qId ? { ...q, [field]: value } : q) }));
    } else {
      setWriting(prev => ({ ...prev, questions: prev.questions.map(q => q.id === qId ? { ...q, [field]: value } : q) }));
    }
  };

  const handleSave = async () => {
    if (!title) return alert("Please enter a title");
    if (!user) return;

    setLoading(true);
    try {
      const processSection = (section: Section): Section => ({
        ...section,
        questions: section.questions.map(q => {
          if (q.type === 'multiple_choice' || q.type === 'matching') {
            if (q.correctAnswer && typeof q.correctAnswer === 'string') {
              const index = parseInt(q.correctAnswer);
              if (!isNaN(index) && index >= 0 && index < (q.options?.length || 0)) {
                return { ...q, correctAnswer: q.options![index] };
              }
            }
          } else if (q.type === 'multiple_selection') {
            if (Array.isArray(q.correctAnswer)) {
              const values = q.correctAnswer.map(idxStr => {
                const index = parseInt(idxStr);
                return (!isNaN(index) && index >= 0 && index < (q.options?.length || 0)) ? q.options![index] : idxStr;
              });
              return { ...q, correctAnswer: values };
            }
          }
          return q;
        })
      });

      const testRef = doc(collection(db, 'tests'));
      const newTest: Test = {
        id: testRef.id,
        title,
        description,
        createdAt: new Date().toISOString(),
        createdBy: user.uid,
        listening: processSection(listening),
        reading: processSection(reading),
        writing: processSection(writing)
      };

      await setDoc(testRef, newTest);
      navigate('/');
    } catch (error) {
      console.error("Error creating test", error);
      alert("Failed to create test");
    } finally {
      setLoading(false);
    }
  };

  const handleImportFromLibrary = (sectionType: 'listening' | 'reading' | 'writing', item: QuestionBankItem) => {
    const updateSection = (prev: Section): Section => {
      const hasContent = prev.text || prev.audioUrl || prev.questions.length > 0 || (prev.parts && prev.parts.length > 0);
      
      if (!hasContent) {
        return {
          ...prev,
          text: item.passage || '',
          instructions: item.instructions || '',
          audioUrl: item.audioUrl || '',
          questions: item.questions || []
        };
      } else {
        const newPart: SectionPart = {
          id: Math.random().toString(36).substring(2, 9),
          title: item.title || `Part ${(prev.parts?.length || 0) + 2}`,
          text: item.passage || '',
          instructions: item.instructions || '',
          audioUrl: item.audioUrl || '',
          questions: item.questions || []
        };
        return {
          ...prev,
          parts: [...(prev.parts || []), newPart]
        };
      }
    };

    if (sectionType === 'listening') {
      setListening(prev => updateSection(prev));
    } else if (sectionType === 'reading') {
      setReading(prev => updateSection(prev));
    } else {
      setWriting(prev => updateSection(prev));
    }
    setImportModalOpen(null);
  };

  const handleRemovePart = (sectionType: 'listening' | 'reading' | 'writing', partId: string) => {
    if (sectionType === 'listening') {
      setListening(prev => ({ ...prev, parts: prev.parts?.filter(p => p.id !== partId) }));
    } else if (sectionType === 'reading') {
      setReading(prev => ({ ...prev, parts: prev.parts?.filter(p => p.id !== partId) }));
    } else {
      setWriting(prev => ({ ...prev, parts: prev.parts?.filter(p => p.id !== partId) }));
    }
  };

  const renderSectionEditor = (sectionType: 'listening' | 'reading' | 'writing', sectionData: Section, setSectionData: React.Dispatch<React.SetStateAction<Section>>) => (
    <div className="bg-white shadow sm:rounded-lg p-6 mb-8">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-xl font-bold text-gray-900 capitalize">{sectionType} Section</h3>
        <button
          onClick={() => setImportModalOpen(sectionType)}
          className="inline-flex items-center px-3 py-1.5 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
        >
          <BookOpen className="h-4 w-4 mr-2 text-gray-500" />
          Import from Library
        </button>
      </div>
      
      {sectionType === 'listening' && (
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700">Audio URL</label>
          <input
            type="url"
            value={sectionData.audioUrl || ''}
            onChange={(e) => setSectionData({ ...sectionData, audioUrl: e.target.value })}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            placeholder="https://example.com/audio.mp3"
          />
        </div>
      )}

      {(sectionType === 'reading' || sectionType === 'writing') && (
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700">Text / Prompt</label>
          <textarea
            rows={6}
            value={sectionData.text || ''}
            onChange={(e) => setSectionData({ ...sectionData, text: e.target.value })}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            placeholder={`Enter the ${sectionType} text here...`}
          />
        </div>
      )}

      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700">Instructions (Optional)</label>
        <textarea
          rows={2}
          value={sectionData.instructions || ''}
          onChange={(e) => setSectionData({ ...sectionData, instructions: e.target.value })}
          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
          placeholder="e.g. Complete the sentences below. Choose ONE WORD ONLY from the passage for each answer."
        />
      </div>

      <div className="space-y-6">
        {sectionData.questions.map((q, idx) => (
          <div key={q.id} className="border border-gray-200 rounded-md p-4 bg-slate-50 relative">
            <button
              onClick={() => handleRemoveQuestion(sectionType, q.id)}
              className="absolute top-2 right-2 text-red-500 hover:text-red-700"
            >
              <Trash2 className="h-5 w-5" />
            </button>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700">Question {idx + 1}</label>
              <input
                type="text"
                value={q.text}
                onChange={(e) => handleQuestionChange(sectionType, q.id, 'text', e.target.value)}
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              />
            </div>
            
            {sectionType !== 'writing' && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
                <select
                  value={q.type}
                  onChange={(e) => {
                    const newType = e.target.value;
                    handleQuestionChange(sectionType, q.id, 'type', newType);
                    // Reset options and correct answer based on type
                    if (newType === 'true_false_not_given') {
                      handleQuestionChange(sectionType, q.id, 'options', ['True', 'False', 'Not Given']);
                      handleQuestionChange(sectionType, q.id, 'correctAnswer', '');
                    } else if (newType === 'yes_no_not_given') {
                      handleQuestionChange(sectionType, q.id, 'options', ['Yes', 'No', 'Not Given']);
                      handleQuestionChange(sectionType, q.id, 'correctAnswer', '');
                    } else if (newType === 'multiple_selection') {
                      handleQuestionChange(sectionType, q.id, 'options', ['', '', '', '']);
                      handleQuestionChange(sectionType, q.id, 'correctAnswer', []);
                    } else if (newType === 'matching') {
                      handleQuestionChange(sectionType, q.id, 'options', ['', '', '', '']);
                      handleQuestionChange(sectionType, q.id, 'correctAnswer', '');
                    } else if (newType === 'multiple_choice') {
                      handleQuestionChange(sectionType, q.id, 'options', ['', '', '', '']);
                      handleQuestionChange(sectionType, q.id, 'correctAnswer', '');
                    } else {
                      handleQuestionChange(sectionType, q.id, 'options', []);
                      handleQuestionChange(sectionType, q.id, 'correctAnswer', '');
                    }
                  }}
                  className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                >
                  <option value="multiple_choice">Multiple Choice</option>
                  <option value="multiple_selection">Multiple Selection (Choose 2+)</option>
                  <option value="true_false_not_given">True / False / Not Given</option>
                  <option value="yes_no_not_given">Yes / No / Not Given</option>
                  <option value="matching">Matching (Dropdown)</option>
                  <option value="fill_blank">Fill in the Blank</option>
                  <option value="short_answer">Short Answer</option>
                </select>
              </div>
            )}

            {(q.type === 'multiple_choice' || q.type === 'matching') && sectionType !== 'writing' && (
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">Options</label>
                {q.options?.map((opt, optIdx) => (
                  <div key={optIdx} className="flex items-center space-x-2">
                    <input
                      type="radio"
                      name={`correct-${q.id}`}
                      checked={q.correctAnswer === optIdx.toString()}
                      onChange={() => handleQuestionChange(sectionType, q.id, 'correctAnswer', optIdx.toString())}
                      className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
                    />
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const newOptions = [...(q.options || [])];
                        newOptions[optIdx] = e.target.value;
                        handleQuestionChange(sectionType, q.id, 'options', newOptions);
                      }}
                      className="block w-full border border-gray-300 rounded-md shadow-sm py-1 px-2 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      placeholder={`Option ${optIdx + 1}`}
                    />
                    <button
                      onClick={() => {
                        const newOptions = (q.options || []).filter((_, i) => i !== optIdx);
                        handleQuestionChange(sectionType, q.id, 'options', newOptions);
                        if (q.correctAnswer === optIdx.toString()) {
                          handleQuestionChange(sectionType, q.id, 'correctAnswer', '');
                        }
                      }}
                      className="text-red-500 hover:text-red-700 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => handleQuestionChange(sectionType, q.id, 'options', [...(q.options || []), ''])}
                  className="text-sm text-indigo-600 hover:text-indigo-800"
                >
                  + Add Option
                </button>
              </div>
            )}

            {q.type === 'multiple_selection' && sectionType !== 'writing' && (
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">Options (Select multiple correct answers)</label>
                {q.options?.map((opt, optIdx) => (
                  <div key={optIdx} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={Array.isArray(q.correctAnswer) && q.correctAnswer.includes(optIdx.toString())}
                      onChange={(e) => {
                        const currentAnswers = Array.isArray(q.correctAnswer) ? q.correctAnswer : [];
                        if (e.target.checked) {
                          handleQuestionChange(sectionType, q.id, 'correctAnswer', [...currentAnswers, optIdx.toString()]);
                        } else {
                          handleQuestionChange(sectionType, q.id, 'correctAnswer', currentAnswers.filter(a => a !== optIdx.toString()));
                        }
                      }}
                      className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                    />
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const newOptions = [...(q.options || [])];
                        newOptions[optIdx] = e.target.value;
                        handleQuestionChange(sectionType, q.id, 'options', newOptions);
                      }}
                      className="block w-full border border-gray-300 rounded-md shadow-sm py-1 px-2 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      placeholder={`Option ${optIdx + 1}`}
                    />
                    <button
                      onClick={() => {
                        const newOptions = (q.options || []).filter((_, i) => i !== optIdx);
                        handleQuestionChange(sectionType, q.id, 'options', newOptions);
                        const currentAnswers = Array.isArray(q.correctAnswer) ? q.correctAnswer : [];
                        if (currentAnswers.includes(optIdx.toString())) {
                          handleQuestionChange(sectionType, q.id, 'correctAnswer', currentAnswers.filter(a => a !== optIdx.toString()));
                        }
                      }}
                      className="text-red-500 hover:text-red-700 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => handleQuestionChange(sectionType, q.id, 'options', [...(q.options || []), ''])}
                  className="text-sm text-indigo-600 hover:text-indigo-800"
                >
                  + Add Option
                </button>
              </div>
            )}

            {(q.type === 'true_false_not_given' || q.type === 'yes_no_not_given') && sectionType !== 'writing' && (
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">Correct Answer</label>
                <div className="flex space-x-4">
                  {q.options?.map((opt, optIdx) => (
                    <label key={optIdx} className="inline-flex items-center">
                      <input
                        type="radio"
                        name={`correct-${q.id}`}
                        checked={q.correctAnswer === opt}
                        onChange={() => handleQuestionChange(sectionType, q.id, 'correctAnswer', opt)}
                        className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
                      />
                      <span className="ml-2 text-sm text-gray-700">{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {(q.type === 'fill_blank' || q.type === 'short_answer') && sectionType !== 'writing' && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700">Correct Answer (or acceptable answers separated by commas)</label>
                <input
                  type="text"
                  value={Array.isArray(q.correctAnswer) ? q.correctAnswer.join(', ') : (q.correctAnswer || '')}
                  onChange={(e) => handleQuestionChange(sectionType, q.id, 'correctAnswer', e.target.value)}
                  className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="e.g. apple, apples"
                />
              </div>
            )}
          </div>
        ))}

        <button
          onClick={() => handleAddQuestion(sectionType)}
          className="mt-4 inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded shadow-sm text-white bg-indigo-600 hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4 mr-1" /> Add Question
        </button>
      </div>

      {sectionData.parts && sectionData.parts.length > 0 && (
        <div className="mt-8 space-y-6 border-t border-gray-200 pt-8">
          <h4 className="text-lg font-bold text-gray-900">Additional Passages / Parts</h4>
          {sectionData.parts.map((part, idx) => (
            <div key={part.id} className="border border-gray-300 rounded-md p-4 bg-gray-50 relative">
              <button
                onClick={() => handleRemovePart(sectionType, part.id)}
                className="absolute top-2 right-2 text-red-500 hover:text-red-700"
              >
                <Trash2 className="h-5 w-5" />
              </button>
              <h5 className="font-bold mb-2 text-gray-800">{part.title || `Part ${idx + 2}`}</h5>
              {part.instructions && (
                <div className="mb-4 bg-blue-50 border-l-4 border-blue-400 p-3">
                  <p className="text-sm text-blue-700 whitespace-pre-wrap">{part.instructions}</p>
                </div>
              )}
              {part.audioUrl && (
                <div className="mb-4">
                  <audio controls className="w-full">
                    <source src={part.audioUrl} type="audio/mpeg" />
                  </audio>
                </div>
              )}
              {part.text && (
                <div className="mb-4 prose max-w-none text-sm text-gray-600">
                  {part.text.split('\n').map((paragraph, i) => (
                    <p key={i} className="mb-2">{paragraph}</p>
                  ))}
                </div>
              )}
              <div className="text-sm font-medium text-gray-700 mt-4">
                {part.questions.length} Questions
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <nav className="bg-white shadow-sm mb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center">
              <button onClick={() => navigate('/')} className="text-gray-500 hover:text-gray-700 mr-4">
                <ArrowLeft className="h-6 w-6" />
              </button>
              <h1 className="text-xl font-bold text-gray-900">Create New Test</h1>
            </div>
            <button
              onClick={handleSave}
              disabled={loading}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="h-5 w-5 mr-2" />
              {loading ? 'Saving...' : 'Save Test'}
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white shadow sm:rounded-lg p-6 mb-8">
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700">Test Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-lg font-medium"
              placeholder="e.g., IELTS Mock Test 1"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Description (Optional)</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              placeholder="Brief description of the test..."
            />
          </div>
        </div>

        {renderSectionEditor('listening', listening, setListening)}
        {renderSectionEditor('reading', reading, setReading)}
        {renderSectionEditor('writing', writing, setWriting)}
      </main>

      {importModalOpen && (
        <ImportFromLibraryModal
          sectionType={importModalOpen}
          onClose={() => setImportModalOpen(null)}
          onSelect={(item) => handleImportFromLibrary(importModalOpen, item)}
        />
      )}
    </div>
  );
}
