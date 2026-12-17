import { useEffect, useState, type ReactNode } from 'react';
import { PanelResizeHandle } from '../components/common/PanelResizeHandle';
import { useUIStore } from '../stores/uiStore';

export function WorkspaceLayout({
  left,
  center,
  right,
  header
}: {
  left: ReactNode;
  center: ReactNode;
  right: ReactNode;
  header: ReactNode;
}) {
  const { leftPanelOpen, rightPanelOpen, leftPanelWidth, rightPanelWidth, setLeftPanelWidth, setRightPanelWidth } = useUIStore();
  const [isNarrow, setIsNarrow] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 1100 : false));

  useEffect(() => {
    const onResize = () => setIsNarrow(window.innerWidth < 1100);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (isNarrow) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        {header}
        <div className="min-h-0 flex-1 overflow-auto">
          <div className="border-b border-border">{leftPanelOpen ? left : null}</div>
          <div className="min-h-[50vh]">{center}</div>
          <div className="border-t border-border">{rightPanelOpen ? right : null}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {header}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {leftPanelOpen && <div style={{ width: leftPanelWidth }} className="min-w-0 shrink-0">{left}</div>}
        {leftPanelOpen && <PanelResizeHandle label="Resize left panel" onResize={(delta) => setLeftPanelWidth(leftPanelWidth + delta)} />}
        <main className="min-h-0 min-w-0 flex-1 overflow-hidden bg-canvas">{center}</main>
        {rightPanelOpen && <PanelResizeHandle label="Resize right panel" onResize={(delta) => setRightPanelWidth(rightPanelWidth - delta)} />}
        {rightPanelOpen && <div style={{ width: rightPanelWidth }} className="min-w-0 shrink-0">{right}</div>}
      </div>
    </div>
  );
}

