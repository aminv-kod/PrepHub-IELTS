import React, { useState } from 'react';
import { Upload, X, FileText, Image as ImageIcon, Loader2 } from 'lucide-react';
import { collection, doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthContext';
import { GoogleGenAI, Type } from '@google/genai';

interface Props {
  sectionType: 'listening' | 'reading' | 'writing';
  onClose: () => void;
  onSuccess: () => void;
}

export default function AIExtractorModal({ sectionType, onClose, onSuccess }: Props) {
  const { user } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      if (!name) {
        setName(selectedFile.name.replace(/\.[^/.]+$/, ""));
      }
      if (!title) {
        // Remove extension from filename for the title
        setTitle(selectedFile.name.replace(/\.[^/.]+$/, ""));
      }
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleExtract = async () => {
    if (!file) {
      setError('Please select a file first.');
      return;
    }
    if (!title) {
      setError('Please enter a title for this content.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const base64Data = await fileToBase64(file);
      const mimeType = file.type;

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

      const prompt = `
        You are an expert IELTS test extractor. Extract the passage/content and all questions from the provided document.
        Return the result strictly as a JSON object matching the provided schema.
        
        For the question type, use one of: 'multiple_choice', 'fill_blank', 'essay', 'true_false_not_given', 'yes_no_not_given', 'matching', 'multiple_selection', 'short_answer'.
        If options are provided for a question, include them in the 'options' array.
        For 'correctAnswer', if it's a multiple choice or matching question, return the ZERO-BASED INDEX of the correct option as a string (e.g., "0" for the first option).
        For 'multiple_selection', return a comma-separated string of ZERO-BASED INDICES of the correct options (e.g., "0, 2").
        For text-based answers, return the exact text.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: {
          parts: [
            {
              inlineData: {
                data: base64Data,
                mimeType: mimeType,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              passage: {
                type: Type.STRING,
                description: 'The main reading passage, text, or context. Leave empty if none.',
              },
              instructions: {
                type: Type.STRING,
                description: 'Any overall instructions for the questions (e.g., "Complete the sentences below. Choose ONE WORD ONLY from the passage for each answer."). Leave empty if none.',
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: {
                      type: Type.STRING,
                      description: 'The type of question.',
                    },
                    text: {
                      type: Type.STRING,
                      description: 'The question text.',
                    },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: 'The options for multiple choice or matching questions.',
                    },
                    correctAnswer: {
                      type: Type.STRING,
                      description: 'The correct answer, if known.',
                    },
                  },
                  required: ['type', 'text'],
                },
              },
            },
            required: ['passage', 'questions'],
          },
        },
      });

      let jsonStr = response.text || '{}';
      jsonStr = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();
      const extractedData = JSON.parse(jsonStr);
      
      // Add IDs to questions and parse correctAnswer for multiple_selection
      const questionsWithIds = (extractedData.questions || []).map((q: any) => {
        let parsedCorrectAnswer = q.correctAnswer;
        let parsedOptions = q.options || [];

        if (q.type === 'multiple_selection' && typeof q.correctAnswer === 'string') {
          parsedCorrectAnswer = q.correctAnswer.split(',').map((s: string) => s.trim()).filter(Boolean);
        } else if ((q.type === 'fill_blank' || q.type === 'short_answer') && Array.isArray(q.correctAnswer)) {
          parsedCorrectAnswer = q.correctAnswer.join(', ');
        }

        if (q.type === 'true_false_not_given' && (!parsedOptions || parsedOptions.length === 0)) {
          parsedOptions = ['True', 'False', 'Not Given'];
        } else if (q.type === 'yes_no_not_given' && (!parsedOptions || parsedOptions.length === 0)) {
          parsedOptions = ['Yes', 'No', 'Not Given'];
        }

        return {
          ...q,
          options: parsedOptions,
          correctAnswer: parsedCorrectAnswer,
          id: Date.now().toString() + Math.random().toString(36).substring(7),
        };
      });

      const newDocRef = doc(collection(db, 'questionBank'));
      await setDoc(newDocRef, {
        id: newDocRef.id,
        name,
        title,
        description,
        sectionType,
        passage: extractedData.passage || '',
        instructions: extractedData.instructions || '',
        questions: questionsWithIds,
        createdAt: new Date().toISOString(),
        createdBy: user?.uid || '',
      });

      onSuccess();
    } catch (err: any) {
      console.error('Extraction error:', err);
      setError(err.message || 'Failed to extract content. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
      <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:p-0">
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" aria-hidden="true" onClick={onClose}></div>

        <div className="relative bg-white rounded-lg px-4 pt-5 pb-4 text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:max-w-lg sm:w-full sm:p-6">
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
          
          <div className="sm:flex sm:items-start">
            <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-indigo-100 sm:mx-0 sm:h-10 sm:w-10">
              <Upload className="h-6 w-6 text-indigo-600" />
            </div>
            <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
              <h3 className="text-lg leading-6 font-medium text-gray-900" id="modal-title">
                Extract via AI
              </h3>
              <div className="mt-2">
                <p className="text-sm text-gray-500 mb-4">
                  Upload a PDF or image of a test. Our AI will automatically extract the passage and questions.
                </p>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Name</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      placeholder="e.g., Test 1"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Title</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      placeholder="e.g., Cambridge IELTS 15 Test 1 Passage 1"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Description</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={2}
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      placeholder="Optional description..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">File (PDF, PNG, JPG)</label>
                    <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-md">
                      <div className="space-y-1 text-center">
                        {file ? (
                          <div className="flex flex-col items-center">
                            {file.type.includes('pdf') ? (
                              <FileText className="mx-auto h-12 w-12 text-indigo-500" />
                            ) : (
                              <ImageIcon className="mx-auto h-12 w-12 text-indigo-500" />
                            )}
                            <p className="text-sm text-gray-600 mt-2">{file.name}</p>
                            <button 
                              onClick={() => setFile(null)}
                              className="text-xs text-red-500 mt-1 hover:text-red-700"
                            >
                              Remove
                            </button>
                          </div>
                        ) : (
                          <>
                            <Upload className="mx-auto h-12 w-12 text-gray-400" />
                            <div className="flex text-sm text-gray-600 justify-center">
                              <label
                                htmlFor="file-upload"
                                className="relative cursor-pointer bg-white rounded-md font-medium text-indigo-600 hover:text-indigo-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-indigo-500"
                              >
                                <span>Upload a file</span>
                                <input id="file-upload" name="file-upload" type="file" className="sr-only" accept=".pdf,image/*" onChange={handleFileChange} />
                              </label>
                            </div>
                            <p className="text-xs text-gray-500">PDF, PNG, JPG up to 10MB</p>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="mt-3 text-sm text-red-600 bg-red-50 p-2 rounded">
                    {error}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="mt-5 sm:mt-4 sm:flex sm:flex-row-reverse">
            <button
              type="button"
              disabled={loading}
              onClick={handleExtract}
              className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin h-5 w-5 mr-2" />
                  Extracting...
                </>
              ) : (
                'Extract Content'
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:w-auto sm:text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
