/**
 * Tool Schemas and Function Declarations for Swarna AI ERP Copilot
 * Fully compliant with Google Gemini API Function Calling & OpenAI Tool Call format.
 */

export interface FunctionParameterSchema {
  type: 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';
  description?: string;
  enum?: string[];
  items?: FunctionParameterSchema;
  properties?: Record<string, FunctionParameterSchema>;
  required?: string[];
}

export interface FunctionDeclaration {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, FunctionParameterSchema>;
    required?: string[];
  };
}

export interface ToolDefinition {
  type: 'function';
  function: FunctionDeclaration;
}

// ============================================================================
// 1. query_sales_data
// ============================================================================
export const QUERY_SALES_DATA_SCHEMA: FunctionDeclaration = {
  name: 'query_sales_data',
  description: 'Evaluates sales inquiries, performs arithmetic & financial aggregations (totals, gross margins, average order value, GST breakdown, item counts), and returns structured tabular sales data with analytics summaries.',
  parameters: {
    type: 'object',
    properties: {
      date_range: {
        type: 'string',
        description: 'Time window for sales: "today", "yesterday", "this_week", "last_week", "this_month", "last_month", "all_time", or specific date "YYYY-MM-DD"',
        enum: ['today', 'yesterday', 'this_week', 'last_week', 'this_month', 'last_month', 'all_time']
      },
      category: {
        type: 'string',
        description: 'Filter by jewellery product category: "Gold", "Silver", "Diamond", "Platinum", "Imitation", or "All"',
        enum: ['Gold', 'Silver', 'Diamond', 'Platinum', 'Imitation', 'All']
      },
      payment_mode: {
        type: 'string',
        description: 'Filter by settlement method: "Cash", "UPI", "Card", "NEFT/RTGS", "Split", "Old Gold Exchange", or "All"',
        enum: ['Cash', 'UPI', 'Card', 'NEFT/RTGS', 'Split', 'Old Gold Exchange', 'All']
      },
      min_amount: {
        type: 'number',
        description: 'Minimum transaction invoice amount in INR'
      },
      max_amount: {
        type: 'number',
        description: 'Maximum transaction invoice amount in INR'
      },
      salesman: {
        type: 'string',
        description: 'Filter by staff salesman name or employee code'
      },
      calculations: {
        type: 'array',
        items: {
          type: 'string',
          enum: ['total_revenue', 'gross_margin', 'average_order_value', 'item_count', 'tax_total', 'metal_weight_sold']
        },
        description: 'Specific arithmetic metrics to aggregate and display in summary cards'
      },
      group_by: {
        type: 'string',
        description: 'Dimension to group aggregated rows by: "category", "payment_mode", "date", "salesman"',
        enum: ['category', 'payment_mode', 'date', 'salesman']
      }
    },
    required: []
  }
};

// ============================================================================
// 2. search_vendor
// ============================================================================
export const SEARCH_VENDOR_SCHEMA: FunctionDeclaration = {
  name: 'search_vendor',
  description: 'Looks up bullion suppliers, manufacturers, casting units, and jewellery vendors matching partial criteria (name, contact phone, city, category, GSTIN, credit status, or metal balance).',
  parameters: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'Search string matching vendor name, contact person, phone number, GSTIN, or city (e.g. "Rajesh", "Zaveri", "9820", "Bullion")'
      },
      category: {
        type: 'string',
        description: 'Vendor classification filter',
        enum: ['Bullion Dealer', 'Manufacturer', 'Casting Unit', 'Diamond Merchant', 'Silver Artisan', 'All']
      },
      has_balance: {
        type: 'boolean',
        description: 'If true, filter only vendors with outstanding metal/cash balances'
      },
      fields: {
        type: 'array',
        items: {
          type: 'string',
          enum: ['vendor_name', 'contact_person', 'phone', 'category', 'city', 'gstin', 'cash_balance', 'metal_balance', 'status']
        },
        description: 'Specific fields to return in the directory report'
      }
    },
    required: ['query']
  }
};

