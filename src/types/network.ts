export interface NetworkStatusState {
  /** True when the browser reports an active network connection. */
  browserOnline: boolean;
  /** True when the user turned on the Simulate Outage toggle. */
  simulatedOutage: boolean;
  /** True only when the browser is online AND Simulate Outage is off. */
  effectiveOnline: boolean;
  /** Number of items waiting in the local offline queue. */
  queuedCount: number;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'warning' | 'success' | 'danger';
}
