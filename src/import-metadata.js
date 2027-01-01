export const IMPORT_SCHEMA_VERSION = '1.0'

let acceptedImportSequence = 0

export function createImportMetadata({
  source = 'file',
  fileName = null,
  headers = [],
  mappingApplied = false,
  mapping = null,
  recordCount = 0,
} = {}) {
  acceptedImportSequence += 1
  return {
    importId: `import-${acceptedImportSequence}`,
    schemaVersion: IMPORT_SCHEMA_VERSION,
    source,
    fileName: fileName ?? null,
    acceptedAt: new Date().toISOString(),
    headers: [...headers],
    mappingApplied: Boolean(mappingApplied),
    mapping: mapping ? { ...mapping } : null,
    recordCount,
  }
}
