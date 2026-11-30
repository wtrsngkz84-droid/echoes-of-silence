import { useEffect, useState } from 'react';
import type { EndingDef } from '../../engine/types';
import { useGame } from '../../state/GameContext';
import { ENDING_LIST } from '../../story/endings';
import '../../styles/screens.css';

interface EndingGalleryProps {
  open: boolean;
  onClose: () => void;
}

interface GalleryCardProps {
  ending: EndingDef;
  unlocked: boolean;
  onOpen: (ending: EndingDef) => void;
}

function GalleryCard({ ending, unlocked, onOpen }: GalleryCardProps) {
  const [artFailed, setArtFailed] = useState(false);
  const artSrc = `${import.meta.env.BASE_URL}assets/endings/${ending.id.toLowerCase()}.png`;

  return (
    <div
      className={`gallery-card ${unlocked ? 'gallery-card--open' : 'gallery-card--locked'}`}
      role={unlocked ? 'button' : undefined}
      tabIndex={unlocked ? 0 : undefined}
      aria-label={unlocked ? `查看 ${ending.name} 的结局插画` : undefined}
      onClick={
        unlocked
          ? (event) => {
              event.stopPropagation();
              onOpen(ending);
            }
          : undefined
      }
      onKeyDown={
        unlocked
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                event.stopPropagation();
                onOpen(ending);
              }
            }
          : undefined
      }
    >
      <div className="gallery-card__art">
        {unlocked && !artFailed ? (
          <img src={artSrc} alt={`${ending.name} · 结局插画`} onError={() => setArtFailed(true)} />
        ) : (
          <span className="gallery-card__art-placeholder">{unlocked ? '—' : '？？？'}</span>
        )}
      </div>
      <div className="gallery-card__id">{ending.id}</div>
      <div className="gallery-card__name">{unlocked ? ending.name : '？？？'}</div>
      <p className="gallery-card__desc">
        {unlocked ? ending.description : '尚未抵达的落点。'}
      </p>
    </div>
  );
}

/** 结局画廊（FR-09）：endingsSeen 持久化，重开不丢；解锁卡显示插画并可点击放大。 */
export function EndingGallery({ open, onClose }: EndingGalleryProps) {
  const { state } = useGame();
  const [zoomed, setZoomed] = useState<EndingDef | null>(null);
  const [zoomFailed, setZoomFailed] = useState(false);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setZoomed(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomed]);

  if (!open) return null;

  const openZoom = (ending: EndingDef) => {
    setZoomFailed(false);
    setZoomed(ending);
  };

  const zoomSrc = zoomed
    ? `${import.meta.env.BASE_URL}assets/endings/${zoomed.id.toLowerCase()}.png`
    : null;

  return (
    <div className="meta-overlay" role="dialog" aria-label="结局画廊" onClick={onClose}>
      <div className="meta-panel" onClick={(event) => event.stopPropagation()}>
        <header className="meta-panel__head">
          <div>
            <div className="meta-panel__kicker">结局画廊</div>
            <div className="meta-panel__title">
              {state.meta.endingsSeen.length} / {ENDING_LIST.length}
            </div>
          </div>
          <button type="button" className="meta-panel__close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </header>
        <div className="gallery-grid">
          {ENDING_LIST.map((ending) => (
            <GalleryCard
              key={ending.id}
              ending={ending}
              unlocked={state.meta.endingsSeen.includes(ending.id)}
              onOpen={openZoom}
            />
          ))}
        </div>
      </div>
      {zoomed && zoomSrc && (
        <div
          className="gallery-lightbox"
          role="dialog"
          aria-label={`${zoomed.name} · 结局插画`}
          onClick={(event) => {
            event.stopPropagation();
            setZoomed(null);
          }}
        >
          <div className="gallery-lightbox__panel" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="gallery-lightbox__close"
              onClick={() => setZoomed(null)}
              aria-label="关闭放大图"
            >
              ×
            </button>
            {zoomFailed ? (
              <div className="gallery-lightbox__placeholder">插画暂不可用</div>
            ) : (
              <img
                className="gallery-lightbox__img"
                src={zoomSrc}
                alt={`${zoomed.name} · 结局插画`}
                onError={() => setZoomFailed(true)}
              />
            )}
            <div className="gallery-lightbox__name">{zoomed.name}</div>
            <p className="gallery-lightbox__desc">{zoomed.description}</p>
          </div>
        </div>
      )}
    </div>
  );
}
