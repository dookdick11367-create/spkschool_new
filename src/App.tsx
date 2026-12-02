import { useCallback, useState } from 'react';
import MapHUD from './components/MapHUD';
import SchoolMapCanvas, { CameraFlyRequest } from './components/SchoolMapCanvas';
import { CAMPUS_PLACES, OVERVIEW_CAMERA } from './data/campusData';

export default function App() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<number>(10.5); // Start in bright cheerful daytime
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [flyRequest, setFlyRequest] = useState<CameraFlyRequest | null>(null);

  const handleSelectPlace = useCallback((id: string | null) => {
    setSelectedId(id);
    if (!id) return;
    const place = CAMPUS_PLACES.find((p) => p.id === id);
    if (!place) return;
    const [px, py, pz] = place.position;
    const [ox, oy, oz] = place.cameraOffset;
    setFlyRequest({
      position: [px + ox, py + oy, pz + oz],
      target: [px, py + 2.5, pz],
      nonce: Date.now() + Math.random(),
    });
  }, []);

  const handleResetOverview = useCallback(() => {
    setSelectedId(null);
    setFlyRequest({
      position: [...OVERVIEW_CAMERA.position],
      target: [...OVERVIEW_CAMERA.target],
      nonce: Date.now() + Math.random(),
    });
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-sky-200">
      <SchoolMapCanvas
        selectedId={selectedId}
        hoveredId={hoveredId}
        timeOfDay={timeOfDay}
        showLabels={showLabels}
        flyRequest={flyRequest}
        onSelectPlace={handleSelectPlace}
        onHoverPlace={setHoveredId}
      />

      <MapHUD
        selectedId={selectedId}
        timeOfDay={timeOfDay}
        showLabels={showLabels}
        onSelectPlace={handleSelectPlace}
        onResetOverview={handleResetOverview}
        onChangeTimeOfDay={setTimeOfDay}
        onToggleLabels={() => setShowLabels((prev) => !prev)}
      />
    </main>
  );
}
