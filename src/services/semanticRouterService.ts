/**
 * Semantic LLM Routing Service with Full-Sentence Intent Recognition & Function Calling
 * Evaluates complete context, conversation history, and user intent to execute structured tools.
 */

import { ErpContext, ChatMessage } from './aiChatbotService';
import { ERP_TOOL_DECLARATIONS, FunctionDeclaration } from './toolDefinitions';
import { executeToolCall, ToolExecutionResult } from './toolResolvers';
import { normalizeCopilotQuery } from './copilotQueryParser';

export interface SemanticRouteResponse {
  messageId: string;
  sender: 'bot';
  text: string;
  toolCallExecuted?: {
    toolName: string;
    args: Record<string, any>;
  };
  summaryCards?: ToolExecutionResult['summaryCards'];
  tableData?: ToolExecutionResult['tableData'];
  isDisambiguation?: boolean;
  disambiguationPrompt?: string;
  disambiguationOptions?: ToolExecutionResult['disambiguationOptions'];
  clientNavigation?: ToolExecutionResult['clientNavigation'];
  startTask?: ToolExecutionResult['startTask'];
  quickChips?: { label: string; action: string; payload: any }[];
  timestamp: string;
}

export class SemanticRouterService {
  private apiKey: string | null = null;

  constructor() {
    this.apiKey = this.loadApiKey();
  }

