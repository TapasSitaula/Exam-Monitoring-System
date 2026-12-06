import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Button, CircularProgress, Stack, Typography, Alert } from '@mui/material';
import Webcam from 'react-webcam';
import '@tensorflow/tfjs-backend-cpu';
import '@tensorflow/tfjs-backend-webgl';
import * as faceapi from '@vladmandic/face-api';

const MODELS_URI = `${process.env.PUBLIC_URL || ''}/models`;
// Two captures of the same person should be very close together. Anything
// farther apart than this means the capture was bad or a different person
// appears, so we ask the student to try again.
const ENROLLMENT_SELF_MATCH_THRESHOLD = 0.5;

const MODEL_STATUS = { idle: 'idle', loading: 'loading', ready: 'ready', error: 'error' };

const SelfieEnrollment = ({ value, onChange, capturePhoto = false }) => {
  const webcamRef = useRef(null);
  const [modelStatus, setModelStatus] = useState(MODEL_STATUS.idle);
  const [captures, setCaptures] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const handleCameraError = (cameraFailure) => {
    console.error('Enrollment camera failed:', cameraFailure);
    setCameraReady(false);
    if (cameraFailure?.name === 'NotAllowedError' || cameraFailure?.name === 'PermissionDeniedError') {
      setCameraError('Camera access was blocked. Allow camera permission in your browser and try again.');
    } else if (cameraFailure?.name === 'NotFoundError' || cameraFailure?.name === 'DevicesNotFoundError') {
      setCameraError('No camera was found. Connect a camera and try again.');
    } else {
      setCameraError('The camera could not start. Check that it is connected and not being used by another app.');
    }
  };

  const loadModels = useCallback(async () => {
    setModelStatus(MODEL_STATUS.loading);
    try {
      try {
        const webglReady = await faceapi.tf.setBackend('webgl');
        if (!webglReady) throw new Error('WebGL backend is unavailable.');
      } catch {
        const cpuReady = await faceapi.tf.setBackend('cpu');
        if (!cpuReady) throw new Error('No supported TensorFlow backend is available.');
      }
      await faceapi.tf.ready();
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODELS_URI),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODELS_URI),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODELS_URI),
      ]);
      setModelStatus(MODEL_STATUS.ready);
    } catch (err) {
      console.error('Failed to load face models:', err);
      setModelStatus(MODEL_STATUS.error);
    }
  }, []);

  useEffect(() => {
    loadModels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const computeDescriptor = async () => {
    const video = webcamRef.current?.video;
    if (!video || video.readyState !== 4 || video.videoWidth === 0) return null;

    const result = await faceapi
      .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!result) return null;

    return Array.from(result.descriptor);
  };

  const handleCapture = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const capture = await computeDescriptor();
      if (!capture) {
        setError(cameraReady
          ? 'No face detected. Make sure your face is visible and well lit.'
          : 'The camera is not ready yet. Wait for the live preview, then capture.');
        return;
      }

      const nextCaptures = [...captures, capture];

      if (nextCaptures.length < 2) {
        setCaptures(nextCaptures);
        return;
      }

      const distance = faceapi.euclideanDistance(
        nextCaptures[0],
        nextCaptures[1],
      );

      if (distance > ENROLLMENT_SELF_MATCH_THRESHOLD) {
        setCaptures([]);
        setError(
          `The two photos did not match (score ${distance.toFixed(2)}). Please try again with steady lighting and the same angle.`,
        );
        return;
      }

      const photoUrl = capturePhoto ? webcamRef.current?.getScreenshot() || '' : '';
      if (capturePhoto && !photoUrl) {
        setError('Could not capture the selfie image. Please try again.');
        return;
      }
      onChange({ descriptor: nextCaptures[0], photoUrl });
      setCaptures([]);
    } catch (err) {
      console.error('Enrollment capture failed:', err);
      setError('Could not analyze the camera feed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (value && value.descriptor && value.descriptor.length > 0) {
    return (
      <Box mt={2}>
        <Alert severity="success" icon={false}>
          <Typography variant="subtitle2" fontWeight={600}>
            Face enrolled successfully.
          </Typography>
          <Typography variant="body2">
            Your face will be used to verify your identity at sign-in and during exams.
          </Typography>
        </Alert>
        <Box mt={1}>
          <Button size="small" variant="outlined" onClick={() => onChange(null)}>
            Re-capture selfie
          </Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box mt={2}>
      <Typography variant="subtitle1" fontWeight={600} component="label" htmlFor="selfie" mb="5px">
        Face Enrollment (required)
      </Typography>
      <Typography variant="caption" color="textSecondary">
        Position your face in the frame and click Capture twice. Both captures must match.
      </Typography>
      {capturePhoto && (
        <Typography display="block" variant="caption" color="textSecondary">
          A selfie will be securely available to an administrator for review and removed after approval.
        </Typography>
      )}
      {modelStatus === MODEL_STATUS.loading && (
        <Box display="flex" alignItems="center" gap={1} mt={1}>
          <CircularProgress size={18} />
          <Typography variant="body2" color="textSecondary">
            Loading face recognition models… Camera preview can start meanwhile.
          </Typography>
        </Box>
      )}
      {modelStatus === MODEL_STATUS.error && (
        <Alert severity="error" sx={{ mt: 1 }}>
          Face recognition models could not be loaded. Check your connection and retry.
          <Box mt={1}>
            <Button size="small" onClick={loadModels}>
              Retry face recognition
            </Button>
          </Box>
        </Alert>
      )}
      <Box
        mt={1}
        sx={{
          position: 'relative',
          width: '100%',
          maxWidth: 320,
          height: 200,
          overflow: 'hidden',
          borderRadius: 1,
          bgcolor: 'action.hover',
        }}
      >
        <Webcam
          ref={webcamRef}
          audio={false}
          muted
          screenshotFormat="image/jpeg"
          screenshotQuality={0.55}
          onUserMedia={() => {
            setCameraReady(true);
            setCameraError('');
          }}
          onUserMediaError={handleCameraError}
          videoConstraints={{ width: 640, height: 480, facingMode: 'user' }}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </Box>
      <Stack direction="row" spacing={1} mt={1} alignItems="center">
        <Button
          variant="contained"
          onClick={handleCapture}
          disabled={busy || !cameraReady || modelStatus !== MODEL_STATUS.ready}
        >
          {busy ? 'Analyzing…' : 'Capture'}
        </Button>
        <Typography variant="body2" color="textSecondary">
          {captures.length === 1 ? 'Captured once. Capture again to confirm.' : ''}
        </Typography>
      </Stack>
      {error && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {error}
        </Alert>
      )}
      {cameraError && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {cameraError}
        </Alert>
      )}
    </Box>
  );
};

export default SelfieEnrollment;
