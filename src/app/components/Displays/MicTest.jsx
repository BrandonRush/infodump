import { useEffect, useRef, useState } from 'react';

import {
  audioContextClass,
  describeMediaError,
  levelOf,
} from '../../utils/probes';
import StackedItem from './StackedItem';

// How quickly the bar falls back after a loud moment, so it can be read.
const FALL = 0.88;

/**
 * Listens to the microphone and shows how loud it is, to see that it works
 * and picks up your voice. Asking for the microphone makes the browser ask
 * you, and only a press of the button does that. Nothing is recorded or sent
 * anywhere: the sound is measured and thrown away.
 */
export default function MicTest({ data, value }) {
  const [state, setState] = useState({ status: 'idle' });
  const bar = useRef(null);
  const session = useRef(null);
  const alive = useRef(false);

  const stop = () => {
    session.current?.stop();
    session.current = null;
    if (bar.current) bar.current.style.width = '0%';
  };

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      session.current?.stop();
      session.current = null;
    };
  }, []);

  const start = async () => {
    setState({ status: 'starting' });
    // Made now, while the press still counts, rather than once the browser
    // has finished asking.
    let context;
    try {
      const AudioContext = audioContextClass();
      context = new AudioContext();
      const stream = await window.navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      const stopTracks = () =>
        stream.getTracks().forEach(track => track.stop());
      if (!alive.current) {
        stopTracks();
        context.close?.();
        return;
      }

      context.resume?.();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);

      let shown = 0;
      let frame = 0;
      const tick = () => {
        analyser.getByteTimeDomainData(samples);
        shown = Math.max(levelOf(samples), shown * FALL);
        if (bar.current) bar.current.style.width = `${shown * 100}%`;
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);

      const finish = () => {
        cancelAnimationFrame(frame);
        stopTracks();
        context.close?.();
      };
      session.current = { stop: finish };
      // Pulling the microphone out ends it.
      stream.getAudioTracks()[0]?.addEventListener('ended', () => {
        if (session.current?.stop === finish) {
          stop();
          setState({ status: 'idle' });
        }
      });
      setState({ status: 'listening' });
    } catch (error) {
      context?.close?.();
      if (alive.current) {
        setState({ status: 'error', message: describeMediaError(error) });
      }
    }
  };

  const { status, message } = state;
  const listening = status === 'listening';

  return (
    <StackedItem data={data} value={value}>
      <div className="item-body">
        <button
          type="button"
          className="probe-button"
          disabled={status === 'starting'}
          onClick={
            listening
              ? () => {
                  stop();
                  setState({ status: 'idle' });
                }
              : start
          }
        >
          {listening ? 'Stop' : 'Start'}
        </button>
        {listening && (
          <div className="probe-level" aria-hidden="true">
            <span className="probe-level-fill" ref={bar} />
          </div>
        )}
        <p className="probe-status" role="status">
          {status === 'starting' && 'Waiting for permission…'}
          {listening && 'Listening. Say something.'}
          {status === 'error' && message}
        </p>
      </div>
    </StackedItem>
  );
}
