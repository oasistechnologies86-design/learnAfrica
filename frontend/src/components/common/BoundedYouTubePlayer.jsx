import { useEffect, useRef, useState } from 'react';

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
    const parsed = new URL(/^https?:\\/\\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.replace(/^www\\./i, '').toLowerCase();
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

export default function BoundedYouTubePlayer({
  url,
  startSeconds = 0,
  endSeconds = 0,
  title = 'YouTube video',
  className = 'w-full h-full',
  onCurrentTimeChange,
  onPlayerReady,
  enforceRange = true,
}) {
  const wrapperRef = useRef(null);
  const mountRef = useRef(null);
  const playerRef = useRef(null);
  const intervalRef = useRef(null);
  const pendingRestartRef = useRef(false);
  const pendingRestartTicksRef = useRef(0);
  const [error, setError] = useState('');
  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(100);
  const [isMuted, setIsMuted] = useState(false);
  const onCurrentTimeChangeRef = useRef(onCurrentTimeChange);
  const onPlayerReadyRef = useRef(onPlayerReady);
  const videoId = getYouTubeVideoId(url);
  const start = Math.max(0, Number(startSeconds) || 0);
  const end = Math.max(0, Number(endSeconds) || 0);

  useEffect(() => { onCurrentTimeChangeRef.current = onCurrentTimeChange; }, [onCurrentTimeChange]);
  useEffect(() => { onPlayerReadyRef.current = onPlayerReady; }, [onPlayerReady]);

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
        if (!enforceRange) return;

        // A replay seek is asynchronous. Do not enforce the end boundary
        // against the old playhead while YouTube is still seeking to start.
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
            // Skip the immediate boundary check after a replay seek. The
            // monitor will resume enforcement once the seek reaches start.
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

  const togglePlayback = () => {
    const player = playerRef.current;
    if (!player || !isReady) return;
    try {
      if (isPlaying) player.pauseVideo();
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

  const toggleFullscreen = async () => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    try {
      if (document.fullscreenElement === wrapper) await document.exitFullscreen();
      else if (wrapper.requestFullscreen) await wrapper.requestFullscreen();
    } catch {}
  };

  if (error) {
    return (
      <div className={className + ' flex flex-col items-center justify-center gap-3 bg-slate-950 p-5 text-center text-sm text-white'} role="status">
        <p>{error}</p>
        {videoId && (
          <a
            href={`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-white/30 px-3 py-2 font-semibold hover:bg-white/10"
          >
            Open video on YouTube
          </a>
        )}
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className={className + ' flex flex-col overflow-hidden bg-black'} aria-label={title}>
      <div className="relative min-h-0 flex-1">
        <div ref={mountRef} className="absolute inset-0 h-full w-full" />
        {!isReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950 text-xs text-white/80" role="status">
            Loading video…
          </div>
        )}
      </div>
      <div className="shrink-0 bg-slate-950 px-3 pb-2 pt-2 text-white">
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
          className="mb-1.5 block h-1.5 w-full cursor-pointer accent-emerald-500 disabled:cursor-not-allowed"
        />
        <div className="flex items-center gap-3 text-xs">
          <button type="button" onClick={togglePlayback} disabled={!isReady}
            className="min-w-12 rounded px-1 py-1 text-left font-semibold hover:bg-white/10 disabled:opacity-50"
            aria-label={isPlaying ? 'Pause video' : 'Play video'}>
            {isPlaying ? 'Ⅱ Pause' : '▶ Play'}
          </button>
          <span className="min-w-0 flex-1 tabular-nums text-white/90">
            {formatTime(timelinePosition)} / {formatTime(timelineDuration)}
          </span>
          <button type="button" onClick={toggleMute} disabled={!isReady}
            className="rounded px-1 py-1 hover:bg-white/10 disabled:opacity-50"
            aria-label={isMuted ? 'Unmute video' : 'Mute video'}>
            {isMuted ? 'Unmute' : 'Mute'}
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
            className="hidden w-16 cursor-pointer accent-emerald-500 sm:block"
          />
          <button type="button" onClick={toggleFullscreen} disabled={!isReady}
            className="rounded px-1 py-1 hover:bg-white/10 disabled:opacity-50"
            aria-label="Toggle fullscreen">
            Fullscreen
          </button>
        </div>
      </div>
    </div>
  );
}
