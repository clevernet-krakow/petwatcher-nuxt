// $fetch (ofetch) puts the server's JSON error body in error.data, not error.response.data
// like axios did - this keeps every catch block's error-reading in one place during the migration.
export function errorMessage (e, fallback) {
  return (e && e.data && e.data.error) || fallback
}