// ============================================================================
// 3. lookup_order
// ============================================================================
export const LOOKUP_ORDER_SCHEMA: FunctionDeclaration = {
  name: 'lookup_order',
  description: 'Retrieves custom customer bridal & jewellery order details, workshop stage progress, Karagir job cards, promised delivery dates, and pending balance amounts.',
  parameters: {
    type: 'object',
    properties: {
      order_id: {
        type: 'string',
        description: 'Order ID or booking reference number (e.g. "ORD-2026-108", "904", "108")'
      },
      status: {
        type: 'string',
        description: 'Filter orders by workflow status',
        enum: ['Booked', 'In Workshop', 'Casting Completed', 'Stone Setting', 'Polishing', 'Ready', 'Delivered', 'Cancelled', 'All']
      },
      customer_id: {
        type: 'string',
        description: 'Customer account ID, customer name, or mobile phone number'
      },
      date_range: {
        type: 'string',
        description: 'Delivery due time filter: "today", "this_week", "overdue", "all"',
        enum: ['today', 'this_week', 'overdue', 'all']
      },
      karagir_name: {
        type: 'string',
        description: 'Filter orders assigned to a specific Karagir or goldsmith workshop'
      }
    },
    required: []
  }
};

// ============================================================================
// 4. navigate_ui
// ============================================================================
export const NAVIGATE_UI_SCHEMA: FunctionDeclaration = {
  name: 'navigate_ui',
  description: 'Emits direct client-side programmatic navigation events to redirect the user to specific application screens, modules, or views inside Swarna ERP.',
  parameters: {
    type: 'object',
    properties: {
      route_name: {
        type: 'string',
        description: 'Destination ERP section identifier',
        enum: [
          'dashboard',
          'sales_invoice',
          'purchase',
          'barcode',
          'item_creation',
          'new_order',
          'refinery_in',
          'account_master',
          'vendor_master',
          'karagir_master',
          'customer_master',
          'day_book',
          'stock_report',
          'stock_refill',
          'account_display',
          'book_display',
          'branches',
          'catalogue',
          'gold_scheme',
          'messenger',
          'backup',
          'settings',
          'field_dictionary'
        ]
      },
      params: {
        type: 'object',
        properties: {
          subView: { type: 'string', description: 'Specific tab or sub-view inside the module' },
          filter: { type: 'string', description: 'Initial filter or search keyword to apply on the target screen' },
          id: { type: 'string', description: 'Entity record ID to focus on' }
        },
        description: 'Optional navigation parameters and deep-linking arguments'
      },
      confirmation_message: {
        type: 'string',
        description: 'User-facing confirmation message explaining where they are being redirected'
      }
    },
    required: ['route_name']
  }
};

// ============================================================================
// 5. calculate_branches
// ============================================================================
export const CALCULATE_BRANCHES_SCHEMA: FunctionDeclaration = {
  name: 'calculate_branches',
  description: 'Compares branches (Mumbai, Pune, Thane), computes consolidated or branch-wise totals, and calculates arithmetic differences/ratios for stock valuation, collections, cashflow, orders, and purchases.',
  parameters: {
    type: 'object',
    properties: {
      branch_a: { type: 'string', description: 'First branch name/id (e.g. "mumbai", "pune", "thane") or "all"' },
      branch_b: { type: 'string', description: 'Optional second branch name/id for direct side-by-side comparison & delta math' },
      metric: {
        type: 'string',
        description: 'Focus metric: "all", "stock", "sales", "collections", "cashflow", "orders", "purchases"',
        enum: ['all', 'stock', 'sales', 'collections', 'cashflow', 'orders', 'purchases']
      }
    },
    required: []
  }
};

// ============================================================================
// 6. query_customers_and_balances
// ============================================================================
export const QUERY_CUSTOMERS_AND_BALANCES_SCHEMA: FunctionDeclaration = {
  name: 'query_customers_and_balances',
  description: 'Looks up customer records, calculates all ERP entity counts & account balances (Debtors, Creditors, Cash, Bank, Stock, GST ITC/Output, Trial Balance, P&L, Balance Sheet), and computes cross-customer or cross-account totals and differences.',
  parameters: {
    type: 'object',
    properties: {
      customer_query: { type: 'string', description: 'Optional customer name, mobile, code, or PAN' },
      compare_customer: { type: 'string', description: 'Optional second customer name for balance difference comparison' },
      scope: {
        type: 'string',
        description: '"all_counts_and_balances", "customer_detail", "financial_statements", "low_stock", "gst_summary", "math_quote"',
        enum: ['all_counts_and_balances', 'customer_detail', 'financial_statements', 'low_stock', 'gst_summary', 'math_quote']
      },
      weight_gm: { type: 'number', description: 'Optional weight in grams for bullion/making/GST quote calculation' },
      purity_pct: { type: 'number', description: 'Optional purity percentage (e.g. 91.6, 99.5, 75)' },
      making_per_gm: { type: 'number', description: 'Optional making charges per gram in INR' }
    },
    required: []
  }
};

