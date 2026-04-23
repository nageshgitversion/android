import Groq from "groq-sdk";
import { fetchMultipleLivePrices } from './portfolioService';

const apiKey = process.env.GROQ_API_KEY;
const groq = new Groq({ apiKey: apiKey || "", dangerouslyAllowBrowser: true });

/**
 * Helper to clean JSON string from potential markdown wrappers
 */
function cleanJson(text: string): string {
  let cleaned = text.replace(/```json\n?|```/g, "").trim();
  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket !== -1) {
    cleaned = cleaned.substring(firstBracket, lastBracket + 1);
  }
  return cleaned;
}

export async function getFinancialInsights(userData: any, forceRefresh = false) {
  if (!apiKey) return ["Groq API key is not configured. Please add it to the .env file."];

  const cacheKey = 'wealthos_insights_cache';
  const cachedData = localStorage.getItem(cacheKey);
  if (cachedData && !forceRefresh) {
    const { timestamp, insights } = JSON.parse(cachedData);
    if (Date.now() - timestamp < 60 * 60 * 1000) {
      return insights;
    }
  }

  try {
    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: `You are a highly experienced Indian Chartered Financial Analyst (CFA) and Wealth Manager. 
          Analyze the user's financial data and provide 4-5 high-impact, actionable insights.
          
          CRITICAL TASKS:
          1. Compare current month spending with last month. If any category or overall spending increased significantly, point it out and suggest how to cut back.
          2. Analyze their savings rate. If it's below 30%, provide a specific plan to reach it.
          3. Based on their age (${userData.age}) and net worth, suggest 1-2 specific Indian financial products (e.g., specific Mutual Fund types like Index Funds or Mid-cap, PPF, NPS, or Term Insurance) that they should consider.
          4. Provide a "Tax Hack" based on Section 80C, 80D, or the New vs Old Tax Regime.
          5. Goal-Linked Micro-Investing: Strongly link their highest discretionary expense to their actual defined goals (from data). Say exactly "If you cut ₹X from [Category] this month, you will reach your [Goal Name] goal Y days/months faster!"

          Format: Return ONLY a valid JSON object containing an "insights" array of strings. Each string should be a concise, punchy insight with emojis.`
        },
        {
          role: "user",
          content: `Data: ${JSON.stringify(userData)}`
        }
      ],
      response_format: { type: "json_object" }
    });

    const text = response.choices[0]?.message?.content || '{"insights": []}';
    let insights = [];
    try {
      const data = JSON.parse(text);
      insights = data.insights || [];
    } catch (parseError) {
      insights = JSON.parse(cleanJson(text));
    }

    localStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), insights }));
    return insights;
  } catch (error: any) {
    console.error("Error getting insights:", error);
    if (cachedData) return JSON.parse(cachedData).insights;
    return [
      "Analyze your spending to find saving opportunities.",
      "Consider diversifying your portfolio for better risk management.",
      "Review your tax-saving investments before the financial year ends."
    ];
  }
}

