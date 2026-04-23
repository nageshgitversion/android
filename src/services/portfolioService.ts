import { db } from '../lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { Holding } from '../types';
import { Capacitor, CapacitorHttp } from '@capacitor/core';

/**
 * Fetches the live stock price using Yahoo Finance API.
 * On native Android, queries Yahoo directly. On web, uses a CORS proxy.
 */
/**
 * Searches Yahoo Finance to resolve a company name to a ticker symbol dynamically.
 * Works for ANY stock worldwide - no hardcoding needed!
 */
async function searchTickerSymbol(companyName: string): Promise<string | null> {
  const searchQuery = `?q=${encodeURIComponent(companyName)}&quotesCount=1&newsCount=0`;

  try {
    if (Capacitor.isNativePlatform()) {
      // Native: hit Yahoo directly, no CORS issues
      const response = await CapacitorHttp.get({
        url: `https://query2.finance.yahoo.com/v1/finance/search${searchQuery}`
      });
      return response.data?.quotes?.[0]?.symbol || null;
    } else {
      // Web: use Vite's local proxy (avoids broken 3rd-party CORS proxies)
      const response = await fetch(`/yf-search${searchQuery}`);
      const data = await response.json();
      return data?.quotes?.[0]?.symbol || null;
    }
  } catch (error) {
    console.error(`Ticker search failed for "${companyName}":`, error);
  }
  return null;
}

/**
 * Fetches the live stock price for ANY company name or ticker.
 * Dynamically resolves the ticker via Yahoo Finance Search API.
 */
export async function fetchLiveStockPrice(name: string): Promise<number | null> {
  try {
    // Step 1: Resolve company name to ticker dynamically via Yahoo Finance search
    const ticker = await searchTickerSymbol(name);
    if (!ticker) {
      console.warn(`Could not find ticker for "${name}"`);
      return null;
    }

    // Step 2: Fetch the live price using the resolved ticker
    if (Capacitor.isNativePlatform()) {
      const response = await CapacitorHttp.get({
        url: `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}`
      });
      const yfData = response.data;
      if (yfData?.chart?.result?.[0]?.meta) {
        return yfData.chart.result[0].meta.regularMarketPrice;
      }
    } else {
      // Web: use Vite local proxy
      const response = await fetch(`/yf-chart/${ticker}`);
      const yfData = await response.json();
      if (yfData?.chart?.result?.[0]?.meta) {
        return yfData.chart.result[0].meta.regularMarketPrice;
      }
    }
  } catch (error) {
    console.error(`Failed to fetch price for "${name}":`, error);
  }
  return null;
}

/**
 * Fetches live prices for multiple tickers at once - used by AI Chat to answer price queries.
 */
export async function fetchMultipleLivePrices(names: string[]): Promise<Record<string, number>> {
  const results: Record<string, number> = {};
  await Promise.all(
    names.map(async (name) => {
      const price = await fetchLiveStockPrice(name);
      if (price !== null) results[name] = price;
    })
  );
  return results;
}
/**
 * Syncs portfolio holdings with live market data using Yahoo Finance.
 * Falls back to simulation if data is unavailable.
 */
export async function syncPortfolioHoldings(holdings: Holding[]): Promise<void> {
  if (!holdings || holdings.length === 0) return;

  const syncPromises = holdings.map(async (holding) => {
    let newCurrentPrice: number | null = null;
    let newCurrent: number = holding.current;
    
    // Attempt to fetch real price
    const realPrice = await fetchLiveStockPrice(holding.name);

    if (realPrice !== null) {
      // Use live API provided price
      newCurrentPrice = realPrice;
      if (holding.units) {
        newCurrent = Math.round(holding.units * newCurrentPrice);
      } else {
        const priceChangeRatio = holding.currentPrice ? newCurrentPrice / holding.currentPrice : 1;
        newCurrent = Math.round(holding.current * priceChangeRatio);
      }
    } else {
      // Fallback to simulation
      let variation = 0;
      const type = holding.type.toLowerCase();
      
      if (type.includes('equity') || type.includes('stock') || type.includes('crypto')) {
        variation = (Math.random() * 0.25) - 0.15; 
      } else if (type.includes('gold') || type.includes('sgb') || type.includes('debt') || type.includes('fd')) {
        variation = (Math.random() * 0.03) - 0.01;
      } else {
        variation = (Math.random() * 0.05) - 0.02;
      }

      newCurrent = Math.max(0, Math.round(holding.current * (1 + variation)));
      newCurrentPrice = holding.currentPrice ? Math.max(0, holding.currentPrice * (1 + variation)) : null;
    }
    
    // Update Firestore
    const holdingRef = doc(db, 'holdings', holding.id);
    return updateDoc(holdingRef, {
      current: newCurrent,
      currentPrice: newCurrentPrice,
      lastUpdated: new Date().toISOString()
    });
  });

  await Promise.all(syncPromises);
}