// ============================================================================
// 7. manage_bhishi_scheme
// ============================================================================
export const MANAGE_BHISHI_SCHEME_SCHEMA: FunctionDeclaration = {
  name: 'manage_bhishi_scheme',
  description: 'Inspects Swarna Nidhi / Suvarna Kalash Bhishi Gold Scheme plans & member balances, filters matured vs active members, initiates member enrollment, or starts a custom order booking funded from Bhishi scheme accumulated balance.',
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        description: '"summary", "member_lookup", "book_order_from_bhishi", "enroll_member", "matured_list"',
        enum: ['summary', 'member_lookup', 'book_order_from_bhishi', 'enroll_member', 'matured_list']
      },
      member_query: { type: 'string', description: 'Customer/member name, phone, or member number' },
      item_name: { type: 'string', description: 'Custom ornament name when booking an order from Bhishi scheme' },
      approx_wt: { type: 'number', description: 'Target weight in grams for Bhishi-funded order' }
    },
    required: []
  }
};

// ============================================================================
// 8. get_digital_links
// ============================================================================
export const GET_DIGITAL_LINKS_SCHEMA: FunctionDeclaration = {
  name: 'get_digital_links',
  description: 'Generates specific clickable & copyable URLs for shop Digital Jewellery Catalogues, individual Digital Stock items (public catalogue link & Namabh salesman inspector link), WhatsApp share URLs, and Vendor/Karagir Partner Portals.',
  parameters: {
    type: 'object',
    properties: {
      item_query: { type: 'string', description: 'Ornament name, barcode TAG-*, item ID (e.g. stk-1), or "all"' },
      shop_query: { type: 'string', description: 'Shop/branch slug or city (e.g. "mumbai", "pune", "thane", "all")' },
      link_type: {
        type: 'string',
        description: '"stock_item", "shop_catalogue", "partner_portal", "all"',
        enum: ['stock_item', 'shop_catalogue', 'partner_portal', 'all']
      }
    },
    required: []
  }
};

// ============================================================================
// 9. start_transaction_workflow
// ============================================================================
export const START_TRANSACTION_WORKFLOW_SCHEMA: FunctionDeclaration = {
  name: 'start_transaction_workflow',
  description: 'Launches an interactive guided Q&A workflow for performing Sales POS billing, Custom Order Booking, Bhishi Scheme enrollment, Purchase Inward, Barcode generation, or Refinery melting—automatically pre-filling any user-provided details and asking questions only for missing required fields.',
  parameters: {
    type: 'object',
    properties: {
      task_type: {
        type: 'string',
        enum: ['sales_invoice', 'order_booking', 'bhishi_enroll', 'purchase_inward', 'barcode_generate', 'refinery_melting', 'account_create', 'daybook_expense']
      },
      prefilled_data: {
        type: 'object',
        description: 'Partial transaction values extracted from the user message (customer_name, phone, item_name, net_wt, rate, making_per_gm, old_gold_amount, advance_amount, payment_mode, delivery_date, etc.)'
      }
    },
    required: ['task_type']
  }
};

// ============================================================================
// 10. query_customer_celebrations (Today/Upcoming Birthdays & Anniversaries)
// ============================================================================
export const QUERY_CUSTOMER_CELEBRATIONS_SCHEMA: FunctionDeclaration = {
  name: 'query_customer_celebrations',
  description: 'Lists customers celebrating birthdays or anniversaries today or within the upcoming 30 days, along with their mobile numbers and dates.',
  parameters: {
    type: 'object',
    properties: {
      event_type: { type: 'string', enum: ['birthday', 'anniversary', 'both'] },
      timeframe: { type: 'string', enum: ['today', 'upcoming'] },
    },
    required: [],
  },
};

