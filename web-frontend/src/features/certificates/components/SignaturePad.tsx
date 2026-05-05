import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

interface SignaturePadProps {
  value?: string | null;
  onChange: (dataUrl: string | null) => void;
}

export function SignaturePad({ value, onChange }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  type InputEvent = PointerEvent | TouchEvent;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ratio = Math.max(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth;
    const height = 120;

    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.style.height = `${height}px`;

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    context.scale(ratio, ratio);
    context.lineWidth = 3;
    context.lineCap = "round";
    context.strokeStyle = "#111827";

    if (!value) {
      context.clearRect(0, 0, width, height);
      return;
    }

    const image = new Image();
    image.onload = () => {
      context.clearRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
    };
    image.src = value;
  }, [value]);

  const getPos = (event: InputEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return { x: 0, y: 0 };
    }

    const rect = canvas.getBoundingClientRect();
    const touch = "touches" in event ? event.touches[0] : undefined;
    const clientX = touch?.clientX ?? ("clientX" in event ? event.clientX : 0);
    const clientY = touch?.clientY ?? ("clientY" in event ? event.clientY : 0);

    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const start = (event: InputEvent) => {
    drawing.current = true;
    lastPoint.current = getPos(event);
  };

  const move = (event: InputEvent) => {
    if (!drawing.current) {
      return;
    }

    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      return;
    }

    const pos = getPos(event);
    context.beginPath();

    if (lastPoint.current) {
      context.moveTo(lastPoint.current.x, lastPoint.current.y);
    }

    context.lineTo(pos.x, pos.y);
    context.stroke();
    lastPoint.current = pos;
  };

  const end = () => {
    drawing.current = false;
    lastPoint.current = null;

    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    onChange(canvas.toDataURL("image/png"));
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      return;
    }

    context.clearRect(0, 0, canvas.width, canvas.height);
    onChange(null);
  };

  return (
    <div>
      <canvas
        ref={canvasRef}
        className="w-full rounded bg-white"
        onPointerDown={(event) => {
          (event.target as Element).setPointerCapture?.(event.pointerId);
          start(event.nativeEvent);
        }}
        onPointerMove={(event) => move(event.nativeEvent)}
        onPointerUp={end}
        onPointerCancel={end}
        onTouchStart={(event) => start(event.nativeEvent)}
        onTouchMove={(event) => move(event.nativeEvent)}
        onTouchEnd={end}
      />

      <div className="mt-2 flex gap-2">
        <Button variant="ghost" size="sm" onClick={clear}>
          Clear
        </Button>
      </div>
    </div>
  );
}
