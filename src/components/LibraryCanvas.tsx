import { useEffect, useRef, useState } from 'react';
import { LibraryScene, type SceneStage } from '../three/LibraryScene';
import type { VerifiedBook } from '../types/book';

interface LibraryCanvasProps {
  stage: SceneStage;
  questionIndex: number;
  revealedBook: VerifiedBook | null;
}

export function LibraryCanvas({
  stage,
  questionIndex,
  revealedBook,
}: LibraryCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<LibraryScene | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Mount WebGL scene once and keep isolated from React re-renders
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const scene = new LibraryScene(container, {
        onContextLost: () => setWebglUnavailable(true),
        onContextRestored: () => setWebglUnavailable(false),
      });
      sceneRef.current = scene;
      return () => {
        scene.dispose();
        sceneRef.current = null;
      };
    } catch {
      setWebglUnavailable(true);
    }
  }, []);

  // Synchronize stage & question progression into GSAP 3D choreography
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (stage === 'landing') {
      scene.enterLanding();
    } else if (stage === 'question') {
      scene.enterQuestion(questionIndex);
    } else if (stage === 'loading') {
      scene.enterLoading();
    } else if (stage === 'result' && revealedBook) {
      scene.revealBook({
        title: revealedBook.title,
        author: revealedBook.authors[0] || 'Unknown Author',
        publishedDate: revealedBook.publishedDate,
        proxiedCoverUrl: revealedBook.proxiedCoverUrl,
      });
    }
  }, [stage, questionIndex, revealedBook]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#110b07]">
      <div
        ref={mountRef}
        className={`h-full w-full ${stage === 'result' ? 'cursor-grab active:cursor-grabbing' : ''}`}
        aria-hidden="true"
      />

      {/* Graceful fallback backdrop if WebGL context cannot be initialized */}
      {webglUnavailable && (
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,rgba(197,155,95,0.16),rgba(18,12,8,0.98)_70%)]"
          aria-hidden="true"
        />
      )}

      {/* Subtle architectural vignette to anchor typography contrast */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_38%,rgba(10,6,4,0.72)_100%)]"
        aria-hidden="true"
      />
    </div>
  );
}
