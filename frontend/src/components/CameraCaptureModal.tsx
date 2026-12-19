import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, Upload } from "lucide-react";
import Modal from "./Modal";

interface CameraCaptureModalProps {
  open: boolean;
  title: string;
  filePrefix: string;
  busy?: boolean;
  onClose: () => void;
  onCapture: (file: File) => Promise<void> | void;
}

export default function CameraCaptureModal({
  open,
  title,
  filePrefix,
  busy = false,
  onClose,
  onCapture,
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [starting, setStarting] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [error, setError] = useState("");
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const clearPreview = useCallback(() => {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setCapturedFile(null);
  }, []);

  useEffect(() => {
    if (!open) {
      stopStream();
      clearPreview();
      setError("");
      return;
    }
    if (previewUrl) return;

    let cancelled = false;
    setStarting(true);
    setError("");
    setCameraReady(false);

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Live camera is not supported in this browser. Please upload a photo file instead.");
        setStarting(false);
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facingMode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraReady(true);
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error && err.name === "NotAllowedError"
              ? "Camera permission was denied. Allow camera access in your browser or upload a photo file instead."
              : "Could not access camera. Ensure no other app is using it or upload a photo file instead.";
          setError(msg);
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, facingMode, previewUrl, stopStream, clearPreview]);

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setError("Camera feed is still warming up. Try again in a moment.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setError("Could not capture frame from camera.");
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("Failed to encode captured photo.");
          return;
        }
        const file = new File([blob], `${filePrefix}-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        stopStream();
        setCapturedFile(file);
        setPreviewUrl(URL.createObjectURL(blob));
      },
      "image/jpeg",
      0.9,
    );
  };

  const handleConfirm = async () => {
    if (!capturedFile || busy) return;
    await onCapture(capturedFile);
  };

  return (
    <Modal open={open} title={title} onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="camera-frame">
          {previewUrl ? (
            <img src={previewUrl} alt="Captured preview" className="camera-media" />
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="camera-media"
              onLoadedMetadata={() => setCameraReady(true)}
            />
          )}
          {starting && !previewUrl && !error && (
            <div className="camera-overlay">Starting camera…</div>
          )}
        </div>

        {error && <div className="banner-err">{error}</div>}

        <div className="row-actions" style={{ justifyContent: "space-between" }}>
          {!previewUrl ? (
            <>
              <button
                type="button"
                className="btn btn-sm"
                disabled={starting || busy}
                onClick={() =>
                  setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))
                }
              >
                <RefreshCw size={14} />
                <span>Switch camera</span>
              </button>
              <div className="row-actions">
                <button type="button" className="btn btn-sm" onClick={onClose} disabled={busy}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!cameraReady || starting || Boolean(error) || busy}
                  onClick={handleSnap}
                >
                  <Camera size={14} />
                  <span>Capture photo</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy}
                onClick={clearPreview}
              >
                <RefreshCw size={14} />
                <span>Retake</span>
              </button>
              <div className="row-actions">
                <button type="button" className="btn btn-sm" onClick={onClose} disabled={busy}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy}
                  onClick={handleConfirm}
                >
                  <Upload size={14} />
                  <span>{busy ? "Uploading…" : "Use & upload photo"}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
