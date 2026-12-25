export class VendorPaymentConflict extends Error {
  constructor(readonly refreshed: boolean) {
    super(refreshed
      ? 'Payment history changed. Check the latest entries and transaction reference before making another change.'
      : 'Payment history changed and could not be reloaded. Refresh the page and check the transaction reference before trying again.');
  }
}
