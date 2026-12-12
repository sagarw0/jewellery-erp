// ==============================================================================
// SWARNA JEWELLERY ERP - LOCAL DATABASE SERVICE (SERVICE ADAPTER)
// Bridges service callers to the canonical @/db repository layer
// ==============================================================================

export { db, localDb, TableRepository } from '../db/database';
export type { TableName, TableRecordMapping, DatabaseExportPayload } from '../db/schema';
