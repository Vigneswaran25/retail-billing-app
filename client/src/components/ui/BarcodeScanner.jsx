import { useEffect, useRef, useState } from 'react'

export function playScanBeep() {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext
        if (!AudioCtx) return
        const ctx = new AudioCtx()
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(1046.5, ctx.currentTime)
        gain.gain.setValueAtTime(0.08, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start()
        osc.stop(ctx.currentTime + 0.12)
        setTimeout(() => ctx.close().catch(() => { }), 200)
    } catch {
        // Ignore audio errors when autoplay is restricted
    }
}

export default function BarcodeScanner({ onScan, onClose }) {
    const videoRef = useRef(null)
    const streamRef = useRef(null)
    const lastScanRef = useRef({ code: '', time: 0 })
    const onScanRef = useRef(onScan)
    onScanRef.current = onScan

    const [status, setStatus] = useState('Starting camera...')
    const [error, setError] = useState('')
    const [lastDetected, setLastDetected] = useState('')

    useEffect(() => {
        let active = true
        let timerId = null

        async function startScanner() {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                setError('Camera access is not available in this browser or requires HTTPS / localhost.')
                return
            }

            if (typeof window.BarcodeDetector === 'undefined') {
                setError(
                    'Live camera barcode detection is supported in Chrome and Edge. You can still use a USB/Bluetooth barcode scanner or type the barcode in the box above.'
                )
                return
            }

            let detector
            try {
                detector = new window.BarcodeDetector({
                    formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'code_93', 'itf', 'qr_code']
                })
            } catch {
                detector = new window.BarcodeDetector()
            }

            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
                    audio: false
                })

                if (!active) {
                    stream.getTracks().forEach(t => t.stop())
                    return
                }

                streamRef.current = stream
                if (videoRef.current) {
                    videoRef.current.srcObject = stream
                    await videoRef.current.play()
                }
                setStatus('Point camera at a product barcode')

                const detectLoop = async () => {
                    if (!active) return
                    const video = videoRef.current
                    if (video && video.readyState >= 2) {
                        try {
                            const barcodes = await detector.detect(video)
                            if (barcodes.length > 0) {
                                const code = (barcodes[0].rawValue || '').trim()
                                const now = Date.now()
                                const isSameRecent = lastScanRef.current.code === code && now - lastScanRef.current.time < 1800
                                if (code && !isSameRecent) {
                                    lastScanRef.current = { code, time: now }
                                    setLastDetected(code)
                                    playScanBeep()
                                    onScanRef.current(code)
                                }
                            }
                        } catch {
                            // Ignore transient frame decode errors
                        }
                    }
                    if (active) {
                        timerId = setTimeout(detectLoop, 180)
                    }
                }

                detectLoop()
            } catch (err) {
                if (!active) return
                if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
                    setError('Camera permission was denied. Please allow camera access in your browser, or use the barcode input box above.')
                } else if (err.name === 'NotFoundError') {
                    setError('No camera was found on this device. Use a USB/Bluetooth scanner or type the barcode in the box above.')
                } else {
                    setError('Could not start camera: ' + err.message)
                }
            }
        }

        startScanner()

        return () => {
            active = false
            if (timerId) clearTimeout(timerId)
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(t => t.stop())
                streamRef.current = null
            }
        }
    }, [])

    return (
        <div className="pos-camera-panel">
            <div className="pos-camera-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <i className="fas fa-camera" style={{ color: 'var(--accent-light)' }} />
                    <span style={{ fontWeight: 600, fontSize: '.9rem' }}>Camera Barcode Scanner</span>
                    {!error && <span className="pos-scanner-pill active">Live</span>}
                </div>
                <button type="button" className="btn btn-sm btn-secondary" onClick={onClose}>
                    <i className="fas fa-times" /> Close Camera
                </button>
            </div>

            {error ? (
                <div className="pos-camera-error">
                    <i className="fas fa-exclamation-triangle" style={{ fontSize: '1.3rem', color: '#fdcb6e' }} />
                    <div>
                        <div style={{ fontWeight: 600, marginBottom: 4 }}>Camera Scanner Unavailable</div>
                        <div style={{ fontSize: '.82rem', color: 'var(--text-secondary)' }}>{error}</div>
                    </div>
                </div>
            ) : (
                <div className="pos-camera-body">
                    <div className="pos-viewfinder">
                        <video ref={videoRef} muted playsInline className="pos-camera-video" />
                        <div className="pos-scan-box">
                            <div className="pos-scan-line" />
                        </div>
                    </div>
                    <div className="pos-camera-status">
                        <span>{status}</span>
                        {lastDetected && (
                            <span className="pos-last-scan">
                                <i className="fas fa-check-circle" /> Last scanned: <strong>{lastDetected}</strong>
                            </span>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
