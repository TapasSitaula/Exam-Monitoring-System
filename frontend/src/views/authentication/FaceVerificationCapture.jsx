import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import Webcam from 'react-webcam';
import '@tensorflow/tfjs-backend-cpu';
import '@tensorflow/tfjs-backend-webgl';
import * as faceapi from '@vladmandic/face-api';

const MODELS_URI = `${process.env.PUBLIC_URL || ''}/models`;

let modelsPromise;

const loadModels = () => {
  if (!modelsPromise) {
    modelsPromise = (async () => {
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
    })().catch((error) => {
      modelsPromise = null;
      throw error;
    });
  }
  return modelsPromise;
};

const FaceVerificationCapture = ({ onCapture, disabled = false }) => {
  const webcamRef = useRef(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [modelsReady, setModelsReady] = useState(false);
  const [loadingModels, setLoadingModels] = useState(true);
  const [cameraError, setCameraError] = useState('');
  const [captureError, setCaptureError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    loadModels()
      .then(() => {
        if (mounted) setModelsReady(true);
      })
      .catch((error) => {
        console.error('Face verification models failed to load:', error);
        if (mounted) setCaptureError('Face recognition could not start. Check your connection and retry.');
      })
      .finally(() => {
        if (mounted) setLoadingModels(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleCameraError = (error) => {
    console.error('Face verification camera failed:', error);
    setCameraReady(false);
    if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
      setCameraError('Camera access was blocked. Allow camera permission in your browser and try again.');
    } else if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
      setCameraError('No camera was found. Connect a camera and try again.');
    } else {
      setCameraError('The camera could not start. Check that it is connected and not being used by another app.');
    }
  };

  const captureFace = async () => {
    if (busy || disabled || !cameraReady || !modelsReady) return;
    setBusy(true);
    setCaptureError('');
    try {
      const video = webcamRef.current?.video;
      if (!video || video.readyState < 2 || video.videoWidth === 0) {
        throw new Error('The camera preview is not ready yet.');
      }
      const result = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();
      if (!result) {
        throw new Error('No face detected. Look at the camera in a well-lit area and try again.');
      }
      onCapture(Array.from(result.descriptor));
    } catch (error) {
      setCaptureError(error.message || 'Face capture failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle2" fontWeight={600}>
        Face verification
      </Typography>
      <Box
        sx={{
          position: 'relative',
          width: '100%',
          maxWidth: 360,
          aspectRatio: '4 / 3',
          overflow: 'hidden',
          borderRadius: 1,
          bgcolor: 'action.hover',
        }}
      >
        <Webcam
          ref={webcamRef}
          audio={false}
          muted
          onUserMedia={() => {
            setCameraReady(true);
            setCameraError('');
          }}
          onUserMediaError={handleCameraError}
          videoConstraints={{ width: 640, height: 480, facingMode: 'user' }}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </Box>
      {loadingModels && (
        <Stack direction="row" alignItems="center" spacing={1}>
          <CircularProgress size={18} />
          <Typography variant="body2">Loading face recognition…</Typography>
        </Stack>
      )}
      <Button
        variant="outlined"
        onClick={captureFace}
        disabled={disabled || busy || !cameraReady || !modelsReady}
        sx={{ alignSelf: 'flex-start' }}
      >
        {busy ? 'Verifying face…' : 'Capture face'}
      </Button>
      {cameraError && <Alert severity="error">{cameraError}</Alert>}
      {captureError && <Alert severity="warning">{captureError}</Alert>}
    </Stack>
  );
};

export default FaceVerificationCapture;