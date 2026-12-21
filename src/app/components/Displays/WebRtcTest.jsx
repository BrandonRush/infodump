import { useEffect, useRef, useState } from 'react';

import { describeAddresses, gatherCandidates } from '../../utils/webrtc';
import { NO_STATUS, YES_STATUS } from '../../utils/status';
import { StatusIcon } from '../Badge/Badge';
import StackedItem from './StackedItem';

const KIND_LABELS = {
  hidden: 'hidden by the browser',
  local: 'this network only',
};

function describe({ address, kind, same }) {
  if (kind === 'public') {
    if (same === true) return `${address} · your IP`;
    if (same === false) return `${address} · not your IP`;
    return `${address} · public`;
  }
  return `${address} · ${KIND_LABELS[kind]}`;
}

function verdictOf({ addresses, leaks }) {
  if (addresses.length === 0) return 'No addresses found.';
  if (leaks) return 'Shows an address that isn’t your IP.';
  return addresses.some(item => item.same === true)
    ? 'Matches your IP.'
    : 'No public address shown.';
}

/**
 * Asks the browser what addresses WebRTC would show a website, and says
 * whether any public one is different from the address the site sees (the
 * IP Address row), which is what a VPN is meant to stop. It contacts
 * Cloudflare's STUN server, and only when the button is pressed. The value
 * may carry `publicIp`, a function that finds the address to compare with.
 */
export default function WebRtcTest({ data, value }) {
  const [state, setState] = useState({ status: 'idle' });
  const alive = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const check = async () => {
    setState({ status: 'checking' });
    try {
      const [lines, publicIp] = await Promise.all([
        gatherCandidates(),
        Promise.resolve(value.publicIp?.()).catch(() => undefined),
      ]);
      if (alive.current) {
        setState({
          status: 'done',
          result: describeAddresses(lines, publicIp),
        });
      }
    } catch {
      if (alive.current) setState({ status: 'error' });
    }
  };

  const { status, result } = state;
  const found = result?.addresses ?? [];

  return (
    <StackedItem data={data} value={value}>
      <div className="item-body">
        <button
          type="button"
          className="probe-button"
          disabled={status === 'checking'}
          onClick={check}
        >
          {status === 'done' ? 'Check again' : 'Check'}
        </button>
        {found.length > 0 && (
          <ul className="tags probe-tags">
            {found.map(item => (
              <li key={item.address} className="tag">
                {describe(item)}
              </li>
            ))}
          </ul>
        )}
        <p className="probe-status" role="status">
          {status === 'checking' && 'Checking…'}
          {status === 'error' && 'It couldn’t be checked.'}
          {status === 'done' && (
            <span className="probe-verdict">
              <StatusIcon status={result.leaks ? NO_STATUS : YES_STATUS} />
              {verdictOf(result)}
            </span>
          )}
        </p>
      </div>
    </StackedItem>
  );
}
