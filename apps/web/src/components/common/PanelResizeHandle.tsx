interface Props {
  orientation?: 'vertical' | 'horizontal';
  onResize: (delta: number) => void;
  label: string;
}

export function PanelResizeHandle({ orientation = 'vertical', onResize, label }: Props) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const decrease = orientation === 'vertical' ? 'ArrowLeft' : 'ArrowUp';
    const increase = orientation === 'vertical' ? 'ArrowRight' : 'ArrowDown';
    const step = event.shiftKey ? 20 : 8;
    if (event.key === decrease) {
      event.preventDefault();
      onResize(-step);
    } else if (event.key === increase) {
      event.preventDefault();
      onResize(step);
    }
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    let last = orientation === 'vertical' ? event.clientX : event.clientY;
    const move = (moveEvent: PointerEvent) => {
      const current = orientation === 'vertical' ? moveEvent.clientX : moveEvent.clientY;
      onResize(current - last);
      last = current;
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation={orientation}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      className={
        orientation === 'vertical'
          ? 'w-1 shrink-0 cursor-col-resize bg-border/50 transition-colors hover:bg-accent/50 focus-visible:bg-accent'
          : 'h-1 shrink-0 cursor-row-resize bg-border/50 transition-colors hover:bg-accent/50 focus-visible:bg-accent'
      }
    />
  );
}
