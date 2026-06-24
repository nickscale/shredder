// src/ai/flows/extract-meaningful-words.ts
'use server';
/**
 * @fileOverview Extracts meaningful words from a webpage URL, avoiding previously used words.
 *
 * - extractMeaningfulWords - A function that extracts meaningful words from a webpage.
 * - ExtractMeaningfulWordsInput - The input type for the extractMeaningfulWords function.
 * - ExtractMeaningfulWordsOutput - The return type for the extractMeaningfulWords function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExtractMeaningfulWordsInputSchema = z.object({
  url: z.string().url().describe('The URL of the webpage to extract words from.'),
  excludedWords: z.array(z.string()).optional().describe('An optional list of words to exclude from the extraction, as they have been used previously for this URL.'),
});
export type ExtractMeaningfulWordsInput = z.infer<typeof ExtractMeaningfulWordsInputSchema>;

const ExtractMeaningfulWordsOutputSchema = z.object({
  words: z.array(z.string()).describe('An array of meaningful words extracted from the webpage.'),
});
export type ExtractMeaningfulWordsOutput = z.infer<typeof ExtractMeaningfulWordsOutputSchema>;

export async function extractMeaningfulWords(input: ExtractMeaningfulWordsInput): Promise<ExtractMeaningfulWordsOutput> {
  return extractMeaningfulWordsFlow(input);
}

// Clean HTML to extract text content
function cleanHtml(html: string): string {
  // Remove script and style tags and their contents
  let text = html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '');
  // Remove all other HTML tags
  text = text.replace(/<[^>]+>/g, ' ');
  // Decode common HTML entities
  text = text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
  // Normalize whitespace
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

// Fetch webpage content on the server side
async function fetchWebpageText(url: string): Promise<string> {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      },
      next: { revalidate: 3600 } // Cache for 1 hour
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch webpage (status ${response.status})`);
    }
    const html = await response.text();
    const cleanText = cleanHtml(html);
    // Truncate to 10,000 characters to keep prompt fast and token count low
    return cleanText.slice(0, 10000);
  } catch (e) {
    console.error("Error fetching webpage:", e);
    throw new Error(`Could not access the webpage at ${url}. Please verify the URL and try again.`);
  }
}

// We define a schema for the prompt which contains the actual scraped text
const PromptInputSchema = z.object({
  url: z.string().url(),
  text: z.string(),
  excludedWords: z.array(z.string()).optional(),
});

const prompt = ai.definePrompt({
  name: 'extractMeaningfulWordsPrompt',
  input: {schema: PromptInputSchema},
  output: {schema: ExtractMeaningfulWordsOutputSchema},
  prompt: `You are an expert content analyst. Your task is to extract meaningful and relevant keywords from the provided webpage text content.

Webpage URL: {{{url}}}

Please analyze the text content:
{{{text}}}

Identify words that are central to the main topic.
Prioritize extracting words that are distinctive or less common, while still being relevant to the core subject matter. Avoid overly generic terms.
Aim to extract a comprehensive list of keywords. Provide at least 50 to 100 keywords.

{{#if excludedWords.length}}
The following words have been used previously. Please try to provide a DIFFERENT set of meaningful keywords and AVOID these if possible:
{{#each excludedWords}}
- {{{this}}}
{{/each}}
{{/if}}

Return a JSON array of the extracted meaningful keywords.`,
});

async function retryWithBackoff<T>(fn: () => Promise<T>, retries = 3, delayMs = 1000): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    const status = error?.status || error?.statusCode || error?.statusText;
    const isTransient = status === 503 || status === 429 || 
                        String(error).includes("503") || String(error).includes("429") ||
                        String(error).includes("Service Unavailable") || String(error).includes("Too Many Requests");

    if (retries > 0 && isTransient) {
      console.warn(`Gemini API returned transient error (${status || error}). Retrying in ${delayMs}ms... (${retries} retries left)`);
      await new Promise(resolve => setTimeout(resolve, delayMs));
      return retryWithBackoff(fn, retries - 1, delayMs * 2);
    }
    throw error;
  }
}

const extractMeaningfulWordsFlow = ai.defineFlow(
  {
    name: 'extractMeaningfulWordsFlow',
    inputSchema: ExtractMeaningfulWordsInputSchema,
    outputSchema: ExtractMeaningfulWordsOutputSchema,
  },
  async input => {
    // 1. Fetch text content from the URL on the server
    const text = await fetchWebpageText(input.url);
    
    // 2. Run the prompt with the text and retry on transient errors
    const response = await retryWithBackoff(() => prompt({
      url: input.url,
      text,
      excludedWords: input.excludedWords
    }), 3, 1000);
    
    return response.output!;
  }
);
