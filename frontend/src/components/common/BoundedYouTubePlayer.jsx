import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Maximize2,
  Minimize2,
  Monitor,
  Smartphone,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings2,
  Volume2,
  VolumeX,
} from 'lucide-react';

let youtubeApiPromise;

function loadYouTubeApi() {
  if (typeof window === 'undefined') return Promise.reject(new Error('YouTube player is only available in a browser.'));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!youtubeApiPromise) {
    youtubeApiPromise = new Promise((resolve, reject) => {
      const previousReady = window.onYouTubeIframeAPIReady;
      const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
      const script = existing || document.createElement('script');
      const timeout = window.setTimeout(() => reject(new Error('YouTube player took too long to load.')), 15000);
      window.onYouTubeIframeAPIReady = () => {
        if (typeof previousReady === 'function') previousReady();
        window.clearTimeout(timeout);
        resolve(window.YT);
      };
      if (!existing) {
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        script.onerror = () => {
          window.clearTimeout(timeout);
          reject(new Error('Could not load the YouTube player.'));
        };
        document.head.appendChild(script);
      }
    });
  }
  return youtubeApiPromise;
}

export function getYouTubeVideoId(url) {
  try {
    const rawUrl = String(url || '').trim();
    if (!rawUrl) return null;
    const parsed = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'youtu.be') return parsed.pathname.split('/').filter(Boolean)[0] || null;
    if (!['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'].includes(host)) return null;
    if (parsed.searchParams.get('v')) return parsed.searchParams.get('v');
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (['embed', 'shorts', 'live', 'v'].includes(parts[0])) return parts[1] || null;
  } catch {}
  return null;
}