// ============================================================================
// 11. query_customer_count (Branch-Aware Customer Count)
// ============================================================================
export const QUERY_CUSTOMER_COUNT_SCHEMA: FunctionDeclaration = {
  name: 'query_customer_count',
  description: 'Returns the exact customer count in a single sentence for the logged-in user branch, or combined/individual counts across two or more requested branches.',
  parameters: {
    type: 'object',
    properties: {
      raw_query: { type: 'string', description: 'Original user query mentioning branch names if any' },
    },
    required: [],
  },
};

// ============================================================================
// 12. query_bhishi_due (Bhishi Pending / Due Installments)
// ============================================================================
export const QUERY_BHISHI_DUE_SCHEMA: FunctionDeclaration = {
  name: 'query_bhishi_due',
  description: 'Lists Bhishi / Gold Savings Scheme customers whose monthly installments are currently due or pending.',
  parameters: { type: 'object', properties: {}, required: [] },
};

// ============================================================================
// 13. query_urd_collections (Today / Specific Date / Yesterday / This Month)
// ============================================================================
export const QUERY_URD_COLLECTIONS_SCHEMA: FunctionDeclaration = {
  name: 'query_urd_collections',
  description: 'Reports real URD (old gold scrap/exchange) collection totals, transactions, and customer info for today, yesterday, this month, or a specific date.',
  parameters: {
    type: 'object',
    properties: {
      raw_query: { type: 'string', description: 'Original user query containing date/period and branch info' },
    },
    required: [],
  },
};

// ============================================================================
// 14. query_karagir_pending_orders (Karagir-Wise Pending Orders & Durations)
// ============================================================================
export const QUERY_KARAGIR_PENDING_ORDERS_SCHEMA: FunctionDeclaration = {
  name: 'query_karagir_pending_orders',
  description: 'Displays a Karagir-wise breakdown of pending workshop orders with pending count, order details, pending qty, status, and pending duration.',
  parameters: {
    type: 'object',
    properties: {
      raw_query: { type: 'string' },
    },
    required: [],
  },
};

// ============================================================================
// 15. query_customer_receivables (Branch-Aware Receivable + Drill-down Card)
// ============================================================================
export const QUERY_CUSTOMER_RECEIVABLES_SCHEMA: FunctionDeclaration = {
  name: 'query_customer_receivables',
  description: 'Calculates total outstanding payment receivable from customers for the logged-in or requested branch(es), returning a clickable summary card leading to customer-wise pending payments.',
  parameters: {
    type: 'object',
    properties: {
      raw_query: { type: 'string' },
    },
    required: [],
  },
};

export const QUERY_BULLION_RATES_SCHEMA: FunctionDeclaration = {
  name: 'query_bullion_rates',
  description: 'Returns live All India Bullion Spot (IBJA / MCX) rates for 24K, 22K, 18K, 14K Gold and Fine Silver 999/925 per gram, per 10g, per Tola, per Kg, and inclusive of 3% GST.',
  parameters: {
    type: 'object',
    properties: {
      raw_query: { type: 'string', description: 'Original user query asking for bullion / gold / silver rate' },
    },
    required: [],
  },
};

// ============================================================================
// Array of all Tools for LLM Function Calling Registration
// ============================================================================
export const ERP_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  QUERY_SALES_DATA_SCHEMA,
  SEARCH_VENDOR_SCHEMA,
  LOOKUP_ORDER_SCHEMA,
  NAVIGATE_UI_SCHEMA,
  CALCULATE_BRANCHES_SCHEMA,
  QUERY_CUSTOMERS_AND_BALANCES_SCHEMA,
  MANAGE_BHISHI_SCHEME_SCHEMA,
  GET_DIGITAL_LINKS_SCHEMA,
  START_TRANSACTION_WORKFLOW_SCHEMA,
  QUERY_CUSTOMER_CELEBRATIONS_SCHEMA,
  QUERY_CUSTOMER_COUNT_SCHEMA,
  QUERY_BHISHI_DUE_SCHEMA,
  QUERY_URD_COLLECTIONS_SCHEMA,
  QUERY_KARAGIR_PENDING_ORDERS_SCHEMA,
  QUERY_CUSTOMER_RECEIVABLES_SCHEMA,
  QUERY_BULLION_RATES_SCHEMA,
];

export const ERP_TOOLS: ToolDefinition[] = ERP_TOOL_DECLARATIONS.map((fn) => ({
  type: 'function',
  function: fn,
}));
