import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { Button } from './UI.jsx';

const recognitionType = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const speechSupported = () => Boolean(recognitionType());

export default function VoiceButton({ onTranscript, onError, disabled }) {
  const recognition = useRef(null);
  const [listening, setListening] = useState(false);
  useEffect(() => () => {
    const current = recognition.current;
    if (current) {
      current.onend = current.onresult = current.onerror = null;
      current.abort();
    }
  }, []);
  function toggle() {
    if (recognition.current) {
      recognition.current.stop();
      return;
    }
    const Recognition = recognitionType();
    if (!Recognition) return;
    const current = new Recognition();
    current.lang = 'en-IN';
    current.interimResults = false;
    current.continuous = false;
    current.onresult = (event) => onTranscript(Array.from(event.results).map((result) => result[0].transcript).join(' '));
    current.onerror = (event) => {
      if (event.error === 'aborted') return;
      const messages = {
        'not-allowed': 'Microphone permission was denied. You can type a transcript or use the manual form.',
        'audio-capture': 'No microphone was found. You can type a transcript instead.',
        'no-speech': 'No speech was heard. Try again or type your sale.',
        network: 'Speech recognition is unavailable. Type your sale or use the manual form.',
      };
      onError(messages[event.error] || 'Could not capture speech. You can type your sale instead.');
    };
    current.onend = () => {
      recognition.current = null;
      setListening(false);
    };
    try {
      onError('');
      current.start();
      recognition.current = current;
      setListening(true);
    } catch {
      onError('Could not start the microphone. You can type your sale instead.');
    }
  }
  return <Button disabled={disabled} onClick={toggle} aria-pressed={listening}>
    {listening ? <Square size={17} /> : <Mic size={17} />}
    {listening ? 'Stop listening' : 'Start microphone'}
  </Button>;
}
