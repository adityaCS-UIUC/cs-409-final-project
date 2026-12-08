import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BANNER_H, BANNER_W } from '@bannerly/banner';
import { uploadBackgroundCrop } from '../background';

const FRAME_W = 528; // display-only editing box; same 4:1 ratio as the exported banner
const FRAME_H = FRAME_W / (BANNER_W / BANNER_H);

type Pos = { x: number; y: number };

export function BackgroundCropper({ file, onDone, onCancel }: { file: File; onDone: (backgroundId: string) => void; onCancel: () => void }) {
  // Revoked explicitly on confirm/cancel below, not via a useEffect cleanup: React 18 Strict Mode
  // runs an extra mount->cleanup->mount pass in dev, which would revoke this right after the <img> starts loading it.
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  const imgRef = useRef<HTMLImageElement>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [minZoom, setMinZoom] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState<Pos>({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const clamp = (z: number, p: Pos, n: { w: number; h: number }): Pos => {
    const w = n.w * z, h = n.h * z;
    return { x: Math.min(0, Math.max(FRAME_W - w, p.x)), y: Math.min(0, Math.max(FRAME_H - h, p.y)) };
  };

  const onImgLoad = () => {
    const img = imgRef.current!;
    const n = { w: img.naturalWidth, h: img.naturalHeight };
    const min = Math.max(FRAME_W / n.w, FRAME_H / n.h);
    setNatural(n); setMinZoom(min); setZoom(min);
    setPos(clamp(min, { x: (FRAME_W - n.w * min) / 2, y: (FRAME_H - n.h * min) / 2 }, n));
  };

  const onZoom = (z: number) => {
    if (!natural) return;
    // keep the frame's center point anchored on the same image point while zooming
    const cx = (FRAME_W / 2 - pos.x) / zoom, cy = (FRAME_H / 2 - pos.y) / zoom;
    setZoom(z);
    setPos(clamp(z, { x: FRAME_W / 2 - cx * z, y: FRAME_H / 2 - cy * z }, natural));
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
    setDragging(true);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current || !natural) return;
    const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
    setPos(clamp(zoom, { x: drag.current.px + dx, y: drag.current.py + dy }, natural));
  };
  const endDrag = () => { drag.current = null; setDragging(false); };

  const confirm = async () => {
    if (!natural || !imgRef.current) return;
    setBusy(true); setErr(null);
    try {
      const id = await uploadBackgroundCrop(imgRef.current, { w: FRAME_W, h: FRAME_H }, { x: pos.x, y: pos.y, w: natural.w * zoom, h: natural.h * zoom });
      URL.revokeObjectURL(url);
      onDone(id);
    } catch (error) { setErr(error instanceof Error ? error.message : 'Could not upload the background.'); }
    finally { setBusy(false); }
  };
  const cancel = () => { URL.revokeObjectURL(url); onCancel(); };

  return (
    <div className="mt-2">
      <div onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerLeave={endDrag}
        style={{ width: FRAME_W, maxWidth: '100%', aspectRatio: `${BANNER_W} / ${BANNER_H}`, position: 'relative', overflow: 'hidden', borderRadius: 6, background: '#E4DFD6', touchAction: 'none', cursor: dragging ? 'grabbing' : 'grab' }}>
        <img ref={imgRef} src={url} onLoad={onImgLoad} draggable={false} alt=""
          style={{ position: 'absolute', left: pos.x, top: pos.y, width: natural ? natural.w * zoom : undefined, height: natural ? natural.h * zoom : undefined, maxWidth: 'none', userSelect: 'none', pointerEvents: 'none' }} />
      </div>
      {natural && (
        <input type="range" className="mt-2.5 block w-full max-w-[528px]" min={minZoom} max={minZoom * 3} step={minZoom / 200}
          value={zoom} onChange={(e) => onZoom(Number(e.target.value))} aria-label="Zoom" />
      )}
      <p className="mt-1.5 text-[13px] text-muted">Drag to reposition, use the slider to zoom.</p>
      {err && <p role="alert" className="mt-1.5 text-[13px] text-danger">{err}</p>}
      <div className="mt-2.5 flex gap-2">
        <button type="button" disabled={busy || !natural} onClick={() => void confirm()} className="btn-secondary h-9 px-4 text-sm">{busy ? 'Saving…' : 'Use this crop'}</button>
        <button type="button" disabled={busy} onClick={cancel} className="btn-ghost h-9 px-4 text-sm">Choose a different image</button>
      </div>
    </div>
  );
}
