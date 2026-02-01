import React, { useState, useEffect } from 'react';
import MapScene from './components/MapScene';
import UIOverlay from './components/UIOverlay';
import { penguins } from './services/mockData';

const App: React.FC = () => {
  // Initialize with all penguins selected for better initial view of the group
  const [selectedPenguinIds, setSelectedPenguinIds] = useState<string[]>(penguins.map(p => p.id));
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0.05); // Start slightly in to see them huddled
  const [playbackSpeed, setPlaybackSpeed] = useState(1); // Speed multiplier

  // Toggle selection logic
  const togglePenguin = (id: string) => {
    setSelectedPenguinIds(prev => {
      if (prev.includes(id)) {
        return prev.filter(pId => pId !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  const selectAll = () => {
    setSelectedPenguinIds(penguins.map(p => p.id));
  };

  const deselectAll = () => {
    setSelectedPenguinIds([]);
  };

  // Animation Loop for Playback
  useEffect(() => {
    let animationFrameId: number;

    const animate = () => {
      if (isPlaying) {
        setProgress((prev) => {
          // Base speed adjusted by multiplier
          // 0.00003 is roughly 9-10 minutes for a full loop at 1x speed,
          // which visually matches a slow waddle across the terrain scale.
          const speedStep = 0.00003 * playbackSpeed; 
          const newProgress = prev + speedStep; 
          if (newProgress >= 1) {
            setIsPlaying(false);
            return 1;
          }
          return newProgress;
        });
        animationFrameId = requestAnimationFrame(animate);
      }
    };

    if (isPlaying) {
      if (progress >= 1) {
        setProgress(0);
      }
      animationFrameId = requestAnimationFrame(animate);
    }

    return () => cancelAnimationFrame(animationFrameId);
  }, [isPlaying, progress, playbackSpeed]);

  return (
    <div className="relative w-full h-screen bg-slate-900 overflow-hidden">
      {/* 3D Scene Layer */}
      <div className="absolute inset-0 z-0">
        <MapScene 
          penguins={penguins}
          selectedPenguinIds={selectedPenguinIds}
          isPlaying={isPlaying}
          progress={progress}
          playbackSpeed={playbackSpeed}
        />
      </div>

      {/* UI Overlay Layer */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        <UIOverlay 
          selectedPenguinIds={selectedPenguinIds}
          onTogglePenguin={togglePenguin}
          onSelectAll={selectAll}
          onDeselectAll={deselectAll}
          isPlaying={isPlaying}
          setIsPlaying={setIsPlaying}
          progress={progress}
          setProgress={setProgress}
          playbackSpeed={playbackSpeed}
          setPlaybackSpeed={setPlaybackSpeed}
        />
      </div>
    </div>
  );
};

export default App;