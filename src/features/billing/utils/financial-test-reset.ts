/**
 * JRY-47 / RP-27: bulk "Delete all" of financial records is a test-data reset. The API refuses it in
 * production and unless ALLOW_FINANCIAL_TEST_RESET is set; the screens show the button only in builds
 * made for testing (VITE_ALLOW_FINANCIAL_TEST_RESET=true), so finance staff never see it.
 */
export const FINANCIAL_TEST_RESET_ENABLED = import.meta.env.VITE_ALLOW_FINANCIAL_TEST_RESET === 'true'
