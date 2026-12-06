import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Stack,
  Typography,
} from '@mui/material';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import JSZip from 'jszip';
import axiosInstance from '../../../axios';

const ExamEvidenceRecorder = forwardRef(function ExamEvidenceRecorder(
  { examId, testId, cheatingLog, onAudioActivity },
  ref,
) {
  const [consented, setConsented] = useState(false);
  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [audioActivityCount, setAudioActivityCount] = useState(0);
  const recorderRef = useRef(null);
  const displayStreamRef = useRef(null);
  const microphoneStreamRef = useRef(null);
  const audioContextRef = useRef(null);
  const audioFrameRef = useRef(null);
  const chunksRef = useRef([]);
  const activityEventsRef = useRef([]);
  const startedAtRef = useRef(null);
  const latestLogRef = useRef(cheatingLog);
  const stopPromiseRef = useRef(null);

  useEffect(() => {
    latestLogRef.current = cheatingLog;
  }, [cheatingLog]);

  const stopAudioMonitor = () => {
    if (audioFrameRef.current !== null) {
      cancelAnimationFrame(audioFrameRef.current);
      audioFrameRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
  };

  const releaseTracks = () => {
    displayStreamRef.current?.getTracks().forEach((track) => track.stop());
    microphoneStreamRef.current?.getTracks().forEach((track) => track.stop());
    displayStreamRef.current = null;
    microphoneStreamRef.current = null;
    stopAudioMonitor();
  };

  const monitorAudioActivity = (audioTrack) => {
    const audioContext = new window.AudioContext();
    const source = audioContext.createMediaStreamSource(new MediaStream([audioTrack]));
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    audioContextRef.current = audioContext;

    const samples = new Uint8Array(analyser.fftSize);
    let active = false;
    let quietSince = 0;
    let activityStartedAt = 0;
    const sampleAudio = () => {
      analyser.getByteTimeDomainData(samples);
      const amplitude = Math.sqrt(
        samples.reduce((sum, sample) => sum + (sample - 128) ** 2, 0) / samples.length,
      );
      const now = Date.now();

      if (amplitude > 5) {
        quietSince = 0;
        if (!active) {
          active = true;
          activityStartedAt = now;
          const activityEvent = { startedAt: new Date(now).toISOString() };
          activityEventsRef.current = [
            ...activityEventsRef.current,
            activityEvent,
          ];
          setAudioActivityCount(activityEventsRef.current.length);
          onAudioActivity?.(activityEventsRef.current.length, activityEventsRef.current);
        }
      } else if (active) {
        quietSince ||= now;
        if (now - quietSince > 700) {
          active = false;
          const lastEvent = activityEventsRef.current[activityEventsRef.current.length - 1];
          if (lastEvent) {
            lastEvent.endedAt = new Date(quietSince).toISOString();
            lastEvent.durationMs = Math.max(0, quietSince - activityStartedAt);
            onAudioActivity?.(activityEventsRef.current.length, activityEventsRef.current);
          }
        }
      }

      audioFrameRef.current = requestAnimationFrame(sampleAudio);
    };
    audioFrameRef.current = requestAnimationFrame(sampleAudio);
  };

  const createAndUploadArchive = async (recordingBlob) => {
    setStatus('saving');
    const zip = new JSZip();
    const evidenceFolder = zip.folder('exam-evidence');
    evidenceFolder.file('recording.webm', recordingBlob);
    evidenceFolder.file(
      'events.json',
      JSON.stringify(
        {
          examId,
          testId,
          startedAt: startedAtRef.current,
          endedAt: new Date().toISOString(),
          audioActivityEvents: activityEventsRef.current,
          monitoringLog: {
            ...latestLogRef.current,
            audioActivityCount: activityEventsRef.current.length,
            audioActivityEvents: activityEventsRef.current,
          },
          limitations: [
            'Audio activity timestamps indicate sound level only; no speaker or speech identification is performed.',
            'The browser records only the tab explicitly selected in the screen-sharing prompt.',
          ],
        },
        null,
        2,
      ),
    );

    const screenshots = latestLogRef.current?.screenshots || [];
    for (const [index, screenshot] of screenshots.entries()) {
      try {
        const response = await axiosInstance.get(screenshot.url, {
          responseType: 'blob',
          withCredentials: true,
        });
        evidenceFolder.file(
          `screenshots/${String(index + 1).padStart(3, '0')}-${screenshot.type || 'evidence'}.jpg`,
          response.data,
        );
      } catch (error) {
        console.error('Could not include a stored screenshot in the evidence ZIP:', error);
        throw new Error('A monitoring screenshot could not be added to the evidence archive.');
      }
    }

    const archive = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
    const formData = new FormData();
    formData.append('examId', examId);
    formData.append('testId', testId);
    formData.append('archive', archive, `${testId}-evidence.zip`);
    await axiosInstance.post('/api/users/cheatingLogs/evidence', formData, {
      withCredentials: true,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    setStatus('saved');
    return true;
  };

  const stopAndSave = () => {
    if (stopPromiseRef.current) return stopPromiseRef.current;
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return Promise.resolve(null);

    setStatus('saving');
    stopPromiseRef.current = new Promise((resolve) => {
      recorder.onstop = async () => {
        const recording = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'video/webm',
        });
        const lastActivity = activityEventsRef.current[activityEventsRef.current.length - 1];
        if (lastActivity && !lastActivity.endedAt) {
          lastActivity.endedAt = new Date().toISOString();
          lastActivity.durationMs = Math.max(
            0,
            new Date(lastActivity.endedAt).getTime() - new Date(lastActivity.startedAt).getTime(),
          );
          onAudioActivity?.(activityEventsRef.current.length, activityEventsRef.current);
        }
        releaseTracks();
        try {
          resolve(await createAndUploadArchive(recording));
        } catch (error) {
          const message = error?.response?.data?.message || error.message || 'Evidence upload failed.';
          setErrorMessage(message);
          setStatus('error');
          resolve(false);
        }
      };
      recorder.stop();
    });
    return stopPromiseRef.current;
  };

  useImperativeHandle(ref, () => ({ stopAndSave }), [stopAndSave]);

  const startRecording = async () => {
    if (!consented) {
      setErrorMessage('Confirm consent before enabling exam-tab and microphone capture.');
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia || !navigator.mediaDevices?.getUserMedia) {
      setErrorMessage('This browser does not support consent-based screen and microphone capture.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setErrorMessage('This browser does not support recording exam evidence.');
      return;
    }

    setErrorMessage('');
    let displayStream;
    try {
      displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'browser' },
        audio: false,
      });
      const displayTrack = displayStream.getVideoTracks()[0];
      if (!displayTrack || displayTrack.getSettings().displaySurface !== 'browser') {
        displayStream.getTracks().forEach((track) => track.stop());
        throw new Error('Select the ExamMonitor browser tab in the sharing prompt. Other windows are not recorded.');
      }

      const microphoneStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioTrack = microphoneStream.getAudioTracks()[0];
      if (!audioTrack) throw new Error('Microphone audio is unavailable.');

      displayStreamRef.current = displayStream;
      microphoneStreamRef.current = microphoneStream;
      activityEventsRef.current = latestLogRef.current?.audioActivityEvents || [];
      chunksRef.current = [];
      startedAtRef.current = new Date().toISOString();
      setAudioActivityCount(activityEventsRef.current.length);

      const recordingStream = new MediaStream([displayTrack, audioTrack]);
      const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        .find((type) => MediaRecorder.isTypeSupported(type));
      recorderRef.current = new MediaRecorder(
        recordingStream,
        mimeType ? { mimeType } : undefined,
      );
      recorderRef.current.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorderRef.current.start(1000);
      displayTrack.addEventListener('ended', stopAndSave, { once: true });
      monitorAudioActivity(audioTrack);
      setAudioActivityCount(0);
      setStatus('recording');
    } catch (error) {
      displayStream?.getTracks().forEach((track) => track.stop());
      releaseTracks();
      setErrorMessage(error?.message || 'Could not start evidence recording.');
      setStatus('error');
    }
  };

  useEffect(
    () => () => {
      const recorder = recorderRef.current;
      if (recorder?.state === 'recording') {
        recorder.stop();
      }
      releaseTracks();
    },
    [],
  );

  return (
    <Box sx={{ p: 2 }}>
      <Stack spacing={1}>
        <Typography variant="subtitle1" fontWeight={700}>
          Consent-based exam evidence
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Records the browser tab you select and microphone audio. Audio activity timestamps are
          measured locally; speech and speaker identity are not analyzed. The ZIP is saved to the
          exam database for teacher review.
        </Typography>
        <FormControlLabel
          control={
            <Checkbox
              checked={consented}
              onChange={(event) => setConsented(event.target.checked)}
              disabled={status === 'recording' || status === 'saving'}
            />
          }
          label="I consent to recording the selected exam tab and microphone audio for this exam."
        />
        {status === 'recording' ? (
          <>
            <Typography color="error" role="status">
              <FiberManualRecordIcon fontSize="small" /> Recording exam tab and microphone audio
              {` · ${audioActivityCount} audio activity event${audioActivityCount === 1 ? '' : 's'}`}
            </Typography>
            <Button variant="outlined" color="error" onClick={stopAndSave}>
              Stop and save recording
            </Button>
          </>
        ) : (
          <Button
            variant="outlined"
            onClick={startRecording}
            disabled={!consented || status === 'saving' || status === 'saved'}
          >
            {status === 'saving'
              ? 'Saving evidence…'
              : status === 'saved'
                ? 'Evidence saved'
                : 'Start recording'}
          </Button>
        )}
        {status === 'saved' && <Alert severity="success">Evidence ZIP saved to the exam database.</Alert>}
        {errorMessage && <Alert severity="error">{errorMessage}</Alert>}
      </Stack>
    </Box>
  );
});

export default ExamEvidenceRecorder;
