"use client"

import { useCallback, useEffect, useState, type CSSProperties } from "react"
import { Heart, MoreVertical, Music2, Pause, Play, SkipBack, SkipForward } from "lucide-react"

type Track = { title: string; artist: string; genre: string; duration: number }

const tracks: Track[] = [
  { title: "Velvet Sky", artist: "Aria Lune", genre: "Ambient", duration: 238 },
  { title: "Paper Boats", artist: "Aria Lune", genre: "Ambient", duration: 261 },
  { title: "Cinder & Mist", artist: "Aria Lune", genre: "Ambient", duration: 167 },
  { title: "Northern Glow", artist: "Aria Lune", genre: "Ambient", duration: 309 },
  { title: "Soft Static", artist: "Aria Lune", genre: "Ambient", duration: 214 },
  { title: "Driftwood", artist: "Aria Lune", genre: "Ambient", duration: 242 },
]

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, "0")}`
}

export function MusicPlayer() {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [elapsed, setElapsed] = useState(102)
  const [playing, setPlaying] = useState(false)
  const [liked, setLiked] = useState(true)
  const current = tracks[currentIndex]

  const selectTrack = useCallback((index: number) => {
    setCurrentIndex(index)
    setElapsed(0)
    setPlaying(true)
  }, [])

  const moveTrack = useCallback((direction: number) => {
    setCurrentIndex((index) => (index + direction + tracks.length) % tracks.length)
    setElapsed(0)
    setPlaying(true)
  }, [])

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      setElapsed((time) => {
        if (time + 1 >= current.duration) {
          setCurrentIndex((index) => (index + 1) % tracks.length)
          return 0
        }
        return time + 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [playing, current.duration])

  return (
    <main className="music-app">
      <header className="music-topbar">
        <button className="music-icon-button" aria-label="Go back" type="button"><SkipBack aria-hidden="true" /></button>
        <span className="music-eyebrow">Now Playing</span>
        <button className="music-icon-button" aria-label="More options" type="button"><MoreVertical aria-hidden="true" /></button>
      </header>

      <div className="music-layout">
        <section className="music-player" aria-label="Music player">
          <div className="music-heading">
            <span className="music-eyebrow">Now Playing</span>
            <h1>{current.title}</h1>
            <p>{current.artist}</p>
          </div>

          <div className="album-art" role="img" aria-label={`${current.title} album artwork`}>
            <div className="record"><span className="record-center" /></div>
          </div>
          <p className="album-caption">From the album · Slow Mornings</p>

          <div className="music-progress">
            <label className="sr-only" htmlFor="track-progress">Track progress</label>
            <input
              id="track-progress"
              type="range"
              min="0"
              max={current.duration}
              value={Math.min(elapsed, current.duration)}
              onChange={(event) => setElapsed(Number(event.target.value))}
              style={{ "--progress": `${(elapsed / current.duration) * 100}%` } as CSSProperties}
            />
            <div className="music-times"><span>{formatTime(elapsed)}</span><span>{formatTime(current.duration)}</span></div>
          </div>

          <div className="music-controls" aria-label="Playback controls">
            <button className="music-control small" type="button" aria-label="Previous track" onClick={() => moveTrack(-1)}><SkipBack fill="currentColor" aria-hidden="true" /></button>
            <button className="music-control play-control" type="button" aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying((value) => !value)}>
              {playing ? <Pause fill="currentColor" aria-hidden="true" /> : <Play fill="currentColor" aria-hidden="true" />}
            </button>
            <button className="music-control small" type="button" aria-label="Next track" onClick={() => moveTrack(1)}><SkipForward fill="currentColor" aria-hidden="true" /></button>
          </div>
        </section>

        <aside className="queue-panel" aria-label="Up next">
          <h2>Up Next</h2>
          <div className="track-queue" role="list">
            {tracks.map((track, index) => (
              <button
                className={`queue-track${index === currentIndex ? " is-playing" : ""}`}
                key={track.title}
                type="button"
                role="listitem"
                aria-current={index === currentIndex ? "true" : undefined}
                onClick={() => selectTrack(index)}
              >
                <span className="track-thumb" aria-hidden="true">{index === currentIndex ? <Play fill="currentColor" /> : <Music2 />}</span>
                <span className="track-info"><span className="track-title">{track.title}</span><span className="track-meta">{track.artist} · {track.genre}</span></span>
                <span className="track-duration">{formatTime(track.duration)}</span>
              </button>
            ))}
          </div>
          <button className={`music-heart${liked ? " liked" : ""}`} type="button" aria-label={liked ? "Remove from favorites" : "Add to favorites"} aria-pressed={liked} onClick={() => setLiked((value) => !value)}>
            <Heart fill={liked ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        </aside>
      </div>
    </main>
  )
}