  private loadApiKey(): string | null {
    // Check environment variable or browser localStorage
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('swarna_gemini_api_key');
      if (stored) return stored;
    }
    return (import.meta as any).env?.VITE_GEMINI_API_KEY || null;
  }

  public setApiKey(key: string) {
    this.apiKey = key;
    if (typeof window !== 'undefined') {
      localStorage.setItem('swarna_gemini_api_key', key);
    }
  }

  /**
   * Main entrypoint to process user message through semantic intent reasoning & function calling.
   */
  public async processUserMessage(
    userText: string,
    history: ChatMessage[],
    context: ErpContext
  ): Promise<SemanticRouteResponse> {
    const trimmed = userText.trim();
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Step 1: Attempt LLM API with Function Calling if API key is present
    if (this.apiKey) {
      try {
        const apiResult = await this.callGeminiApiWithTools(trimmed, history, context);
        if (apiResult) {
          return {
            ...apiResult,
            messageId: `bot-msg-${Date.now()}`,
            sender: 'bot',
            timestamp
          };
        }
      } catch (err) {
        console.warn('Gemini API call failed, falling back to embedded semantic reasoning engine:', err);
      }
    }

    // Step 2: High-Fidelity Embedded Semantic Function Calling Reasoning Engine
    // Evaluates sentence intent, entities, arithmetic goals, and context history
    const semanticDecision = this.analyzeSemanticIntent(trimmed, history, context);

    if (semanticDecision.functionName) {
      const toolResult = executeToolCall(
        semanticDecision.functionName,
        semanticDecision.arguments,
        context
      );

      return {
        messageId: `bot-msg-${Date.now()}`,
        sender: 'bot',
        text: toolResult.markdownText,
        toolCallExecuted: {
          toolName: semanticDecision.functionName,
          args: semanticDecision.arguments
        },
        summaryCards: toolResult.summaryCards,
        tableData: toolResult.tableData,
        isDisambiguation: toolResult.isDisambiguation,
        disambiguationPrompt: toolResult.disambiguationPrompt,
        disambiguationOptions: toolResult.disambiguationOptions,
        clientNavigation: toolResult.clientNavigation,
        startTask: toolResult.startTask,
        quickChips: toolResult.quickChips,
        timestamp
      };
    }

    // Default conversational reasoning response
    return {
      messageId: `bot-msg-${Date.now()}`,
      sender: 'bot',
      text: semanticDecision.directReply || `I understand your inquiry. How can I assist you further with branches, customers, Bhishi schemes, digital links, or sales billing?`,
      quickChips: semanticDecision.quickChips || [
        { label: '🏢 Compare Mumbai vs Pune', action: 'query', payload: 'Compare Mumbai vs Pune stock and collections' },
        { label: '🧮 All Counts & Balances', action: 'query', payload: 'Count all customers, stock, orders and show all balances' },
        { label: '🧾 Start Sales Billing (Q&A)', action: 'query', payload: 'Make a new sales bill' },
        { label: '🔗 Digital Stock Links', action: 'query', payload: 'Give digital stock link for Floral Bangle' },
      ],
      timestamp
    };
  }

  /**
   * Embedded Semantic Intent Classifier & Entity Extractor
   * Evaluates complete sentences, context, entities, and action verbs cleanly.
   */
  private analyzeSemanticIntent(
    text: string,
    _history: ChatMessage[],
    context: ErpContext
  ): {
    functionName?: string;
    arguments: Record<string, any>;
    directReply?: string;
    quickChips?: { label: string; action: string; payload: any }[];
  } {
    const lower = text.toLowerCase().trim();
    const norm = normalizeCopilotQuery(text);

    const hasAnalyticalVerb = /\b(compare|difference|diff|delta|calculate|calc|compute|count|how many|total|sum|balance|vs|versus|between|ratio)\b/i.test(norm);
    const hasLinkIntent = /\b(link|url|qr|share|namabh|digital stock|digital catalogue|enquire)\b/i.test(norm);
    const isExplicitNav =
      /^(go to|take me to|navigate|switch to|open|नेव्हिगेट|उघडा|खोलो)\b/i.test(lower) &&
      !hasAnalyticalVerb &&
      !hasLinkIntent &&
      !/\b(make|create|book|sell|enroll|start|new)\b/i.test(norm);

    const branchHits = ['mumbai', 'pune', 'thane', 'zaveri', 'naupada'].filter((b) => norm.includes(b));

    // Pre-match known customers so 2-customer balance comparison works cleanly
    const customerNames = (context.customers || []).map((c) => c.customer_name.toLowerCase());
    const debtorNames = (context.debtors || []).map((d) => d.customer_name.toLowerCase());
    const allCustNames = [...new Set([...customerNames, ...debtorNames])];
    const matchedCustCount = allCustNames.filter((cn) => {
      const clean = cn.replace(/\b(mr|mrs|ms|smt|shri)\.?\s*/g, '').trim();
      const first = clean.split(/\s+/)[0];
      return (clean.length >= 3 && norm.includes(clean)) || (first && first.length >= 4 && norm.includes(first));
    }).length;
    const hasMatchedCustomerName = matchedCustCount > 0;

    // ------------------------------------------------------------------------
    // V2 INTENT A: Today's & Upcoming Birthdays / Anniversaries
    // ------------------------------------------------------------------------
    if (/\b(birthday|anniversary)\b/i.test(norm) && !isExplicitNav) {
      const event_type =
        norm.includes('birthday') && !norm.includes('anniversary')
          ? 'birthday'
          : norm.includes('anniversary') && !norm.includes('birthday')
            ? 'anniversary'
            : 'both';
      const timeframe = /\b(upcoming|next|coming|week|month|soon)\b/i.test(norm) ? 'upcoming' : 'today';
      return {
        functionName: 'query_customer_celebrations',
        arguments: { event_type, timeframe, raw_query: text },
      };
    }

    // ------------------------------------------------------------------------
    // LIVE ALL INDIA BULLION RATES SEARCH (IBJA / MCX 24K / 22K / 18K / Silver)
    // ------------------------------------------------------------------------
    const asksBullionRate =
      !isExplicitNav &&
      !/\b(sell|sale bill|make a bill|create bill|purchase bill|order book|new order|record sale)\b/i.test(norm) &&
      (
        /\b(all india bullion|bullion rate|gold rate|silver rate|gold price|silver price|ibja|mcx rate|today.*gold.*rate|today.*silver.*rate|24k rate|22k rate|18k rate|916 rate|today rate|live rate|spot rate|bhav)\b/i.test(norm) ||
        (/\b(gold|silver|bullion|24k|22k|18k|916|999)\b/i.test(norm) && /\b(rate|price|rates|prices|spot|benchmark|today|भाव|दर)\b/i.test(norm))
      );
    if (asksBullionRate) {
      return {
        functionName: 'query_bullion_rates',
        arguments: { raw_query: text },
      };
    }

    // ------------------------------------------------------------------------
    // V2 INTENT B: Customer Payment Receivable / Outstanding Payment List
    // ------------------------------------------------------------------------
    const asksReceivable =
      (/\b(receivable|outstanding|recoverable|baaki|pending payment|payment pending|payment due from customer|due from customer)\b/i.test(norm) ||
        (/\bcustomer\b/.test(norm) && /\b(payment|receivable|outstanding|baaki)\b/.test(norm))) &&
      !(norm.includes('compare') && matchedCustCount >= 2);
    if (asksReceivable && !isExplicitNav) {
      return {
        functionName: 'query_customer_receivables',
        arguments: { raw_query: text },
      };
    }

    // ------------------------------------------------------------------------
    // V2 INTENT C: Branch-Aware Customer Count (1 sentence answer)
    // ------------------------------------------------------------------------
    const asksCustomerCountOnly =
      /\bcustomer\b/.test(norm) &&
      /\b(count|how many|total|number of)\b/.test(norm) &&
      !/\b(all entities|all balance|everything|order|stock|vendor|bhishi|receivable|outstanding|pending)\b/.test(norm);
    if (asksCustomerCountOnly && !isExplicitNav) {
      return {
        functionName: 'query_customer_count',
        arguments: { raw_query: text },
      };
    }

    // ------------------------------------------------------------------------
    // INTENT 1: Bhishi Actions & Bhishi Pending Dues
    // ------------------------------------------------------------------------
    const mentionsBhishi = /\b(bhishi|gold scheme|saving scheme|swarna nidhi|suvarna kalash|भिशी|सुवर्ण ठेव)\b/i.test(norm);
    if (mentionsBhishi && !isExplicitNav) {
      if (/\b(book|order|create order|place order|ऑर्डर)\b/i.test(norm)) {
        return {
          functionName: 'manage_bhishi_scheme',
          arguments: { action: 'book_order_from_bhishi', raw_query: text },
        };
      }
      if (/\b(enroll|join|add|register|new member|passbook)\b/i.test(norm)) {
        return {
          functionName: 'manage_bhishi_scheme',
          arguments: { action: 'enroll_member', raw_query: text },
        };
      }
      if (/\b(due|pending|overdue|unpaid|missed|late|defaulter|left)\b/i.test(norm)) {
        return {
          functionName: 'query_bhishi_due',
          arguments: { raw_query: text },
        };
      }
      if (/\bmatured\b/i.test(norm)) {
        return {
          functionName: 'manage_bhishi_scheme',
          arguments: { action: 'matured_list', raw_query: text },
        };
      }
      return {
        functionName: 'manage_bhishi_scheme',
        arguments: { action: 'summary', raw_query: text },
      };
    }

    // ------------------------------------------------------------------------
    // V2 INTENT D: Karagir Pending Orders (Count, Qtys, Status & Duration)
    // ------------------------------------------------------------------------
    const asksKaragirPending =
      !hasLinkIntent &&
      !isExplicitNav &&
      (/\bkaragir\b/.test(norm) && /\b(pending|order|due|workshop|open|queue|status|duration|how long|active)\b/.test(norm));
    if (asksKaragirPending) {
      return {
        functionName: 'query_karagir_pending_orders',
        arguments: { raw_query: text },
      };
    }

    // ------------------------------------------------------------------------
    // V2 INTENT E: URD Collection Reports (Today / Yesterday / Month / Specific Date)
    // ------------------------------------------------------------------------
    const isRefineryCreate = /\b(make|create|new|add|record|start)\b.*\b(refinery|melting voucher|scrap melting)\b/i.test(norm);
    const asksUrdReport =
      !isExplicitNav &&
      !isRefineryCreate &&
      (/\burd\b|\bold gold\b|\bscrap gold\b/.test(norm) &&
        /\b(today|yesterday|month|collected|collection|report|total|how much|what|show|list|give|on|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2})\b/.test(norm));
    if (asksUrdReport) {
      return {
        functionName: 'query_urd_collections',
        arguments: { raw_query: text },
      };
    }

    // ------------------------------------------------------------------------
    // INTENT 2: Guided Sales POS, Custom Order & Inventory Workflows (Q&A)
    // ------------------------------------------------------------------------
    const isSalesExecution =
      (/\b(make|create|new|generate|perform|do|start|prepare|record|raise|issue)\b/i.test(norm) &&
        /\b(sale|sales|bill|invoice|pos|billing|transaction)\b/i.test(norm)) ||
      (/\b(sell|selling|bill this|bill to)\b/i.test(norm) && !/\b(total sales|today sales|my sales)\b/i.test(norm));

    if (isSalesExecution && !isExplicitNav) {
      return {
        functionName: 'start_transaction_workflow',
        arguments: { task_type: 'sales_invoice', raw_query: text },
      };
    }

    const isOrderExecution =
      (/\b(book|create|new|place|make|take|start)\b/i.test(norm) && /\border\b/i.test(norm)) ||
      /\border booking\b/i.test(norm);
    if (isOrderExecution && !isExplicitNav) {
      return {
        functionName: 'start_transaction_workflow',
        arguments: { task_type: 'order_booking', raw_query: text },
      };
    }

    if (!isExplicitNav && /\b(new|create|make|add|record|start)\b/i.test(norm)) {
      if (/\b(purchase inward|purchase bill|add purchase)\b/i.test(norm)) {
        return { functionName: 'start_transaction_workflow', arguments: { task_type: 'purchase_inward', raw_query: text } };
      }
      if (/\b(barcode|generate tag|new tag)\b/i.test(norm)) {
        return { functionName: 'start_transaction_workflow', arguments: { task_type: 'barcode_generate', raw_query: text } };
      }
      if (isRefineryCreate) {
        return { functionName: 'start_transaction_workflow', arguments: { task_type: 'refinery_melting', raw_query: text } };
      }
      if (/\b(expense voucher|daybook voucher|galla voucher)\b/i.test(norm)) {
        return { functionName: 'start_transaction_workflow', arguments: { task_type: 'daybook_expense', raw_query: text } };
      }
    }

    // ------------------------------------------------------------------------
    // INTENT 3: Specific Digital Stock, Catalogue, Namabh & Portal URLs
    // ------------------------------------------------------------------------
    if (
      hasLinkIntent ||
      norm.includes('catalogue') ||
      norm.includes('catalog') ||
      norm.includes('vendor portal') ||
      norm.includes('karagir portal')
    ) {
      if (!isExplicitNav) {
        return {
          functionName: 'get_digital_links',
          arguments: { raw_query: text },
        };
      }
    }

    // ------------------------------------------------------------------------
    // INTENT 4: Multi-Branch Calculations, Comparisons & Consolidated Summary
    // ------------------------------------------------------------------------
    const mentionsBranch = /\b(branch|branches|showroom|consolidated|शाखा)\b/i.test(norm);
    if ((mentionsBranch || branchHits.length >= 2 || (branchHits.length === 1 && (hasAnalyticalVerb || /\b(stock|collection|cash|order|purchase|detail|summary|report|performance)\b/i.test(norm)))) && !isExplicitNav) {
      return {
        functionName: 'calculate_branches',
        arguments: {
          branch_a: branchHits[0],
          branch_b: branchHits[1],
          raw_query: text,
        },
      };
    }

    // ------------------------------------------------------------------------
    // INTENT 5: Customers, All Counts & Balances, Financials, GST & Calculator
    // ------------------------------------------------------------------------
    const mentionsFinancialStmt = /\b(trial balance|profit\s*&?\s*loss|p&l|balance sheet|financial statement)\b/i.test(norm);
    if (mentionsFinancialStmt && !isExplicitNav) {
      return {
        functionName: 'query_customers_and_balances',
        arguments: { scope: 'financial_statements', raw_query: text },
      };
    }

    const mentionsLowStock = /\b(low stock|refill|shortage|deficit|min limit|minimum stock|restock)\b/i.test(norm);
    if (mentionsLowStock && !isExplicitNav) {
      return {
        functionName: 'query_customers_and_balances',
        arguments: { scope: 'low_stock', raw_query: text },
      };
    }

    const mentionsGstSummary = /\b(input itc|output gst|net gst|gst ledger|gst payable|cgst|sgst|igst)\b/i.test(norm);
    if (mentionsGstSummary && !isExplicitNav) {
      return {
        functionName: 'query_customers_and_balances',
        arguments: { scope: 'gst_summary', raw_query: text },
      };
    }

    const mentionsCountsOrBalances =
      /\b(count|all balance|balance|debtor|debtors|creditor|creditors|customer|cash in hand|bank balance|cashflow|liquidity|pending gold|referred by|pan no|pan number|how many|everything|all entities)\b/i.test(norm);

    if (mentionsCountsOrBalances || hasMatchedCustomerName) {
      if (!isExplicitNav) {
        return {
          functionName: 'query_customers_and_balances',
          arguments: {
            scope: hasMatchedCustomerName ? 'customer_detail' : 'all_counts_and_balances',
            raw_query: text,
          },
        };
      }
    }

    const hasWeightUnit = /(\d+(?:\.\d+)?)\s*(?:gm|gms|gram|grams|g)\b/i.test(lower);
    if (hasWeightUnit || (/\b(calculate|calc|estimate|rate|quote|making)\b/i.test(norm) && /\b(gold|silver|22k|24k|18k|gst)\b/i.test(norm))) {
      return {
        functionName: 'query_customers_and_balances',
        arguments: { scope: 'math_quote', raw_query: text },
      };
    }

    // ------------------------------------------------------------------------
    // INTENT 6: UI Navigation & Screen Redirection
    // ------------------------------------------------------------------------
    const isNavigation =
      isExplicitNav ||
      lower.includes('screen') ||
      lower.includes('page');

    if (isNavigation) {
      if (lower.includes('branch') || lower.includes('शाखा')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'branches', confirmation_message: 'Redirecting you to **Multi-Branch Consolidated & Branch-Wise Hub**...' }
        };
      }
      if (lower.includes('catalogue') || lower.includes('catalog') || lower.includes('कॅटलॉग')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'catalogue', confirmation_message: 'Redirecting you to **Digital Jewellery Catalogue Manager**...' }
        };
      }
      if (lower.includes('customer master') || lower.includes('customers')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'customer_master', confirmation_message: 'Redirecting you to **Customer Master Directory**...' }
        };
      }
      if (lower.includes('low stock') || lower.includes('refill')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'stock_refill', confirmation_message: 'Redirecting you to **Low Stock Refill & Vendor Alerts**...' }
        };
      }
      if (lower.includes('pos') || lower.includes('sale') || lower.includes('bill') || lower.includes('invoice') || lower.includes('विक्री')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'sales_invoice', confirmation_message: 'Redirecting you to **Sales POS Counter & Hallmarking Billing** (F4)...' }
        };
      }
      if (lower.includes('purchase') || lower.includes('inward') || lower.includes('lot') || lower.includes('खरेदी')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'purchase', confirmation_message: 'Redirecting you to **Purchase Inward & Supplier Lot Entry** (F5)...' }
        };
      }
      if (lower.includes('vendor') || lower.includes('supplier') || lower.includes('व्हेंडर') || lower.includes('सप्लायर')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'vendor_master', confirmation_message: 'Redirecting you to **Vendor & Supplier Master** (Alt+V)...' }
        };
      }
      if (lower.includes('order') || lower.includes('booking') || lower.includes('ऑर्डर')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'new_order', confirmation_message: 'Redirecting you to **Custom Order Booking** (F7)...' }
        };
      }
      if (lower.includes('daybook') || lower.includes('day book') || lower.includes('till') || lower.includes('cash counter') || lower.includes('गल्ला')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'day_book', confirmation_message: 'Redirecting you to **Day Book Register & Cash Counter** (F10)...' }
        };
      }
      if (lower.includes('stock') || lower.includes('inventory') || lower.includes('स्टॉक')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'stock_report', confirmation_message: 'Redirecting you to **Live Stock Report & Metal Valuation** (F9)...' }
        };
      }
      if (lower.includes('barcode') || lower.includes('tag') || lower.includes('label') || lower.includes('बारकोड')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'barcode', confirmation_message: 'Redirecting you to **Barcode Studio & Tag Printing** (F3)...' }
        };
      }
      if (lower.includes('refinery') || lower.includes('melting') || lower.includes('urd') || lower.includes('रिफायनरी')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'refinery_in', confirmation_message: 'Redirecting you to **Refinery & Old Gold Melting** (F6)...' }
        };
      }
      if (lower.includes('ledger') || lower.includes('account display') || lower.includes('लेजर')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'account_display', confirmation_message: 'Redirecting you to **Multi-Account T-Ledger Display** (F8)...' }
        };
      }
      if (lower.includes('debtor') || lower.includes('credit') || lower.includes('udhari') || lower.includes('उधारी')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'book_display', confirmation_message: 'Redirecting you to **Sundry Debtors & Outstanding Credit Book** (F11)...' }
        };
      }
      if (lower.includes('scheme') || lower.includes('bhishi') || lower.includes('भिशी')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'gold_scheme', confirmation_message: 'Redirecting you to **Swarna Nidhi Gold Savings Scheme**...' }
        };
      }
      if (lower.includes('dashboard') || lower.includes('home') || lower.includes('डॅशबोर्ड')) {
        return {
          functionName: 'navigate_ui',
          arguments: { route_name: 'dashboard', confirmation_message: 'Redirecting you to **Executive Dashboard & Live Bullion Monitor**...' }
        };
      }
    }

    // ------------------------------------------------------------------------
    // INTENT 7: Sales Queries, Turnover, Analytics, Margins (typo tolerant)
    // ------------------------------------------------------------------------
    const isSalesQuery =
      norm.includes('sales') ||
      norm.includes('sale') ||
      norm.includes('turnover') ||
      norm.includes('revenue') ||
      norm.includes('average order') ||
      norm.includes('aov') ||
      norm.includes('margin') ||
      norm.includes('gst') ||
      lower.includes('विक्री') ||
      lower.includes('उलाढाल');

    if (isSalesQuery) {
      let dateRange = 'today';
      if (/\b(all|recent|history)\b/.test(norm)) dateRange = 'all';
      else if (norm.includes('yesterday') || lower.includes('काल')) dateRange = 'yesterday';
      else if (norm.includes('this week') || norm.includes('week') || lower.includes('आठवडा')) dateRange = 'this_week';
      else if (norm.includes('this month') || norm.includes('month') || lower.includes('महिना')) dateRange = 'this_month';

      let category = 'All';
      if (norm.includes('gold') || lower.includes('सोने')) category = 'Gold';
      if (norm.includes('silver') || lower.includes('चांदी')) category = 'Silver';
      if (norm.includes('diamond') || lower.includes('हिरे')) category = 'Diamond';

      let paymentMode = 'All';
      if (norm.includes('cash') || lower.includes('रोख')) paymentMode = 'Cash';
      if (norm.includes('upi') || norm.includes('gpay')) paymentMode = 'UPI';
      if (norm.includes('card')) paymentMode = 'Card';

      return {
        functionName: 'query_sales_data',
        arguments: {
          date_range: dateRange,
          category,
          payment_mode: paymentMode,
          raw_query: text,
          calculations: ['total_revenue', 'gross_margin', 'average_order_value', 'tax_total', 'item_count']
        }
      };
    }

    // ------------------------------------------------------------------------
    // INTENT 8: Vendor & Supplier Searches
    // ------------------------------------------------------------------------
    const isVendorQuery =
      lower.includes('vendor') ||
      lower.includes('supplier') ||
      lower.includes('dealer') ||
      lower.includes('manufacturer') ||
      lower.includes('casting') ||
      lower.includes('mahalaxmi') ||
      lower.includes('navkar') ||
      lower.includes('om sai') ||
      lower.includes('wholesaler') ||
      lower.includes('सप्लायर') ||
      lower.includes('व्हेंडर') ||
      lower.includes('व्यापारी');

    if (isVendorQuery) {
      let queryTerm = text
        .replace(/search for vendor|search vendor|find supplier|find vendor|lookup vendor|vendor|supplier|व्हेंडर|सप्लायर/gi, '')
        .trim();

      if (!queryTerm || queryTerm.length < 2) {
        queryTerm = 'Rajesh';
      }

      return {
        functionName: 'search_vendor',
        arguments: {
          query: queryTerm,
          fields: ['vendor_name', 'contact_person', 'phone', 'category', 'city', 'gstin', 'cash_balance', 'metal_balance']
        }
      };
    }

    // ------------------------------------------------------------------------
    // INTENT 9: Order Lookup & Tracking
    // ------------------------------------------------------------------------
    const isOrderQuery =
      lower.includes('order') ||
      lower.includes('tracking') ||
      lower.includes('delivery') ||
      lower.includes('ord-') ||
      lower.includes('bridal necklace') ||
      lower.includes('ऑर्डर');

    if (isOrderQuery) {
      const orderIdMatch = text.match(/ORD-[\w-]+|\b\d{3,4}\b/i);
      const customerMatch = text.match(/sunita|ananya|ramesh|deshmukh|joshi|kulkarni|patil/i);

      return {
        functionName: 'lookup_order',
        arguments: {
          order_id: orderIdMatch ? orderIdMatch[0] : undefined,
          customer_id: customerMatch ? customerMatch[0] : undefined,
          status: 'All'
        }
      };
    }

    // Intelligent Clarification Fallback (Rule #10 — never guess or fabricate)
    return {
      arguments: {},
      directReply: `I couldn't understand your query. Could you please clarify?

Could you specify which detail you are looking for?
- **Customers & Celebrations:** Today/upcoming birthdays or anniversaries, customer count by branch, or total customer receivables?
- **Sales & URD Reports:** Today's sales breakdown, or URD collected today / yesterday / this month / a specific date?
- **Schemes & Workshop:** Pending Bhishi installments, or Karagir-wise pending orders?`,
      quickChips: [
        { label: '🎂 Birthdays Today', action: 'query', payload: 'Whose birthday is today?' },
        { label: '💳 Customer Receivables', action: 'query', payload: 'How much payment is receivable from customers?' },
        { label: '📊 Today’s Sales', action: 'query', payload: "What are my today's sales?" },
        { label: '🪙 Bhishi Due List', action: 'query', payload: 'Which Bhishi payments are due?' },
        { label: '🔨 Karagir Pending Orders', action: 'query', payload: 'Show pending orders at Karagirs' },
      ]
    };
  }

  /**
   * Calls Google Gemini API with native Function Calling tools
   */
  private async callGeminiApiWithTools(
    prompt: string,
    history: ChatMessage[],
    context: ErpContext
  ): Promise<SemanticRouteResponse | null> {
    if (!this.apiKey) return null;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${this.apiKey}`;

    const systemInstruction = {
      role: 'user',
      parts: [
        {
          text: `You are Swarna AI ERP Copilot v2 for Jewellery ERP.
Automatically correct spelling/grammar mistakes internally and invoke the matching tool:
1. query_customer_celebrations: today or upcoming customer birthdays & anniversaries with phone numbers.
2. query_customer_count: customer count in 1 sentence for logged-in branch or requested multi-branches.
3. query_customer_receivables: total customer payment receivable for branch(es) with clickable card to pending payment list.
4. query_bhishi_due: list customers with pending/due Bhishi installments.
5. query_sales_data: today/yesterday/monthly/date-specific real sales total + sold item qty/amount breakdown.
6. query_urd_collections: today, yesterday, specific date, or this month gathered URD reports.
7. query_karagir_pending_orders: Karagir-wise pending order count, details, qty, status & pending duration.
8. calculate_branches: multi-branch comparisons & deltas (Mumbai vs Pune vs Thane).
9. query_customers_and_balances: all counts & balances, customer 360, Trial Balance, P&L, Balance Sheet, Low Stock, GST, or quotes.
10. manage_bhishi_scheme: Bhishi plan summary, enrollment, or booking orders from Bhishi.
11. get_digital_links: digital stock item URLs, Namabh links, shop catalogue URLs, partner portals.
12. start_transaction_workflow: Sales billing / Custom Order / Purchase / Barcode / Refinery Q&A.
13. search_vendor, 14. lookup_order, 15. navigate_ui.

Logged-in Branch ID: ${context.userBranchId || context.selectedBranch || 'all'} (${context.branchName || 'All Branches'}). Live Rates: 24K=₹${context.gold24kRate}/g, 22K=₹${context.gold22kRate}/g, Silver=₹${context.silverRate}/g.
NEVER fabricate customers, mobile numbers, dates, counts, sales, or balances. If the user's request is unclear or ambiguous, respond starting with: "I couldn't understand your query. Could you please clarify?" and ask concise follow-up questions.`
        }
      ]
    };

    const contents = [
      systemInstruction,
      ...history.slice(-6).map((m) => ({
        role: m.sender === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }]
      })),
      {
        role: 'user',
        parts: [{ text: prompt }]
      }
    ];

    const toolsPayload = [
      {
        functionDeclarations: ERP_TOOL_DECLARATIONS
      }
    ];

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents,
        tools: toolsPayload
      })
    });

    if (!response.ok) {
      throw new Error(`Gemini API returned status ${response.status}`);
    }

    const data = await response.json();
    const candidate = data.candidates?.[0];
    const functionCall = candidate?.content?.parts?.find((p: any) => p.functionCall)?.functionCall;

    if (functionCall) {
      const mergedArgs = { ...(functionCall.args || {}), raw_query: (functionCall.args as any)?.raw_query || prompt };
      const toolResult = executeToolCall(functionCall.name, mergedArgs, context);
      return {
        messageId: `bot-msg-${Date.now()}`,
        sender: 'bot',
        text: toolResult.markdownText,
        toolCallExecuted: {
          toolName: functionCall.name,
          args: mergedArgs
        },
        summaryCards: toolResult.summaryCards,
        tableData: toolResult.tableData,
        isDisambiguation: toolResult.isDisambiguation,
        disambiguationPrompt: toolResult.disambiguationPrompt,
        disambiguationOptions: toolResult.disambiguationOptions,
        clientNavigation: toolResult.clientNavigation,
        startTask: toolResult.startTask,
        quickChips: toolResult.quickChips,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
    }

    const modelText = candidate?.content?.parts?.find((p: any) => p.text)?.text;
    if (modelText) {
      return {
        messageId: `bot-msg-${Date.now()}`,
        sender: 'bot',
        text: modelText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
    }

    return null;
  }
}

export const semanticRouter = new SemanticRouterService();
