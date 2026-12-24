// Connectivity. "Online" here means the match API is reachable, not just that
// the device has Wi-Fi: a rink often has a local network with no internet.
// NetInfo tells us when the radio changes; the Axios interceptors tell us
// whether the API actually answered.
import NetInfo from '@react-native-community/netinfo';
import { create } from 'zustand';

interface NetState {
  /** Device has a network connection (may still have no route to the API). */
  connected: boolean;
  /** Last request to the API got an answer. */
  apiOk: boolean;
}

export const useNetwork = create<NetState>(() => ({ connected: true, apiOk: true }));

type Listener = () => void;
const reconnectListeners = new Set<Listener>();
/** Run `fn` whenever connectivity comes back. Returns an unsubscribe function. */
export function onReconnect(fn: Listener): () => void {
  reconnectListeners.add(fn);
  return () => { reconnectListeners.delete(fn); };
}

export function markApi(ok: boolean) {
  const was = useNetwork.getState().apiOk;
  if (was !== ok) useNetwork.setState({ apiOk: ok });
  if (!was && ok) reconnectListeners.forEach(fn => fn());
}

export const isOnline = () => {
  const s = useNetwork.getState();
  return s.connected && s.apiOk;
};

let started = false;
export function startNetworkWatcher() {
  if (started) return;
  started = true;
  NetInfo.addEventListener(state => {
    const connected = state.isConnected !== false;
    const was = useNetwork.getState().connected;
    if (connected !== was) useNetwork.setState({ connected });
    if (connected && !was) reconnectListeners.forEach(fn => fn());
  });
}
