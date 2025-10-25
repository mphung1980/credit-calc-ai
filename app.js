import React, { useState, useEffect, useMemo, useCallback } from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleGenAI, Type } from "@google/genai";

// IMPORTANT: PASTE YOUR GEMINI API KEY HERE
// To get a key, visit https://makersuite.google.com/app/apikey
const API_KEY = "AIzaSyDHhEFWCAJn710GRup_I-cyPQtziVS5-rU";

// --- Gemini Service ---
let ai;
if (API_KEY && API_KEY !== "AIzaSyDHhEFWCAJn710GRup_I-cyPQtziVS5-rU") {
  ai = new GoogleGenAI({ apiKey: API_KEY });
}

async function getAlternateCreditSuggestion(ticketIssue, arr, standardCredit) {
  if (!ai) {
    throw new Error("API key is not configured. Please add it to the top of app.js.");
  }
  if (!ticketIssue.trim()) {
    throw new Error("Ticket issue description cannot be empty.");
  }

  const prompt = `
    As an expert customer success manager, analyze the following support ticket issue. 
    The customer has an Annual Recurring Revenue (ARR) of $${arr.toLocaleString()}. 
    The standard credit calculation based purely on downtime is $${standardCredit.toFixed(2)}.

    Ticket Issue:
    "${ticketIssue}"

    Based on the severity, customer sentiment, and potential business impact described in the ticket, provide a suggested credit amount. This amount might be higher, lower, or the same as the standard calculation. Also, provide a brief justification for your suggestion.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestedAmount: {
              type: Type.NUMBER,
              description: "The suggested credit amount in dollars.",
            },
            reasoning: {
              type: Type.STRING,
              description: "A brief justification for the suggested amount.",
            },
          },
          required: ["suggestedAmount", "reasoning"],
        },
        temperature: 0.5,
      },
    });

    const jsonText = response.text.trim();
    const result = JSON.parse(jsonText);
    return result;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Failed to get AI suggestion. Please check the console for details.");
  }
}

// --- React Components ---

const CalculatorIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h3m-3-10h.01M9 17h.01M12 17h.01M15 17h.01M9 14h.01M12 14h.01M15 14h.01M4 7h16a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V8a1 1 0 011-1z" />
  </svg>
);

const SparklesIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.293 2.293a1 1 0 010 1.414L15 10m-2 2l-2.293 2.293a1 1 0 01-1.414 0L7 12m10 10l-2.293-2.293a1 1 0 010-1.414L17 14m-2-2l2.293-2.293a1 1 0 011.414 0L21 12" />
  </svg>
);

const LoadingSpinner = () => (
  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
  </svg>
);

const InputField = ({ id, label, value, onChange, type = 'text', placeholder }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
    <input
      type={type}
      id={id}
      name={id}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className="w-full px-3 py-2 bg-transparent border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
    />
  </div>
);

const App = () => {
  const [formData, setFormData] = useState({
    accountName: 'Example Corp',
    accountId: '0014x00000AAbcdEFG',
    openDate: '',
    resolveDate: '',
    arr: '50000',
    includeWeekends: false,
    ticketIssue: '',
  });

  const [standardCredit, setStandardCredit] = useState(null);
  const [aiSuggestion, setAiSuggestion] = useState(null);
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [error, setError] = useState(null);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const calculateDays = useCallback((start, end, includeWeekends) => {
    if (includeWeekends) {
      const diffTime = Math.abs(end.getTime() - start.getTime());
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    } else {
      let count = 0;
      const curDate = new Date(start.getTime());
      while (curDate <= end) {
        const dayOfWeek = curDate.getDay();
        if (dayOfWeek !== 0 && dayOfWeek !== 6) {
          count++;
        }
        curDate.setDate(curDate.getDate() + 1);
      }
      return count;
    }
  }, []);

  useEffect(() => {
    const { arr, openDate, resolveDate, includeWeekends } = formData;
    const numericArr = parseFloat(arr);

    if (numericArr > 0 && openDate && resolveDate) {
      const startDate = new Date(openDate);
      const endDate = new Date(resolveDate);

      if (endDate >= startDate) {
        const days = calculateDays(startDate, endDate, includeWeekends);
        const credit = (numericArr / 365) * days;
        setStandardCredit(credit);
      } else {
        setStandardCredit(null);
      }
    } else {
      setStandardCredit(null);
    }
  }, [formData.arr, formData.openDate, formData.resolveDate, formData.includeWeekends, calculateDays]);

  const handleAiAnalysis = async () => {
    if (!ai) {
        alert("Please set your API key at the top of the app.js file.");
        return;
    }
    setError(null);
    setAiSuggestion(null);
    setIsLoadingAi(true);
    try {
      const suggestion = await getAlternateCreditSuggestion(
        formData.ticketIssue,
        parseFloat(formData.arr) || 0,
        standardCredit || 0
      );
      setAiSuggestion(suggestion);
    } catch (err) {
      setError(err.message || 'An unknown error occurred.');
    } finally {
      setIsLoadingAi(false);
    }
  };

  const formattedStandardCredit = useMemo(() => {
    if (standardCredit === null) return '---';
    return `$${standardCredit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }, [standardCredit]);
  
  const formattedAiCredit = useMemo(() => {
    if (!aiSuggestion) return '---';
    return `$${aiSuggestion.suggestedAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }, [aiSuggestion]);


  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-800 flex items-center justify-center p-4">
      <main className="max-w-4xl w-full mx-auto bg-white rounded-xl shadow-2xl overflow-hidden">
        <div className="p-8">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Customer Credit Calculator</h1>
          <p className="text-slate-600 mb-8">Calculate standard credit and get AI-powered suggestions.</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Column 1: Inputs */}
            <div className="space-y-6 bg-slate-50 p-6 rounded-lg border border-slate-200">
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">Ticket Information</h2>
              <InputField id="accountName" label="Account Name" value={formData.accountName} onChange={handleInputChange} placeholder="e.g., Salesforce Inc." />
              <InputField id="accountId" label="Account ID" value={formData.accountId} onChange={handleInputChange} placeholder="e.g., 001..." />
              <InputField id="arr" label="Annual Recurring Revenue (ARR)" value={formData.arr} onChange={handleInputChange} type="number" placeholder="e.g., 50000" />
              <div className="grid grid-cols-2 gap-4">
                <InputField id="openDate" label="Ticket Open Date" value={formData.openDate} onChange={handleInputChange} type="date" />
                <InputField id="resolveDate" label="Ticket Resolve Date" value={formData.resolveDate} onChange={handleInputChange} type="date" />
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="includeWeekends"
                  name="includeWeekends"
                  checked={formData.includeWeekends}
                  onChange={handleInputChange}
                  className="h-4 w-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="includeWeekends" className="ml-2 block text-sm text-slate-900">Include weekend days in calculation</label>
              </div>
            </div>

            {/* Column 2: Results & AI */}
            <div className="space-y-6">
              <div className="bg-slate-50 p-6 rounded-lg border border-slate-200">
                <h2 className="text-xl font-semibold text-slate-800 flex items-center mb-4">
                  <CalculatorIcon /> Standard Calculation
                </h2>
                <div className="bg-white p-4 rounded-md text-center">
                  <p className="text-slate-500 text-sm">Calculated Credit Amount</p>
                  <p className="text-4xl font-bold text-slate-800 tracking-tight">{formattedStandardCredit}</p>
                </div>
              </div>

              <div className="bg-blue-50 p-6 rounded-lg border border-blue-200">
                <h2 className="text-xl font-semibold text-blue-900 flex items-center mb-4">
                  <SparklesIcon /> AI Credit Advisor
                </h2>
                <div>
                  <label htmlFor="ticketIssue" className="block text-sm font-medium text-slate-700 mb-1">Paste ticket issue here:</label>
                  <textarea
                    id="ticketIssue"
                    name="ticketIssue"
                    rows={5}
                    value={formData.ticketIssue}
                    onChange={handleInputChange}
                    placeholder="Describe the customer's issue in detail..."
                    className="w-full px-3 py-2 bg-transparent border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                </div>
                <button
                  onClick={handleAiAnalysis}
                  disabled={isLoadingAi || !formData.ticketIssue}
                  className="mt-4 w-full flex justify-center items-center gap-2 bg-blue-600 text-white font-semibold py-2 px-4 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition disabled:bg-blue-300 disabled:cursor-not-allowed"
                >
                  {isLoadingAi ? <><LoadingSpinner /> Analyzing...</> : 'Get AI Suggestion'}
                </button>
                {error && <p className="text-red-600 text-sm mt-2">{error}</p>}
                
                {aiSuggestion && (
                  <div className="mt-4 bg-white p-4 rounded-md border border-slate-200">
                    <p className="text-slate-500 text-sm">AI Suggested Credit</p>
                    <p className="text-3xl font-bold text-blue-700 tracking-tight">{formattedAiCredit}</p>
                    <p className="text-sm text-slate-600 mt-2 pt-2 border-t border-slate-200">
                      <strong>Reasoning:</strong> {aiSuggestion.reasoning}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};


// --- App Initialization ---

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>

);