function formatTime(value) {
  const seconds = Math.max(0, Math.floor(Number(value) || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
    : `${minutes}:${String(remainder).padStart(2, '0')}`;
}

const playbackRates = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export default function BoundedYouTubePlayer({
  url,
  startSeconds = 0,
  endSeconds = 0,
  title = 'YouTube video',
  className = 'w-full h-full',
  onCurrentTimeChange,
  onPlaybackInfoChange,
  onPlayerReady,
  enforceRange = true,
}) {
  const wrapperRef = useRef(null);
  const mountRef = useRef(null);
  const playerRef = useRef(null);
  const intervalRef = useRef(null);
  const controlsTimerRef = useRef(null);
  const pendingRestartRef = useRef(false);
  const pendingRestartTicksRef = useRef(0);
  const lastCenterPointerActivationRef = useRef(0);
  const [error, setError] = useState('');
  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(100);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showOrientationMenu, setShowOrientationMenu] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [screenOrientation, setScreenOrientation] = useState('auto');
  const [orientationMessage, setOrientationMessage] = useState('');
  const onCurrentTimeChangeRef = useRef(onCurrentTimeChange);
  const onPlaybackInfoChangeRef = useRef(onPlaybackInfoChange);
  const onPlayerReadyRef = useRef(onPlayerReady);
  const videoId = getYouTubeVideoId(url);
  const start = Math.max(0, Number(startSeconds) || 0);
  const end = Math.max(0, Number(endSeconds) || 0);

  useEffect(() => { onCurrentTimeChangeRef.current = onCurrentTimeChange; }, [onCurrentTimeChange]);
  useEffect(() => { onPlaybackInfoChangeRef.current = onPlaybackInfoChange; }, [onPlaybackInfoChange]);
  useEffect(() => { onPlayerReadyRef.current = onPlayerReady; }, [onPlayerReady]);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (controlsTimerRef.current) window.clearTimeout(controlsTimerRef.current);
    if (isPlaying) {
      controlsTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
        setShowSpeedMenu(false);
        setShowOrientationMenu(false);
      }, 3000);
    }
  }, [isPlaying]);

  useEffect(() => {
    if (isPlaying) revealControls();
    else {
      if (controlsTimerRef.current) window.clearTimeout(controlsTimerRef.current);
      setControlsVisible(true);
    }
    return () => {
      if (controlsTimerRef.current) window.clearTimeout(controlsTimerRef.current);
    };
  }, [isPlaying, revealControls]);

  useEffect(() => {
    const syncFullscreen = () => {
      const active = document.fullscreenElement === wrapperRef.current;
      setIsFullscreen(active);
      if (!active) {
        try { window.screen?.orientation?.unlock?.(); } catch {}
        setScreenOrientation('auto');
      }
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const clearMonitor = () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    };
    const publishAndEnforceRange = () => {
      const player = playerRef.current;
      if (!player || typeof player.getCurrentTime !== 'function') return;
      try {
        const current = player.getCurrentTime();
        const videoDuration = typeof player.getDuration === 'function' ? player.getDuration() : 0;
        setCurrentTime(current);
        if (videoDuration > 0) setDuration(videoDuration);
        onCurrentTimeChangeRef.current?.(current, videoDuration);
        onPlaybackInfoChangeRef.current?.(current, videoDuration, isPlaying);
        if (!enforceRange) return;

        if (pendingRestartRef.current) {
          pendingRestartTicksRef.current += 1;
          if (current <= start + 1.25) {
            pendingRestartRef.current = false;
            pendingRestartTicksRef.current = 0;
          } else if (pendingRestartTicksRef.current < 20) {
            return;
          } else {
            pendingRestartRef.current = false;
            pendingRestartTicksRef.current = 0;
          }
        }

        if (current < start - 0.35) {
          player.seekTo(start, true);
          return;
        }
        if (end > 0 && current >= end - 0.12) {
          clearMonitor();
          player.pauseVideo();
          player.seekTo(end, true);
          setCurrentTime(end);
          setIsPlaying(false);
        }
      } catch {}
    };

    setIsReady(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackRate(1);
    setError('');
    onPlayerReadyRef.current?.(false);
    if (!videoId || !mountRef.current) {
      setError('This YouTube link could not be recognised.');
      return undefined;
    }

    loadYouTubeApi().then(YT => {
      if (cancelled || !mountRef.current) return;
      playerRef.current = new YT.Player(mountRef.current, {
        width: '100%',
        height: '100%',
        videoId,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          enablejsapi: 1,
          fs: 0,
          origin: window.location.origin,
          playsinline: 1,
          rel: 0,
          ...(enforceRange && start > 0 ? { start: Math.floor(start) } : {}),
        },
        events: {
          onReady: event => {
            setIsReady(true);
            onPlayerReadyRef.current?.(true);
            if (enforceRange && start > 0) {
              try { event.target.seekTo(start, true); } catch {}
            }
            try {
              setVolume(event.target.getVolume());
              setIsMuted(event.target.isMuted());
            } catch {}
            publishAndEnforceRange();
            clearMonitor();
            intervalRef.current = window.setInterval(publishAndEnforceRange, 200);
          },
          onStateChange: event => {
            setIsPlaying(event.data === YT.PlayerState.PLAYING);
            if (event.data === YT.PlayerState.PLAYING) {
              try {
                if (enforceRange && end > 0 && event.target.getCurrentTime() >= end - 0.12) {
                  pendingRestartRef.current = true;
                  pendingRestartTicksRef.current = 0;
                  event.target.seekTo(start, true);
                }
              } catch {}
              if (!intervalRef.current) {
                intervalRef.current = window.setInterval(publishAndEnforceRange, 200);
              }
            }
            if (!pendingRestartRef.current) publishAndEnforceRange();
            if (event.data === YT.PlayerState.ENDED) {
              try {
                if (enforceRange && end > 0) event.target.seekTo(end, true);
                else event.target.seekTo(enforceRange ? start : 0, true);
              } catch {}
            }
          },
          onError: event => {
            clearMonitor();
            try { event.target.destroy(); } catch {}
            playerRef.current = null;
            setIsReady(false);
            setIsPlaying(false);
            onPlayerReadyRef.current?.(false);
            setError('YouTube cannot play this video here. Check that its owner allows embedding.');
          },
        },
      });
    }).catch(() => {
      if (!cancelled) {
        onPlayerReadyRef.current?.(false);
        setError('The YouTube player could not be loaded. Please check your connection and try again.');
      }
    });

    return () => {
      cancelled = true;
      clearMonitor();
      pendingRestartRef.current = false;
      pendingRestartTicksRef.current = 0;
      try { playerRef.current?.destroy(); } catch {}
      playerRef.current = null;
    };
  }, [videoId, start, end, enforceRange]);

  const timelineStart = enforceRange ? start : 0;
  const timelineEnd = duration > 0
    ? (enforceRange && end > 0 ? Math.min(end, duration) : duration)
    : (enforceRange && end > start ? end : 0);
  const timelineDuration = Math.max(0, timelineEnd - timelineStart);
  const timelinePosition = Math.min(timelineDuration, Math.max(0, currentTime - timelineStart));
  const progressPercent = timelineDuration > 0 ? (timelinePosition / timelineDuration) * 100 : 0;

  const togglePlayback = () => {
    const player = playerRef.current;
    if (!player || !isReady) return;
    try {
      const actualState = typeof player.getPlayerState === 'function'
        ? player.getPlayerState()
        : (isPlaying ? window.YT?.PlayerState?.PLAYING : window.YT?.PlayerState?.PAUSED);
      if (actualState === window.YT?.PlayerState?.PLAYING) player.pauseVideo();
      else {
        const ended = typeof player.getPlayerState === 'function'
          && player.getPlayerState() === window.YT?.PlayerState?.ENDED;
        if (ended || (enforceRange && end > 0 && player.getCurrentTime() >= end - 0.2)) {
          if (enforceRange) {
            pendingRestartRef.current = true;
            pendingRestartTicksRef.current = 0;
          }
          player.seekTo(enforceRange ? start : 0, true);
        }
        player.playVideo();
      }
    } catch {}
  };

  const seekWithinTimeline = value => {
    const player = playerRef.current;
    if (!player || !isReady || timelineDuration <= 0) return;
    const absoluteTime = timelineStart + Math.min(timelineDuration, Math.max(0, Number(value) || 0));
    try {
      player.seekTo(absoluteTime, true);
      setCurrentTime(absoluteTime);
    } catch {}
  };

  const skipBy = amount => {
    if (!playerRef.current || !isReady) return;
    const lower = enforceRange ? start : 0;
    const upper = enforceRange && end > 0 ? end : duration;
    const target = Math.min(upper || Number.MAX_SAFE_INTEGER, Math.max(lower, currentTime + amount));
    seekWithinTimeline(target - timelineStart);
  };

  const changeVolume = value => {
    const nextVolume = Math.min(100, Math.max(0, Number(value) || 0));
    setVolume(nextVolume);
    setIsMuted(nextVolume === 0);
    try {
      playerRef.current?.setVolume(nextVolume);
      if (nextVolume > 0) playerRef.current?.unMute();
      else playerRef.current?.mute();
    } catch {}
  };

  const toggleMute = () => {
    const player = playerRef.current;
    if (!player || !isReady) return;
    try {
      if (player.isMuted()) {
        player.unMute();
        if (volume === 0) player.setVolume(60);
        setVolume(previous => previous === 0 ? 60 : previous);
        setIsMuted(false);
      } else {
        player.mute();
        setIsMuted(true);
      }
    } catch {}
  };

  const changePlaybackRate = rate => {
    try {
      playerRef.current?.setPlaybackRate(rate);
      setPlaybackRate(rate);
    } catch {}
    setShowSpeedMenu(false);
    revealControls();
  };

  const toggleFullscreen = async () => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    setOrientationMessage('');
    try {
      if (document.fullscreenElement === wrapper) {
        await document.exitFullscreen();
        try { window.screen?.orientation?.unlock?.(); } catch {}
        setScreenOrientation('auto');
      } else if (wrapper.requestFullscreen) {
        await wrapper.requestFullscreen();
        // Orientation locking is supported on many Android browsers once
        // fullscreen has been entered. Unsupported browsers keep fullscreen
        // working and let the learner rotate the device manually.
        try {
          if (window.screen?.orientation?.lock) {
            await window.screen.orientation.lock('landscape');
            setScreenOrientation('landscape');
          } else {
            setOrientationMessage('Landscape lock is unavailable in this browser. Rotate your device to watch in landscape.');
          }
        } catch {
          setOrientationMessage('Fullscreen is active, but this browser cannot lock landscape. Rotate your device to watch in landscape.');
        }
      }
    } catch {
      setOrientationMessage('Fullscreen is unavailable or was blocked by this browser.');
    }
    revealControls();
  };

  const changeScreenOrientation = async mode => {
    setOrientationMessage('');
    try {
      if (mode === 'auto') {
        window.screen?.orientation?.unlock?.();
        setScreenOrientation('auto');
        setShowOrientationMenu(false);
        revealControls();
        return;
      }
      const wrapper = wrapperRef.current;
      if (!wrapper?.requestFullscreen || !window.screen?.orientation?.lock) {
        setOrientationMessage('This browser cannot lock screen orientation. Rotate your device manually.');
        return;
      }
      if (document.fullscreenElement !== wrapper) await wrapper.requestFullscreen();
      await window.screen.orientation.lock(mode);
      setScreenOrientation(mode);
      setShowOrientationMenu(false);
      revealControls();
    } catch {
      setOrientationMessage('Screen rotation could not be locked. Keep the video fullscreen and rotate your device manually.');
    }
  };

  const handleKeyboard = event => {
    if (['INPUT', 'BUTTON'].includes(event.target?.tagName)) return;
    if (event.code === 'Space') {
      event.preventDefault();
      togglePlayback();
    } else if (event.code === 'ArrowLeft') {
      event.preventDefault();
      skipBy(-5);
    } else if (event.code === 'ArrowRight') {
      event.preventDefault();
      skipBy(5);
    } else if (event.key.toLowerCase() === 'm') {
      event.preventDefault();
      toggleMute();
    }
    revealControls();
  };

  if (error) {
    return (
      <div className={className + ' flex flex-col items-center justify-center gap-4 rounded-2xl bg-slate-950 p-6 text-center text-sm text-white'} role="status">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-white/80">
          <Play size={22} />
        </div>
        <p className="max-w-sm text-white/80">{error}</p>
        {videoId && (
          <a
            href={`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 font-semibold transition hover:bg-white/15"
          >
            Open video on YouTube
          </a>
        )}
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={className + ' group relative isolate flex min-h-0 flex-col overflow-hidden rounded-2xl bg-[#0f0f0f] text-white shadow-[0_18px_55px_rgba(0,0,0,0.28)] [&:fullscreen]:h-[100dvh] [&:fullscreen]:min-h-0 [&:fullscreen]:w-screen [&:fullscreen]:rounded-none'}
      aria-label={title}
      onPointerMove={event => { if (event.pointerType === 'mouse') revealControls(); }}
      onPointerEnter={event => { if (event.pointerType === 'mouse') revealControls(); }}
      onPointerLeave={event => {
        if (event.pointerType !== 'mouse') return;
        if (isPlaying) {
          if (controlsTimerRef.current) window.clearTimeout(controlsTimerRef.current);
          controlsTimerRef.current = window.setTimeout(() => {
            setControlsVisible(false);
            setShowSpeedMenu(false);
            setShowOrientationMenu(false);
          }, 850);
        }
      }}
      onKeyDown={handleKeyboard}
      tabIndex={0}
    >
      <div className="relative min-h-0 flex-1 bg-black">
        <div ref={mountRef} className="absolute inset-0 h-full w-full" />
        <button
          type="button"
          aria-label={controlsVisible ? 'Hide video controls' : 'Show video controls'}
          onClick={() => {
            if (controlsVisible) {
              if (controlsTimerRef.current) window.clearTimeout(controlsTimerRef.current);
              setControlsVisible(false);
              setShowSpeedMenu(false);
              setShowOrientationMenu(false);
            } else {
              revealControls();
            }
          }}
          className="absolute inset-0 z-10 cursor-pointer bg-transparent"
        />
        {!isReady && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#0f0f0f] text-xs text-white/65" role="status">
            <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-red-500" />
            Preparing your lesson…
          </div>
        )}
        <div className={`pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between bg-gradient-to-b from-black/65 to-transparent px-4 pb-10 pt-4 transition-opacity duration-300 sm:px-6 sm:pt-5 ${controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0'}`}>
          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/65">
              <span className="h-1.5 w-1.5 rounded-full bg-red-600 shadow-[0_0_10px_rgba(220,38,38,0.65)]" />
              LearnAfrica lesson
            </div>
            <p className="max-w-[min(70vw,38rem)] truncate text-sm font-semibold text-white drop-shadow sm:text-base">{title}</p>
          </div>
          <span className="rounded-full border border-white/15 bg-black/25 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white/75 backdrop-blur-md">
            {enforceRange && end > start ? 'LESSON CLIP' : 'VIDEO'}
          </span>
        </div>
        {isReady && (
          <>
            <button type="button" onClick={() => { skipBy(-12); revealControls(); }} disabled={!isReady}
              className={`pointer-events-auto absolute left-[calc(50%-5.25rem)] top-1/2 z-[60] flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 touch-manipulation flex-col items-center justify-center rounded-full border border-white/25 bg-black/65 text-white shadow-lg backdrop-blur-md transition hover:bg-black/85 disabled:opacity-40 sm:left-[calc(50%-6rem)] sm:h-14 sm:w-14 ${controlsVisible || !isPlaying ? 'scale-100 opacity-100' : 'scale-90 opacity-0'}`}
              aria-label="Back 12 seconds" title="Back 12 seconds">
              <RotateCcw size={17} /><span className="text-[8px] font-bold leading-none">12</span>
            </button>
            <button type="button"
              onPointerUp={event => {
                if (event.pointerType === 'mouse') return;
                event.preventDefault(); event.stopPropagation();
                lastCenterPointerActivationRef.current = Date.now();
                togglePlayback(); revealControls();
              }}
              onClick={event => {
                event.preventDefault(); event.stopPropagation();
                if (Date.now() - lastCenterPointerActivationRef.current < 800) return;
                togglePlayback(); revealControls();
              }}
              className={`pointer-events-auto absolute left-1/2 top-1/2 z-[60] flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 touch-manipulation items-center justify-center rounded-full border border-white/30 bg-red-600/95 text-white shadow-[0_8px_35px_rgba(0,0,0,0.45)] backdrop-blur-md transition-[opacity,transform] duration-200 ease-out hover:bg-red-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-400/50 sm:h-[76px] sm:w-[76px] ${controlsVisible || !isPlaying ? 'scale-100 opacity-100' : 'scale-90 opacity-0'}`}
              aria-label={isPlaying ? 'Pause video' : 'Play video'}>
              {isPlaying ? <Pause size={29} fill="currentColor" /> : <Play size={29} fill="currentColor" className="ml-1" />}
            </button>
            <button type="button" onClick={() => { skipBy(12); revealControls(); }} disabled={!isReady}
              className={`pointer-events-auto absolute left-[calc(50%+5.25rem)] top-1/2 z-[60] flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 touch-manipulation flex-col items-center justify-center rounded-full border border-white/25 bg-black/65 text-white shadow-lg backdrop-blur-md transition hover:bg-black/85 disabled:opacity-40 sm:left-[calc(50%+6rem)] sm:h-14 sm:w-14 ${controlsVisible || !isPlaying ? 'scale-100 opacity-100' : 'scale-90 opacity-0'}`}
              aria-label="Forward 12 seconds" title="Forward 12 seconds">
              <RotateCw size={17} /><span className="text-[8px] font-bold leading-none">12</span>
            </button>
          </>
        )}
        <div className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 pb-3 pt-14 transition-all duration-300 sm:px-5 sm:pb-4 ${controlsVisible || !isPlaying ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}>
          <div className="group/timeline pointer-events-auto relative mb-3 flex h-5 items-center">
            <div className="absolute inset-x-0 h-1 overflow-hidden rounded-full bg-white/25 transition-all group-hover/timeline:h-1.5">
              <div className="h-full rounded-full bg-red-600 shadow-[0_0_12px_rgba(220,38,38,0.5)]" style={{ width: `${progressPercent}%` }} />
            </div>
            <input
              type="range"
              min="0"
              max={timelineDuration || 1}
              step="0.1"
              value={Math.min(timelineDuration || 0, timelinePosition)}
              onChange={event => seekWithinTimeline(event.target.value)}
              disabled={!isReady || timelineDuration <= 0}
              aria-label="Lesson video timeline"
              aria-valuetext={`${formatTime(timelinePosition)} of ${formatTime(timelineDuration)}`}
              className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent disabled:cursor-not-allowed [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-red-500 [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-thumb]:-mt-1 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-red-500"
            />
          </div>
          <div className="pointer-events-auto flex min-w-0 flex-wrap items-center gap-1 sm:gap-2 sm:gap-3">
            <button type="button"
              onPointerUp={event => {
                if (event.pointerType === 'mouse') return;
                event.preventDefault();
                event.stopPropagation();
                lastCenterPointerActivationRef.current = Date.now();
                togglePlayback();
              }}
              onClick={event => {
                event.preventDefault();
                event.stopPropagation();
                // Avoid a second toggle from the synthetic click after touch.
                if (Date.now() - lastCenterPointerActivationRef.current < 800) return;
                togglePlayback();
              }}
              disabled={!isReady}
              className="flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-full bg-red-600 text-white shadow-lg shadow-black/30 transition hover:bg-red-500 disabled:opacity-40"
              aria-label={isPlaying ? 'Pause video' : 'Play video'}>
              {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
            </button>
            <button type="button" onClick={() => skipBy(-12)} disabled={!isReady}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-40 sm:h-9 sm:w-9"
              aria-label="Back 12 seconds" title="Back 12 seconds">
              <RotateCcw size={18} />
            </button>
            <button type="button" onClick={() => skipBy(12)} disabled={!isReady}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-40 sm:h-9 sm:w-9"
              aria-label="Forward 12 seconds" title="Forward 12 seconds">
              <RotateCw size={18} />
            </button>
            <span className="min-w-0 flex-1 whitespace-nowrap pl-1 text-[11px] font-medium tabular-nums text-white/85 sm:text-xs">
              {formatTime(timelinePosition)} <span className="text-white/35">/</span> <span className="text-white/55">{formatTime(timelineDuration)}</span>
            </span>
            <div className="relative flex shrink-0 items-center gap-1">
              <button type="button" onClick={toggleMute} disabled={!isReady}
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}>
                {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={isMuted ? 0 : volume}
                onChange={event => changeVolume(event.target.value)}
                disabled={!isReady}
                aria-label="Video volume"
                className="hidden w-16 cursor-pointer accent-red-500 sm:block"
              />
            </div>
            <div className="relative shrink-0">
              <button type="button"
                onClick={() => { setShowOrientationMenu(value => !value); setShowSpeedMenu(false); revealControls(); }}
                disabled={!isReady}
                className="flex h-9 items-center gap-1.5 rounded-full px-2 text-white/85 transition hover:bg-white/10 hover:text-white disabled:opacity-40 sm:px-3"
                aria-label="Choose screen orientation" aria-expanded={showOrientationMenu} title="Screen orientation">
                <Monitor size={17} />
                <span className="hidden text-[11px] font-semibold sm:inline">Rotate</span>
              </button>
              {showOrientationMenu && (
                <div className="absolute bottom-[calc(100%+0.4rem)] right-0 z-[100] max-h-[min(55dvh,18rem)] w-[min(13rem,calc(100vw-1.25rem))] overflow-y-auto rounded-xl border border-white/10 bg-[#181818]/[.98] p-1 shadow-2xl sm:w-64 shadow-2xl backdrop-blur-xl" role="menu" aria-label="Screen orientation">
                  <p className="px-2 pb-1 pt-1 text-[8px] font-bold uppercase tracking-[0.16em] text-white/40">Screen orientation</p>
                  {[
                    { value: 'landscape', label: 'Landscape', Icon: Monitor },
                    { value: 'portrait', label: 'Portrait', Icon: Smartphone },
                    { value: 'auto', label: 'Automatic', Icon: Smartphone },
                  ].map(option => (
                    <button key={option.value} type="button" role="menuitem" onClick={() => changeScreenOrientation(option.value)}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-[11px] sm:px-2.5 sm:py-2.5 sm:text-xs text-white/85 transition hover:bg-white/10 hover:text-white">
                      <span className="flex items-center gap-2"><option.Icon size={15} />{option.label}</span>
                      {screenOrientation === option.value && <Check size={14} className="text-red-500" />}
                    </button>
                  ))}
                  {orientationMessage && <p className="px-2 py-1.5 text-[9px] leading-relaxed text-amber-200" role="status">{orientationMessage}</p>}
                  <p className="px-2 pb-1 text-[8px] leading-relaxed text-white/40">Orientation locking depends on your browser and may require fullscreen.</p>
                </div>
              )}
            </div>
            <div className="relative shrink-0">
              <button type="button" onClick={() => { setShowSpeedMenu(value => !value); setShowOrientationMenu(false); revealControls(); }} disabled={!isReady}
                className="flex h-9 items-center gap-1 rounded-full px-2 text-[11px] font-semibold text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-40 sm:px-3 sm:text-xs"
                aria-label={`Playback speed ${playbackRate} times`} aria-expanded={showSpeedMenu}>
                <Settings2 size={16} />
                <span>{playbackRate}×</span>
              </button>
              {showSpeedMenu && (
                <div className="absolute bottom-[calc(100%+0.75rem)] right-0 z-[100] max-h-[min(70dvh,24rem)] w-[min(18rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-white/10 bg-[#181818]/[.98] p-1.5 shadow-2xl backdrop-blur-xl" role="menu" aria-label="Playback speed">
                  <p className="px-2.5 pb-1.5 pt-1 text-[9px] font-bold uppercase tracking-[0.16em] text-white/40">Playback speed</p>
                  {playbackRates.map(rate => (
                    <button key={rate} type="button" role="menuitem" onClick={() => changePlaybackRate(rate)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2.5 text-xs text-white/85 transition hover:bg-white/10 hover:text-white">
                      <span>{rate === 1 ? 'Normal' : `${rate}×`}</span>
                      {playbackRate === rate && <Check size={14} className="text-red-500" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button type="button" onClick={toggleFullscreen} disabled={!isReady}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'} title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
              {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