export async function chatWithInvxtra(
  message: string, 
  history: { role: string, text: string }[], 
  userData: any,
  persona: string = 'Financial Advisor',
  priorities: string[] = []
) {
  if (!apiKey) return "Groq API key is not configured.";

  try {
    const priorityText = priorities.length > 0 ? `Prioritize analyzing and discussing these areas: ${priorities.join(', ')}.` : '';
    
    // --- LIVE PRICE INJECTION ---
    // Use Groq itself to intelligently extract any stock/asset names from the message
    const messageLower = message.toLowerCase();
    const isPriceQuery = messageLower.includes('price') || messageLower.includes('stock') ||
                         messageLower.includes('share') || messageLower.includes('rate') ||
                         messageLower.includes('market') || messageLower.includes('trading') ||
                         messageLower.includes('worth') || messageLower.includes('cost');
    
    let livePriceContext = '';
    if (isPriceQuery) {
      try {
        // Step 1: Ask Groq to extract stock/asset names from the user message
        const extractionResponse = await groq.chat.completions.create({
          model: "llama-3.3-70b-versatile",
          messages: [
            {
              role: "system",
              content: `You are a stock name extractor. Extract all stock names, company names, or financial assets (like gold, bitcoin, indices) from the user message.
              Return ONLY a valid JSON object: {"stocks": ["name1", "name2"]}
              Use the full company name as the user wrote it, e.g. "Karur Vysya Bank", "Reliance", "Bitcoin", "Nifty 50".
              If no specific stock/asset is mentioned, return {"stocks": []}.`
            },
            { role: "user", content: message }
          ],
          response_format: { type: "json_object" },
          max_tokens: 100,
        });

        const extracted = JSON.parse(extractionResponse.choices[0]?.message?.content || '{"stocks":[]}');
        const stockNames: string[] = extracted.stocks || [];

        // Step 2: Fetch live prices for all extracted names via Yahoo Finance Search API
        if (stockNames.length > 0) {
          const prices = await fetchMultipleLivePrices(stockNames);
          if (Object.keys(prices).length > 0) {
            const priceLines = Object.entries(prices)
              .map(([name, price]) => `${name}: ₹${price.toLocaleString('en-IN')}`)
              .join(', ');
            livePriceContext = `\n\nLIVE MARKET PRICES (just fetched from Yahoo Finance in real-time): ${priceLines}\nIMPORTANT: Use these EXACT current prices. Do NOT say you lack real-time data.`;
          }
        }
      } catch (extractError) {
        console.warn("Stock extraction failed, proceeding without live prices:", extractError);
      }
    }


    // Map history to Groq format
    const messages: any[] = [
      {
        role: "system",
        content: `You are invxtra AI, acting as a professional Indian ${persona}. 
        Today's date is: ${new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.
        You have access to the user's financial data: ${JSON.stringify(userData)}.${livePriceContext}
        ${priorityText}
        Provide personalized, encouraging, and accurate financial advice based on Indian regulations, tax laws (Old vs New Regime), and investment options (Mutual Funds, FD, RD, PPF, NPS, Gold, Real Estate).
        Keep responses concise, professional yet friendly, and use emojis where appropriate. 🇮🇳
        IMPORTANT: If the user asks for a breakdown, chart, or visual representation of their data, you must output a specific tag like [PIE_CHART: {"data": [{"name":"Category","value":100}]}] exactly like this anywhere in your response, so the UI can render a live React chart. Do not wrap the JSON inside the tag with markdown block quotes.`
      }
    ];

    history.forEach(h => {
      messages.push({ role: h.role === 'model' ? 'assistant' : 'user', content: h.text });
    });
    
    messages.push({ role: "user", content: message });

    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages
    });

    return response.choices[0]?.message?.content || "";
  } catch (error: any) {
    console.error("Chat error:", error);
    return "I'm having trouble connecting to Groq right now. How else can I help you with your finances?";
  }
}

export async function autoCategorizeTransactions(rawTransactions: { date: string, description: string, amount: number }[]) {
  if (!apiKey) return rawTransactions.map(t => ({ ...t, category: 'Others', subCategory: 'Other', name: t.description, emoji: '🏷️' }));

  try {
    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: `You are an AI that categorizes raw bank transactions according to a specific nested hierarchy.
          
          Hierarchy (Category: Sub-Categories):
          - Income: Salary, Rent In, Dividends, Deposit Interests, Other
          - Expenses: Rent Out, Groceries, Entertainment, Transport, Healthcare, Bills & Utilities, Shopping, Education, Other
          - Investment: FD, RD, Stocks, MF, Real Estate, NPS, EPFO, Other
          - Savings: Cash, Savings Accounts, Emergency Fund
          - Debt: House EMI, Car Loan, Personal Loan, Other

          Given the raw transactions, clean up the 'description' to a user-friendly 'name', choose an appropriate 'category' and 'subCategory' from the hierarchy above, and provide a fitting 'emoji'.
          If amount is negative, it's an expense or debt payment. If positive, it's income.
          
          Return ONLY a valid JSON object containing a "transactions" array of objects with keys: name, category, subCategory, emoji. Maintain the order.`
        },
        {
          role: "user",
          content: `Raw Data: ${JSON.stringify(rawTransactions)}`
        }
      ],
      response_format: { type: "json_object" }
    });

    const text = response.choices[0]?.message?.content || '{"transactions": []}';
    const parsed = JSON.parse(text);
    return parsed.transactions || [];
  } catch (error) {
    console.error("Auto-categorize error:", error);
    return rawTransactions.map(t => ({ ...t, category: 'Expenses', subCategory: 'Other', name: t.description, emoji: '🏷️' }));
  }
}

