import { useEffect, useRef, useState } from 'react';

import { describeMediaError } from '../../utils/probes';
import StackedItem from './StackedItem';

/**
 * Shows what the camera sees, to check it works and how it is framed. Asking
 * for the camera makes the browser ask you, and only a press of the button
 * does that. The picture stays in this box: it isn't recorded or sent
 * anywhere.
 */
export default function CameraTest({ data, value }) {
  const [state, setState] = useState({ status: 'idle' });
  const video = useRef(null);
  const stream = useRef(null);
  const alive = useRef(false);

  const stop = () => {
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
  };

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stream.current?.getTracks().forEach(track => track.stop());
      stream.current = null;
    };
  }, []);

  // The picture is attached once the box for it exists.
  const { status } = state;
  useEffect(() => {
    if (status === 'live' && video.current) {
      video.current.srcObject = stream.current;
    }
  }, [status]);

  const start = async () => {
    setState({ status: 'starting' });
    try {
      const opened = await window.navigator.mediaDevices.getUserMedia({
        video: true,
      });
      if (!alive.current) {
        opened.getTracks().forEach(track => track.stop());
        return;
      }

      stream.current = opened;
      const [track] = opened.getVideoTracks();
      // Unplugging it ends the picture.
      track?.addEventListener('ended', () => {
        if (stream.current === opened) {
          stop();
          setState({ status: 'idle' });
        }
      });
      const { width, height } = track?.getSettings?.() ?? {};
      setState({
        status: 'live',
        label: track?.label,
        size: width && height ? `${width} × ${height}` : undefined,
      });
    } catch (error) {
      if (alive.current) {
        setState({ status: 'error', message: describeMediaError(error) });
      }
    }
  };

  const live = status === 'live';
  const details = [state.label, state.size].filter(Boolean).join(' · ');

  return (
    <StackedItem data={data} value={value}>
      <div className="item-body">
        <button
          type="button"
          className="probe-button"
          disabled={status === 'starting'}
          onClick={
            live
              ? () => {
                  stop();
                  setState({ status: 'idle' });
                }
              : start
          }
        >
          {live ? 'Stop' : 'Start'}
        </button>
        {live && (
          <video
            ref={video}
            className="probe-video"
            aria-label="What the camera sees"
            autoPlay
            muted
            playsInline
          />
        )}
        <p className="probe-status" role="status">
          {status === 'starting' && 'Waiting for permission…'}
          {live && details}
          {status === 'error' && state.message}
        </p>
      </div>
    </StackedItem>
  );
}
