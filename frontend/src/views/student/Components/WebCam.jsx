import React, { useRef, useEffect, useState } from 'react';
// Register the tfjs backends coco-ssd needs (webgl for inference, cpu for its
// post-processing step). coco-ssd itself only imports tfjs-core/converter and
// registers no backend, so without these the model fails to load.
import '@tensorflow/tfjs-backend-cpu';
import '@tensorflow/tfjs-backend-webgl';
import * as cocossd from '@tensorflow-models/coco-ssd';
import * as faceapi from '@vladmandic/face-api';
import Webcam from 'react-webcam';
import { drawRect } from './utilities';
import { Alert, Box, Card } from '@mui/material';
import swal from 'sweetalert';
import { toast } from 'react-toastify';
import axiosInstance from '../../../axios';

// Minimum time between two recorded violations of the same type.
const DETECTION_THROTTLE_MS = 3000;

// Face verification model weights are served from the CRA public folder.
const FACE_MODELS_URI = `${process.env.PUBLIC_URL || ''}/models`;

// Maximum allowed euclidean distance between the enrolled face descriptor and
// the live face descriptor. Above this the person is considered a mismatch.
const FACE_MATCH_THRESHOLD = 0.6;

export default function Home({
  cheatingLog,
  updateCheatingLog,
  enrolledDescriptor,
  onViolationThreshold,
  examId,
  testId,
}) {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);
  const [cameraError, setCameraError] = useState('');
  const detectionIntervalRef = useRef(null);
  const detectionInProgressRef = useRef(false);
  // Tracks the last time each violation type was recorded. Lives in a ref so
  // the long-lived detection interval never reads stale render-time state.
  const lastDetectionTimeRef = useRef({});
  // Set once the face recognition models are ready (or failed to load).
  const faceApiReadyRef = useRef(false);
  // The enrolled 128-dim descriptor of the logged-in student, or null.
  const enrolledDescriptorRef = useRef(null);
  const cheatingLogRef = useRef(cheatingLog || {});
  const onViolationThresholdRef = useRef(onViolationThreshold);
  const thresholdReachedRef = useRef(false);

  useEffect(() => {
    cheatingLogRef.current = cheatingLog || {};
  }, [cheatingLog]);

  useEffect(() => {
    onViolationThresholdRef.current = onViolationThreshold;
  }, [onViolationThreshold]);

  const captureScreenshotAndUpload = async (type) => {
    const video = webcamRef.current?.video;

    if (
      !video ||
      video.readyState !== 4 || // ensure video is ready
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      console.warn('Video not ready for screenshot');
      return null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext('2d');
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.78));
    if (!blob) throw new Error('The evidence screenshot could not be encoded.');
    const formData = new FormData();
    formData.append('examId', examId);
    formData.append('testId', testId);
    formData.append('evidenceType', type);
    formData.append('image', blob, `evidence-${Date.now()}.jpg`);
    const response = await axiosInstance.post(
      '/api/users/cheatingLogs/evidence/screenshots',
      formData,
      {
        withCredentials: true,
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    );
    return response.data;
  };

  const handleDetection = async (type) => {
    const now = Date.now();
    const lastTime = lastDetectionTimeRef.current[type] || 0;

    if (now - lastTime < DETECTION_THROTTLE_MS) return;
    lastDetectionTimeRef.current = { ...lastDetectionTimeRef.current, [type]: now };

    // Capture the evidence frame before mutating the shared log.
    let screenshot = null;
    try {
      screenshot = await captureScreenshotAndUpload(type);
    } catch (error) {
      console.error('Failed to store violation screenshot:', error);
      toast.error(
        error?.response?.data?.message || 'The violation was logged, but its screenshot could not be saved.',
      );
    }

    const previousLog = cheatingLogRef.current || {};
    const updatedLog = {
      ...previousLog,
      [`${type}Count`]: (Number(previousLog[`${type}Count`]) || 0) + 1,
      screenshots: screenshot
        ? [...(previousLog.screenshots || []), screenshot]
        : previousLog.screenshots || [],
    };
    cheatingLogRef.current = updatedLog;
    updateCheatingLog(updatedLog);

    const violationCount = [
      'noFaceCount',
      'multipleFaceCount',
      'cellPhoneCount',
      'prohibitedObjectCount',
      'faceMismatchCount',
      'tabSwitchCount',
    ].reduce((total, key) => total + (Number(updatedLog[key]) || 0), 0);
    const fairScore = Math.max(0, 100 - violationCount * 5);
    const reasons = {
      noFace: 'Keep your face visible in the webcam throughout the exam.',
      multipleFace: 'Only the registered student may appear in the exam frame.',
      cellPhone: 'Cell phones are not allowed during the exam.',
      prohibitedObject: 'Books and other prohibited objects are not allowed.',
      faceMismatch: 'The person in view does not match the enrolled student.',
    };
    const title = {
      noFace: 'Face Not Visible',
      multipleFace: 'Multiple Faces Detected',
      cellPhone: 'Cell Phone Detected',
      prohibitedObject: 'Prohibited Object Detected',
      faceMismatch: 'Face Mismatch',
    }[type];

    swal(
      title,
      `${reasons[type]}\n\nThis recorded violation deducts 5 fair points. Current fairness score: ${fairScore}/100. Nine violations reduce it below the 60-point pass requirement.`,
      'warning',
    ).then(() => {
      if (violationCount >= 9 && !thresholdReachedRef.current) {
        thresholdReachedRef.current = true;
        onViolationThresholdRef.current?.(updatedLog);
      }
    });
  };

  // Load the face detection / landmark / recognition models used to verify the
  // live face against the student's enrolled descriptor. Failures are non-fatal:
  // the exam still runs, only the face match check is skipped.
  const runFaceApi = async () => {
    try {
      await faceapi.tf.setBackend('webgl');
      await faceapi.tf.ready();
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(FACE_MODELS_URI),
        faceapi.nets.faceLandmark68Net.loadFromUri(FACE_MODELS_URI),
        faceapi.nets.faceRecognitionNet.loadFromUri(FACE_MODELS_URI),
      ]);
      faceApiReadyRef.current = true;
      console.log('Face verification models loaded.');
    } catch (error) {
      console.error('Error loading face verification models:', error);
      faceApiReadyRef.current = false;
    }
  };

  // Compare the live face to the enrolled descriptor. Only fires when a single
  // face is in frame and the student actually has an enrolled descriptor.
  const verifyFace = async (video) => {
    if (!faceApiReadyRef.current) return;
    const enrolled = enrolledDescriptorRef.current;
    if (!enrolled) return;

    let result;
    try {
      result = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();
    } catch (error) {
      console.error('Face verification error:', error);
      return;
    }

    if (!result) return; // no face: already handled by the noFace check

    const distance = faceapi.euclideanDistance(result.descriptor, Float32Array.from(enrolled));
    if (distance > FACE_MATCH_THRESHOLD) {
      handleDetection('faceMismatch');
    }
  };

  const runCoco = async () => {
    try {
      const net = await cocossd.load();
      console.log('AI model loaded.');
      detectionIntervalRef.current = setInterval(() => detect(net), 1000);
    } catch (error) {
      console.error('Error loading model:', error);
      swal('Error', 'Failed to load AI model. Please refresh the page.', 'error');
    }
  };

  const detect = async (net) => {
    if (
      !detectionInProgressRef.current &&
      webcamRef.current &&
      webcamRef.current.video &&
      webcamRef.current.video.readyState === 4
    ) {
      detectionInProgressRef.current = true;
      const video = webcamRef.current.video;
      const videoWidth = video.videoWidth;
      const videoHeight = video.videoHeight;

      webcamRef.current.video.width = videoWidth;
      webcamRef.current.video.height = videoHeight;

      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = videoWidth;
        canvas.height = videoHeight;
      }

      try {
        const obj = await net.detect(video);
        const ctx = canvas?.getContext('2d');
        if (ctx && canvas) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          drawRect(obj, ctx);
        }

        let person_count = 0;
        let faceDetected = false;

        obj.forEach((element) => {
          const detectedClass = element.class;

          if (detectedClass === 'cell phone') handleDetection('cellPhone');
          if (detectedClass === 'book' || detectedClass === 'laptop')
            handleDetection('prohibitedObject');
          if (detectedClass === 'person') {
            faceDetected = true;
            person_count++;
            if (person_count > 1) handleDetection('multipleFace');
          }
        });

        if (!faceDetected) handleDetection('noFace');

        // Identity check against the enrolled face, independent of the
        // object-detection pass above.
        await verifyFace(video);
      } catch (error) {
        console.error('Error during detection:', error);
      } finally {
        detectionInProgressRef.current = false;
      }
    }
  };

  // Keep the enrolled descriptor in a ref so the detection interval never reads
  // a stale render-time value.
  useEffect(() => {
    enrolledDescriptorRef.current =
      Array.isArray(enrolledDescriptor) && enrolledDescriptor.length > 0
        ? enrolledDescriptor
        : null;
  }, [enrolledDescriptor]);

  useEffect(() => {
    runCoco();
    runFaceApi();

    // Clear the interval on unmount so detection stops when the exam page is
    // left and no work continues in the background (memory/CPU leak).
    return () => {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
        detectionIntervalRef.current = null;
      }
    };
  }, []);

  return (
    <Box>
      <Alert severity="info" sx={{ mb: 1 }}>
        Camera is on and visible during the exam. Incident snapshots are captured only for detected
        monitoring events.
      </Alert>
      <Card variant="outlined" sx={{ position: 'relative', width: '100%', height: '100%' }}>
        <Webcam
          ref={webcamRef}
          audio={false}
          muted
          onUserMedia={() => setCameraError('')}
          onUserMediaError={(error) => {
            console.error('Exam camera failed:', error);
            if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
              setCameraError('Camera access was blocked. Allow camera permission in your browser to continue the exam.');
            } else if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
              setCameraError('No camera was found. Connect a camera before continuing the exam.');
            } else {
              setCameraError('The camera could not start. Check that it is connected and not being used by another app.');
            }
          }}
          screenshotFormat="image/jpeg"
          videoConstraints={{
            width: 640,
            height: 480,
            facingMode: 'user',
          }}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            zIndex: 10,
          }}
        />
      </Card>
      {cameraError && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {cameraError}
        </Alert>
      )}
    </Box>
  );
}