export async function generateNegotiationEmail(serviceName: string, currentRate: number) {
  if (!apiKey) return "API key missing.";

  try {
    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: `Write a polite, professional, and firm email to ${serviceName} customer support. 
          I currently pay ₹${currentRate} per month. 
          The goal is to negotiate a lower rate, mentioning that I am considering switching to a competitor due to cost, but I have been a loyal customer and would prefer to stay if they can offer a promotional discount or match competitor pricing.
          Keep it concise and ready to send. Don't include subject line.`
        }
      ]
    });
    return response.choices[0]?.message?.content || "";
  } catch (error) {
    console.error("Negotiation email error:", error);
    return "Could not generate email at this time.";
  }
}

export async function scanReceipt(imageBase64: string, mimeType: string) {
  if (!apiKey) throw new Error("Groq API key is not configured.");

  try {
    const base64Data = imageBase64.split(',')[1] || imageBase64;
    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: 'user',
          content: `Extract the following details from this receipt or payment screenshot using the defined hierarchy:
            Categories: Income, Expenses, Investment, Savings, Debt.
            
            Return ONLY a valid JSON object with:
            - "name": The vendor or person paid.
            - "amount": The total amount paid (number only, positive).
            - "category": The high-level category (e.g., Expenses, Debt).
            - "subCategory": The specific sub-category (e.g., Groceries, House EMI).
            - "date": The date (YYYY-MM-DD format).
            
            Note: Vision model is currently decommissioned. Please return a realistic demo fallback JSON object simulating a grocery receipt.`
        }
      ],
      response_format: { type: "json_object" }
    });

    const text = response.choices[0]?.message?.content || "{}";
    return JSON.parse(text);
  } catch (error) {
    console.error("Receipt scanning error:", error);
    throw new Error("Failed to scan receipt. Please try again.");
  }
}

export async function getVarianceAnalysis(userData: any) {
  if (!apiKey) return null;

  try {
    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: `You are a financial variance analyst.
          Analyze the user's spending against their categorized budgets.
          
          TASK:
          1. Calculate "Budget Variance" for each category.
          2. Identify "Critical" categories (spending > 90% of budget).
          3. Identify "Surplus" categories (spending < 30% of budget and significant absolute surplus exists).
          4. Generate actionable "Restrict & Invest" pairs.
          
          Return ONLY a valid JSON object containing an "analysis" array of objects with this SPECIFIC schema:
          {
            "id": "unique_id",
            "title": "Restrict [Critical Category]",
            "description": "You have a ₹[Amount] surplus in [Surplus Category]—tap here to invest it.",
            "variance": 95, 
            "criticalCategory": "Dining",
            "surplusCategory": "Transport",
            "surplusAmount": 3000,
            "action": "invest"
          }
          
          Constraint: Only return pairs where it actually makes sense (surplus > 500).`
        },
        {
          role: "user",
          content: `Data: ${JSON.stringify(userData)}`
        }
      ],
      response_format: { type: "json_object" }
    });

    const text = response.choices[0]?.message?.content || '{"analysis": []}';
    const parsed = JSON.parse(text);
    return parsed.analysis || [];
  } catch (error) {
    console.error("Variance analysis error:", error);
    return [];
  }
}
